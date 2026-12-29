import * as THREE from 'three';
import type { CharacterLook, RoomLayout } from '@game-types/index';
import type { RoomConfig, RoomDoorDefinition, RoomTrophyItem } from '@core/index';
import {
  SCENE_3D_ASSET_MANIFEST,
  type ProceduralFallbackPreset,
  type TargetSlotSize,
} from './assetManifest';
import { normalizeModelToSlot } from './modelNormalizer';
import { ROOM_CELL_SIZE } from './pathfinding';
import { TOON_PALETTE, addGroupInkOutlines, createToonMaterial } from './toonStyle';

export interface CharacterRig {
  readonly root: THREE.Group;
  readonly bodyPivot: THREE.Group;
  readonly headGroup: THREE.Group;
  readonly leftArm: THREE.Group;
  readonly rightArm: THREE.Group;
  readonly leftLeg: THREE.Group;
  readonly rightLeg: THREE.Group;
  readonly phoneMesh: THREE.Mesh;
}

export type CharacterAnimMode =
  | 'idle'
  | 'walk'
  | 'work_desk'
  | 'work_film'
  | 'work_cook'
  | 'work_sleep'
  | 'work_chill'
  | 'idle_phone'
  | 'idle_stretch'
  | 'idle_yawn';

/**
 * Builds the stylized low-poly warm-comic Creator 3D character with articulated limbs,
 * customized from `CharacterLook`, normalized to ~1.55 units tall with `#2E1E16` ink outlines.
 */
