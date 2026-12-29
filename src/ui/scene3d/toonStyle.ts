import * as THREE from 'three';
import type { TimeSlot } from '@game-types/index';

/** Direction A Warm Stylized Comic Palette — flat matte, strictly zero neon/glossy plastic. */
export const TOON_PALETTE = {
  brick: '#C95B3C',
  brickDark: '#9C3F25',
  teal: '#2F7D95',
  tealDark: '#1F596B',
  wood: '#D89B62',
  woodDark: '#A66E38',
  cream: '#FAF3E8',
  creamShadow: '#EFE4D3',
  ink: '#2E1E16',
  green: '#46B94E',
  blue: '#1D72C8',
  slate: '#3F5164',
  warmBulb: '#FFE2A8',
  pcGlow: '#8AD0E3',
} as const;

/** Hard cap DPR <= 1.5 for crisp mobile performance without overheating. */
export const MAX_SCENE_DPR = 1.5;

let cachedGradientTexture: THREE.DataTexture | null = null;

/**
 * Builds (and caches) a 3-band flat cel-shading gradient DataTexture for `MeshToonMaterial`.
 * Uses `NearestFilter` and disables mipmaps so shadow transitions stay crisp and matte.
 */
export function getThreeBandToonGradient(): THREE.DataTexture {
  if (cachedGradientTexture) return cachedGradientTexture;

  // 3 flat tonal bands: warm shadow -> midtone -> lit surface
  const bands = new Uint8Array([
    148, 148, 148, 255,
    210, 210, 210, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(bands, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradientTexture = tex;
  return tex;
}

export interface ToonMaterialOptions {
  readonly emissive?: THREE.ColorRepresentation;
  readonly emissiveIntensity?: number;
  readonly side?: THREE.Side;
  readonly transparent?: boolean;
  readonly opacity?: number;
}

/** Creates a flat matte `MeshToonMaterial` bound to the 3-band cel gradient. */
export function createToonMaterial(
  color: THREE.ColorRepresentation,
  options: ToonMaterialOptions = {},
): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: getThreeBandToonGradient(),
    side: options.side ?? THREE.FrontSide,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
  });
  if (options.emissive !== undefined) {
    mat.emissive = new THREE.Color(options.emissive);
    mat.emissiveIntensity = options.emissiveIntensity ?? 0.5;
  }
  return mat;
}

/** Shared warm dark-brown `#2E1E16` inverted-hull ink material. */
export function createInkOutlineMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: TOON_PALETTE.ink,
    side: THREE.BackSide,
  });
}

/**
 * Returns true if a mesh is too flat or tiny for an inverted-hull outline (prevents dark blotches/smears).
 */
function shouldSkipHullOutline(mesh: THREE.Mesh): boolean {
  const geo = mesh.geometry;
  if (!geo) return true;
  if (
    geo.type === 'PlaneGeometry' ||
    geo.type === 'CircleGeometry' ||
    geo.type === 'RingGeometry'
  ) {
    return true;
  }
  if (!geo.boundingBox) {
    geo.computeBoundingBox();
  }
  const box = geo.boundingBox;
  if (!box) return false;
  const size = new THREE.Vector3();
  box.getSize(size);
  const minDim = Math.min(size.x, size.y, size.z);
  const maxDim = Math.max(size.x, size.y, size.z);
  // Skip very flat sheets or tiny detail knobs
  return minDim < 0.055 || maxDim < 0.08;
}

/**
 * Adds a crisp, ultra-thin inverted-hull `#2E1E16` comic ink outline child to a mesh.
 * Marks the outline child with `userData.isInkOutline = true` so raycasting skips it.
 */
