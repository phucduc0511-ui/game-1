import * as THREE from 'three';
import type { RoomId, TimeSlot } from '@game-types/index';

/** Direction A Warm Soft-Matte Cozy Palette — smooth PBR matte, zero harsh toon banding or neon. */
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

/** Retina-sharp DPR cap (up to 2x) for crisp non-pixelated mobile & desktop rendering. */
export const MAX_SCENE_DPR = 2;

let cachedMaxAnisotropy = 4;

/** Updates the global max texture anisotropy from the active WebGLRenderer capabilities. */
export function setMaxTextureAnisotropy(maxAniso: number): void {
  if (Number.isFinite(maxAniso) && maxAniso >= 1) {
    cachedMaxAnisotropy = Math.min(16, Math.max(1, Math.floor(maxAniso)));
  }
}

export function getMaxTextureAnisotropy(): number {
  return cachedMaxAnisotropy;
}

/**
 * Configures a WebGLRenderer with our crisp Soft-Matte ACES pipeline:
 * Retina DPR (<= 2), sRGB output, ACES Filmic tone mapping (1.05), and PCFSoftShadowMap.
 */
export function configureCrispRenderer(
  renderer: THREE.WebGLRenderer,
  width: number,
  height: number,
): void {
  setMaxTextureAnisotropy(renderer.capabilities.getMaxAnisotropy());
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_SCENE_DPR));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
}

/** Configures any color texture for smooth mipmapped sRGB filtering (strictly zero NearestFilter). */
export function configureSmoothColorTexture(
  tex: THREE.Texture,
  options: { readonly flipY?: boolean; readonly repeat?: readonly [number, number] } = {},
): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  if (options.flipY !== undefined) {
    tex.flipY = options.flipY;
  }
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = getMaxTextureAnisotropy();
  if (options.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(options.repeat[0], options.repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface ToonMaterialOptions {
  readonly emissive?: THREE.ColorRepresentation;
  readonly emissiveIntensity?: number;
  readonly side?: THREE.Side;
  readonly transparent?: boolean;
  readonly opacity?: number;
  readonly roughness?: number;
  readonly metalness?: number;
  readonly map?: THREE.Texture | null;
}

/**
 * Creates a smooth Soft-Matte `MeshStandardMaterial` (`roughness: 0.85`, `metalness: 0.05`).
 * Exported as `createToonMaterial` to keep full API compatibility while upgrading from harsh 3-band toon.
 */
export function createToonMaterial(
  color: THREE.ColorRepresentation,
  options: ToonMaterialOptions = {},
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color,
    map: options.map ?? null,
    roughness: options.roughness ?? 0.85,
    metalness: options.metalness ?? 0.05,
    side: options.side ?? THREE.FrontSide,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
  });
  if (options.emissive !== undefined) {
    mat.emissive = new THREE.Color(options.emissive);
    mat.emissiveIntensity = options.emissiveIntensity ?? 0.45;
  }
  return mat;
}

/** Retained for compatibility — thick global ink outlines are disabled in Soft-Matte mode to prevent aliasing. */
export function createInkOutlineMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: TOON_PALETTE.ink,
    side: THREE.BackSide,
  });
}

/** No-op by default in Soft-Matte mode so furniture and walls stay clean and anti-aliased without jagged black halos. */
export function addInkOutline(
  _mesh: THREE.Mesh,
  _thickness = 1.018,
  _sharedInkMaterial?: THREE.MeshBasicMaterial,
): THREE.Mesh | null {
  return null;
}

/** No-op by default in Soft-Matte mode (selection highlight is rendered cleanly on the chosen object only). */
export function addGroupInkOutlines(
  _group: THREE.Object3D,
  _thickness = 1.018,
): THREE.MeshBasicMaterial {
  return createInkOutlineMaterial();
}

// ---------------------------------------------------------------------------
// Cached 512x512 Smooth Procedural Floor Texture & Soft Radial Contact Shadow
// ---------------------------------------------------------------------------

const floorTextureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates and caches a crisp `512x512` warm wood-plank (studio/living) or soft ceramic tile (kitchen)
 * canvas texture with trilinear mipmaps + anisotropy. Never allocates per-frame.
 */