export function buildStylizedCharacter(look: CharacterLook): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = createToonMaterial(look.skinColor || '#F3C9A5');
  const outfitMat = createToonMaterial(look.outfitColor || TOON_PALETTE.wood);
  const pantsMat = createToonMaterial('#354A60');
  const shoeMat = createToonMaterial('#F7F1E5');
  const hairMat = createToonMaterial(look.hairColor || '#4A2E20');
  const inkMat = createToonMaterial(TOON_PALETTE.ink);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.56, 0);
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.34, 4, 8);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.22;
  leftLegMesh.castShadow = true;
  const shoeGeo = new THREE.BoxGeometry(0.18, 0.11, 0.27);
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.49, 0.04);
  leftLeg.add(leftLegMesh, leftShoe);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.56, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.22;
  rightLegMesh.castShadow = true;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.49, 0.04);
  rightLeg.add(rightLegMesh, rightShoe);

  bodyPivot.add(leftLeg, rightLeg);

  // Torso (outfit style variation)
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.56, 0.3),
    outfitMat,
  );
  torso.position.y = 0.84;
  torso.castShadow = true;
  bodyPivot.add(torso);

  if (look.outfitId === 'outfit_blazer_pro') {
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.26, 0.32),
      createToonMaterial('#FFFFFF'),
    );
    collar.position.set(0, 0.94, 0.01);
    bodyPivot.add(collar);
  } else if (look.outfitId === 'outfit_streetwear') {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.1, 0.32),
      createToonMaterial(TOON_PALETTE.cream),
    );
    stripe.position.set(0, 0.78, 0);
    bodyPivot.add(stripe);
  } else {
    // Cozy hoodie pocket
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.16, 0.06),
      createToonMaterial(TOON_PALETTE.creamShadow),
    );
    pocket.position.set(0, 0.72, 0.16);
    bodyPivot.add(pocket);
  }

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.3, 4, 8);
  const handGeo = new THREE.SphereGeometry(0.075, 8, 8);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.33, 1.05, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, outfitMat);
  leftArmMesh.position.y = -0.18;
  leftArmMesh.castShadow = true;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.y = -0.37;
  leftArm.add(leftArmMesh, leftHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.33, 1.05, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, outfitMat);
  rightArmMesh.position.y = -0.18;
  rightArmMesh.castShadow = true;
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.y = -0.37;
  rightArm.add(rightArmMesh, rightHand);

  // Small smartphone held in right hand during idle_phone
  const phoneMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.19, 0.025),
    createToonMaterial('#2B3A4B', { emissive: TOON_PALETTE.pcGlow, emissiveIntensity: 0.45 }),
  );
  phoneMesh.position.set(0, -0.38, 0.09);
  phoneMesh.visible = false;
  rightArm.add(phoneMesh);

  bodyPivot.add(leftArm, rightArm);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.33, 0);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), skinMat);
  headMesh.scale.set(1, 1.02, 0.96);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Eyes & smile
  const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, inkMat);
  eyeL.position.set(-0.085, 0.02, 0.22);
  eyeL.userData = { skipOutline: true };
  const eyeR = new THREE.Mesh(eyeGeo, inkMat);
  eyeR.position.set(0.085, 0.02, 0.22);
  eyeR.userData = { skipOutline: true };
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.02), createToonMaterial(TOON_PALETTE.brick));
  mouth.position.set(0, -0.09, 0.225);
  mouth.userData = { skipOutline: true };
  headGroup.add(eyeL, eyeR, mouth);

  // Hair variations
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.265, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairTop.position.set(0, 0.03, -0.01);
  headGroup.add(hairTop);

  if (look.hairId === 'hair_long_wave') {
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.22), hairMat);
    backHair.position.set(0, -0.1, -0.15);
    headGroup.add(backHair);
  } else if (look.hairId === 'hair_spiky_gamer') {
    for (let i = -1; i <= 1; i += 1) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.2, 6), hairMat);
      spike.position.set(i * 0.1, 0.28, 0.04);
      spike.rotation.z = -i * 0.25;
      headGroup.add(spike);
    }
  } else {
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.12), hairMat);
    bangs.position.set(0, 0.15, 0.17);
    headGroup.add(bangs);
  }

  // Accessories (Headset default teal #2F7D95 matching ART_STYLE, or Glasses)
  if (look.accessoryId === 'acc_glasses_round') {
    const glassMat = createToonMaterial('#2E1E16');
    const ringGeo = new THREE.TorusGeometry(0.06, 0.013, 6, 14);
    const gL = new THREE.Mesh(ringGeo, glassMat);
    gL.position.set(-0.085, 0.02, 0.235);
    gL.userData = { skipOutline: true };
    const gR = new THREE.Mesh(ringGeo, glassMat);
    gR.position.set(0.085, 0.02, 0.235);
    gR.userData = { skipOutline: true };
    headGroup.add(gL, gR);
  } else {
    const hsMat = createToonMaterial(TOON_PALETTE.teal);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 6, 16, Math.PI), hsMat);
    band.position.set(0, -0.2, 0.02);
    band.rotation.x = Math.PI * 0.65;
    const cupGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10);
    const cupL = new THREE.Mesh(cupGeo, hsMat);
    cupL.position.set(-0.2, -0.22, 0.08);
    cupL.rotation.z = Math.PI / 2;
    const cupR = new THREE.Mesh(cupGeo, hsMat);
    cupR.position.set(0.2, -0.22, 0.08);
    cupR.rotation.z = Math.PI / 2;
    headGroup.add(band, cupL, cupR);
  }

  bodyPivot.add(headGroup);
  addGroupInkOutlines(bodyPivot, 1.055);

  normalizeModelToSlot(bodyPivot, { width: 0.72, height: 1.55, depth: 0.55 });

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    phoneMesh,
  };
}

