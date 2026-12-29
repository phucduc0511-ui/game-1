import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { TargetSlotSize } from './assetManifest';
import { normalizeModelToSlot } from './modelNormalizer';
import { applyArtStyleA, createToonMaterial, TOON_PALETTE, type ArtStyleAOptions } from './toonStyle';

/**
 * Normalized bounding box for Kenney Mini Characters: wide enough on X/Z so T-pose arms
 * do not clamp height, scaling the character cleanly to ~1.48 units tall.
 */
export const CHARACTER_GLTF_TARGET_SIZE: TargetSlotSize = {
  width: 1.7,
  height: 1.48,
  depth: 1.2,
};

interface CachedGLTF {
  readonly scene: THREE.Group;
  readonly animations: ReadonlyArray<THREE.AnimationClip>;
}

const loaderInstance = new GLTFLoader();
const gltfCache = new Map<string, Promise<CachedGLTF | null>>();
const gltfErrorCache = new Map<string, string>();

/** Returns the last load error message recorded for a GLTF/GLB URL (for ?debug=1 telemetry). */
export function getLastGltfLoadError(url: string): string | undefined {
  return gltfErrorCache.get(url);
}

/**
 * Loads and caches a GLB/GLTF model by URL. Never fetches the same URL twice.
 * Marks all geometries & diffuse textures as `sharedCached: true` so disposing one room/snapshot
 * never destroys GPU buffers shared by cloned instances.
 */
export function loadCachedGLTF(url: string): Promise<CachedGLTF | null> {
  const existing = gltfCache.get(url);
  if (existing) return existing;

  const pending = new Promise<CachedGLTF | null>((resolve) => {
    loaderInstance.load(
      url,
      (gltf: GLTF) => {
        gltfErrorCache.delete(url);
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            if (obj.geometry) {
              obj.geometry.userData = { ...obj.geometry.userData, sharedCached: true };
            }
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              const std = m as THREE.MeshStandardMaterial | undefined;
              if (std?.map) {
                std.map.colorSpace = THREE.SRGBColorSpace;
                std.map.flipY = false;
                std.map.needsUpdate = true;
              }
            }
          }
        });
        resolve({
          scene: gltf.scene,
          animations: gltf.animations ?? [],
        });
      },
      undefined,
      (err: unknown) => {
        const reason =
          err instanceof Error
            ? err.message
            : typeof err === 'object' && err !== null && 'target' in err
              ? 'Network/HTTP 404 load error'
              : String(err ?? 'Unknown GLTF error');
        gltfErrorCache.set(url, reason);
        resolve(null);
      },
    );
  });

  gltfCache.set(url, pending);
  return pending;
}

export interface LoadedNormalizedModel {
  readonly root: THREE.Group;
  readonly animations: ReadonlyArray<THREE.AnimationClip>;
}

/**
 * Clones a cached GLB/GLTF (skeleton-safe for animated characters), applies Direction A matte toon shading,
 * and normalizes it via `Box3` so it sits flush on `y = 0` inside `targetSize`.
 */
export async function loadNormalizedGLTF(
  url: string,
  targetSize: TargetSlotSize,
  options: {
    readonly tintColor?: string;
    readonly style?: ArtStyleAOptions;
    readonly rotateY?: number;
  } = {},
): Promise<LoadedNormalizedModel | null> {
  const cached = await loadCachedGLTF(url);
  if (!cached) return null;

  const cloned = SkeletonUtils.clone(cached.scene);
  if (options.rotateY) {
    cloned.rotation.y = options.rotateY;
  }

  const wrapper = new THREE.Group();
  wrapper.add(cloned);

  applyArtStyleA(wrapper, options.tintColor, options.style);
  normalizeModelToSlot(wrapper, targetSize);

  return {
    root: wrapper,
    animations: cached.animations,
  };
}

/** Finds a head bone inside a rigged GLTF character (for attaching glasses, cap, headset). */
export function findHeadBone(root: THREE.Object3D): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    const lower = obj.name.toLowerCase();
    if (lower === 'head' || lower.includes('head')) {
      found = obj;
    }
  });
  return found;
}