export function getSoftFloorTexture(roomId: RoomId, floorColorHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cacheKey = `${roomId}:${floorColorHex.toLowerCase()}`;
  const existing = floorTextureCache.get(cacheKey);
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const base = new THREE.Color(floorColorHex || '#E5CFAF');
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  const colorShift = (dl: number, ds = 0): string => {
    const c = new THREE.Color().setHSL(
      hsl.h,
      Math.max(0, Math.min(1, hsl.s + ds)),
      Math.max(0.12, Math.min(0.95, hsl.l + dl)),
    );
    return `#${c.getHexString()}`;
  };

  ctx.fillStyle = colorShift(0);
  ctx.fillRect(0, 0, size, size);

  if (roomId === 'kitchen') {
    // Soft warm sandstone/ceramic 4x4 matte tiles with subtle tonal warmth & fine grout
    const tiles = 4;
    const step = size / tiles;
    for (let r = 0; r < tiles; r += 1) {
      for (let c = 0; c < tiles; c += 1) {
        const delta = ((r + c) % 2 === 0 ? 0.02 : -0.025) + (((r * 7 + c * 3) % 5) - 2) * 0.005;
        ctx.fillStyle = colorShift(delta);
        ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
      }
    }
    ctx.strokeStyle = colorShift(-0.1, -0.04);
    ctx.lineWidth = 3;
    for (let i = 0; i <= tiles; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
      ctx.stroke();
    }
  } else {
    // Warm Scandinavian wood planks (8 horizontal rows with staggered joints & subtle wood grain)
    const rows = 8;
    const rowH = size / rows;
    for (let r = 0; r < rows; r += 1) {
      const y = r * rowH;
      const offset = (r % 2) * (size * 0.35);
      const splits = [0, (offset + 210) % size, size].sort((a, b) => a - b);

      for (let s = 0; s < splits.length - 1; s += 1) {
        const x0 = splits[s]!;
        const w = splits[s + 1]! - x0;
        const shade = (((r * 5 + s * 3) % 7) - 3) * 0.011;
        ctx.fillStyle = colorShift(shade);
        ctx.fillRect(x0, y, w, rowH);

        // Soft horizontal wood grain streaks
        ctx.fillStyle = colorShift(shade - 0.025);
        for (let g = 0; g < 4; g += 1) {
          const gy = y + 9 + g * 14 + ((r + g) % 3) * 2;
          ctx.globalAlpha = 0.28;
          ctx.fillRect(x0 + 4, gy, Math.max(0, w - 8), 2);
        }
        ctx.globalAlpha = 1;
      }

      // Soft plank bevel seam
      ctx.fillStyle = colorShift(-0.11, -0.02);
      ctx.fillRect(0, y, size, 2);
      if (splits[1]! > 4 && splits[1]! < size - 4) {
        ctx.fillRect(splits[1]!, y, 2, rowH);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  configureSmoothColorTexture(tex, { repeat: [2, 2] });
  tex.userData = { sharedCached: true };
  floorTextureCache.set(cacheKey, tex);
  return tex;
}

let cachedContactShadowTex: THREE.CanvasTexture | null = null;

function getContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedContactShadowTex) return cachedContactShadowTex;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(46, 30, 22, 0.42)');
  grad.addColorStop(0.55, 'rgba(46, 30, 22, 0.18)');
  grad.addColorStop(1, 'rgba(46, 30, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.userData = { sharedCached: true };
  cachedContactShadowTex = tex;
  return tex;
}

let sharedContactShadowGeo: THREE.PlaneGeometry | null = null;

/**
 * Creates a soft grounding contact shadow disc placed slightly above `y = 0` (`y = 0.012`)
 * under characters and furniture so nothing ever looks floating. Marked skipped for raycasting.
 */
export function createContactShadowMesh(
  width: number,
  depth: number,
  opacity = 0.72,
): THREE.Mesh | null {
  const tex = getContactShadowTexture();
  if (!tex) return null;
  if (!sharedContactShadowGeo) {
    sharedContactShadowGeo = new THREE.PlaneGeometry(1, 1);
    sharedContactShadowGeo.rotateX(-Math.PI / 2);
    sharedContactShadowGeo.userData = { sharedCached: true };
  }
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(sharedContactShadowGeo, mat);
  mesh.scale.set(width, 1, depth);
  mesh.position.y = 0.012;
  mesh.renderOrder = 1;
  mesh.userData = { isInkOutline: true, skipOutline: true };
  return mesh;
}

// ---------------------------------------------------------------------------
// 4-Slot Dynamic 3-Point Warm Lighting System (Morning / Noon / Afternoon / Night)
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
    sunPosition: [-8.5, 9.0, 6.2],
    sunColor: '#FFF0D4',
    sunIntensity: 1.35,
    hemiSkyColor: '#FFF6E5',
    hemiGroundColor: '#C4A484',
    hemiIntensity: 0.92,
    indoorLampIntensity: 0.25,
    pcScreenGlow: 0.25,
    ringlightGlow: 0.15,
    indoorLampsOn: false,
  },
  noon: {
    timeSlot: 'noon',
    backgroundColor: '#FAF3E8',
    windowColor: '#BEE4FF',
    sunPosition: [2.8, 13.0, 4.8],
    sunColor: '#FFFDF8',
    sunIntensity: 1.48,
    hemiSkyColor: '#FFF9EE',
    hemiGroundColor: '#C4A484',
    hemiIntensity: 1.0,
    indoorLampIntensity: 0.15,
    pcScreenGlow: 0.2,
    ringlightGlow: 0.12,
    indoorLampsOn: false,
  },
  afternoon: {
    timeSlot: 'afternoon',
    backgroundColor: '#F5E7D5',
    windowColor: '#FBC99A',
    sunPosition: [9.5, 6.2, 6.5],
    sunColor: '#FFB06B',
    sunIntensity: 1.28,
    hemiSkyColor: '#FFE8CE',
    hemiGroundColor: '#B58964',
    hemiIntensity: 0.85,
    indoorLampIntensity: 0.75,
    pcScreenGlow: 0.38,
    ringlightGlow: 0.32,
    indoorLampsOn: false,
  },
  night: {
    timeSlot: 'night',
    backgroundColor: '#232D3F',
    windowColor: '#162442',
    sunPosition: [-6.0, 10.0, -5.0],
    sunColor: '#8CA8DC',
    sunIntensity: 0.38,
    hemiSkyColor: '#50678F',
    hemiGroundColor: '#3B3028',
    hemiIntensity: 0.58,
    indoorLampIntensity: 3.2,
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
 * and warm indoor night lamps (`desk lamp`, `ringlight`, `decorative lamp`) each frame.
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

  const targetLamp = preset.indoorLampIntensity + (options.decorativeLampOn ? 1.8 : 0);
  rig.deskLampLight.intensity += (targetLamp - rig.deskLampLight.intensity) * alpha;

  const targetRing = (preset.indoorLampsOn ? 2.0 : 0.25) + (options.ringlightBoost ? 2.4 : 0);
  rig.ringPointLight.intensity += (targetRing - rig.ringPointLight.intensity) * alpha;

  if (rig.windowGlassMat) {
    tmpColor.set(preset.windowColor);
    rig.windowGlassMat.color.lerp(tmpColor, alpha);
  }
}

export interface ArtStyleAOptions {
  /** 'none' (default Soft Matte, clean anti-aliased), or optional 'edges' */
  readonly outlineMode?: 'edges' | 'hull' | 'none';
  /** 0..1 blend ratio toward tintColor for untextured furniture meshes (default 0.34) */
  readonly tintStrength?: number;
}

/**
 * Converts any imported GLB/GLTF or procedural Object3D into Direction A Warm Soft-Matte PBR style:
 * - Uses smooth `MeshStandardMaterial` (`roughness: 0.85`, `metalness: 0.05`) — zero plastic gloss, zero harsh banding
 * - Preserves original diffuse `map` (`SRGBColorSpace`, `flipY = false`, `LinearMipmapLinearFilter`, max anisotropy)
 * - Strictly avoids thick/jagged black outlines over models
 */
export function applyArtStyleA(
  rootObject: THREE.Object3D,
  tintColor?: string,
  options: ArtStyleAOptions = {},
): void {
  const tintStrength = options.tintStrength ?? 0.34;
  const targetTint = tintColor ? new THREE.Color(tintColor) : null;

  const meshes: THREE.Mesh[] = [];
  rootObject.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.userData?.isInkOutline) {
      meshes.push(child);
    }
  });

  for (const mesh of meshes) {
    const convertOne = (src: THREE.Material): THREE.MeshStandardMaterial => {
      const std = src as THREE.MeshStandardMaterial;
      const diffuseMap = std.map ?? null;
      let baseColor: THREE.Color;

      if (diffuseMap) {
        // Preserve original Kenney colormap.png with trilinear mipmaps + max anisotropy (zero NearestFilter!)
        configureSmoothColorTexture(diffuseMap, { flipY: false });
        baseColor = new THREE.Color('#FFFFFF');
      } else {
        baseColor = std.color ? std.color.clone() : new THREE.Color('#FAF3E8');
        if (targetTint) {
          baseColor.lerp(targetTint, tintStrength);
        }
      }

      const matte = new THREE.MeshStandardMaterial({
        color: baseColor,
        map: diffuseMap,
        roughness: 0.85,
        metalness: 0.05,
        transparent: std.transparent ?? false,
        opacity: std.opacity ?? 1,
        side: std.side ?? THREE.FrontSide,
      });
      if (std.emissive && std.emissiveIntensity && std.emissiveIntensity > 0) {
        matte.emissive = std.emissive.clone();
        matte.emissiveIntensity = Math.min(0.65, std.emissiveIntensity);
      }
      return matte;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convertOne);
    } else if (mesh.material) {
      mesh.material = convertOne(mesh.material);
    }

    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
}

/** Disposes non-shared geometries & materials cleanly across a scene or group to prevent WebGL leaks. */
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
