import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  COSMETIC_CATALOG,
  DEFAULT_CHARACTER_LOOK,
  isLegacyRequirementMet,
} from '@core/index';
import type {
  ActionResult,
  CatalogItem,
  CharacterLook,
  GameAction,
  GameCatalog,
  MetaSaveState,
  MetaUpgradeId,
  RunState,
} from '@game-types/index';
import { getCharacterGlbUrlForOutfit } from './assetManifest';
import {
  captureCharacterAvatarSnapshot,
  captureCharacterAvatarSnapshotAsync,
} from './avatarSnapshot';
import {
  attachHeadAccessoryToGLTF,
  CHARACTER_GLTF_TARGET_SIZE,
  createCharacterAnimationController,
  loadNormalizedGLTF,
  type CharacterAnimationController,
} from './gltfLoader';
import {
  buildStylizedCharacter,
  updateCharacterAnimation,
  type CharacterRig,
} from './proceduralBuilders';
import {
  MAX_SCENE_DPR,
  TOON_PALETTE,
  addGroupInkOutlines,
  createToonMaterial,
  disposeObject3D,
} from './toonStyle';

type WardrobeTabId = 'face' | 'hair' | 'outfit' | 'accessory';
type FaceSubSection = 'eye' | 'eyebrow' | 'nose' | 'mouth';

export interface WardrobeModalProps {
  readonly runState: RunState;
  readonly metaState: MetaSaveState;
  readonly catalog: GameCatalog;
  readonly onDispatch: (
    action: GameAction,
    options?: { readonly silent?: boolean },
  ) => ActionResult | null | void;
  readonly onBuyCosmetic: (itemId: string) => ActionResult | null;
  readonly onClose: () => void;
}

const SKIN_SWATCHES: ReadonlyArray<{ readonly label: string; readonly hex: string }> = [
  { label: 'Sáng ấm', hex: '#FBE0C8' },
  { label: 'Tự nhiên', hex: '#F3C9A5' },
  { label: 'Mật ong', hex: '#E6B38A' },
  { label: 'Rám nắng', hex: '#D2966B' },
  { label: 'Nâu ấm', hex: '#B57850' },
  { label: 'Nâu trầm', hex: '#8A563B' },
];

const HAIR_SWATCHES: ReadonlyArray<{ readonly label: string; readonly hex: string }> = [
  { label: 'Đen nâu', hex: '#2B2420' },
  { label: 'Nâu hạt dẻ', hex: '#4A2C22' },
  { label: 'Nâu gỗ', hex: '#6E4730' },
  { label: 'Cam gạch', hex: '#B55336' },
  { label: 'Vàng rơm', hex: '#C99650' },
  { label: 'Xám khói', hex: '#4B5B6E' },
  { label: 'Xanh biển trầm', hex: '#2F5D73' },
  { label: 'Mận chín', hex: '#6B3D4E' },
];

const OUTFIT_SWATCHES: ReadonlyArray<{ readonly label: string; readonly hex: string }> = [
  { label: 'Xanh Sims', hex: '#1D72C8' },
  { label: 'Xanh Teal', hex: '#2F7D95' },
  { label: 'Xanh Lá', hex: '#46B94E' },
  { label: 'Gạch Cam Đất', hex: '#C95B3C' },
  { label: 'Gỗ Ấm', hex: '#D89B62' },
  { label: 'Xám Chì', hex: '#485C70' },
  { label: 'Nâu Cà Phê', hex: '#7C4D3B' },
  { label: 'Kem Vải Bố', hex: '#E5D3B3' },
];

const WARDROBE_TABS: ReadonlyArray<{
  readonly id: WardrobeTabId;
  readonly label: string;
  readonly emoji: string;
}> = [
  { id: 'face', label: 'Da & Mặt', emoji: '😊' },
  { id: 'hair', label: 'Tóc', emoji: '💇' },
  { id: 'outfit', label: 'Trang Phục', emoji: '👕' },
  { id: 'accessory', label: 'Phụ Kiện', emoji: '🕶️' },
];

const FACE_SECTIONS: ReadonlyArray<{
  readonly id: FaceSubSection;
  readonly label: string;
  readonly field: keyof Pick<CharacterLook, 'eyeId' | 'eyebrowId' | 'noseId' | 'mouthId'>;
}> = [
  { id: 'eye', label: 'Mắt', field: 'eyeId' },
  { id: 'eyebrow', label: 'Lông mày', field: 'eyebrowId' },
  { id: 'nose', label: 'Mũi', field: 'noseId' },
  { id: 'mouth', label: 'Miệng', field: 'mouthId' },
];