/** Builds a lightweight Direction A toon accessory (glasses/headset/cap) to attach to a GLTF Head bone. */
export function buildHeadAccessoryOverlay(accessoryId: string): THREE.Group | null {
  if (!accessoryId || accessoryId === 'acc_none') return null;
  const g = new THREE.Group();
  const frameMat = createToonMaterial(TOON_PALETTE.ink);
  if (accessoryId === 'acc_glasses_round') {
    const lensMat = createToonMaterial('#BFE4FF', { transparent: true, opacity: 0.45 });
    const left = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 16), frameMat);
    left.position.set(-0.075, 0.02, 0.16);
    const right = left.clone();
    right.position.x = 0.075;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.014), frameMat);
    bridge.position.set(0, 0.02, 0.16);
    const lensL = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), lensMat);
    lensL.position.set(-0.075, 0.02, 0.162);
    const lensR = lensL.clone();
    lensR.position.x = 0.075;
    g.add(left, right, bridge, lensL, lensR);
    return g;
  }
  if (accessoryId === 'acc_headset_streamer' || accessoryId === 'acc_legacy_earpiece') {
    const bandMat = createToonMaterial(
      accessoryId === 'acc_legacy_earpiece' ? TOON_PALETTE.wood : TOON_PALETTE.green,
    );
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.024, 8, 18, Math.PI), bandMat);
    band.position.set(0, 0.09, 0);
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 12), frameMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.185, 0.02, 0);
    const earR = earL.clone();
    earR.position.x = 0.185;
    g.add(band, earL, earR);
    return g;
  }
  if (accessoryId === 'acc_cap_outdoor') {
    const capMat = createToonMaterial(TOON_PALETTE.brick);
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat,
    );
    crown.position.set(0, 0.12, 0);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.18), capMat);
    brim.position.set(0, 0.13, 0.17);
    g.add(crown, brim);
    return g;
  }
  return null;
}

/** Attaches a head accessory overlay to the rigged Head bone (or top of character root if absent). */
export function attachHeadAccessoryToGLTF(root: THREE.Object3D, accessoryId: string): void {
  const headAcc = buildHeadAccessoryOverlay(accessoryId);
  if (!headAcc) return;
  const headBone = findHeadBone(root);
  if (headBone) {
    headBone.add(headAcc);
  } else {
    headAcc.position.set(0, 1.32, 0);
    root.add(headAcc);
  }
}

export type CharacterAnimState = 'idle' | 'walk' | 'sit';

export interface CharacterAnimationController {
  readonly setState: (next: CharacterAnimState) => void;
  readonly update: (dt: number) => void;
  readonly dispose: () => void;
}

function pickClip(
  clips: ReadonlyArray<THREE.AnimationClip>,
  patterns: ReadonlyArray<string>,
): THREE.AnimationClip | null {
  for (const pat of patterns) {
    const match = clips.find((c) => c.name.toLowerCase().includes(pat));
    if (match) return match;
  }
  return clips[0] ?? null;
}

/**
 * Wraps `THREE.AnimationMixer` for rigged Kenney Mini Characters, auto-detecting `idle`, `walk`, and `sit` clips
 * with smooth crossfading.
 */
export function createCharacterAnimationController(
  root: THREE.Object3D,
  animations: ReadonlyArray<THREE.AnimationClip>,
): CharacterAnimationController {
  const mixer = new THREE.AnimationMixer(root);
  const idleClip = pickClip(animations, ['idle', 'static', 'stand']);
  const walkClip = pickClip(animations, ['walk', 'sprint', 'run']);
  const sitClip = pickClip(animations, ['sit', 'idle']);

  const actions: Partial<Record<CharacterAnimState, THREE.AnimationAction>> = {};
  if (idleClip) actions.idle = mixer.clipAction(idleClip);
  if (walkClip) actions.walk = mixer.clipAction(walkClip);
  if (sitClip) actions.sit = mixer.clipAction(sitClip);

  let currentState: CharacterAnimState | null = null;

  const setState = (next: CharacterAnimState) => {
    if (currentState === next) return;
    const nextAction = actions[next] ?? actions.idle;
    const prevAction = currentState ? actions[currentState] : undefined;
    currentState = next;
    if (!nextAction) return;

    nextAction.reset();
    nextAction.setEffectiveTimeScale(next === 'walk' ? 1.25 : 1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, 0.18, true);
    }
  };

  setState('idle');

  return {
    setState,
    update(dt: number) {
      mixer.update(dt);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
}
