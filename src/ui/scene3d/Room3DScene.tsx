import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BALANCE,
  DEFAULT_CHARACTER_LOOK,
  DEFAULT_GAME_CONFIG,
  FILMING_SESSIONS,
  getRoomAtmosphere,
  getRoomConfig,
  isQuickSnackMeal,
  type RoomAtmosphere,
  type RoomDoorDefinition,
  type RoomPopupAction,
  type RoomSlotDefinition,
} from '@core/index';
import type {
  GridCoordinate,
  MetaSaveState,
  RoomId,
  RoomLayout,
  RunState,
  TimeSlot,
} from '@game-types/index';
import {
  getCharacterGlbUrlForOutfit,
  getScene3DAsset,
} from './assetManifest';
import {
  attachHeadAccessoryToGLTF,
  CHARACTER_GLTF_TARGET_SIZE,
  createCharacterAnimationController,
  getLastGltfLoadError,
  loadNormalizedGLTF,
  type CharacterAnimationController,
} from './gltfLoader';
import { describeHtmlTarget, sceneDebugTelemetry } from './SceneDebugOverlay';
import { findPathAStar, getWalkableTiles, tileToWorld, worldToTile } from './pathfinding';
import {
  buildCutawayRoomShell,
  buildNormalizedSlotProp,
  buildRoomDoorMesh,
  buildStylizedCharacter,
  buildWallTrophyPlaque,
  updateCharacterAnimation,
  type CharacterAnimMode,
  type CharacterRig,
} from './proceduralBuilders';
import {
  MAX_SCENE_DPR,
  TIME_SLOT_SCENE_LIGHTING,
  TOON_PALETTE,
  configureCrispRenderer,
  createContactShadowMesh,
  disposeObject3D,
  stepSmoothSceneLighting,
  type LightingRigRefs,
} from './toonStyle';

/** Smooth shortest-arc angular interpolation for buttery A* corner turning. */
function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, Math.max(0, alpha));
}

/** Computes a crisp Vietnamese lock reason for a 3D popup action button (or null if unlocked). */
function getPopupActionLockReason(
  runState: RunState,
  action: RoomPopupAction,
  atmosphere: RoomAtmosphere,
): string | null {
  if (runState.isEnded) return 'Kiếp chơi này đã kết thúc';

  const stamina = runState.creator.vitals.stamina ?? runState.creator.vitals.energy;
  const hunger = runState.creator.vitals.hunger ?? 80;
  const sourceCount = runState.sourceLibrary?.length ?? 0;
  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 16;

  switch (action.actionType) {
    case 'START_FILMING_BATCH': {
      // Allow opening modal if a batch session is already in progress so the player can finish it
      if (runState.activeFilmingBatch) return null;
      if (sourceCount >= maxStorage) {
        return `Ổ cứng đầy ${sourceCount}/${maxStorage} ô — hãy dựng hoặc xóa bớt Source`;
      }
      const cfg = FILMING_SESSIONS.find((s) => s.context === action.filmingContext);
      if (cfg) {
        if (stamina < cfg.startupStaminaCost) {
          return `Thiếu Thể lực (cần ${cfg.startupStaminaCost}, hiện có ${stamina})`;
        }
        if (runState.creator.finances.cash < cfg.startupCost) {
          return `Thiếu tiền khởi động (cần $${cfg.startupCost})`;
        }
      }
      return null;
    }
    case 'START_EDIT_FROM_SOURCES':
      if (sourceCount === 0) return 'Chưa có Source nào trong ổ cứng — hãy quay trước';
      return null;
    case 'EAT_MEAL': {
      const inv = runState.creator.foodInventory ?? {};
      const availableEntries = Object.entries(inv).filter(([, qty]) => qty > 0);
      if (availableEntries.length === 0) {
        return 'Tủ lạnh trống — hãy bấm Mua đồ ăn trước';
      }
      const hasMainMeal = availableEntries.some(([mealId]) => !isQuickSnackMeal(mealId));
      const hasQuickSnack = availableEntries.some(([mealId]) => isQuickSnackMeal(mealId));
      const quickSnacksUsed = runState.dailyCounters?.quickSnacksToday ?? 0;
      const canEatMain = hasMainMeal && hunger < BALANCE.dayCycle.mainMealMaxHungerThreshold;
      const canEatSnack =
        hasQuickSnack && quickSnacksUsed < BALANCE.dayCycle.maxQuickSnacksPerDay;

      if (!canEatMain && !canEatSnack) {
        if (hasMainMeal && hunger >= BALANCE.dayCycle.mainMealMaxHungerThreshold) {
          return `Đang no (Độ No ${hunger}/${BALANCE.dayCycle.mainMealMaxHungerThreshold}%) — chưa ăn bữa chính được`;
        }
        return `Đã dùng tối đa ${BALANCE.dayCycle.maxQuickSnacksPerDay} lần đồ ăn vặt/cà phê hôm nay`;
      }
      return null;
    }
    case 'TIDY_ROOM':
      if (!atmosphere.canTidyClutter) return 'Phòng đã gọn hoặc bạn đã dọn phòng hôm nay';
      return null;
    default:
      return null;
  }
}

/** Checks if the Front Door Outdoor Trip is currently blocked by storage/stamina/cash. */
function getDoorLockReason(runState: RunState, door: RoomDoorDefinition): string | null {
  if (!door.opensOutdoorTrip) return null;
  if (runState.isEnded) return 'Kiếp chơi này đã kết thúc';
  if (runState.activeFilmingBatch) return null;

  const sourceCount = runState.sourceLibrary?.length ?? 0;
  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 16;
  if (sourceCount >= maxStorage) {
    return `Ổ cứng đầy ${sourceCount}/${maxStorage} ô — hãy dựng hoặc xóa bớt Source`;
  }
  const cfg = FILMING_SESSIONS.find((s) => s.context === 'outdoor_trip');
  if (cfg) {
    const stamina = runState.creator.vitals.stamina ?? runState.creator.vitals.energy;
    if (stamina < cfg.startupStaminaCost) {
      return `Thiếu Thể lực đi Ngoại cảnh (cần ${cfg.startupStaminaCost}, hiện có ${stamina})`;
    }
    if (runState.creator.finances.cash < cfg.startupCost) {
      return `Thiếu chi phí đi Ngoại cảnh (cần $${cfg.startupCost})`;
    }
  }
  return null;
}

export interface Room3DSceneProps {
  readonly runState: RunState;
  readonly metaState?: MetaSaveState;
  readonly decorMode?: boolean;
  readonly selectedDecorSlotId?: string | null;
  readonly onSelectDecorSlot?: (slotId: string) => void;
  readonly onRoomAction: (action: RoomPopupAction, sourceLabel: string) => void;
  readonly onSwitchRoom: (roomId: RoomId) => void;
  readonly onOpenOutdoorTrip: () => void;
  readonly onBlockedAction?: (reason: string) => void;
}

interface InteractiveEntry {
  readonly id: string;
  readonly kind: 'slot' | 'door' | 'trophy' | 'lamp';
  readonly label: string;
  readonly group: THREE.Group;
  readonly baseScale: THREE.Vector3;
  readonly tile: GridCoordinate;
  readonly interactionTile: GridCoordinate;
  readonly slot?: RoomSlotDefinition;
  readonly door?: RoomDoorDefinition;
  bounceTimer: number;
  wobbleTimer: number;
}

interface SelectedPopupState {
  readonly entryId: string;
  readonly kind: InteractiveEntry['kind'];
  readonly label: string;
  readonly screenX: number;
  readonly screenY: number;
  readonly slot?: RoomSlotDefinition;
  readonly door?: RoomDoorDefinition;
}

interface FloatingStatItem {
  readonly id: string;
  readonly text: string;
  readonly color: string;
  readonly x: number;
  readonly y: number;
  readonly offsetIdx: number;
}

interface ComicBubbleState {
  readonly emoji: string;
  readonly text: string;
  readonly bg: string;
  readonly expiresAt: number;
}