/** Updates procedural limb & body animation for walk, work, and idle micro-behaviors. */
export function updateCharacterAnimation(
  rig: CharacterRig,
  mode: CharacterAnimMode,
  elapsedSec: number,
): void {
  rig.phoneMesh.visible = mode === 'idle_phone';

  // Reset rotations smoothly
  rig.headGroup.rotation.set(0, 0, 0);
  rig.bodyPivot.position.y = 0;

  if (mode === 'walk') {
    const swing = Math.sin(elapsedSec * 11) * 0.65;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.85;
    rig.rightArm.rotation.x = swing * 0.85;
    rig.leftArm.rotation.z = 0.08;
    rig.rightArm.rotation.z = -0.08;
    rig.bodyPivot.position.y = Math.abs(Math.sin(elapsedSec * 11)) * 0.07;
    return;
  }

  if (mode === 'work_desk') {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = -1.1 + Math.sin(elapsedSec * 14) * 0.16;
    rig.rightArm.rotation.x = -1.1 - Math.sin(elapsedSec * 14) * 0.16;
    rig.leftArm.rotation.z = -0.15;
    rig.rightArm.rotation.z = 0.15;
    rig.headGroup.rotation.x = 0.15 + Math.sin(elapsedSec * 4) * 0.04;
    return;
  }

  if (mode === 'work_film' || mode === 'work_cook') {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = -0.85 + Math.sin(elapsedSec * 6) * 0.3;
    rig.rightArm.rotation.x = -0.95 + Math.cos(elapsedSec * 6) * 0.35;
    rig.leftArm.rotation.z = 0.25;
    rig.rightArm.rotation.z = -0.25;
    rig.headGroup.rotation.y = Math.sin(elapsedSec * 3) * 0.18;
    return;
  }

  if (mode === 'work_sleep') {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
    rig.headGroup.rotation.x = 0.32;
    rig.bodyPivot.position.y = Math.sin(elapsedSec * 1.8) * 0.025;
    return;
  }

  if (mode === 'idle_phone') {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = -1.15;
    rig.rightArm.rotation.z = 0.2;
    rig.headGroup.rotation.x = 0.26;
    return;
  }

  if (mode === 'idle_stretch') {
    const reach = (Math.sin(elapsedSec * 2.5) + 1) * 0.5;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = -2.4 * reach;
    rig.rightArm.rotation.x = -2.4 * reach;
    rig.leftArm.rotation.z = 0.35 * reach;
    rig.rightArm.rotation.z = -0.35 * reach;
    rig.headGroup.rotation.x = -0.18 * reach;
    return;
  }

  if (mode === 'idle_yawn') {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = -1.75;
    rig.rightArm.rotation.z = 0.45;
    rig.headGroup.rotation.x = -0.22 + Math.sin(elapsedSec * 4) * 0.06;
    return;
  }

  // Default calm idle breathing
  rig.leftLeg.rotation.x = 0;
  rig.rightLeg.rotation.x = 0;
  rig.leftArm.rotation.x = Math.sin(elapsedSec * 2) * 0.04;
  rig.rightArm.rotation.x = -Math.sin(elapsedSec * 2) * 0.04;
  rig.leftArm.rotation.z = 0.06;
  rig.rightArm.rotation.z = -0.06;
  rig.bodyPivot.position.y = Math.sin(elapsedSec * 2.2) * 0.015;
}

// ---------------------------------------------------------------------------
// Procedural Furniture & Props (All Normalized via `normalizeModelToSlot`)
// ---------------------------------------------------------------------------

export interface BuiltFurnitureResult {
  readonly group: THREE.Group;
  readonly pcScreenMat?: THREE.MeshToonMaterial;
  readonly ringlightMat?: THREE.MeshToonMaterial;
  readonly lampBulbMat?: THREE.MeshToonMaterial;
}