export function addInkOutline(
  mesh: THREE.Mesh,
  thickness = 1.018,
  sharedInkMaterial?: THREE.MeshBasicMaterial,
): THREE.Mesh | null {
  if (shouldSkipHullOutline(mesh)) return null;
  const mat = sharedInkMaterial ?? createInkOutlineMaterial();
  const outline = new THREE.Mesh(mesh.geometry, mat);
  outline.scale.setScalar(thickness);
  outline.userData = { isInkOutline: true };
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

/** Applies thin inverted-hull ink outlines across all non-helper, non-flat meshes inside a group. */
export function addGroupInkOutlines(
  group: THREE.Object3D,
  thickness = 1.018,
): THREE.MeshBasicMaterial {
  const sharedInk = createInkOutlineMaterial();
  const targets: THREE.Mesh[] = [];
  group.traverse((child) => {
    if (
      child instanceof THREE.Mesh &&
      !child.userData?.isInkOutline &&
      !child.userData?.skipOutline
    ) {
      targets.push(child);
    }
  });
  for (const mesh of targets) {
    addInkOutline(mesh, thickness, sharedInk);
  }
  return sharedInk;
}

// ---------------------------------------------------------------------------
// 4-Slot Dynamic Lighting System (Morning / Noon / Afternoon / Night)
// ---------------------------------------------------------------------------

export interface SceneTimeSlotLighting {
  readonly timeSlot: TimeSlot;
  readonly backgroundColor: string;
  readonly windowColor: string;
  readonly sunPosition: readonly [number, number, number];
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly hemiSkyColor: string;
  readonly hemiGroundColor: string;
  readonly hemiIntensity: number;
  readonly indoorLampIntensity: number;
  readonly pcScreenGlow: number;
  readonly ringlightGlow: number;
  readonly indoorLampsOn: boolean;
}

export const TIME_SLOT_SCENE_LIGHTING: Readonly<Record<TimeSlot, SceneTimeSlotLighting>> = {
  morning: {
    timeSlot: 'morning',
    backgroundColor: '#FAF3E8',
    windowColor: '#DCEFFF',
    sunPosition: [-9.5, 8.2, 6.0],
    sunColor: '#FFEFC8',
    sunIntensity: 1.28,
    hemiSkyColor: '#FFF7E8',
    hemiGroundColor: '#D6B796',
    hemiIntensity: 0.76,
    indoorLampIntensity: 0,
    pcScreenGlow: 0.22,
    ringlightGlow: 0.12,
    indoorLampsOn: false,
  },
  noon: {
    timeSlot: 'noon',
    backgroundColor: '#FAF3E8',
    windowColor: '#BEE4FF',
    sunPosition: [2.2, 13.5, 4.2],
    sunColor: '#FFFDF6',
    sunIntensity: 1.42,
    hemiSkyColor: '#FFFFFF',
    hemiGroundColor: '#DEC4A7',
    hemiIntensity: 0.88,
    indoorLampIntensity: 0,
    pcScreenGlow: 0.18,
    ringlightGlow: 0.1,
    indoorLampsOn: false,
  },
  afternoon: {
    timeSlot: 'afternoon',
    backgroundColor: '#F6E8D6',
    windowColor: '#FBC99A',
    sunPosition: [10.0, 5.8, 6.5],
    sunColor: '#FFA45B',
    sunIntensity: 1.22,
    hemiSkyColor: '#FFE0BD',
    hemiGroundColor: '#A87049',
    hemiIntensity: 0.7,
    indoorLampIntensity: 0.45,
    pcScreenGlow: 0.35,
    ringlightGlow: 0.28,
    indoorLampsOn: false,
  },
  night: {
    timeSlot: 'night',
    backgroundColor: '#232D3F',
    windowColor: '#162442',
    sunPosition: [-6.0, 10.0, -5.0],
    sunColor: '#8AA4D6',
    sunIntensity: 0.26,
    hemiSkyColor: '#3E5278',
    hemiGroundColor: '#2A231E',
    hemiIntensity: 0.42,
    indoorLampIntensity: 2.35,
    pcScreenGlow: 0.85,
    ringlightGlow: 0.9,
    indoorLampsOn: true,
  },
};

export interface LightingRigRefs {
  readonly scene: THREE.Scene;
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly deskLampLight: THREE.PointLight;
  readonly ringPointLight: THREE.PointLight;
  readonly windowGlassMat: THREE.MeshBasicMaterial | null;
}

const tmpColor = new THREE.Color();
const tmpVec = new THREE.Vector3();

/**
 * Smoothly interpolates scene sky, directional sun angle/color, hemisphere ambient,
 * and indoor night lamps (`desk lamp`, `ringlight`, `decorative lamp`) each frame.
 */
export function stepSmoothSceneLighting(
  rig: LightingRigRefs,
  targetSlot: TimeSlot,
  dt: number,
  options: {
    readonly decorativeLampOn: boolean;
    readonly ringlightBoost: boolean;
    readonly instant?: boolean;
  },
): void {
  const preset = TIME_SLOT_SCENE_LIGHTING[targetSlot];
  const alpha = options.instant ? 1 : Math.min(1, dt * 3.8);

  if (rig.scene.background instanceof THREE.Color) {
    tmpColor.set(preset.backgroundColor);
    rig.scene.background.lerp(tmpColor, alpha);
  } else {
    rig.scene.background = new THREE.Color(preset.backgroundColor);
  }

  tmpVec.set(preset.sunPosition[0], preset.sunPosition[1], preset.sunPosition[2]);
  rig.sunLight.position.lerp(tmpVec, alpha);
  tmpColor.set(preset.sunColor);
  rig.sunLight.color.lerp(tmpColor, alpha);
  rig.sunLight.intensity += (preset.sunIntensity - rig.sunLight.intensity) * alpha;

  tmpColor.set(preset.hemiSkyColor);
  rig.hemiLight.color.lerp(tmpColor, alpha);
  tmpColor.set(preset.hemiGroundColor);
  rig.hemiLight.groundColor.lerp(tmpColor, alpha);
  rig.hemiLight.intensity += (preset.hemiIntensity - rig.hemiLight.intensity) * alpha;

  const targetLamp =
    preset.indoorLampIntensity + (options.decorativeLampOn ? 1.5 : 0);
  rig.deskLampLight.intensity += (targetLamp - rig.deskLampLight.intensity) * alpha;

  const targetRing =
    (preset.indoorLampsOn ? 1.6 : 0) + (options.ringlightBoost ? 2.2 : 0);
  rig.ringPointLight.intensity += (targetRing - rig.ringPointLight.intensity) * alpha;

  if (rig.windowGlassMat) {
    tmpColor.set(preset.windowColor);
    rig.windowGlassMat.color.lerp(tmpColor, alpha);
  }
}

let sharedEdgeInkMaterial: THREE.LineBasicMaterial | null = null;

function getSharedEdgeInkMaterial(): THREE.LineBasicMaterial {
  if (!sharedEdgeInkMaterial) {
    sharedEdgeInkMaterial = new THREE.LineBasicMaterial({
      color: TOON_PALETTE.ink,
      transparent: true,
      opacity: 0.72,
    });
    sharedEdgeInkMaterial.userData = { sharedCached: true };
  }
  return sharedEdgeInkMaterial;
}

export interface ArtStyleAOptions {
  /** 'edges' (lightweight comic ink lines, default for GLB furniture), 'hull', or 'none' */
  readonly outlineMode?: 'edges' | 'hull' | 'none';
  /** 0..1 blend ratio toward tintColor (default 0.42 so diffuse maps stay readable) */
  readonly tintStrength?: number;
}

/**
 * Converts any imported GLB/GLTF or procedural Object3D into Direction A Warm Stylized Matte Comic style:
 * - Replaces glossy PBR materials with flat 3-band `MeshToonMaterial` (zero plastic sheen)
 * - Blends warm tintColor (respecting existing diffuse textures on Kenney characters)
 * - Wraps non-skinned meshes with crisp `#2E1E16` ink outlines
 */
export function applyArtStyleA(
  rootObject: THREE.Object3D,
  tintColor?: string,
  options: ArtStyleAOptions = {},
): void {
  const outlineMode = options.outlineMode ?? 'edges';
  const tintStrength = options.tintStrength ?? 0.42;
  const targetTint = tintColor ? new THREE.Color(tintColor) : null;
  const gradient = getThreeBandToonGradient();

  const meshes: THREE.Mesh[] = [];
  rootObject.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.userData?.isInkOutline) {
      meshes.push(child);
    }
  });

  const sharedHullMat = outlineMode === 'hull' ? createInkOutlineMaterial() : null;

  for (const mesh of meshes) {
    const isSkinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh === true;
    const convertOne = (src: THREE.Material): THREE.MeshToonMaterial => {
      const std = src as THREE.MeshStandardMaterial;
      const diffuseMap = std.map ?? null;
      let baseColor: THREE.Color;

      if (diffuseMap) {
        // Preserve original Kenney colormap.png texture with exact sRGB & glTF UV orientation (flipY = false).
        // Do NOT overwrite textured models with a solid/muddy tint color!
        diffuseMap.colorSpace = THREE.SRGBColorSpace;
        diffuseMap.flipY = false;
        diffuseMap.needsUpdate = true;
        baseColor = new THREE.Color('#FFFFFF');
      } else {
        baseColor = std.color ? std.color.clone() : new THREE.Color('#FAF3E8');
        if (targetTint) {
          baseColor.lerp(targetTint, tintStrength);
        }
      }

      const toon = new THREE.MeshToonMaterial({
        color: baseColor,
        map: diffuseMap,
        gradientMap: gradient,
        transparent: std.transparent ?? false,
        opacity: std.opacity ?? 1,
        side: std.side ?? THREE.FrontSide,
      });
      if (std.emissive && std.emissiveIntensity && std.emissiveIntensity > 0) {
        toon.emissive = std.emissive.clone();
        toon.emissiveIntensity = Math.min(0.65, std.emissiveIntensity);
      }
      return toon;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convertOne);
    } else if (mesh.material) {
      mesh.material = convertOne(mesh.material);
    }

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Add ink outline only to static, non-flat meshes (SkinnedMesh outlines would detach during bone animation)
    if (!isSkinned && !mesh.userData?.skipOutline && mesh.geometry) {
      if (outlineMode === 'edges') {
        const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, 36);
        const line = new THREE.LineSegments(edgesGeo, getSharedEdgeInkMaterial());
        line.userData = { isInkOutline: true };
        mesh.add(line);
      } else if (outlineMode === 'hull' && sharedHullMat) {
        addInkOutline(mesh, 1.018, sharedHullMat);
      }
    }
  }
}

/** Disposes geometries & materials cleanly across a scene or group to prevent WebGL leaks. */
export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.Sprite
    ) {
      const geo = (obj as THREE.Mesh).geometry;
      if (geo && !geo.userData?.sharedCached) {
        geometries.add(geo);
      }
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (m && !m.userData?.sharedCached) materials.add(m);
        }
      } else if (mat && !mat.userData?.sharedCached) {
        materials.add(mat);
      }
    }
  });

  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
}