function getLookFieldForCategory(
  category: CatalogItem['category'],
): keyof Pick<
  CharacterLook,
  'hairId' | 'eyebrowId' | 'eyeId' | 'noseId' | 'mouthId' | 'outfitId' | 'accessoryId'
> | null {
  switch (category) {
    case 'hair':
      return 'hairId';
    case 'eyebrow':
      return 'eyebrowId';
    case 'eye':
      return 'eyeId';
    case 'nose':
      return 'noseId';
    case 'mouth':
      return 'mouthId';
    case 'outfit':
      return 'outfitId';
    case 'accessory':
      return 'accessoryId';
    default:
      return null;
  }
}

export function WardrobeModal({
  runState,
  metaState,
  catalog,
  onDispatch,
  onBuyCosmetic,
  onClose,
}: WardrobeModalProps) {
  const savedLook = runState.wardrobeAndDecor?.activeLook ?? DEFAULT_CHARACTER_LOOK;
  const ownedSet = useMemo(
    () => new Set(runState.wardrobeAndDecor?.ownedIds ?? []),
    [runState.wardrobeAndDecor?.ownedIds],
  );
  const cash = runState.creator.finances.cash;

  const [draftLook, setDraftLook] = useState<CharacterLook>(() => ({ ...savedLook }));
  const [activeTab, setActiveTab] = useState<WardrobeTabId>('outfit');
  const [faceSub, setFaceSub] = useState<FaceSubSection>('eye');
  const [isFaceZoom, setIsFaceZoom] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [webglError, setWebglError] = useState(false);

  // Refs for persistent Three.js turntable inside the modal (disposed 100% on close)
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const charRigRef = useRef<CharacterRig | null>(null);
  const gltfAnimRef = useRef<CharacterAnimationController | null>(null);
  const yawRef = useRef<number>(0.22);
  const targetYawRef = useRef<number>(0.22);
  const zoomRef = useRef<boolean>(isFaceZoom);
  zoomRef.current = isFaceZoom;
  const autoSpinRef = useRef<boolean>(autoSpin);
  autoSpinRef.current = autoSpin;

  // Map legacyRequiredId -> Vietnamese upgrade name from catalog
  const legacyNameMap = useMemo(() => {
    const map = new Map<MetaUpgradeId, string>();
    for (const u of catalog.metaUpgrades) {
      map.set(u.id, u.name);
    }
    return map;
  }, [catalog.metaUpgrades]);

  // Mount Three.js 360° Turntable Scene once per modal open; dispose completely on unmount
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 240);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_SCENE_DPR));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(TOON_PALETTE.cream);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30);
    camera.position.set(0, 1.08, 3.15);
    camera.lookAt(0, 0.85, 0);

    const hemi = new THREE.HemisphereLight('#FFFDF8', '#DEC4A5', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF5E0', 1.25);
    keyLight.position.set(2.8, 4.8, 4.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#C8E4F0', 0.45);
    rimLight.position.set(-3.2, 2.6, -2.5);
    scene.add(rimLight);

    // Warm Wooden Circular Turntable Pedestal + Studio Backdrop Floor
    const stageGroup = new THREE.Group();
    const pedestalBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.96, 0.16, 28),
      createToonMaterial(TOON_PALETTE.woodDark),
    );
    pedestalBase.position.y = -0.08;
    pedestalBase.receiveShadow = true;
    stageGroup.add(pedestalBase);

    const pedestalTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.82, 0.04, 28),
      createToonMaterial(TOON_PALETTE.wood),
    );
    pedestalTop.position.y = 0.01;
    pedestalTop.receiveShadow = true;
    stageGroup.add(pedestalTop);

    const studioRing = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.77, 32),
      new THREE.MeshBasicMaterial({
        color: TOON_PALETTE.cream,
        side: THREE.DoubleSide,
      }),
    );
    studioRing.rotation.x = -Math.PI / 2;
    studioRing.position.y = 0.032;
    studioRing.userData = { skipOutline: true };
    stageGroup.add(studioRing);

    // Soft studio arch backdrop behind turntable
    const backdropMat = createToonMaterial('#F2E6D4');
    const backdrop = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.4, 24, 1, true, Math.PI * 0.65, Math.PI * 0.7), backdropMat);
    backdrop.material.side = THREE.BackSide;
    backdrop.position.set(0, 1.4, -0.2);
    backdrop.userData = { skipOutline: true };
    stageGroup.add(backdrop);

    addGroupInkOutlines(stageGroup, 1.03);
    scene.add(stageGroup);

    // Initial Character Rig
    const initialRig = buildStylizedCharacter(draftLook);
    initialRig.root.position.y = 0.03;
    initialRig.root.rotation.y = yawRef.current;
    scene.add(initialRig.root);
    charRigRef.current = initialRig;

    // 360° Pointer/Touch Drag Rotation
    let dragging = false;
    let lastX = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      setAutoSpin(false);
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      targetYawRef.current += dx * 0.012;
    };

    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture wasn't active
      }
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError(true);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 200);
      const h = Math.max(container.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_SCENE_DPR));
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Smooth camera lerp targets
    const camPosTarget = new THREE.Vector3(0, 1.08, 3.15);
    const lookTarget = new THREE.Vector3(0, 0.85, 0);
    const currentLook = new THREE.Vector3(0, 0.85, 0);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      if (autoSpinRef.current && !dragging) {
        targetYawRef.current += dt * 0.72;
      }

      yawRef.current += (targetYawRef.current - yawRef.current) * Math.min(1, dt * 10);
      if (charRigRef.current) {
        charRigRef.current.root.rotation.y = yawRef.current;
        if (gltfAnimRef.current) {
          gltfAnimRef.current.update(dt);
        } else {
          updateCharacterAnimation(charRigRef.current, 'idle', elapsed);
        }
      }

      // Smoothly transition between Full Body and Close-Up Face camera
      if (zoomRef.current) {
        camPosTarget.set(0, 1.38, 1.46);
        lookTarget.set(0, 1.26, 0);
      } else {
        camPosTarget.set(0, 1.08, 3.12);
        lookTarget.set(0, 0.84, 0);
      }

      const camAlpha = Math.min(1, dt * 7);
      camera.position.lerp(camPosTarget, camAlpha);
      currentLook.lerp(lookTarget, camAlpha);
      camera.lookAt(currentLook);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      gltfAnimRef.current?.dispose();
      gltfAnimRef.current = null;
      disposeObject3D(scene);
      renderer.dispose();
      renderer.domElement.remove();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if already lost
      }
      sceneRef.current = null;
      charRigRef.current = null;
    };
    // Intentionally mount WebGL context once per modal lifecycle; look updates swap rig below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hot-swap character rig whenever draftLook updates (procedural fallback + async Kenney GLTF with AnimationMixer)
  const draftLookKey = JSON.stringify(draftLook);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    let cancelled = false;

    if (gltfAnimRef.current) {
      gltfAnimRef.current.dispose();
      gltfAnimRef.current = null;
    }

    if (charRigRef.current) {
      scene.remove(charRigRef.current.root);
      disposeObject3D(charRigRef.current.root);
      charRigRef.current = null;
    }

    const nextRig = buildStylizedCharacter(draftLook);
    nextRig.root.position.y = 0.03;
    nextRig.root.rotation.y = yawRef.current;
    scene.add(nextRig.root);
    charRigRef.current = nextRig;

    const gltfUrl = getCharacterGlbUrlForOutfit(draftLook.outfitId);
    void loadNormalizedGLTF(gltfUrl, CHARACTER_GLTF_TARGET_SIZE, {
      style: { outlineMode: 'none' },
    }).then((loaded) => {
      if (cancelled || !loaded || charRigRef.current !== nextRig) return;
      // Completely remove & dispose procedural fallback meshes so there is zero overlap
      while (nextRig.root.children.length > 0) {
        const oldChild = nextRig.root.children[0]!;
        nextRig.root.remove(oldChild);
        disposeObject3D(oldChild);
      }
      attachHeadAccessoryToGLTF(loaded.root, draftLook.accessoryId);
      nextRig.root.add(loaded.root);
      if (loaded.animations.length > 0) {
        const ctrl = createCharacterAnimationController(loaded.root, loaded.animations);
        ctrl.setState('idle');
        gltfAnimRef.current = ctrl;
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftLookKey]);

  const activeCategory: CatalogItem['category'] =
    activeTab === 'face'
      ? faceSub
      : activeTab === 'hair'
        ? 'hair'
        : activeTab === 'outfit'
          ? 'outfit'
          : 'accessory';

  const visibleItems = useMemo(
    () => COSMETIC_CATALOG.filter((item) => item.category === activeCategory),
    [activeCategory],
  );

  // Detect any unowned items currently being tried on in draftLook
  const unownedTryOnItems = useMemo(() => {
    const ids = [
      draftLook.hairId,
      draftLook.eyebrowId,
      draftLook.eyeId,
      draftLook.noseId,
      draftLook.mouthId,
      draftLook.outfitId,
      draftLook.accessoryId,
    ];
    return ids
      .filter((id) => !ownedSet.has(id))
      .map((id) => COSMETIC_CATALOG.find((c) => c.id === id))
      .filter((c): c is CatalogItem => Boolean(c));
  }, [draftLook, ownedSet]);

  const handleSelectTab = (tab: WardrobeTabId) => {
    setActiveTab(tab);
    if (tab === 'face') {
      setIsFaceZoom(true);
      targetYawRef.current = 0; // face front for editing features
    } else if (tab === 'outfit') {
      setIsFaceZoom(false);
    }
  };

  const handleEquipOrTryOn = (item: CatalogItem) => {
    const field = getLookFieldForCategory(item.category);
    if (!field) return;
    setDraftLook((prev) => ({
      ...prev,
      [field]: item.id,
      ...(item.category === 'outfit' && item.defaultColor
        ? { outfitColor: item.defaultColor }
        : {}),
    }));
  };

  const handleBuyAndEquip = (item: CatalogItem) => {
    const res = onBuyCosmetic(item.id);
    if (res?.ok) {
      handleEquipOrTryOn(item);
    }
  };

  const handleResetTryOn = () => {
    setDraftLook((prev) => ({
      ...prev,
      hairId: ownedSet.has(prev.hairId) ? prev.hairId : savedLook.hairId,
      eyebrowId: ownedSet.has(prev.eyebrowId) ? prev.eyebrowId : savedLook.eyebrowId,
      eyeId: ownedSet.has(prev.eyeId) ? prev.eyeId : savedLook.eyeId,
      noseId: ownedSet.has(prev.noseId) ? prev.noseId : savedLook.noseId,
      mouthId: ownedSet.has(prev.mouthId) ? prev.mouthId : savedLook.mouthId,
      outfitId: ownedSet.has(prev.outfitId) ? prev.outfitId : savedLook.outfitId,
      accessoryId: ownedSet.has(prev.accessoryId) ? prev.accessoryId : savedLook.accessoryId,
    }));
  };

  const handleSaveAndCaptureAvatar = async () => {
    // Only commit owned items (fallback to savedLook if user left an unowned try-on preview active)
    const finalLook: CharacterLook = {
      skinColor: draftLook.skinColor,
      hairColor: draftLook.hairColor,
      outfitColor: draftLook.outfitColor,
      hairId: ownedSet.has(draftLook.hairId) ? draftLook.hairId : savedLook.hairId,
      eyebrowId: ownedSet.has(draftLook.eyebrowId) ? draftLook.eyebrowId : savedLook.eyebrowId,
      eyeId: ownedSet.has(draftLook.eyeId) ? draftLook.eyeId : savedLook.eyeId,
      noseId: ownedSet.has(draftLook.noseId) ? draftLook.noseId : savedLook.noseId,
      mouthId: ownedSet.has(draftLook.mouthId) ? draftLook.mouthId : savedLook.mouthId,
      outfitId: ownedSet.has(draftLook.outfitId) ? draftLook.outfitId : savedLook.outfitId,
      accessoryId: ownedSet.has(draftLook.accessoryId)
        ? draftLook.accessoryId
        : savedLook.accessoryId,
    };

    const updateRes = onDispatch({
      type: 'UPDATE_CHARACTER_LOOK',
      payload: finalLook,
    });

    if (!updateRes || updateRes.ok) {
      const snapshot =
        (await captureCharacterAvatarSnapshotAsync(finalLook, 160)) ??
        captureCharacterAvatarSnapshot(finalLook, 160);
      if (snapshot) {
        onDispatch(
          {
            type: 'SET_AVATAR_SNAPSHOT',
            payload: { avatarDataUrl: snapshot },
          },
          { silent: true },
        );
      }
      onClose();
    }
  };

  return (
    <div
      id="wardrobe-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2B3C]/60 p-2 sm:p-4 backdrop-blur-xs"
    >
      <div className="sims-panel flex h-[92dvh] max-h-[680px] w-full max-w-[920px] flex-col overflow-hidden border-2 border-[#2E1E16] bg-[#FFFFFF] shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E4ECF4] bg-[#FAF3E8] px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2F7D95] text-base text-white shadow-xs">
              👕
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-[#1A2B3C]">
                Phòng Thử Đồ 360° & Cửa Hàng Tủ Đồ
              </h2>
              <p className="truncate text-[10.5px] font-semibold text-[#5A6E82]">
                Kéo xoay nhân vật 360° · Tự động chụp ảnh Avatar HUD khi lưu
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full border border-[#CBE7CE] bg-[#EDF9EE] px-2.5 py-1 text-xs font-extrabold text-[#247A2B]">
              💵 ${cash.toLocaleString('vi-VN')}
            </span>
            <button
              type="button"
              id="btn-close-wardrobe"
              onClick={onClose}
              className="sims-btn-ghost rounded-xl px-2.5 py-1 text-xs font-extrabold text-[#5A6E82]"
            >
              ✕ Đóng
            </button>
          </div>
        </div>

        {/* Body: Left 3D Turntable + Right Tabbed Catalog */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(280px,0.92fr)_1.15fr]">
          {/* Left Side: 3D 360° Turntable */}
          <div className="relative flex min-h-[220px] flex-col border-b border-[#E4ECF4] bg-[#FAF3E8] md:border-b-0 md:border-r">
            {webglError ? (
              <div className="flex flex-1 items-center justify-center p-4 text-center text-xs font-bold text-[#5A6E82]">
                WebGL không khả dụng trên thiết bị này. Bạn vẫn có thể chọn và mua trang phục ở bảng bên phải.
              </div>
            ) : (
              <div
                ref={canvasHostRef}
                id="wardrobe-3d-turntable"
                className="relative flex-1 cursor-grab touch-none active:cursor-grabbing"
              />
            )}

            {/* Top-left Zoom Toggle Pill */}
            <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5">
              <button
                type="button"
                id="btn-wardrobe-zoom-toggle"
                onClick={() => {
                  setIsFaceZoom((prev) => {
                    const next = !prev;
                    if (next) targetYawRef.current = 0;
                    return next;
                  });
                }}
                className={`pointer-events-auto rounded-xl border-2 px-2.5 py-1 text-[10.5px] font-extrabold shadow-sm transition ${
                  isFaceZoom
                    ? 'border-[#2E1E16] bg-[#1D72C8] text-white'
                    : 'border-[#2E1E16]/20 bg-white/95 text-[#1A2B3C] hover:bg-white'
                }`}
              >
                {isFaceZoom ? '👤 Toàn thân' : '🔍 Zoom cận mặt'}
              </button>
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                className={`pointer-events-auto rounded-xl border-2 px-2 py-1 text-[10.5px] font-extrabold shadow-sm transition ${
                  autoSpin
                    ? 'border-[#2E1E16] bg-[#46B94E] text-white'
                    : 'border-[#2E1E16]/20 bg-white/95 text-[#5A6E82] hover:bg-white'
                }`}
                title="Bật/tắt tự động xoay 360°"
              >
                🔄 360°
              </button>
            </div>

            {/* Unowned Try-On Warning Pill */}
            {unownedTryOnItems.length > 0 && (
              <div className="absolute inset-x-2.5 bottom-12 flex items-center justify-between gap-2 rounded-xl border border-[#E6B892] bg-[#FFF8EB]/96 px-2.5 py-1.5 text-[10px] font-bold text-[#9A5B1A] shadow-xs">
                <span className="truncate">
                  👀 Đang mặc thử {unownedTryOnItems.length} món chưa mua (sẽ không lưu nếu chưa mua)
                </span>
                <button
                  type="button"
                  onClick={handleResetTryOn}
                  className="shrink-0 rounded-lg bg-[#FCE7D4] px-2 py-0.5 text-[9.5px] font-extrabold text-[#9A5B1A] hover:bg-[#F7D7B8]"
                >
                  Bỏ thử
                </button>
              </div>
            )}

            {/* Bottom Turntable Quick Rotate Bar */}
            <div className="flex items-center justify-between gap-1.5 border-t border-[#E6D9C7] bg-[#F5ECDF] px-3 py-1.5">
              <button
                type="button"
                onClick={() => {
                  setAutoSpin(false);
                  targetYawRef.current -= Math.PI / 4;
                }}
                className="rounded-lg border border-[#D4C3AD] bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#1A2B3C] hover:bg-[#FAF3E8]"
              >
                ↺ Xoay trái
              </button>
              <span className="text-[10px] font-bold text-[#7A624B]">
                Vuốt để xoay 360°
              </span>
              <button
                type="button"
                onClick={() => {
                  setAutoSpin(false);
                  targetYawRef.current += Math.PI / 4;
                }}
                className="rounded-lg border border-[#D4C3AD] bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#1A2B3C] hover:bg-[#FAF3E8]"
              >
                Xoay phải ↻
              </button>
            </div>
          </div>

          {/* Right Side: Tabs + Color Swatches + Cosmetic Item Grid */}
          <div className="flex min-h-0 flex-col bg-[#F8FAFC]">
            {/* 4 Main Category Tabs */}
            <div className="grid grid-cols-4 gap-1 border-b border-[#E4ECF4] bg-white p-2">
              {WARDROBE_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    id={`wardrobe-tab-${tab.id}`}
                    onClick={() => handleSelectTab(tab.id)}
                    className={`flex items-center justify-center gap-1 rounded-xl border-2 px-2 py-1.5 text-[11px] font-extrabold transition ${
                      active
                        ? 'border-[#1D72C8] bg-[#EAF3FC] text-[#15599E]'
                        : 'border-transparent bg-[#F4F7FA] text-[#5A6E82] hover:bg-[#EAF0F6]'
                    }`}
                  >
                    <span>{tab.emoji}</span>
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Options Content */}
            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {/* Face Sub-tabs & Skin Swatches */}
              {activeTab === 'face' && (
                <>
                  <div className="rounded-xl border border-[#E2EAF3] bg-white p-2.5">
                    <div className="mb-1.5 text-[10.5px] font-extrabold text-[#485C70]">
                      🎨 Tông Màu Da Ấm
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {SKIN_SWATCHES.map((sw) => {
                        const selected = draftLook.skinColor.toLowerCase() === sw.hex.toLowerCase();
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() =>
                              setDraftLook((prev) => ({ ...prev, skinColor: sw.hex }))
                            }
                            title={sw.label}
                            className={`h-7 w-7 rounded-full border-2 transition ${
                              selected
                                ? 'scale-110 border-[#2E1E16] ring-2 ring-[#46B94E]'
                                : 'border-[#CBD5E1] hover:scale-105'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Face Feature Sub-Selector (Mắt / Lông mày / Mũi / Miệng) */}
                  <div className="flex gap-1.5">
                    {FACE_SECTIONS.map((sec) => {
                      const active = faceSub === sec.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => {
                            setFaceSub(sec.id);
                            setIsFaceZoom(true);
                          }}
                          className={`flex-1 rounded-xl border px-2 py-1.5 text-[11px] font-extrabold transition ${
                            active
                              ? 'border-[#2F7D95] bg-[#E8F4F8] text-[#1F596B]'
                              : 'border-[#DCE4EE] bg-white text-[#5A6E82] hover:bg-[#F4F7FA]'
                          }`}
                        >
                          {sec.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Hair Color Swatches */}
              {activeTab === 'hair' && (
                <div className="rounded-xl border border-[#E2EAF3] bg-white p-2.5">
                  <div className="mb-1.5 text-[10.5px] font-extrabold text-[#485C70]">
                    🎨 Màu Tóc Comic Ấm
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {HAIR_SWATCHES.map((sw) => {
                      const selected = draftLook.hairColor.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() =>
                            setDraftLook((prev) => ({ ...prev, hairColor: sw.hex }))
                          }
                          title={sw.label}
                          className={`h-7 w-7 rounded-full border-2 transition ${
                            selected
                              ? 'scale-110 border-[#2E1E16] ring-2 ring-[#46B94E]'
                              : 'border-[#CBD5E1] hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Outfit Color Swatches */}
              {activeTab === 'outfit' && (
                <div className="rounded-xl border border-[#E2EAF3] bg-white p-2.5">
                  <div className="mb-1.5 text-[10.5px] font-extrabold text-[#485C70]">
                    🎨 Bảng Màu Trang Phục
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {OUTFIT_SWATCHES.map((sw) => {
                      const selected = draftLook.outfitColor.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() =>
                            setDraftLook((prev) => ({ ...prev, outfitColor: sw.hex }))
                          }
                          title={sw.label}
                          className={`h-7 w-7 rounded-full border-2 transition ${
                            selected
                              ? 'scale-110 border-[#2E1E16] ring-2 ring-[#46B94E]'
                              : 'border-[#CBD5E1] hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Catalog Items List */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visibleItems.map((item) => {
                  const field = getLookFieldForCategory(item.category);
                  const isEquipped = field ? draftLook[field] === item.id : false;
                  const isOwned = ownedSet.has(item.id);
                  const legacyMet = item.legacyRequiredId
                    ? isLegacyRequirementMet(runState, item.legacyRequiredId, metaState)
                    : true;
                  const legacyLabel = item.legacyRequiredId
                    ? legacyNameMap.get(item.legacyRequiredId) ?? item.legacyRequiredId
                    : null;
                  const canAfford = cash >= item.price;

                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col justify-between gap-2 rounded-2xl border-2 p-2.5 transition ${
                        isEquipped
                          ? 'border-[#46B94E] bg-[#F1FBF2] shadow-xs'
                          : 'border-[#E2EAF3] bg-white hover:border-[#B9D6F2]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleEquipOrTryOn(item)}
                        className="flex items-start gap-2 text-left focus:outline-none"
                      >
                        <span
                          className="mt-0.5 h-6 w-6 shrink-0 rounded-lg border-2 border-[#2E1E16]/40"
                          style={{ backgroundColor: item.defaultColor ?? '#D89B62' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className="truncate text-xs font-extrabold text-[#1A2B3C]">
                              {item.name}
                            </span>
                          </div>
                          {item.description && (
                            <p className="mt-0.5 line-clamp-2 text-[10px] text-[#5A6E82]">
                              {item.description}
                            </p>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center justify-between gap-1.5 border-t border-[#EDF2F7] pt-1.5">
                        {isOwned ? (
                          <button
                            type="button"
                            onClick={() => handleEquipOrTryOn(item)}
                            className={`w-full rounded-xl py-1 text-[10.5px] font-extrabold transition ${
                              isEquipped
                                ? 'bg-[#46B94E] text-white'
                                : 'bg-[#EAF3FC] text-[#1D72C8] hover:bg-[#D8EAFB]'
                            }`}
                          >
                            {isEquipped ? '✓ Đang mặc' : 'Mặc ngay'}
                          </button>
                        ) : !legacyMet ? (
                          <div className="flex w-full items-center justify-between gap-1 rounded-xl bg-[#FDF1ED] px-2 py-1 text-[9.5px] font-extrabold text-[#A33B1E]">
                            <span className="truncate">🔒 Di Sản: {legacyLabel}</span>
                            <span className="shrink-0">${item.price}</span>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEquipOrTryOn(item)}
                              className="rounded-xl border border-[#DCE4EE] bg-[#F8FAFC] px-2 py-1 text-[10px] font-bold text-[#485C70] hover:bg-white"
                            >
                              {isEquipped ? 'Đang thử' : 'Mặc thử'}
                            </button>
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => handleBuyAndEquip(item)}
                              className={`flex-1 rounded-xl py-1 text-[10.5px] font-extrabold transition ${
                                canAfford
                                  ? 'sims-btn-blue'
                                  : 'cursor-not-allowed bg-[#E2EAF3] text-[#7F91A4]'
                              }`}
                            >
                              Mua ${item.price}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sticky Footer Save CTA */}
            <div className="flex items-center justify-between gap-2 border-t border-[#E4ECF4] bg-white px-3.5 py-2.5">
              <button
                type="button"
                onClick={onClose}
                className="sims-btn-ghost rounded-xl px-3 py-2 text-xs font-extrabold text-[#5A6E82]"
              >
                Hủy
              </button>
              <button
                type="button"
                id="btn-save-wardrobe-look"
                onClick={handleSaveAndCaptureAvatar}
                className="sims-btn-green flex-1 rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wide"
              >
                📸 Lưu Ngoại Hình & Chụp Avatar HUD
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