function buildGeometryForPreset(
  preset: ProceduralFallbackPreset | 'wardrobe_mirror' | 'clutter_pile' | 'floor_lamp',
  accentColor: string,
): BuiltFurnitureResult {
  const group = new THREE.Group();
  let pcScreenMat: THREE.MeshToonMaterial | undefined;
  let ringlightMat: THREE.MeshToonMaterial | undefined;
  let lampBulbMat: THREE.MeshToonMaterial | undefined;

  const woodMat = createToonMaterial(TOON_PALETTE.wood);
  const woodDarkMat = createToonMaterial(TOON_PALETTE.woodDark);
  const brickMat = createToonMaterial(TOON_PALETTE.brick);
  const tealMat = createToonMaterial(TOON_PALETTE.teal);
  const creamMat = createToonMaterial(TOON_PALETTE.cream);
  const slateMat = createToonMaterial(TOON_PALETTE.slate);
  const accentMat = createToonMaterial(accentColor);

  switch (preset) {
    case 'desk_pc': {
      // Tabletop
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.85), accentMat);
      top.position.set(0, 0.74, 0);
      top.castShadow = true;
      top.receiveShadow = true;
      group.add(top);

      // 4 legs
      const legGeo = new THREE.BoxGeometry(0.09, 0.74, 0.09);
      for (const [lx, lz] of [
        [-0.78, -0.34],
        [0.78, -0.34],
        [-0.78, 0.34],
        [0.78, 0.34],
      ] as const) {
        const leg = new THREE.Mesh(legGeo, woodDarkMat);
        leg.position.set(lx, 0.37, lz);
        leg.castShadow = true;
        group.add(leg);
      }

      // Monitor stand + dual-style wide monitor
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), slateMat);
      stand.position.set(-0.08, 0.9, -0.18);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.07), slateMat);
      frame.position.set(-0.08, 1.15, -0.18);
      frame.castShadow = true;
      pcScreenMat = createToonMaterial('#5FA8C4', {
        emissive: TOON_PALETTE.pcGlow,
        emissiveIntensity: 0.25,
      });
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.44, 0.02), pcScreenMat);
      screen.position.set(-0.08, 1.15, -0.135);
      screen.userData = { skipOutline: true };
      group.add(stand, frame, screen);

      // PC Tower
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.48), tealMat);
      tower.position.set(0.62, 1.03, -0.08);
      tower.castShadow = true;
      group.add(tower);

      // Keyboard + Mouse
      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.18), creamMat);
      kb.position.set(-0.1, 0.81, 0.15);
      const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.12), brickMat);
      mouse.position.set(0.26, 0.81, 0.15);
      group.add(kb, mouse);

      // Cozy Desk Lamp on left edge
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.06, 10), brickMat);
      lampBase.position.set(-0.68, 0.82, -0.15);
      const lampNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), woodDarkMat);
      lampNeck.position.set(-0.68, 1.0, -0.15);
      lampBulbMat = createToonMaterial(TOON_PALETTE.warmBulb, {
        emissive: TOON_PALETTE.warmBulb,
        emissiveIntensity: 0.15,
      });
      const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.18, 10), lampBulbMat);
      lampShade.position.set(-0.62, 1.18, -0.12);
      lampShade.rotation.z = -0.35;
      group.add(lampBase, lampNeck, lampShade);
      break;
    }

    case 'tripod_ringlight': {
      // 3 angled legs
      const legGeo = new THREE.CylinderGeometry(0.025, 0.03, 1.05, 8);
      for (let i = 0; i < 3; i += 1) {
        const angle = (i * Math.PI * 2) / 3;
        const leg = new THREE.Mesh(legGeo, slateMat);
        leg.position.set(Math.cos(angle) * 0.22, 0.48, Math.sin(angle) * 0.22);
        leg.rotation.z = Math.cos(angle) * 0.36;
        leg.rotation.x = -Math.sin(angle) * 0.36;
        leg.castShadow = true;
        group.add(leg);
      }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.82, 8), slateMat);
      pole.position.y = 1.12;
      group.add(pole);

      ringlightMat = createToonMaterial('#FFF8EA', {
        emissive: TOON_PALETTE.warmBulb,
        emissiveIntensity: 0.2,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 20), ringlightMat);
      ring.position.set(0, 1.54, 0);
      ring.castShadow = true;
      const cam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), brickMat);
      cam.position.set(0, 1.54, -0.04);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), slateMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 1.54, 0.05);
      group.add(ring, cam, lens);
      break;
    }

    case 'sofa_cozy': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 0.88), accentMat);
      base.position.set(0, 0.27, 0);
      base.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.56, 0.24), accentMat);
      back.position.set(0, 0.62, -0.32);
      back.castShadow = true;
      const armGeo = new THREE.BoxGeometry(0.24, 0.44, 0.88);
      const armL = new THREE.Mesh(armGeo, accentMat);
      armL.position.set(-0.84, 0.46, 0);
      const armR = new THREE.Mesh(armGeo, accentMat);
      armR.position.set(0.84, 0.46, 0);
      const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.16), brickMat);
      pillow1.position.set(-0.5, 0.58, -0.1);
      pillow1.rotation.z = 0.14;
      const pillow2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.16), woodMat);
      pillow2.position.set(0.52, 0.58, -0.1);
      pillow2.rotation.z = -0.12;
      const footGeo = new THREE.BoxGeometry(0.1, 0.12, 0.1);
      for (const [fx, fz] of [
        [-0.82, -0.34],
        [0.82, -0.34],
        [-0.82, 0.34],
        [0.82, 0.34],
      ] as const) {
        const foot = new THREE.Mesh(footGeo, woodDarkMat);
        foot.position.set(fx, 0.06, fz);
        group.add(foot);
      }
      group.add(base, back, armL, armR, pillow1, pillow2);
      break;
    }

    case 'bed_frame': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.28, 1.92), woodMat);
      frame.position.set(0, 0.2, 0);
      frame.castShadow = true;
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.72, 0.14), woodDarkMat);
      headboard.position.set(0, 0.46, -0.9);
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.24, 1.76), creamMat);
      mattress.position.set(0, 0.42, 0.02);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.26, 1.12), brickMat);
      blanket.position.set(0, 0.44, 0.34);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.34), createToonMaterial('#FFFFFF'));
      pillow.position.set(0, 0.58, -0.58);
      group.add(frame, headboard, mattress, blanket, pillow);
      break;
    }

    case 'kitchen_counter': {
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.84, 0.8), accentMat);
      cabinet.position.set(0, 0.42, 0);
      cabinet.castShadow = true;
      const countertop = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.08, 0.86), woodMat);
      countertop.position.set(0, 0.88, 0);
      const stove = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.56), slateMat);
      stove.position.set(-0.45, 0.94, 0);
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.09, 12), brickMat);
      pan.position.set(-0.45, 1.0, 0);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.32), woodDarkMat);
      board.position.set(0.48, 0.94, 0.04);
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 10), tealMat);
      mug.position.set(0.84, 0.98, -0.15);
      group.add(cabinet, countertop, stove, pan, board, mug);
      break;
    }

    case 'fridge_unit': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.76, 0.76), accentMat);
      body.position.set(0, 0.88, 0);
      body.castShadow = true;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.03, 0.04), slateMat);
      seam.position.set(0, 1.24, 0.37);
      const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.07), woodDarkMat);
      handleTop.position.set(0.28, 1.44, 0.4);
      const handleBot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.07), woodDarkMat);
      handleBot.position.set(0.28, 0.95, 0.4);
      const magnet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.02), brickMat);
      magnet.position.set(-0.14, 1.46, 0.39);
      magnet.userData = { skipOutline: true };
      group.add(body, seam, handleTop, handleBot, magnet);
      break;
    }

    case 'wardrobe_mirror': {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.75, 0.56), woodMat);
      cab.position.set(-0.22, 0.88, 0);
      cab.castShadow = true;
      const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.5, 0.08), tealMat);
      mirrorFrame.position.set(0.45, 0.82, 0.06);
      mirrorFrame.rotation.y = -0.25;
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 1.38, 0.02),
        createToonMaterial('#D4EAF5', { emissive: '#D4EAF5', emissiveIntensity: 0.15 }),
      );
      glass.position.set(0.45, 0.82, 0.105);
      glass.rotation.y = -0.25;
      glass.userData = { skipOutline: true };
      group.add(cab, mirrorFrame, glass);
      break;
    }

    case 'plant_pot': {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 10), brickMat);
      pot.position.y = 0.18;
      pot.castShadow = true;
      const leafMat = createToonMaterial(TOON_PALETTE.green);
      for (let i = 0; i < 5; i += 1) {
        const a = (i * Math.PI * 2) / 5;
        const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), leafMat);
        leaf.scale.set(1.2, 0.45, 0.85);
        leaf.position.set(Math.cos(a) * 0.18, 0.52 + (i % 2) * 0.16, Math.sin(a) * 0.18);
        leaf.rotation.set(0.3, a, 0.25);
        group.add(leaf);
      }
      group.add(pot);
      break;
    }

    case 'bookshelf': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.65, 0.38), accentMat);
      frame.position.y = 0.825;
      frame.castShadow = true;
      group.add(frame);
      const bookColors = [TOON_PALETTE.brick, TOON_PALETTE.teal, TOON_PALETTE.green, TOON_PALETTE.blue];
      for (let shelf = 0; shelf < 3; shelf += 1) {
        for (let b = 0; b < 4; b += 1) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.26, 0.26),
            createToonMaterial(bookColors[(shelf + b) % bookColors.length]!),
          );
          bk.position.set(-0.32 + b * 0.21, 0.36 + shelf * 0.46, 0.08);
          group.add(bk);
        }
      }
      break;
    }

    case 'neon_sign': {
      // Warm matte wooden acoustic wall art + studio plaque (zero neon!)
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.38, 0.1), brickMat);
      plaque.position.y = 0.22;
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.04), creamMat);
      badge.position.set(0, 0.22, 0.06);
      badge.userData = { skipOutline: true };
      group.add(plaque, badge);
      break;
    }

    case 'clutter_pile': {
      // Messy coffee cups & crumpled script papers
      const cup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.16, 8), creamMat);
      cup1.position.set(-0.18, 0.08, 0.05);
      const sleeve1 = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.075, 0.07, 8), brickMat);
      sleeve1.position.set(-0.18, 0.08, 0.05);
      const cup2 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.15, 8), tealMat);
      cup2.position.set(0.16, 0.075, -0.1);
      cup2.rotation.z = 0.42;
      const paperGeo = new THREE.DodecahedronGeometry(0.08, 0);
      const p1 = new THREE.Mesh(paperGeo, creamMat);
      p1.position.set(0.02, 0.07, 0.14);
      const p2 = new THREE.Mesh(paperGeo, createToonMaterial('#F2E6D5'));
      p2.position.set(-0.08, 0.06, -0.14);
      const p3 = new THREE.Mesh(paperGeo, creamMat);
      p3.position.set(0.22, 0.06, 0.12);
      group.add(cup1, sleeve1, cup2, p1, p2, p3);
      break;
    }

    case 'floor_lamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 12), woodDarkMat);
      base.position.y = 0.04;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.32, 8), woodMat);
      stem.position.y = 0.72;
      lampBulbMat = createToonMaterial(TOON_PALETTE.warmBulb, {
        emissive: TOON_PALETTE.warmBulb,
        emissiveIntensity: 0.25,
      });
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.34, 12), lampBulbMat);
      shade.position.y = 1.46;
      shade.castShadow = true;
      group.add(base, stem, shade);
      break;
    }

    default: {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), accentMat);
      box.position.y = 0.4;
      box.castShadow = true;
      group.add(box);
      break;
    }
  }

  addGroupInkOutlines(group, 1.04);
  return { group, pcScreenMat, ringlightMat, lampBulbMat };
}

