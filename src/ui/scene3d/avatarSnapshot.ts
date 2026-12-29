import * as THREE from 'three';
import type { CharacterLook } from '@game-types/index';
import { getCharacterGlbUrlForOutfit } from './assetManifest';
import { attachHeadAccessoryToGLTF, loadNormalizedGLTF } from './gltfLoader';
import { buildStylizedCharacter } from './proceduralBuilders';
import { TOON_PALETTE, disposeObject3D } from './toonStyle';

function renderPortraitFromObject(
  subject: THREE.Object3D,
  size: number,
  cameraY: number,
  lookAtY: number,
): string | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return null;
  }

  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene.background = new THREE.Color(TOON_PALETTE.cream);

    const hemi = new THREE.HemisphereLight('#FFFDF8', '#D9BE9E', 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF5E1', 1.25);
    keyLight.position.set(2.4, 3.8, 3.5);
    scene.add(keyLight);

    subject.rotation.y = 0.14;
    scene.add(subject);

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    camera.position.set(0.08, cameraY, 1.62);
    camera.lookAt(0, lookAtY, 0);

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.86);
    return dataUrl.startsWith('data:image/') ? dataUrl : null;
  } catch {
    return null;
  } finally {
    disposeObject3D(scene);
    if (renderer) {
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if context already lost
      }
    }
  }
}

/**
 * Synchronous procedural portrait capture fallback for HUD corner avatar.
 */
export function captureCharacterAvatarSnapshot(
  look: CharacterLook,
  size = 160,
): string | null {
  const rig = buildStylizedCharacter(look);
  return renderPortraitFromObject(rig.root, size, 1.36, 1.24);
}

/**
 * Renders a crisp close-up portrait using the rigged Kenney GLTF character (Direction A toon style
 * + Head-bone accessory), falling back automatically to the procedural character if offline.
 */
export async function captureCharacterAvatarSnapshotAsync(
  look: CharacterLook,
  size = 160,
): Promise<string | null> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return null;
  }

  try {
    const gltfUrl = getCharacterGlbUrlForOutfit(look.outfitId);
    const loaded = await loadNormalizedGLTF(
      gltfUrl,
      { width: 0.72, height: 1.55, depth: 0.56 },
      {
        tintColor: look.outfitColor,
        style: { outlineMode: 'none', tintStrength: 0.24 },
      },
    );
    if (loaded) {
      attachHeadAccessoryToGLTF(loaded.root, look.accessoryId);
      const snap = renderPortraitFromObject(loaded.root, size, 1.32, 1.18);
      if (snap) return snap;
    }
  } catch {
    // Fall through to procedural portrait
  }

  return captureCharacterAvatarSnapshot(look, size);
}
