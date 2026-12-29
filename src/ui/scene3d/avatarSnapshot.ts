import * as THREE from 'three';
import type { CharacterLook } from '@game-types/index';
import { buildStylizedCharacter } from './proceduralBuilders';
import { TOON_PALETTE, disposeObject3D } from './toonStyle';

/**
 * Renders a crisp lightweight close-up portrait of the 3D stylized Creator character
 * for the HUD corner avatar, then immediately disposes every WebGL resource to avoid leaks.
 */
export function captureCharacterAvatarSnapshot(
  look: CharacterLook,
  size = 160,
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

    const rig = buildStylizedCharacter(look);
    rig.root.rotation.y = 0.14;
    scene.add(rig.root);

    // Frame head & upper shoulders cleanly for HUD portrait
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    camera.position.set(0.08, 1.36, 1.62);
    camera.lookAt(0, 1.24, 0);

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