interface AmbientFxMarker {
  readonly kind: 'zzz' | 'mist' | 'sparkle';
  readonly screenX: number;
  readonly screenY: number;
  readonly expiresAt: number;
}

function getFallbackPresetForSlot(
  slotId: string,
): 'desk_pc' | 'tripod_ringlight' | 'sofa_cozy' | 'bed_frame' | 'kitchen_counter' | 'fridge_unit' | 'wardrobe_mirror' | 'plant_pot' | 'bookshelf' | 'neon_sign' | 'clutter_pile' {
  switch (slotId) {
    case 'desk':
      return 'desk_pc';
    case 'tripod':
      return 'tripod_ringlight';
    case 'sofa':
      return 'sofa_cozy';
    case 'bed':
      return 'bed_frame';
    case 'wardrobe':
      return 'wardrobe_mirror';
    case 'counter':
      return 'kitchen_counter';
    case 'fridge':
      return 'fridge_unit';
    case 'clutter_desk':
      return 'clutter_pile';
    case 'wall_decor':
      return 'neon_sign';
    case 'living_decor':
      return 'bookshelf';
    default:
      return 'plant_pot';
  }
}

function getWorkAnimForAction(action: RoomPopupAction): CharacterAnimMode {
  switch (action.actionType) {
    case 'START_EDIT_FROM_SOURCES':
    case 'TAKE_COURSE':
      return 'work_desk';
    case 'START_FILMING_BATCH':
      return action.filmingContext === 'kitchen' ? 'work_cook' : 'work_film';
    case 'SLEEP_NEXT_DAY':
      return 'work_sleep';
    case 'EAT_MEAL':
    case 'BUY_MEAL':
      return 'work_cook';
    default:
      return 'work_chill';
  }
}

function getComicBubbleForAction(action: RoomPopupAction): {
  readonly emoji: string;
  readonly text: string;
  readonly bg: string;
} {
  switch (action.actionType) {
    case 'START_FILMING_BATCH':
    case 'START_EDIT_FROM_SOURCES':
    case 'TAKE_COURSE':
      return { emoji: '💡', text: 'Ý tưởng!', bg: '#FFF5E0' };
    case 'SLEEP_NEXT_DAY':
      return { emoji: '💤', text: 'Zzz...', bg: '#EAF3FC' };
    case 'REST':
    case 'SOCIALIZE':
    case 'TIDY_ROOM':
      return { emoji: '🎵', text: 'Thư giãn', bg: '#EDF9EE' };
    case 'EAT_MEAL':
    case 'BUY_MEAL':
      return { emoji: '🍜', text: 'Nạp năng lượng', bg: '#FCF5EC' };
    default:
      return { emoji: '✨', text: 'Sẵn sàng!', bg: '#FFFFFF' };
  }
}