/**
 * Builds a normalized furniture/prop group placed cleanly flush at `y = 0` via `normalizeModelToSlot()`.
 */
export function buildNormalizedSlotProp(params: {
  readonly itemId?: string;
  readonly fallbackPreset: ProceduralFallbackPreset | 'wardrobe_mirror' | 'clutter_pile' | 'floor_lamp';
  readonly customColor?: string;
  readonly overrideSize?: TargetSlotSize;
}): BuiltFurnitureResult {
  const manifestEntry = params.itemId ? SCENE_3D_ASSET_MANIFEST[params.itemId] : undefined;
  const color = params.customColor ?? manifestEntry?.defaultColor ?? TOON_PALETTE.wood;
  const preset = manifestEntry?.fallbackPreset ?? params.fallbackPreset;
  const targetSize: TargetSlotSize = params.overrideSize ??
    manifestEntry?.targetSize ?? { width: 1.0, height: 1.2, depth: 0.9 };

  const built = buildGeometryForPreset(preset, color);
  normalizeModelToSlot(built.group, targetSize);
  return built;
}

/** Builds an interior door or the prominent Living Room Front Door (Outdoor Trip). */
export function buildRoomDoorMesh(door: RoomDoorDefinition): THREE.Group {
  const group = new THREE.Group();
  const isFront = Boolean(door.opensOutdoorTrip);
  const frameMat = createToonMaterial(isFront ? TOON_PALETTE.brick : TOON_PALETTE.woodDark);
  const panelMat = createToonMaterial(isFront ? TOON_PALETTE.teal : TOON_PALETTE.wood);
  const knobMat = createToonMaterial(TOON_PALETTE.warmBulb);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.02, 0.16), frameMat);
  frame.position.y = 1.01;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.88, 0.12), panelMat);
  panel.position.set(0, 0.95, 0.03);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), knobMat);
  knob.position.set(0.32, 0.96, 0.12);
  group.add(frame, panel, knob);

  if (isFront) {
    // Cozy brick awning + welcome mat to clearly mark Outdoor Trip exit
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 0.44), frameMat);
    awning.position.set(0, 2.04, 0.18);
    awning.rotation.x = 0.2;
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.56), createToonMaterial(TOON_PALETTE.wood));
    mat.position.set(0, 0.015, -0.45);
    group.add(awning, mat);
  }

  addGroupInkOutlines(group, 1.035);
  normalizeModelToSlot(group, { width: 1.2, height: 2.1, depth: 0.7 });
  return group;
}

