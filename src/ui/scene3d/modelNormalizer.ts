import * as THREE from 'three';
import type { TargetSlotSize } from './assetManifest';

export interface NormalizedModelMetrics {
  readonly scaleApplied: number;
  readonly finalSize: TargetSlotSize;
}

/**
 * Normalizes any Three.js Object3D (procedural group or imported GLB) to fit cleanly inside a room slot:
 * 1. Computes its world-space bounding box via `THREE.Box3`.
 * 2. Applies uniform scaling so width, height, and depth never exceed `targetSize`.
 * 3. Centers X/Z around `0` and snaps the bottom (`min.y`) flush onto `y = 0`.
 */
export function normalizeModelToSlot(
  object3D: THREE.Object3D,
  targetSize: TargetSlotSize,
): NormalizedModelMetrics {
  object3D.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(object3D);
  if (rawBox.isEmpty()) {
    return {
      scaleApplied: 1,
      finalSize: { width: 0, height: 0, depth: 0 },
    };
  }

  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const scaleX = rawSize.x > 1e-5 ? targetSize.width / rawSize.x : Number.POSITIVE_INFINITY;
  const scaleY = rawSize.y > 1e-5 ? targetSize.height / rawSize.y : Number.POSITIVE_INFINITY;
  const scaleZ = rawSize.z > 1e-5 ? targetSize.depth / rawSize.z : Number.POSITIVE_INFINITY;

  const uniformScale = Math.min(scaleX, scaleY, scaleZ);
  const safeScale = Number.isFinite(uniformScale) && uniformScale > 0 ? uniformScale : 1;

  object3D.scale.multiplyScalar(safeScale);
  object3D.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(object3D);
  const scaledCenter = new THREE.Vector3();
  const finalVec = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  scaledBox.getSize(finalVec);

  // Center X/Z at origin and snap bottom to floor y = 0
  object3D.position.x -= scaledCenter.x;
  object3D.position.z -= scaledCenter.z;
  object3D.position.y -= scaledBox.min.y;
  object3D.updateMatrixWorld(true);

  return {
    scaleApplied: safeScale,
    finalSize: {
      width: Number(finalVec.x.toFixed(4)),
      height: Number(finalVec.y.toFixed(4)),
      depth: Number(finalVec.z.toFixed(4)),
    },
  };
}