export function Room3DScene({
  runState,
  metaState,
  decorMode = false,
  selectedDecorSlotId = null,
  onSelectDecorSlot,
  onRoomAction,
  onSwitchRoom,
  onOpenOutdoorTrip,
  onBlockedAction,
}: Room3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [selectedPopup, setSelectedPopup] = useState<SelectedPopupState | null>(null);
  const [decorativeLampOn, setDecorativeLampOn] = useState(false);
  const [floatingStats, setFloatingStats] = useState<ReadonlyArray<FloatingStatItem>>([]);
  const [comicBubble, setComicBubble] = useState<ComicBubbleState | null>(null);
  const [ambientFx, setAmbientFx] = useState<AmbientFxMarker | null>(null);
  const bubbleDomRef = useRef<HTMLDivElement | null>(null);
  const statTimeoutsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = statTimeoutsRef.current;
    return () => {
      for (const tid of timers) {
        window.clearTimeout(tid);
      }
      timers.clear();
    };
  }, []);

  const currentRoomId: RoomId = runState.wardrobeAndDecor?.currentRoomId ?? 'studio';
  const timeSlot: TimeSlot = runState.timeSlot ?? 'morning';
  const roomConfig = useMemo(() => getRoomConfig(currentRoomId), [currentRoomId]);
  const atmosphere = useMemo(
    () => getRoomAtmosphere(runState, metaState),
    [metaState, runState],
  );
  const roomLayout: RoomLayout = useMemo(() => {
    const existing = runState.wardrobeAndDecor?.roomLayouts?.[currentRoomId];
    if (existing) return existing;
    return {
      roomId: currentRoomId,
      wallColor: TOON_PALETTE.cream,
      floorColor: '#E5CFAF',
      slots: {},
    };
  }, [currentRoomId, runState.wardrobeAndDecor]);
  const activeLook = runState.wardrobeAndDecor?.activeLook ?? DEFAULT_CHARACTER_LOOK;

  // Refs shared with the requestAnimationFrame loop (zero stale closures)
  const timeSlotRef = useRef<TimeSlot>(timeSlot);
  timeSlotRef.current = timeSlot;
  const decorativeLampRef = useRef<boolean>(decorativeLampOn);
  decorativeLampRef.current = decorativeLampOn;
  const decorModeRef = useRef<boolean>(decorMode);
  decorModeRef.current = decorMode;
  const selectedDecorSlotIdRef = useRef<string | null>(selectedDecorSlotId);
  selectedDecorSlotIdRef.current = selectedDecorSlotId;
  const onSelectDecorSlotRef = useRef<((slotId: string) => void) | undefined>(onSelectDecorSlot);
  onSelectDecorSlotRef.current = onSelectDecorSlot;
  const vitalsRef = useRef(runState.creator.vitals);
  vitalsRef.current = runState.creator.vitals;
  const roomConfigRef = useRef(roomConfig);
  roomConfigRef.current = roomConfig;

  const interactiveMapRef = useRef<Map<string, InteractiveEntry>>(new Map());
  const selectionRingRef = useRef<THREE.Mesh | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const pcScreenMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const ringlightMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const lampBulbMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const characterRigRef = useRef<CharacterRig | null>(null);

  // Character locomotion & working animation state
  const charStateRef = useRef<{
    tile: GridCoordinate;
    waypoints: GridCoordinate[];
    animMode: CharacterAnimMode;
    idleSeconds: number;
    idleBehaviorUntil: number;
    workUntil: number;
    workTargetKind: 'pc' | 'ringlight' | 'bed' | 'fridge' | 'counter' | null;
    faceTarget: { x: number; z: number } | null;
    onArrival: (() => void) | null;
  }>({
    tile: roomConfig.spawnTile,
    waypoints: [],
    animMode: 'idle',
    idleSeconds: 0,
    idleBehaviorUntil: 0,
    workUntil: 0,
    workTargetKind: null,
    faceTarget: null,
    onArrival: null,
  });

  // Project a 3D world point to container-relative pixel coordinates
  const projectWorldToContainer = useCallback((worldPos: THREE.Vector3) => {
    const container = containerRef.current;
    const camera = cameraRef.current;
    if (!container || !camera) return { x: 180, y: 140 };
    const projected = worldPos.clone().project(camera);
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;
    return {
      x: ((projected.x + 1) / 2) * width,
      y: ((-projected.y + 1) / 2) * height,
    };
  }, []);

  const spawnFloatingStat = useCallback((text: string, color: string, offsetIdx = 0) => {
    const id = `fstat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const rig = characterRigRef.current;
    const pos = rig
      ? projectWorldToContainer(
          new THREE.Vector3(rig.root.position.x, 1.95, rig.root.position.z),
        )
      : { x: 240, y: 150 };

    setFloatingStats((prev) => [
      ...prev.slice(-6),
      { id, text, color, x: pos.x, y: pos.y, offsetIdx },
    ]);
    const tid = window.setTimeout(() => {
      statTimeoutsRef.current.delete(tid);
      setFloatingStats((prev) => prev.filter((item) => item.id !== id));
    }, 1750);
    statTimeoutsRef.current.add(tid);
  }, [projectWorldToContainer]);

  const showBubble = useCallback((emoji: string, text: string, bg: string, durationMs = 2600) => {
    setComicBubble({ emoji, text, bg, expiresAt: performance.now() + durationMs });
  }, []);

  // Automatically spawn floating stat numbers whenever cash / stamina / hunger / stress change
  const prevSnapshotRef = useRef<{
    cash: number;
    stamina: number;
    hunger: number;
    stress: number;
    health: number;
  }>({
    cash: runState.creator.finances.cash,
    stamina: runState.creator.vitals.stamina ?? runState.creator.vitals.energy,
    hunger: runState.creator.vitals.hunger ?? 80,
    stress: runState.creator.vitals.stress,
    health: runState.creator.vitals.health,
  });

  useEffect(() => {
    const prev = prevSnapshotRef.current;
    const curCash = runState.creator.finances.cash;
    const curStamina = runState.creator.vitals.stamina ?? runState.creator.vitals.energy;
    const curHunger = runState.creator.vitals.hunger ?? 80;
    const curStress = runState.creator.vitals.stress;
    const curHealth = runState.creator.vitals.health;

    const deltas: Array<{ text: string; color: string }> = [];
    if (curCash !== prev.cash) {
      const d = curCash - prev.cash;
      deltas.push({
        text: d > 0 ? `+$${d}` : `-$${Math.abs(d)}`,
        color: d > 0 ? '#247A2B' : '#C95B3C',
      });
    }
    if (curHunger !== prev.hunger) {
      const d = Math.round(curHunger - prev.hunger);
      if (Math.abs(d) >= 3) {
        deltas.push({
          text: `${d > 0 ? '+' : ''}${d} No`,
          color: d > 0 ? '#A66E38' : '#7A5430',
        });
      }
    }
    if (curStamina !== prev.stamina) {
      const d = Math.round(curStamina - prev.stamina);
      if (Math.abs(d) >= 4) {
        deltas.push({
          text: `${d > 0 ? '+' : ''}${d} TL`,
          color: d > 0 ? '#267A2D' : '#1D72C8',
        });
      }
    }
    if (curStress !== prev.stress) {
      const d = Math.round(curStress - prev.stress);
      if (Math.abs(d) >= 2) {
        deltas.push({
          text: `${d > 0 ? '+' : ''}${d} Stress`,
          color: d < 0 ? '#2F7D95' : '#C95B3C',
        });
      }
    }
    if (curHealth !== prev.health) {
      const d = Math.round(curHealth - prev.health);
      if (Math.abs(d) >= 2) {
        deltas.push({
          text: `${d > 0 ? '+' : ''}${d} HP`,
          color: d > 0 ? '#2F7D95' : '#C95B3C',
        });
      }
    }

    deltas.slice(0, 4).forEach((item, idx) => {
      spawnFloatingStat(item.text, item.color, idx);
    });

    if (curStress >= 70 && curStress > prev.stress) {
      showBubble('💧', 'Hơi căng thẳng...', '#FDF1ED', 2600);
    }

    prevSnapshotRef.current = {
      cash: curCash,
      stamina: curStamina,
      hunger: curHunger,
      stress: curStress,
      health: curHealth,
    };
  }, [
    runState.creator.finances.cash,
    runState.creator.vitals.energy,
    runState.creator.vitals.health,
    runState.creator.vitals.hunger,
    runState.creator.vitals.stamina,
    runState.creator.vitals.stress,
    showBubble,
    spawnFloatingStat,
  ]);

  // Clear popup whenever room changes or decorMode toggles on
  useEffect(() => {
    setSelectedPopup(null);
    if (decorMode && selectionRingRef.current) {
      selectionRingRef.current.visible = false;
    }
  }, [currentRoomId, decorMode]);

  // Rebuild Three.js scene cleanly when room, clutter, decor, trophies, or look changes
  const lookKey = JSON.stringify(activeLook);
  const layoutKey = JSON.stringify(roomLayout);
  const trophyKey = atmosphere.trophies.map((t) => t.id).join(',');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    configureCrispRenderer(renderer, width, height);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(TIME_SLOT_SCENE_LIGHTING[timeSlotRef.current].backgroundColor);

    // 3/4 Cutaway Dollhouse Perspective Camera
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(8.6, 8.8, 8.8);
    camera.lookAt(0, 0.65, 0);
    cameraRef.current = camera;

    // 3-Point Warm Soft Lighting Rig (Hemisphere + Sun Directional + Warm Night PointLights)
    const hemiLight = new THREE.HemisphereLight('#FFF6E5', '#C4A484', 0.92);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF0D4', 1.35);
    sunLight.position.set(-8.5, 9, 6.2);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 28;
    const d = 7;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    scene.add(sunLight);

    const deskLampLight = new THREE.PointLight('#FFCF86', 0.25, 9.0, 1.4);
    deskLampLight.position.set(-1.5, 2.2, -1.8);
    scene.add(deskLampLight);

    const ringPointLight = new THREE.PointLight('#FFE7BC', 0.25, 8.0, 1.5);
    ringPointLight.position.set(2.0, 2.1, -1.2);
    scene.add(ringPointLight);

    // Build 3/4 Cutaway Room Shell
    const shell = buildCutawayRoomShell(roomConfig, roomLayout);
    scene.add(shell.group);

    const lightingRig: LightingRigRefs = {
      scene,
      sunLight,
      hemiLight,
      deskLampLight,
      ringPointLight,
      windowGlassMat: shell.windowGlassMat,
    };
    stepSmoothSceneLighting(lightingRig, timeSlotRef.current, 1, {
      decorativeLampOn: decorativeLampRef.current,
      ringlightBoost: false,
      instant: true,
    });

    // Selection Highlight Ring (moves underneath selected furniture)
    const selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: TOON_PALETTE.green,
        side: THREE.DoubleSide,
      }),
    );
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.position.y = 0.035;
    selectionRing.visible = false;
    selectionRing.userData = { isInkOutline: true };
    scene.add(selectionRing);
    selectionRingRef.current = selectionRing;

    // Populate Interactive Room Furniture from `roomConfig.ts` via `normalizeModelToSlot()`
    const interactiveMap = new Map<string, InteractiveEntry>();
    const decorPads = new Map<
      string,
      {
        readonly group: THREE.Group;
        readonly ringMat: THREE.MeshBasicMaterial;
        readonly fillMat: THREE.MeshBasicMaterial;
      }
    >();
    pcScreenMatRef.current = null;
    ringlightMatRef.current = null;
    lampBulbMatsRef.current = [];

    // Tag holder & every non-outline mesh with interactiveId + semantic slotId/clutterId/doorTarget
    const tagInteractive = (
      obj: THREE.Object3D,
      entryId: string,
      meta?: {
        readonly slotId?: string;
        readonly clutterId?: string;
        readonly doorTarget?: string;
      },
    ) => {
      obj.userData = {
        ...obj.userData,
        interactiveId: entryId,
        ...(meta?.slotId ? { slotId: meta.slotId } : {}),
        ...(meta?.clutterId ? { clutterId: meta.clutterId } : {}),
        ...(meta?.doorTarget ? { doorTarget: meta.doorTarget } : {}),
      };
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh && !child.userData?.isInkOutline) {
          child.userData = {
            ...child.userData,
            interactiveId: entryId,
            ...(meta?.slotId ? { slotId: meta.slotId } : {}),
            ...(meta?.clutterId ? { clutterId: meta.clutterId } : {}),
            ...(meta?.doorTarget ? { doorTarget: meta.doorTarget } : {}),
          };
        }
      });
    };

    sceneDebugTelemetry.resetRoom();
    let isDisposed = false;

    for (const slot of roomConfig.slots) {
      // Hide clutter slot when room is clean or already tidied today
      if (slot.slotId === 'clutter_desk' && !atmosphere.canTidyClutter) {
        continue;
      }

      const placed = roomLayout.slots[slot.slotId];
      const itemId = placed?.itemId ?? slot.defaultItemId;
      const built = buildNormalizedSlotProp({
        itemId,
        fallbackPreset: getFallbackPresetForSlot(slot.slotId),
        customColor: placed?.color,
        overrideSize:
          slot.slotId === 'clutter_desk'
            ? { width: 0.75, height: 0.35, depth: 0.65 }
            : slot.slotId === 'wardrobe'
              ? { width: 1.4, height: 1.8, depth: 0.75 }
              : undefined,
      });

      const worldPos = tileToWorld(slot.tile, roomConfig.gridSize);
      const holder = new THREE.Group();
      holder.position.set(worldPos.x, 0, worldPos.z);

      // Wall-mounted decor sits slightly elevated on back wall
      if (slot.slotId === 'wall_decor') {
        holder.position.set(worldPos.x, 1.55, -3.72);
      } else if (slot.slotId === 'wardrobe') {
        holder.rotation.y = Math.PI / 2;
      } else if (slot.slotId === 'tripod') {
        holder.rotation.y = -Math.PI * 0.25;
      }

      holder.add(built.group);
      // Soft grounding contact shadow underneath floor-standing furniture
      if (slot.slotId !== 'wall_decor' && slot.slotId !== 'clutter_desk') {
        const footprint =
          slot.slotId === 'wardrobe'
            ? { w: 1.3, d: 0.9 }
            : getScene3DAsset(itemId ?? '')?.targetSize
              ? {
                  w: (getScene3DAsset(itemId ?? '')?.targetSize.width ?? 1.2) * 1.12,
                  d: (getScene3DAsset(itemId ?? '')?.targetSize.depth ?? 1.0) * 1.12,
                }
              : { w: 1.2, d: 1.0 };
        const contactShadow = createContactShadowMesh(footprint.w, footprint.d, 0.65);
        if (contactShadow) holder.add(contactShadow);
      }
      scene.add(holder);

      if (built.pcScreenMat) pcScreenMatRef.current = built.pcScreenMat;
      if (built.ringlightMat) ringlightMatRef.current = built.ringlightMat;
      if (built.lampBulbMat) lampBulbMatsRef.current.push(built.lampBulbMat);

      const entryId = `slot:${slot.slotId}`;
      const slotMeta =
        slot.slotId === 'clutter_desk'
          ? { slotId: slot.slotId, clutterId: slot.slotId }
          : { slotId: slot.slotId };
      tagInteractive(holder, entryId, slotMeta);

      // Async upgrade to curated CC0 Kenney .glb model with Soft Matte PBR shader (zero jagged black edges)
      const manifestKey =
        slot.slotId === 'wardrobe' ? 'wardrobe_mirror_unit' : (itemId ?? '');
      const assetEntry = manifestKey ? getScene3DAsset(manifestKey) : undefined;
      if (assetEntry?.glbUrl && slot.slotId !== 'clutter_desk') {
        const glbUrl = assetEntry.glbUrl;
        const targetSize =
          slot.slotId === 'wardrobe'
            ? { width: 1.15, height: 1.55, depth: 0.7 }
            : assetEntry.targetSize;
        const tintColor = placed?.color ?? assetEntry.defaultColor;
        void loadNormalizedGLTF(glbUrl, targetSize, {
          tintColor,
          rotateY: assetEntry.rotateY,
          style: { outlineMode: 'none', tintStrength: 0.34 },
        }).then((loaded) => {
          if (isDisposed) return;
          if (!loaded) {
            sceneDebugTelemetry.recordFurnitureFallback(
              glbUrl,
              getLastGltfLoadError(glbUrl) ?? 'Load returned null',
            );
            return;
          }
          holder.remove(built.group);
          disposeObject3D(built.group);
          holder.add(loaded.root);
          tagInteractive(loaded.root, entryId, slotMeta);
          sceneDebugTelemetry.recordFurnitureOk();
        });
      } else {
        sceneDebugTelemetry.recordFurnitureFallback();
      }
      interactiveMap.set(entryId, {
        id: entryId,
        kind: 'slot',
        label: slot.label,
        group: holder,
        baseScale: holder.scale.clone(),
        tile: slot.tile,
        interactionTile: slot.interactionTile,
        slot,
        bounceTimer: 0,
        wobbleTimer: 0,
      });

      // Build Decor Mode highlight pad for every customizable slot
      if (slot.slotId !== 'clutter_desk' && slot.slotId !== 'wardrobe') {
        const padGroup = new THREE.Group();
        const ringMat = new THREE.MeshBasicMaterial({
          color: TOON_PALETTE.blue,
          side: THREE.DoubleSide,
        });
        const fillMat = new THREE.MeshBasicMaterial({
          color: TOON_PALETTE.blue,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.2,
        });
        const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.78, 28), ringMat);
        ringMesh.userData = { interactiveId: entryId, slotId: slot.slotId, skipOutline: true };
        const fillMesh = new THREE.Mesh(new THREE.CircleGeometry(0.58, 28), fillMat);
        fillMesh.userData = { interactiveId: entryId, slotId: slot.slotId, skipOutline: true };

        padGroup.add(ringMesh);
        padGroup.add(fillMesh);
        if (slot.slotId === 'wall_decor') {
          padGroup.position.set(worldPos.x, 1.55, -3.76);
        } else {
          padGroup.rotation.x = -Math.PI / 2;
          padGroup.position.set(worldPos.x, 0.045, worldPos.z);
        }
        padGroup.visible = decorModeRef.current;
        scene.add(padGroup);
        decorPads.set(slot.slotId, { group: padGroup, ringMat, fillMat });
      }
    }

    // Room Doors (including Living Room Front Door -> Outdoor Trip)
    for (const door of roomConfig.doors) {
      const doorMesh = buildRoomDoorMesh(door);
      const worldPos = tileToWorld(door.tile, roomConfig.gridSize);
      const holder = new THREE.Group();
      holder.position.set(worldPos.x, 0, worldPos.z);
      if (door.tile.col === 7) {
        holder.rotation.y = -Math.PI / 2;
        holder.position.x = 3.85;
      } else if (door.tile.col === 0) {
        holder.rotation.y = Math.PI / 2;
        holder.position.x = -3.85;
      } else if (door.tile.row === 0) {
        holder.position.z = -3.85;
      } else if (door.tile.row === 7) {
        holder.rotation.y = Math.PI;
        holder.position.z = 3.85;
      }
      holder.add(doorMesh);
      scene.add(holder);

      const entryId = `door:${door.doorId}`;
      tagInteractive(holder, entryId, {
        doorTarget: door.opensOutdoorTrip ? 'outdoor_trip' : (door.targetRoomId ?? door.doorId),
      });
      interactiveMap.set(entryId, {
        id: entryId,
        kind: 'door',
        label: door.label,
        group: holder,
        baseScale: holder.scale.clone(),
        tile: door.tile,
        interactionTile: door.interactionTile,
        door,
        bounceTimer: 0,
        wobbleTimer: 0,
      });
    }

    // Playful Wall Trophy / Silver Play Button (clickable -> wobble & sparkle!)
    const trophyPlaque = buildWallTrophyPlaque(atmosphere.trophies);
    const trophyHolder = new THREE.Group();
    trophyHolder.position.set(2.15, 1.85, -3.82);
    trophyHolder.add(trophyPlaque);
    scene.add(trophyHolder);
    const trophyLabel =
      atmosphere.trophies[atmosphere.trophies.length - 1]?.label ??
      'Bảng Thành Tích Creator (Nút Bạc tương lai)';
    tagInteractive(trophyHolder, 'toy:trophy', { slotId: 'toy:trophy' });
    interactiveMap.set('toy:trophy', {
      id: 'toy:trophy',
      kind: 'trophy',
      label: trophyLabel,
      group: trophyHolder,
      baseScale: trophyHolder.scale.clone(),
      tile: { row: 0, col: 6 },
      interactionTile: { row: 1, col: 6 },
      bounceTimer: 0,
      wobbleTimer: 0,
    });

    // Playful Corner Decorative Lamp (clickable -> toggle warm light ON/OFF!)
    const cornerLampBuilt = buildNormalizedSlotProp({
      fallbackPreset: 'floor_lamp',
      overrideSize: { width: 0.62, height: 1.55, depth: 0.62 },
    });
    const lampHolder = new THREE.Group();
    lampHolder.position.set(-3.2, 0, -3.2);
    lampHolder.add(cornerLampBuilt.group);
    scene.add(lampHolder);
    if (cornerLampBuilt.lampBulbMat) {
      lampBulbMatsRef.current.push(cornerLampBuilt.lampBulbMat);
    }
    tagInteractive(lampHolder, 'toy:lamp', { slotId: 'toy:lamp' });
    interactiveMap.set('toy:lamp', {
      id: 'toy:lamp',
      kind: 'lamp',
      label: 'Đèn Góc Trang Trí',
      group: lampHolder,
      baseScale: lampHolder.scale.clone(),
      tile: { row: 0, col: 0 },
      interactionTile: { row: 1, col: 1 },
      bounceTimer: 0,
      wobbleTimer: 0,
    });

    interactiveMapRef.current = interactiveMap;

    // Stylized 3D Character placed at spawnTile (instant procedural fallback + async Kenney GLTF with AnimationMixer)
    const charRig = buildStylizedCharacter(activeLook);
    const spawnPos = tileToWorld(roomConfig.spawnTile, roomConfig.gridSize);
    charRig.root.position.set(spawnPos.x, 0, spawnPos.z);
    scene.add(charRig.root);
    characterRigRef.current = charRig;

    let gltfCharAnim: CharacterAnimationController | null = null;
    const charGltfUrl = getCharacterGlbUrlForOutfit(activeLook.outfitId);
    sceneDebugTelemetry.setCharacter({ mode: 'LOADING', url: charGltfUrl });
    void loadNormalizedGLTF(charGltfUrl, CHARACTER_GLTF_TARGET_SIZE, {
      style: { outlineMode: 'none' },
    }).then((loaded) => {
      if (isDisposed) return;
      if (!loaded) {
        sceneDebugTelemetry.setCharacter({
          mode: 'FALLBACK',
          url: charGltfUrl,
          error: getLastGltfLoadError(charGltfUrl) ?? 'GLTF load returned null',
        });
        return;
      }
      // Completely remove & dispose old procedural character children so zero overlap remains
      while (charRig.root.children.length > 0) {
        const oldChild = charRig.root.children[0]!;
        charRig.root.remove(oldChild);
        disposeObject3D(oldChild);
      }
      const charShadow = createContactShadowMesh(0.82, 0.82, 0.72);
      if (charShadow) charRig.root.add(charShadow);
      attachHeadAccessoryToGLTF(loaded.root, activeLook.accessoryId);
      charRig.root.add(loaded.root);
      if (loaded.animations.length > 0) {
        gltfCharAnim = createCharacterAnimationController(loaded.root, loaded.animations);
      }
      sceneDebugTelemetry.setCharacter({ mode: 'GLTF', url: charGltfUrl });
    });

    charStateRef.current = {
      tile: roomConfig.spawnTile,
      waypoints: [],
      animMode: 'idle',
      idleSeconds: 0,
      idleBehaviorUntil: 0,
      workUntil: 0,
      workTargetKind: null,
      faceTarget: null,
      onArrival: null,
    };

    // Raycaster & gentle orbit tilt on drag
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;
    let isDraggingCamera = false;
    let cameraOrbitAngle = Math.PI * 0.25; // centered 3/4 view

    const isObjectTreeVisible = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };

    const resolveInteractiveFromParentChain = (
      obj: THREE.Object3D,
    ): { readonly entryId: string; readonly tagLabel: string } | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur.userData?.isInkOutline) return null;
        const interactiveId = cur.userData?.interactiveId as string | undefined;
        const slotId = cur.userData?.slotId as string | undefined;
        const clutterId = cur.userData?.clutterId as string | undefined;
        const doorTarget = cur.userData?.doorTarget as string | undefined;

        if (interactiveId) {
          const detail = clutterId
            ? `clutterId=${clutterId}`
            : doorTarget
              ? `doorTarget=${doorTarget}`
              : slotId
                ? `slotId=${slotId}`
                : interactiveId;
          return { entryId: interactiveId, tagLabel: detail };
        }
        if (clutterId) {
          return { entryId: `slot:${clutterId}`, tagLabel: `clutterId=${clutterId}` };
        }
        if (slotId) {
          return {
            entryId: slotId.includes(':') ? slotId : `slot:${slotId}`,
            tagLabel: `slotId=${slotId}`,
          };
        }
        cur = cur.parent;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      isDraggingCamera = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 14) {
        isDraggingCamera = true;
        cameraOrbitAngle = Math.max(
          Math.PI * 0.14,
          Math.min(Math.PI * 0.36, cameraOrbitAngle - dx * 0.004),
        );
        pointerDownPos = { x: e.clientX, y: e.clientY };
      }
    };

    const onPointerCancel = () => {
      pointerDownPos = null;
      isDraggingCamera = false;
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasDrag = isDraggingCamera;
      pointerDownPos = null;
      isDraggingCamera = false;
      if (wasDrag) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // Raycast strictly against interactive furniture/door/toy groups (+ visible decor pads)
      const targets: THREE.Object3D[] = [];
      for (const entry of interactiveMap.values()) {
        targets.push(entry.group);
      }
      if (decorModeRef.current) {
        for (const pad of decorPads.values()) {
          if (pad.group.visible) targets.push(pad.group);
        }
      }

      const hits = raycaster.intersectObjects(targets, true);
      let resolved: { readonly entryId: string; readonly tagLabel: string; readonly meshName: string } | null =
        null;
      for (const hit of hits) {
        if (!isObjectTreeVisible(hit.object)) continue;
        if (hit.object.userData?.isInkOutline) continue;
        const found = resolveInteractiveFromParentChain(hit.object);
        if (found) {
          resolved = {
            ...found,
            meshName: hit.object.name || hit.object.type,
          };
          break;
        }
      }

      const targetHtmlDesc = describeHtmlTarget(e.target);

      if (!resolved) {
        sceneDebugTelemetry.recordTap(targetHtmlDesc, 'MISS (không trúng đồ vật)');
        // Clicked outside interactive objects -> cancel popup and stay put
        setSelectedPopup(null);
        selectionRing.visible = false;
        return;
      }

      sceneDebugTelemetry.recordTap(
        targetHtmlDesc,
        `HIT mesh="${resolved.meshName}" (${resolved.tagLabel})`,
      );

      const entry = interactiveMap.get(resolved.entryId);
      if (!entry) return;

      // In Room Decor Mode, clicking a customizable slot (or its pad) selects it immediately
      if (decorModeRef.current) {
        if (
          entry.kind === 'slot' &&
          entry.slot &&
          entry.slot.slotId !== 'clutter_desk' &&
          entry.slot.slotId !== 'wardrobe'
        ) {
          entry.bounceTimer = 0.42;
          onSelectDecorSlotRef.current?.(entry.slot.slotId);
        }
        return;
      }

      // Squash & stretch bounce feedback immediately on tap!
      entry.bounceTimer = 0.42;

      if (entry.kind === 'trophy') {
        entry.wobbleTimer = 0.9;
        setSelectedPopup(null);
        selectionRing.visible = false;
        const scr = projectWorldToContainer(
          new THREE.Vector3(entry.group.position.x, entry.group.position.y + 0.35, entry.group.position.z),
        );
        setAmbientFx({
          kind: 'sparkle',
          screenX: scr.x,
          screenY: scr.y,
          expiresAt: performance.now() + 1400,
        });
        spawnFloatingStat(`🏆 ${entry.label}`, '#A66E38', 0);
        return;
      }

      if (entry.kind === 'lamp') {
        setSelectedPopup(null);
        selectionRing.visible = false;
        setDecorativeLampOn((prev) => {
          const next = !prev;
          spawnFloatingStat(next ? '💡 Bật đèn ấm' : '🌙 Tắt đèn góc', '#A66E38', 0);
          return next;
        });
        return;
      }

      // Highlight selected furniture & show pop-up menu right beside it
      selectionRing.position.set(entry.group.position.x, 0.04, entry.group.position.z);
      selectionRing.visible = true;

      const worldAnchor = new THREE.Vector3(
        entry.group.position.x,
        entry.kind === 'door' ? 0.95 : 1.25,
        entry.group.position.z,
      );
      const scr = projectWorldToContainer(worldAnchor);
      const safePadX = Math.min(rect.width * 0.44, 155);
      const safePadY = Math.min(rect.height * 0.36, 118);
      const clampedX = Math.max(safePadX, Math.min(rect.width - safePadX, scr.x));
      const clampedY = Math.max(safePadY, Math.min(rect.height - safePadY, scr.y));

      setSelectedPopup({
        entryId: entry.id,
        kind: entry.kind,
        label: entry.label,
        screenX: clampedX,
        screenY: clampedY,
        slot: entry.slot,
        door: entry.door,
      });
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglFailed(true);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // ResizeObserver for crisp non-stretched mobile landscape & desktop adaptation
    const resizeObserver = new ResizeObserver(() => {
      const nextW = container.clientWidth;
      const nextH = container.clientHeight;
      if (nextW <= 0 || nextH <= 0) return;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_SCENE_DPR));
      renderer.setSize(nextW, nextH, false);
    });
    resizeObserver.observe(container);

    // Main Render & Animation Loop
    let rafId = 0;
    let lastTime = performance.now();
    let elapsedSec = 0;
    const headWorldVec = new THREE.Vector3();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsedSec += dt;

      // 1. Camera smooth 3/4 orbit
      const radius = 12.2;
      const targetCamX = Math.cos(cameraOrbitAngle) * radius;
      const targetCamZ = Math.sin(cameraOrbitAngle) * radius;
      camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 6);
      camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 6);
      camera.lookAt(0, 0.72, 0);

      // 2. Smooth 4-slot lighting + working object visual reactions
      const cState = charStateRef.current;
      const isWorkingNow = now < cState.workUntil;
      const lightingPreset = TIME_SLOT_SCENE_LIGHTING[timeSlotRef.current];

      stepSmoothSceneLighting(lightingRig, timeSlotRef.current, dt, {
        decorativeLampOn: decorativeLampRef.current,
        ringlightBoost: isWorkingNow && cState.workTargetKind === 'ringlight',
      });

      // PC Monitor flash when working at desk or glowing softly at night
      if (pcScreenMatRef.current) {
        const pcFlash =
          isWorkingNow && cState.workTargetKind === 'pc'
            ? 0.55 + Math.abs(Math.sin(elapsedSec * 12)) * 0.55
            : lightingPreset.pcScreenGlow;
        pcScreenMatRef.current.emissiveIntensity = pcFlash;
      }

      // Ringlight glow when filming or at night
      if (ringlightMatRef.current) {
        const ringGlow =
          isWorkingNow && cState.workTargetKind === 'ringlight'
            ? 1.15
            : lightingPreset.ringlightGlow;
        ringlightMatRef.current.emissiveIntensity = ringGlow;
      }

      // Desk/Corner lamps emissive bulb
      const lampOn = lightingPreset.indoorLampsOn || decorativeLampRef.current;
      for (const lMat of lampBulbMatsRef.current) {
        lMat.emissiveIntensity = lampOn ? 0.95 : 0.1;
      }

      // 3. Interactive Object Squash & Stretch + Trophy Wobble
      for (const entry of interactiveMap.values()) {
        if (entry.bounceTimer > 0) {
          entry.bounceTimer = Math.max(0, entry.bounceTimer - dt);
          const t = 1 - entry.bounceTimer / 0.42;
          const wave = Math.sin(t * Math.PI * 2) * (1 - t) * 0.22;
          entry.group.scale.set(
            entry.baseScale.x * (1 - wave * 0.5),
            entry.baseScale.y * (1 + wave),
            entry.baseScale.z * (1 - wave * 0.5),
          );
          if (entry.bounceTimer === 0) {
            entry.group.scale.copy(entry.baseScale);
          }
        }
        if (entry.wobbleTimer > 0) {
          entry.wobbleTimer = Math.max(0, entry.wobbleTimer - dt);
          entry.group.rotation.z =
            Math.sin(entry.wobbleTimer * 28) * 0.16 * (entry.wobbleTimer / 0.9);
          if (entry.wobbleTimer === 0) {
            entry.group.rotation.z = 0;
          }
        }
      }

      // Pulse selection ring gently
      if (selectionRing.visible) {
        const s = 1 + Math.sin(elapsedSec * 5) * 0.08;
        selectionRing.scale.set(s, s, 1);
      }

      // Highlight customizable room slots when Decor Mode is active
      const isDecorActive = decorModeRef.current;
      const selectedDecorSlot = selectedDecorSlotIdRef.current;
      for (const [slotId, pad] of decorPads.entries()) {
        pad.group.visible = isDecorActive;
        if (isDecorActive) {
          const isSelected = slotId === selectedDecorSlot;
          const targetHex = isSelected ? TOON_PALETTE.green : TOON_PALETTE.blue;
          pad.ringMat.color.set(targetHex);
          pad.fillMat.color.set(targetHex);
          pad.fillMat.opacity = isSelected ? 0.3 : 0.16;
          const padScale = isSelected ? 1.04 + Math.sin(elapsedSec * 6) * 0.09 : 0.96;
          pad.group.scale.set(padScale, padScale, 1);
        }
      }

      // 4. Character A* Walking (buttery lerpAngle + constant speed) & >6s Idle Autonomy
      if (cState.waypoints.length > 0) {
        cState.idleSeconds = 0;
        const nextTile = cState.waypoints[0]!;
        const targetW = tileToWorld(nextTile, roomConfigRef.current.gridSize);
        const dx = targetW.x - charRig.root.position.x;
        const dz = targetW.z - charRig.root.position.z;
        const dist = Math.hypot(dx, dz);
        const speed = 3.2;

        if (dist < 0.06) {
          charRig.root.position.x = targetW.x;
          charRig.root.position.z = targetW.z;
          cState.tile = nextTile;
          cState.waypoints.shift();

          if (cState.waypoints.length === 0) {
            if (cState.faceTarget) {
              const fdx = cState.faceTarget.x - charRig.root.position.x;
              const fdz = cState.faceTarget.z - charRig.root.position.z;
              charRig.root.rotation.y = Math.atan2(fdx, fdz);
              cState.faceTarget = null;
            }
            if (cState.onArrival) {
              const cb = cState.onArrival;
              cState.onArrival = null;
              cb();
            } else {
              cState.animMode = 'idle';
            }
          }
        } else {
          const step = Math.min(dist, speed * dt);
          charRig.root.position.x += (dx / dist) * step;
          charRig.root.position.z += (dz / dist) * step;
          const desiredYaw = Math.atan2(dx, dz);
          charRig.root.rotation.y = lerpAngle(charRig.root.rotation.y, desiredYaw, dt * 12);
          cState.animMode = 'walk';
        }
      } else if (isWorkingNow) {
        cState.idleSeconds = 0;
      } else {
        // Finished work -> return to idle
        if (cState.animMode.startsWith('work_')) {
          cState.animMode = 'idle';
          cState.workTargetKind = null;
        }

        // Autonomous idle behavior after > 6 seconds idle
        cState.idleSeconds += dt;
        if (now > cState.idleBehaviorUntil && cState.idleSeconds >= 6.0) {
          cState.idleSeconds = 0;
          const v = vitalsRef.current;
          const staminaVal = v.stamina ?? v.energy;
          const roll = Math.random();

          if (v.stress >= 60 || staminaVal <= 30) {
            cState.animMode = roll < 0.55 ? 'idle_yawn' : 'idle_stretch';
            cState.idleBehaviorUntil = now + 3400;
            showBubble(
              cState.animMode === 'idle_yawn' ? '🥱' : '💧',
              cState.animMode === 'idle_yawn' ? 'Buồn ngủ quá...' : 'Mỏi vai quá!',
              '#FDF1ED',
              2800,
            );
          } else if (roll < 0.36) {
            // Gentle stroll to a random walkable tile
            const tiles = getWalkableTiles(roomConfigRef.current);
            const randomTile = tiles[Math.floor(Math.random() * tiles.length)];
            if (randomTile) {
              const curTile = worldToTile(
                charRig.root.position.x,
                charRig.root.position.z,
                roomConfigRef.current.gridSize,
              );
              cState.waypoints = [...findPathAStar(roomConfigRef.current, curTile, randomTile)];
            }
            cState.idleBehaviorUntil = now + 4500;
          } else if (roll < 0.72) {
            cState.animMode = 'idle_phone';
            cState.idleBehaviorUntil = now + 3600;
            showBubble('📱', 'Check comment...', '#EAF3FC', 2500);
          } else {
            cState.animMode = 'idle_stretch';
            cState.idleBehaviorUntil = now + 3000;
            showBubble('🎵', 'Vươn vai nào!', '#EDF9EE', 2400);
          }
        } else if (
          now > cState.idleBehaviorUntil &&
          (cState.animMode === 'idle_phone' ||
            cState.animMode === 'idle_stretch' ||
            cState.animMode === 'idle_yawn')
        ) {
          cState.animMode = 'idle';
        }
      }

      if (gltfCharAnim) {
        const nextAnimState =
          cState.animMode === 'walk'
            ? 'walk'
            : cState.animMode === 'work_desk' || cState.animMode === 'work_chill'
              ? 'sit'
              : 'idle';
        gltfCharAnim.setState(nextAnimState);
        gltfCharAnim.update(dt);
      } else {
        updateCharacterAnimation(charRig, cState.animMode, elapsedSec);
      }

      // Directly update comic bubble DOM coordinates in rAF (ZERO React setState calls!)
      const bubbleEl = bubbleDomRef.current;
      if (bubbleEl) {
        headWorldVec.set(charRig.root.position.x, 1.85, charRig.root.position.z);
        const headScreen = projectWorldToContainer(headWorldVec);
        bubbleEl.style.left = `${headScreen.x}px`;
        bubbleEl.style.top = `${Math.max(46, headScreen.y - 36)}px`;
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      isDisposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      gltfCharAnim?.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      renderer.domElement.remove();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if already lost
      }
      cameraRef.current = null;
      characterRigRef.current = null;
      selectionRingRef.current = null;
      pcScreenMatRef.current = null;
      ringlightMatRef.current = null;
      lampBulbMatsRef.current = [];
      interactiveMapRef.current.clear();
    };
  }, [
    atmosphere.canTidyClutter,
    currentRoomId,
    layoutKey,
    lookKey,
    projectWorldToContainer,
    roomConfig,
    roomLayout,
    showBubble,
    spawnFloatingStat,
    trophyKey,
  ]);

  // Execute a chosen popup action: check lock -> A* walk -> working object reaction + bubble -> dispatch/open modal
  const handleSelectPopupAction = (action: RoomPopupAction) => {
    const popup = selectedPopup;
    if (!popup) return;

    const lockReason = getPopupActionLockReason(runState, action, atmosphere);
    if (lockReason) {
      showBubble('🔒', lockReason, '#FFF1EE', 2800);
      onBlockedAction?.(lockReason);
      return;
    }

    const entry = interactiveMapRef.current.get(popup.entryId);
    setSelectedPopup(null);
    if (selectionRingRef.current) selectionRingRef.current.visible = false;

    const rig = characterRigRef.current;
    if (!entry || !rig) {
      onRoomAction(action, popup.label);
      return;
    }

    const startTile = worldToTile(
      rig.root.position.x,
      rig.root.position.z,
      roomConfig.gridSize,
    );
    const path = findPathAStar(roomConfig, startTile, entry.interactionTile);
    const targetWorld = tileToWorld(entry.tile, roomConfig.gridSize);

    const triggerArrival = () => {
      const workMode = getWorkAnimForAction(action);
      charStateRef.current.animMode = workMode;
      charStateRef.current.workUntil = performance.now() + 2400;

      // Furniture-specific working visual feedback
      if (entry.slot?.slotId === 'desk') {
        charStateRef.current.workTargetKind = 'pc';
      } else if (entry.slot?.slotId === 'tripod') {
        charStateRef.current.workTargetKind = 'ringlight';
      } else if (entry.slot?.slotId === 'bed') {
        charStateRef.current.workTargetKind = 'bed';
        const scr = projectWorldToContainer(
          new THREE.Vector3(entry.group.position.x, 1.0, entry.group.position.z),
        );
        setAmbientFx({ kind: 'zzz', screenX: scr.x, screenY: scr.y, expiresAt: performance.now() + 2600 });
      } else if (entry.slot?.slotId === 'fridge') {
        charStateRef.current.workTargetKind = 'fridge';
        const scr = projectWorldToContainer(
          new THREE.Vector3(entry.group.position.x, 1.15, entry.group.position.z),
        );
        setAmbientFx({ kind: 'mist', screenX: scr.x, screenY: scr.y, expiresAt: performance.now() + 2200 });
      } else if (entry.slot?.slotId === 'clutter_desk') {
        const scr = projectWorldToContainer(
          new THREE.Vector3(entry.group.position.x, 0.55, entry.group.position.z),
        );
        setAmbientFx({ kind: 'sparkle', screenX: scr.x, screenY: scr.y, expiresAt: performance.now() + 1600 });
      } else {
        charStateRef.current.workTargetKind = null;
      }

      const bubble = getComicBubbleForAction(action);
      showBubble(bubble.emoji, bubble.text, bubble.bg, 2500);
      onRoomAction(action, popup.label);
    };

    charStateRef.current.faceTarget = targetWorld;
    if (path.length === 0) {
      triggerArrival();
    } else {
      charStateRef.current.waypoints = [...path];
      charStateRef.current.onArrival = triggerArrival;
    }
  };

  // Execute Door walk (switch interior room OR Front Door -> Outdoor Trip)
  const handleSelectDoorAction = (door: RoomDoorDefinition) => {
    const doorLock = getDoorLockReason(runState, door);
    if (doorLock) {
      showBubble('🔒', doorLock, '#FFF1EE', 2800);
      onBlockedAction?.(doorLock);
      return;
    }

    const popup = selectedPopup;
    const entry = popup ? interactiveMapRef.current.get(popup.entryId) : undefined;
    setSelectedPopup(null);
    if (selectionRingRef.current) selectionRingRef.current.visible = false;

    const executeDoor = () => {
      if (door.opensOutdoorTrip || door.targetRoomId === null) {
        showBubble('🌄', 'Đi Ngoại Cảnh!', '#EDF9EE', 2200);
        onOpenOutdoorTrip();
      } else {
        onSwitchRoom(door.targetRoomId);
      }
    };

    const rig = characterRigRef.current;
    if (!entry || !rig) {
      executeDoor();
      return;
    }

    const startTile = worldToTile(
      rig.root.position.x,
      rig.root.position.z,
      roomConfig.gridSize,
    );
    const path = findPathAStar(roomConfig, startTile, entry.interactionTile);
    if (path.length === 0) {
      executeDoor();
    } else {
      charStateRef.current.faceTarget = tileToWorld(entry.tile, roomConfig.gridSize);
      charStateRef.current.waypoints = [...path];
      charStateRef.current.onArrival = executeDoor;
    }
  };

  if (webglFailed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#FAF3E8] p-6 text-center">
        <div className="sims-panel max-w-sm p-4">
          <p className="text-sm font-extrabold text-[#1A2B3C]">
            Thiết bị chưa hỗ trợ WebGL 3D
          </p>
          <p className="mt-1 text-xs text-[#5A6E82]">
            Hãy gạt công tắc <strong>2D | 3D</strong> ở góc trên để chuyển sang bản đồ 2D Dollhouse!
          </p>
        </div>
      </div>
    );
  }

  const nowMs = performance.now();
  const activeBubble = comicBubble && comicBubble.expiresAt > nowMs ? comicBubble : null;
  const activeAmbientFx = ambientFx && ambientFx.expiresAt > nowMs ? ambientFx : null;
  const initialBubblePos = characterRigRef.current
    ? projectWorldToContainer(
        new THREE.Vector3(
          characterRigRef.current.root.position.x,
          1.85,
          characterRigRef.current.root.position.z,
        ),
      )
    : { x: 240, y: 140 };
  const selectedDoorLockReason = selectedPopup?.door
    ? getDoorLockReason(runState, selectedPopup.door)
    : null;

  return (
    <div className="relative h-full w-full overflow-hidden select-none bg-[#FAF3E8]">
      {/* WebGL Canvas Container */}
      <div
        ref={containerRef}
        id="room-3d-canvas-host"
        className="h-full w-full cursor-pointer touch-none"
      />

      {/* Ambient Working Particle Overlays (Bed Zzz / Fridge Cold Mist / Trophy Sparkles) */}
      {activeAmbientFx && (
        <div
          className="pointer-events-none absolute z-10"
          style={{ left: activeAmbientFx.screenX, top: activeAmbientFx.screenY }}
        >
          {activeAmbientFx.kind === 'zzz' && (
            <div className="animate-zzz-drift rounded-full border border-[#B9D6F2] bg-white/90 px-2 py-0.5 text-xs font-extrabold text-[#1D72C8] shadow-xs">
              Zzz 💤
            </div>
          )}
          {activeAmbientFx.kind === 'mist' && (
            <div className="animate-float-stat rounded-full border border-[#B4D8E3] bg-[#ECF6F9]/95 px-2.5 py-0.5 text-[11px] font-extrabold text-[#2F7D95] shadow-xs">
              ❄️ Khói lạnh mát rượi
            </div>
          )}
          {activeAmbientFx.kind === 'sparkle' && (
            <div className="animate-float-stat rounded-full border border-[#E2BA91] bg-[#FFF8EB]/95 px-2.5 py-0.5 text-xs font-extrabold text-[#A66E38] shadow-xs">
              ✦ ★ ✨
            </div>
          )}
        </div>
      )}

      {/* Comic Expression Bubble above Character's Head (positioned directly in rAF via bubbleDomRef) */}
      {activeBubble && (
        <div
          ref={bubbleDomRef}
          className="animate-bubble-pop pointer-events-none absolute z-10 -translate-x-1/2"
          style={{
            left: initialBubblePos.x,
            top: Math.max(46, initialBubblePos.y - 36),
          }}
        >
          <div
            className="flex items-center gap-1 whitespace-nowrap rounded-2xl border-2 border-[#2E1E16] px-2.5 py-1 text-[11px] font-extrabold text-[#1A2B3C] shadow-sm"
            style={{ backgroundColor: activeBubble.bg }}
          >
            <span>{activeBubble.emoji}</span>
            <span>{activeBubble.text}</span>
          </div>
        </div>
      )}

      {/* Floating Stat Numbers (+25 No, -$12, -10 Stress, ...) */}
      {floatingStats.map((item) => (
        <div
          key={item.id}
          className="animate-float-stat pointer-events-none absolute z-20 whitespace-nowrap rounded-full border-2 border-[#2E1E16] bg-white px-2.5 py-0.5 text-xs font-extrabold shadow-sm"
          style={{
            left: item.x + (item.offsetIdx % 2 === 0 ? -12 : 14),
            top: Math.max(54, item.y - 16 - item.offsetIdx * 22),
            color: item.color,
          }}
        >
          {item.text}
        </div>
      ))}

      {/* Contextual Pop-up Action Menu Right Beside Selected 3D Furniture / Door */}
      {selectedPopup && (
        <div
          className="animate-bubble-pop absolute z-40 w-[228px] -translate-x-1/2 -translate-y-1/2"
          style={{ left: selectedPopup.screenX, top: selectedPopup.screenY }}
        >
          <div className="rounded-2xl border-2 border-[#2E1E16] bg-[#FFFFFF] p-2.5 shadow-lg">
            <div className="mb-1.5 flex items-center justify-between gap-1 border-b border-[#E6EEF6] pb-1">
              <span className="truncate text-[11px] font-extrabold text-[#1A2B3C]">
                {selectedPopup.label}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedPopup(null);
                  if (selectionRingRef.current) selectionRingRef.current.visible = false;
                }}
                className="rounded-md px-1 text-[10px] font-bold text-[#5A6E82] hover:bg-[#F4F7FA]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1.5">
              {selectedPopup.slot?.actions.map((act) => {
                const lockReason = getPopupActionLockReason(runState, act, atmosphere);
                const isLocked = Boolean(lockReason);
                return (
                  <button
                    key={act.id}
                    type="button"
                    id={`popup-3d-act-${act.id}`}
                    aria-disabled={isLocked}
                    onClick={() => handleSelectPopupAction(act)}
                    className={`w-full rounded-xl px-2.5 py-1.5 text-left text-[11px] font-extrabold transition ${
                      isLocked
                        ? 'border border-[#E5C5BC] bg-[#FDF1ED] text-[#8F3E28] opacity-90 hover:bg-[#FCE6DF]'
                        : act.actionType === 'START_FILMING_BATCH' ||
                            act.actionType === 'SLEEP_NEXT_DAY'
                          ? 'sims-btn-green'
                          : act.actionType === 'TIDY_ROOM'
                            ? 'sims-btn-warm'
                            : 'sims-btn-blue'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span>{act.label}</span>
                      {isLocked && <span className="shrink-0 text-[10px]">🔒</span>}
                    </div>
                    {lockReason && (
                      <p className="mt-0.5 text-[9.5px] font-bold leading-snug text-[#B03A1E]">
                        {lockReason}
                      </p>
                    )}
                  </button>
                );
              })}

              {selectedPopup.door && (
                <button
                  type="button"
                  id={`popup-3d-door-${selectedPopup.door.doorId}`}
                  aria-disabled={Boolean(selectedDoorLockReason)}
                  onClick={() => handleSelectDoorAction(selectedPopup.door!)}
                  className={`w-full rounded-xl px-2.5 py-2 text-left text-[11px] font-extrabold transition ${
                    selectedDoorLockReason
                      ? 'border border-[#E5C5BC] bg-[#FDF1ED] text-[#8F3E28] opacity-90 hover:bg-[#FCE6DF]'
                      : selectedPopup.door.opensOutdoorTrip
                        ? 'sims-btn-green'
                        : 'sims-btn-blue'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>
                      {selectedPopup.door.opensOutdoorTrip
                        ? '🌄 Mở màn Đi Quay Ngoại Cảnh ▶'
                        : `🚪 ${selectedPopup.door.label} ▶`}
                    </span>
                    {selectedDoorLockReason && <span className="shrink-0 text-[10px]">🔒</span>}
                  </div>
                  {selectedDoorLockReason && (
                    <p className="mt-0.5 text-[9.5px] font-bold leading-snug text-[#B03A1E]">
                      {selectedDoorLockReason}
                    </p>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Bottom-Center Room Caption & Tip Pill (desktop xl+ only so 844x390 stays uncluttered) */}
      <div className="pointer-events-none absolute bottom-2 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-[#D8E2EE] bg-white/90 px-3 py-1 text-[10px] font-bold text-[#485C70] shadow-xs backdrop-blur-xs xl:inline-flex">
        <span className="font-extrabold text-[#1A2B3C]">{roomConfig.name}</span>
        <span>·</span>
        <span>{atmosphere.lighting.label}</span>
        <span>·</span>
        <span className="text-[#2F7D95]">Chạm đồ vật để tương tác · Kéo nhẹ để xoay góc</span>
      </div>
    </div>
  );
}