/** Builds a clickable wall Trophy / Play Button plaque that wobbles & sparkles on tap. */
export function buildWallTrophyPlaque(trophies: ReadonlyArray<RoomTrophyItem>): THREE.Group {
  const group = new THREE.Group();
  const topTier = trophies.some((t) => t.tier === 'gold')
    ? 'gold'
    : trophies.some((t) => t.tier === 'silver')
      ? 'silver'
      : trophies.some((t) => t.tier === 'bronze')
        ? 'bronze'
        : 'starter';

  const frameColor =
    topTier === 'gold'
      ? '#E5B24C'
      : topTier === 'silver'
        ? '#CBD5E1'
        : topTier === 'bronze'
          ? TOON_PALETTE.wood
          : TOON_PALETTE.teal;

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.56, 0.09),
    createToonMaterial(frameColor),
  );
  const inner = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.42, 0.04),
    createToonMaterial(TOON_PALETTE.cream),
  );
  inner.position.z = 0.045;
  inner.userData = { skipOutline: true };

  // Play triangle emblem
  const playBtn = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.18, 3),
    createToonMaterial(TOON_PALETTE.brick),
  );
  playBtn.rotation.z = -Math.PI / 2;
  playBtn.position.set(0.02, 0, 0.09);

  group.add(plaque, inner, playBtn);
  addGroupInkOutlines(group, 1.05);
  return group;
}

/** Builds the 3/4 cutaway dollhouse room shell: warm tiled floor, 2 back walls, baseboard & window. */
export function buildCutawayRoomShell(
  roomConfig: RoomConfig,
  layout: RoomLayout,
): {
  readonly group: THREE.Group;
  readonly windowGlassMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const size = roomConfig.gridSize * ROOM_CELL_SIZE; // 8.0
  const half = size / 2; // 4.0
  const wallHeight = 3.1;
  const wallThick = 0.24;

  // Floor base slab
  const floorBaseColor = layout.floorColor || '#E8D5BD';
  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(size + wallThick * 2, 0.26, size + wallThick * 2),
    createToonMaterial(TOON_PALETTE.woodDark),
  );
  floorSlab.position.y = -0.14;
  floorSlab.receiveShadow = true;
  group.add(floorSlab);

  // Subtle checkerboard warm floor tiles (8x8)
  const tileMatA = createToonMaterial(floorBaseColor);
  const tileColorB = new THREE.Color(floorBaseColor).multiplyScalar(0.93);
  const tileMatB = createToonMaterial(tileColorB);
  const tileGeo = new THREE.BoxGeometry(ROOM_CELL_SIZE - 0.02, 0.04, ROOM_CELL_SIZE - 0.02);

  for (let r = 0; r < roomConfig.gridSize; r += 1) {
    for (let c = 0; c < roomConfig.gridSize; c += 1) {
      const tile = new THREE.Mesh(tileGeo, (r + c) % 2 === 0 ? tileMatA : tileMatB);
      tile.position.set(
        (c - (roomConfig.gridSize - 1) / 2) * ROOM_CELL_SIZE,
        -0.02,
        (r - (roomConfig.gridSize - 1) / 2) * ROOM_CELL_SIZE,
      );
      tile.receiveShadow = true;
      tile.userData = { skipOutline: true, isFloorTile: true };
      group.add(tile);
    }
  }

  // Back North Wall (z = -half) and Left West Wall (x = -half)
  const wallColor = layout.wallColor || TOON_PALETTE.cream;
  const wallMat = createToonMaterial(wallColor);
  const trimMat = createToonMaterial(TOON_PALETTE.woodDark);

  const northWall = new THREE.Mesh(
    new THREE.BoxGeometry(size + wallThick * 2, wallHeight, wallThick),
    wallMat,
  );
  northWall.position.set(0, wallHeight / 2, -half - wallThick / 2);
  northWall.receiveShadow = true;

  const westWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, wallHeight, size + wallThick * 2),
    wallMat,
  );
  westWall.position.set(-half - wallThick / 2, wallHeight / 2, 0);
  westWall.receiveShadow = true;

  // Baseboards
  const northTrim = new THREE.Mesh(new THREE.BoxGeometry(size, 0.16, 0.06), trimMat);
  northTrim.position.set(0, 0.08, -half + 0.02);
  const westTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, size), trimMat);
  westTrim.position.set(-half + 0.02, 0.08, 0);

  group.add(northWall, westWall, northTrim, westTrim);

  // Room-specific cozy rug
  const rugColor =
    roomConfig.roomId === 'studio'
      ? TOON_PALETTE.teal
      : roomConfig.roomId === 'living'
        ? TOON_PALETTE.brick
        : TOON_PALETTE.wood;
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.025, 2.4),
    createToonMaterial(rugColor),
  );
  rug.position.set(0.2, 0.014, 0.5);
  rug.receiveShadow = true;
  rug.userData = { skipOutline: true };
  group.add(rug);

  // Cutaway Window on West Wall (changes color dynamically with Morning/Noon/Afternoon/Night!)
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-half + 0.02, 1.75, -0.6);
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.38, 1.9), trimMat);
  const windowGlassMat = new THREE.MeshBasicMaterial({ color: '#DCEFFF' });
  const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.18, 1.68), windowGlassMat);
  winGlass.position.x = 0.04;
  winGlass.userData = { skipOutline: true };
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.07), trimMat);
  mullionV.position.x = 0.05;
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 1.7), trimMat);
  mullionH.position.x = 0.05;
  windowGroup.add(winFrame, winGlass, mullionV, mullionH);
  group.add(windowGroup);

  addGroupInkOutlines(windowGroup, 1.03);

  return { group, windowGlassMat };
}
