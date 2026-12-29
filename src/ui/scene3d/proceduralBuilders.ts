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
import {
  TOON_PALETTE,
  addGroupInkOutlines,
  createToonMaterial,
  getSoftFloorTexture,
} from './toonStyle';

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
 * full facial features (eyebrows, eyes, nose, mouth), 7 hairstyles, 6 outfits, and 6 accessories,
 * normalized to ~1.55 units tall with `#2E1E16` ink outlines.
 */
export function buildStylizedCharacter(look: CharacterLook): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinColor = look.skinColor || '#F3C9A5';
  const skinMat = createToonMaterial(skinColor);
  const skinDarkMat = createToonMaterial(new THREE.Color(skinColor).multiplyScalar(0.88));
  const outfitColor = look.outfitColor || TOON_PALETTE.wood;
  const outfitMat = createToonMaterial(outfitColor);
  const pantsMat = createToonMaterial('#354A60');
  const shoeMat = createToonMaterial('#F7F1E5');
  const hairMat = createToonMaterial(look.hairColor || '#3B2820');
  const whiteMat = createToonMaterial('#FFFFFF');
  const creamMat = createToonMaterial(TOON_PALETTE.cream);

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

  // Torso (6 distinct outfits)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.3), outfitMat);
  torso.position.y = 0.84;
  torso.castShadow = true;
  bodyPivot.add(torso);

  if (look.outfitId === 'outfit_blazer_pro') {
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.315), whiteMat);
    shirt.position.set(0, 0.9, 0.008);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.325), createToonMaterial(TOON_PALETTE.brick));
    tie.position.set(0, 0.88, 0.01);
    tie.userData = { skipOutline: true };
    bodyPivot.add(shirt, tie);
  } else if (look.outfitId === 'outfit_streetwear') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.32), creamMat);
    stripe.position.set(0, 0.78, 0);
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.32), createToonMaterial(TOON_PALETTE.wood));
    zip.position.set(0, 0.84, 0.005);
    zip.userData = { skipOutline: true };
    bodyPivot.add(stripe, zip);
  } else if (look.outfitId === 'outfit_chef_apron') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.06), creamMat);
    apron.position.set(0, 0.78, 0.16);
    const apronPocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.04), createToonMaterial(TOON_PALETTE.brick));
    apronPocket.position.set(0, 0.68, 0.19);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 12, Math.PI), creamMat);
    strap.position.set(0, 1.07, 0.08);
    strap.rotation.x = Math.PI * 0.2;
    bodyPivot.add(apron, apronPocket, strap);
  } else if (look.outfitId === 'outfit_legacy_jacket') {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.33), createToonMaterial('#E5B24C'));
    trim.position.set(0, 1.08, 0);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), createToonMaterial('#E5B24C'));
    crest.position.set(0.14, 0.94, 0.17);
    const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.315), creamMat);
    innerTee.position.set(0, 0.86, 0.005);
    bodyPivot.add(trim, crest, innerTee);
  } else if (look.outfitId === 'outfit_tee_home') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.05, 10), creamMat);
    collar.position.set(0, 1.12, 0.02);
    bodyPivot.add(collar);
  } else {
    // outfit_hoodie_casual
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), createToonMaterial(TOON_PALETTE.creamShadow));
    pocket.position.set(0, 0.72, 0.16);
    const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 6, 14), outfitMat);
    hoodRim.rotation.x = Math.PI / 2;
    hoodRim.position.set(0, 1.12, -0.02);
    bodyPivot.add(pocket, hoodRim);
  }

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.3, 4, 8);
  const handGeo = new THREE.SphereGeometry(0.075, 8, 8);
  const sleeveMat = look.outfitId === 'outfit_tee_home' ? skinMat : outfitMat;

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.33, 1.05, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, sleeveMat);
  leftArmMesh.position.y = -0.18;
  leftArmMesh.castShadow = true;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.y = -0.37;
  leftArm.add(leftArmMesh, leftHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.33, 1.05, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, sleeveMat);
  rightArmMesh.position.y = -0.18;
  rightArmMesh.castShadow = true;
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.y = -0.37;
  rightArm.add(rightArmMesh, rightHand);

  const phoneMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.19, 0.025),
    createToonMaterial('#2B3A4B', { emissive: TOON_PALETTE.pcGlow, emissiveIntensity: 0.45 }),
  );
  phoneMesh.position.set(0, -0.38, 0.09);
  phoneMesh.visible = false;
  rightArm.add(phoneMesh);

  bodyPivot.add(leftArm, rightArm);

  // Chest accessories (camera strap)
  if (look.accessoryId === 'acc_camera_strap') {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.33), createToonMaterial('#2E1E16'));
    strap.position.set(0, 0.88, 0);
    strap.rotation.z = -0.58;
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.1), createToonMaterial(TOON_PALETTE.slate));
    camBody.position.set(0.06, 0.78, 0.19);
    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10), createToonMaterial(TOON_PALETTE.teal));
    camLens.rotation.x = Math.PI / 2;
    camLens.position.set(0.06, 0.78, 0.25);
    bodyPivot.add(strap, camBody, camLens);
  }

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.34, 0);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 14), skinMat);
  headMesh.scale.set(1, 1.02, 0.96);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Subtle rosy cheeks (flat comic dots)
  const cheekMat = createToonMaterial('#E89A82');
  const cheekGeo = new THREE.CircleGeometry(0.036, 10);
  const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
  cheekL.position.set(-0.145, -0.045, 0.21);
  cheekL.rotation.y = -0.4;
  cheekL.userData = { skipOutline: true };
  const cheekR = new THREE.Mesh(cheekGeo, cheekMat);
  cheekR.position.set(0.145, -0.045, 0.21);
  cheekR.rotation.y = 0.4;
  cheekR.userData = { skipOutline: true };
  headGroup.add(cheekL, cheekR);

  // ---- Eyebrows (4 styles) ----
  const browMat = createToonMaterial(look.hairColor || TOON_PALETTE.ink);
  const browThick = look.eyebrowId === 'brow_arched_bold' ? 0.028 : 0.018;
  const browGeo = new THREE.BoxGeometry(0.082, browThick, 0.02);
  const browL = new THREE.Mesh(browGeo, browMat);
  const browR = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.088, 0.095, 0.225);
  browR.position.set(0.088, 0.095, 0.225);
  if (look.eyebrowId === 'brow_determined') {
    browL.rotation.z = -0.22;
    browR.rotation.z = 0.22;
  } else if (look.eyebrowId === 'brow_soft_curve') {
    browL.rotation.z = 0.16;
    browR.rotation.z = -0.16;
    browL.position.y = 0.105;
    browR.position.y = 0.105;
  } else if (look.eyebrowId === 'brow_arched_bold') {
    browL.rotation.z = 0.08;
    browR.rotation.z = -0.08;
  }
  browL.userData = { skipOutline: true };
  browR.userData = { skipOutline: true };
  headGroup.add(browL, browR);

  // ---- Eyes (5 styles) ----
  const eyeColor =
    look.eyeId === 'eye_sparkle_star'
      ? '#1D72C8'
      : look.eyeId === 'eye_focus_pro'
        ? '#1A2B3C'
        : TOON_PALETTE.ink;
  const eyeMat = createToonMaterial(eyeColor);
  const eyeScaleX = look.eyeId === 'eye_almond_sharp' ? 1.25 : 1.0;
  const eyeScaleY =
    look.eyeId === 'eye_chill_half'
      ? 0.65
      : look.eyeId === 'eye_sparkle_star'
        ? 1.18
        : 1.0;

  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), eyeMat);
    eye.scale.set(eyeScaleX, eyeScaleY, 0.65);
    eye.position.set(side * 0.086, 0.024, 0.228);
    eye.userData = { skipOutline: true };
    headGroup.add(eye);

    // Crisp comic catchlight dot
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), whiteMat);
    glint.position.set(side * 0.086 + 0.01, 0.034, 0.248);
    glint.userData = { skipOutline: true };
    headGroup.add(glint);

    if (look.eyeId === 'eye_sparkle_star') {
      const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), whiteMat);
      glint2.position.set(side * 0.086 - 0.011, 0.015, 0.248);
      glint2.userData = { skipOutline: true };
      headGroup.add(glint2);
    }

    if (look.eyeId === 'eye_chill_half') {
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 0.026), skinMat);
      lid.position.set(side * 0.086, 0.045, 0.236);
      lid.userData = { skipOutline: true };
      headGroup.add(lid);
    }
  }

  // ---- Nose (3 styles) ----
  if (look.noseId === 'nose_sharp') {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 4), skinDarkMat);
    nose.rotation.x = Math.PI * 0.35;
    nose.position.set(0, -0.025, 0.248);
    nose.userData = { skipOutline: true };
    headGroup.add(nose);
  } else if (look.noseId === 'nose_button') {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinDarkMat);
    nose.position.set(0, -0.032, 0.246);
    nose.userData = { skipOutline: true };
    headGroup.add(nose);
  } else {
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.025), skinDarkMat);
    nose.position.set(0, -0.03, 0.242);
    nose.userData = { skipOutline: true };
    headGroup.add(nose);
  }

  // ---- Mouth (5 styles) ----
  const mouthMat = createToonMaterial(TOON_PALETTE.brick);
  if (look.mouthId === 'mouth_grin_big') {
    const grin = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.045, 0.022), whiteMat);
    grin.position.set(0, -0.095, 0.228);
    grin.userData = { skipOutline: true };
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.055, 0.015), mouthMat);
    rim.position.set(0, -0.095, 0.224);
    rim.userData = { skipOutline: true };
    headGroup.add(rim, grin);
  } else if (look.mouthId === 'mouth_laugh_open') {
    const open = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mouthMat);
    open.scale.set(1.25, 0.9, 0.4);
    open.position.set(0, -0.1, 0.228);
    open.userData = { skipOutline: true };
    headGroup.add(open);
  } else if (look.mouthId === 'mouth_cat_w') {
    const leftW = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.008, 6, 10, Math.PI), mouthMat);
    leftW.rotation.z = Math.PI;
    leftW.position.set(-0.024, -0.092, 0.232);
    leftW.userData = { skipOutline: true };
    const rightW = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.008, 6, 10, Math.PI), mouthMat);
    rightW.rotation.z = Math.PI;
    rightW.position.set(0.024, -0.092, 0.232);
    rightW.userData = { skipOutline: true };
    headGroup.add(leftW, rightW);
  } else if (look.mouthId === 'mouth_calm_line') {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.02), mouthMat);
    line.position.set(0, -0.095, 0.23);
    line.userData = { skipOutline: true };
    headGroup.add(line);
  } else {
    // mouth_smile
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 6, 12, Math.PI), mouthMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.082, 0.228);
    smile.userData = { skipOutline: true };
    headGroup.add(smile);
  }

  // ---- Hair (7 styles) ----
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCap.position.set(0, 0.032, -0.01);
  headGroup.add(hairCap);

  switch (look.hairId) {
    case 'hair_bob_cozy': {
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.34), hairMat);
      sideL.position.set(-0.22, -0.06, -0.04);
      const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.34), hairMat);
      sideR.position.set(0.22, -0.06, -0.04);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.16), hairMat);
      back.position.set(0, -0.06, -0.17);
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.11), hairMat);
      bangs.position.set(0, 0.16, 0.18);
      headGroup.add(sideL, sideR, back, bangs);
      break;
    }
    case 'hair_long_wave': {
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.22), hairMat);
      backHair.position.set(0, -0.18, -0.16);
      const lockL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.12), hairMat);
      lockL.position.set(-0.22, -0.12, 0.05);
      const lockR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.12), hairMat);
      lockR.position.set(0.22, -0.12, 0.05);
      headGroup.add(backHair, lockL, lockR);
      break;
    }
    case 'hair_spiky_gamer': {
      for (let i = -1; i <= 1; i += 1) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), hairMat);
        spike.position.set(i * 0.11, 0.29, 0.04);
        spike.rotation.z = -i * 0.26;
        headGroup.add(spike);
      }
      const frontSpike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 5), hairMat);
      frontSpike.position.set(0, 0.21, 0.2);
      frontSpike.rotation.x = 0.65;
      headGroup.add(frontSpike);
      break;
    }
    case 'hair_bun_studio': {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), hairMat);
      bun.position.set(0, 0.34, -0.06);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 14), createToonMaterial(TOON_PALETTE.brick));
      tie.rotation.x = Math.PI / 2;
      tie.position.set(0, 0.26, -0.06);
      headGroup.add(bun, tie);
      break;
    }
    case 'hair_ponytail_travel': {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 6, 8), hairMat);
      tail.position.set(0, -0.04, -0.32);
      tail.rotation.x = 0.45;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 12), createToonMaterial(TOON_PALETTE.wood));
      band.position.set(0, 0.09, -0.25);
      headGroup.add(tail, band);
      break;
    }
    case 'hair_legacy_prism': {
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.12), hairMat);
      bangs.position.set(0, 0.16, 0.18);
      const streak = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.16), createToonMaterial(TOON_PALETTE.wood));
      streak.position.set(0.12, 0.2, 0.14);
      streak.rotation.z = -0.2;
      const crestTuft = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 6), hairMat);
      crestTuft.position.set(-0.04, 0.3, 0.04);
      headGroup.add(bangs, streak, crestTuft);
      break;
    }
    default: {
      // hair_short_neat
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.12), hairMat);
      bangs.position.set(0, 0.155, 0.175);
      headGroup.add(bangs);
      break;
    }
  }

  // ---- Head / Face Accessories ----
  if (look.accessoryId === 'acc_glasses_round') {
    const glassMat = createToonMaterial('#2E1E16');
    const ringGeo = new THREE.TorusGeometry(0.062, 0.013, 6, 14);
    const gL = new THREE.Mesh(ringGeo, glassMat);
    gL.position.set(-0.086, 0.024, 0.242);
    gL.userData = { skipOutline: true };
    const gR = new THREE.Mesh(ringGeo, glassMat);
    gR.position.set(0.086, 0.024, 0.242);
    gR.userData = { skipOutline: true };
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.014), glassMat);
    bridge.position.set(0, 0.028, 0.242);
    bridge.userData = { skipOutline: true };
    headGroup.add(gL, gR, bridge);
  } else if (look.accessoryId === 'acc_headset_streamer') {
    const hsMat = createToonMaterial(TOON_PALETTE.teal);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.028, 6, 18, Math.PI), hsMat);
    band.position.set(0, 0.05, 0);
    const cupGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.055, 10);
    const cupL = new THREE.Mesh(cupGeo, hsMat);
    cupL.position.set(-0.265, 0.01, 0);
    cupL.rotation.z = Math.PI / 2;
    const cupR = new THREE.Mesh(cupGeo, hsMat);
    cupR.position.set(0.265, 0.01, 0);
    cupR.rotation.z = Math.PI / 2;
    const mic = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.16), createToonMaterial(TOON_PALETTE.ink));
    mic.position.set(-0.22, -0.07, 0.12);
    mic.rotation.y = 0.4;
    headGroup.add(band, cupL, cupR, mic);
  } else if (look.accessoryId === 'acc_cap_outdoor') {
    const capMat = createToonMaterial(TOON_PALETTE.brick);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.278, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      capMat,
    );
    dome.position.set(0, 0.07, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.22), createToonMaterial(TOON_PALETTE.wood));
    visor.position.set(0, 0.14, 0.24);
    visor.rotation.x = 0.12;
    headGroup.add(dome, visor);
  } else if (look.accessoryId === 'acc_legacy_earpiece') {
    const goldMat = createToonMaterial('#E5B24C');
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 0.06), goldMat);
    pod.position.set(0.255, 0.0, 0.02);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.14), goldMat);
    boom.position.set(0.22, -0.05, 0.11);
    boom.rotation.y = -0.35;
    headGroup.add(pod, boom);
  }

  bodyPivot.add(headGroup);
  addGroupInkOutlines(bodyPivot, 1.055);

  normalizeModelToSlot(bodyPivot, { width: 0.74, height: 1.55, depth: 0.56 });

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
  readonly pcScreenMat?: THREE.MeshStandardMaterial;
  readonly ringlightMat?: THREE.MeshStandardMaterial;
  readonly lampBulbMat?: THREE.MeshStandardMaterial;
}

function buildGeometryForPreset(
  preset: ProceduralFallbackPreset | 'wardrobe_mirror' | 'clutter_pile' | 'floor_lamp',
  accentColor: string,
  itemId?: string,
): BuiltFurnitureResult {
  const group = new THREE.Group();
  let pcScreenMat: THREE.MeshStandardMaterial | undefined;
  let ringlightMat: THREE.MeshStandardMaterial | undefined;
  let lampBulbMat: THREE.MeshStandardMaterial | undefined;

  const woodMat = createToonMaterial(TOON_PALETTE.wood);
  const woodDarkMat = createToonMaterial(TOON_PALETTE.woodDark);
  const brickMat = createToonMaterial(TOON_PALETTE.brick);
  const tealMat = createToonMaterial(TOON_PALETTE.teal);
  const creamMat = createToonMaterial(TOON_PALETTE.cream);
  const slateMat = createToonMaterial(TOON_PALETTE.slate);
  const accentMat = createToonMaterial(accentColor);

  switch (preset) {
    case 'desk_pc': {
      const isDual = itemId === 'furn_desk_dual_monitor';
      const isPro = itemId === 'furn_desk_pro_battlestation';

      const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.85), accentMat);
      top.position.set(0, 0.74, 0);
      top.castShadow = true;
      top.receiveShadow = true;
      group.add(top);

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

      pcScreenMat = createToonMaterial('#5FA8C4', {
        emissive: TOON_PALETTE.pcGlow,
        emissiveIntensity: 0.25,
      });

      if (isDual || isPro) {
        // Multi-monitor studio setup
        for (const offset of isPro ? [-0.52, 0, 0.52] : [-0.34, 0.24]) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), slateMat);
          st.position.set(offset, 0.9, -0.2);
          const fr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.06), slateMat);
          fr.position.set(offset, 1.14, -0.2);
          fr.rotation.y = -offset * 0.35;
          const sc = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.35, 0.02), pcScreenMat);
          sc.position.set(offset, 1.14, -0.165);
          sc.rotation.y = -offset * 0.35;
          sc.userData = { skipOutline: true };
          group.add(st, fr, sc);
        }
        if (isPro) {
          // Boom mic arm
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), brickMat);
          arm.position.set(-0.74, 1.0, 0.1);
          arm.rotation.z = -0.35;
          const micHead = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 8), slateMat);
          micHead.position.set(-0.56, 1.18, 0.12);
          group.add(arm, micHead);
        }
      } else {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), slateMat);
        stand.position.set(-0.08, 0.9, -0.18);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.07), slateMat);
        frame.position.set(-0.08, 1.15, -0.18);
        frame.castShadow = true;
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.44, 0.02), pcScreenMat);
        screen.position.set(-0.08, 1.15, -0.135);
        screen.userData = { skipOutline: true };
        group.add(stand, frame, screen);
      }

      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.48), isPro ? brickMat : tealMat);
      tower.position.set(0.64, 1.03, -0.06);
      tower.castShadow = true;
      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.18), creamMat);
      kb.position.set(-0.1, 0.81, 0.15);
      const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.12), brickMat);
      mouse.position.set(0.26, 0.81, 0.15);
      group.add(tower, kb, mouse);

      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.06, 10), brickMat);
      lampBase.position.set(-0.7, 0.82, -0.15);
      const lampNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), woodDarkMat);
      lampNeck.position.set(-0.7, 1.0, -0.15);
      lampBulbMat = createToonMaterial(TOON_PALETTE.warmBulb, {
        emissive: TOON_PALETTE.warmBulb,
        emissiveIntensity: 0.15,
      });
      const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.18, 10), lampBulbMat);
      lampShade.position.set(-0.64, 1.18, -0.12);
      lampShade.rotation.z = -0.35;
      group.add(lampBase, lampNeck, lampShade);
      break;
    }

    case 'tripod_ringlight': {
      const isSoftbox = itemId === 'furn_tripod_softbox';
      const isCinema = itemId === 'furn_tripod_cinema';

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

      if (isSoftbox) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.26), slateMat);
        box.position.set(0, 1.54, -0.04);
        const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.03), ringlightMat);
        diffuser.position.set(0, 1.54, 0.095);
        diffuser.userData = { skipOutline: true };
        group.add(box, diffuser);
      } else if (isCinema) {
        const rig = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.38), slateMat);
        rig.position.set(0, 1.54, -0.02);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.18, 12), woodDarkMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, 1.54, 0.22);
        const topLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), ringlightMat);
        topLight.position.set(0, 1.76, 0.04);
        group.add(rig, lens, topLight);
      } else {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 20), ringlightMat);
        ring.position.set(0, 1.54, 0);
        ring.castShadow = true;
        const cam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), brickMat);
        cam.position.set(0, 1.54, -0.04);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), slateMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, 1.54, 0.05);
        group.add(ring, cam, lens);
      }
      break;
    }

    case 'sofa_cozy': {
      const isLShape = itemId === 'furn_sofa_lshape';
      const isPodcast = itemId === 'furn_sofa_podcast_lounge';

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
      group.add(base, back, armL, armR, pillow1, pillow2);

      if (isLShape) {
        const chaise = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.34, 0.68), accentMat);
        chaise.position.set(0.6, 0.27, 0.68);
        group.add(chaise);
      }
      if (isPodcast) {
        const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.32, 0.42), woodMat);
        coffeeTbl.position.set(0, 0.18, 0.72);
        const micStand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.32, 8), slateMat);
        micStand.position.set(0, 0.5, 0.72);
        group.add(coffeeTbl, micStand);
      }
      break;
    }

    case 'bed_frame': {
      const isPremium = itemId === 'furn_bed_loft_premium';
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.28, 1.92), accentMat);
      frame.position.set(0, 0.2, 0);
      frame.castShadow = true;
      const headboard = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, isPremium ? 0.92 : 0.72, 0.14),
        woodDarkMat,
      );
      headboard.position.set(0, isPremium ? 0.56 : 0.46, -0.9);
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.26, 1.76), creamMat);
      mattress.position.set(0, 0.42, 0.02);
      const blanket = new THREE.Mesh(
        new THREE.BoxGeometry(1.28, 0.28, 1.12),
        isPremium ? tealMat : brickMat,
      );
      blanket.position.set(0, 0.44, 0.34);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.34), createToonMaterial('#FFFFFF'));
      pillow.position.set(0, 0.58, -0.58);
      group.add(frame, headboard, mattress, blanket, pillow);
      if (isPremium) {
        const throwPillow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.18), brickMat);
        throwPillow.position.set(0, 0.64, -0.34);
        group.add(throwPillow);
      }
      break;
    }

    case 'kitchen_counter': {
      const isIsland = itemId === 'furn_kitchen_island';
      const isChef = itemId === 'furn_kitchen_chef_studio';
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.84, 0.8), accentMat);
      cabinet.position.set(0, 0.42, 0);
      cabinet.castShadow = true;
      const countertop = new THREE.Mesh(
        new THREE.BoxGeometry(2.18, 0.08, 0.88),
        isIsland ? creamMat : woodMat,
      );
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
      if (isChef) {
        const pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 10), tealMat);
        pot2.position.set(-0.08, 1.03, -0.05);
        group.add(pot2);
      }
      break;
    }

    case 'fridge_unit': {
      const isDouble = itemId === 'furn_fridge_smart_double';
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(isDouble ? 0.98 : 0.82, 1.76, 0.76),
        accentMat,
      );
      body.position.set(0, 0.88, 0);
      body.castShadow = true;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(isDouble ? 1.0 : 0.84, 0.03, 0.04), slateMat);
      seam.position.set(0, 1.24, 0.37);
      const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.07), woodDarkMat);
      handleTop.position.set(0.28, 1.44, 0.4);
      const handleBot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.07), woodDarkMat);
      handleBot.position.set(0.28, 0.95, 0.4);
      group.add(body, seam, handleTop, handleBot);
      if (isDouble) {
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.32, 0.03),
          createToonMaterial(TOON_PALETTE.teal),
        );
        screen.position.set(-0.2, 1.42, 0.38);
        screen.userData = { skipOutline: true };
        group.add(screen);
      } else {
        const magnet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.02), brickMat);
        magnet.position.set(-0.14, 1.46, 0.39);
        magnet.userData = { skipOutline: true };
        group.add(magnet);
      }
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
      if (itemId === 'decor_coffee_bar') {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.45), accentMat);
        stand.position.y = 0.36;
        const machine = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.28), slateMat);
        machine.position.set(-0.14, 0.88, 0);
        const carafe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 10), brickMat);
        carafe.position.set(0.2, 0.81, 0.05);
        group.add(stand, machine, carafe);
      } else if (itemId === 'decor_spice_rack') {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.34), accentMat);
        rack.position.y = 0.42;
        for (let i = 0; i < 3; i += 1) {
          const jar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8),
            i === 1 ? brickMat : i === 2 ? tealMat : creamMat,
          );
          jar.position.set(-0.2 + i * 0.2, 0.92, 0);
          group.add(jar);
        }
        group.add(rack);
      } else {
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
      }
      break;
    }

    case 'bookshelf': {
      const isTrophyCase = itemId === 'decor_trophy_case';
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.65, 0.38), accentMat);
      frame.position.y = 0.825;
      frame.castShadow = true;
      group.add(frame);
      if (isTrophyCase) {
        for (let i = 0; i < 3; i += 1) {
          const cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.09, 0.06, 0.22, 8),
            createToonMaterial(i === 1 ? '#E5B24C' : '#CBD5E1'),
          );
          cup.position.set(-0.28 + i * 0.28, 1.24, 0.1);
          group.add(cup);
        }
      } else {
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
      }
      break;
    }

    case 'neon_sign': {
      if (itemId === 'decor_acoustic_panels') {
        for (let i = -2; i <= 2; i += 1) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.08), woodMat);
          slat.position.set(i * 0.2, 0.28, 0);
          group.add(slat);
        }
      } else if (itemId === 'decor_led_hex_wall') {
        for (const [hx, hy, col] of [
          [-0.24, 0.22, TOON_PALETTE.teal],
          [0, 0.36, TOON_PALETTE.wood],
          [0.24, 0.22, TOON_PALETTE.brick],
        ] as const) {
          const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 6), createToonMaterial(col));
          hex.rotation.x = Math.PI / 2;
          hex.position.set(hx, hy, 0);
          group.add(hex);
        }
      } else {
        const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.38, 0.1), brickMat);
        plaque.position.y = 0.22;
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.04), creamMat);
        badge.position.set(0, 0.22, 0.06);
        badge.userData = { skipOutline: true };
        group.add(plaque, badge);
      }
      break;
    }

    case 'clutter_pile': {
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

  const built = buildGeometryForPreset(preset, color, params.itemId);
  normalizeModelToSlot(built.group, targetSize);
  return built;
}

/**
 * Builds a clickable room doorway:
 * - On back walls (`row === 0` or `col === 0`): full cozy wooden door frame + panel + knob.
 * - On open cutaway edges (`row === 7` or `col === 7`): low-profile threshold mat & welcome step
 *   so it never obstructs the cutaway camera or crowds adjacent furniture like the bed.
 */
export function buildRoomDoorMesh(door: RoomDoorDefinition): THREE.Group {
  const group = new THREE.Group();
  const isFront = Boolean(door.opensOutdoorTrip);
  const isCutawayEdge = door.tile.row === 7 || door.tile.col === 7;
  const frameMat = createToonMaterial(isFront ? TOON_PALETTE.brick : TOON_PALETTE.woodDark);
  const panelMat = createToonMaterial(isFront ? TOON_PALETTE.teal : TOON_PALETTE.wood);
  const knobMat = createToonMaterial(TOON_PALETTE.warmBulb);

  if (isCutawayEdge) {
    // Low-profile cutaway doorway threshold + welcome doormat (keeps cutaway diorama clean & open)
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.24), frameMat);
    sill.position.set(0, 0.04, 0);
    sill.receiveShadow = true;
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.045, 0.52),
      isFront ? panelMat : createToonMaterial(TOON_PALETTE.wood),
    );
    mat.position.set(0, 0.025, 0.34);
    mat.receiveShadow = true;

    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.22, 3),
      createToonMaterial(isFront ? TOON_PALETTE.green : TOON_PALETTE.cream),
    );
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.set(0, 0.06, 0.34);

    // Two subtle low doorway jamb posts at floor level
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.22), frameMat);
    postL.position.set(-0.56, 0.17, 0);
    postL.castShadow = true;
    const postR = postL.clone();
    postR.position.x = 0.56;

    group.add(sill, mat, arrow, postL, postR);
    normalizeModelToSlot(group, { width: 1.24, height: 0.36, depth: 0.78 });
    return group;
  }

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.02, 0.16), frameMat);
  frame.position.y = 1.01;
  frame.castShadow = true;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.88, 0.12), panelMat);
  panel.position.set(0, 0.95, 0.03);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), knobMat);
  knob.position.set(0.32, 0.96, 0.12);
  group.add(frame, panel, knob);

  if (isFront) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 0.44), frameMat);
    awning.position.set(0, 2.04, 0.18);
    awning.rotation.x = 0.2;
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.03, 0.56),
      createToonMaterial(TOON_PALETTE.wood),
    );
    mat.position.set(0, 0.015, 0.42);
    group.add(awning, mat);
  }

  addGroupInkOutlines(group, 1.02);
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
  const size = roomConfig.gridSize * ROOM_CELL_SIZE;
  const half = size / 2;
  const wallHeight = 3.1;
  const wallThick = 0.24;

  const floorBaseColor = layout.floorColor || '#E8D5BD';
  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(size + wallThick * 2, 0.26, size + wallThick * 2),
    createToonMaterial(TOON_PALETTE.woodDark, { roughness: 0.9, metalness: 0.03 }),
  );
  floorSlab.position.y = -0.14;
  floorSlab.receiveShadow = true;
  group.add(floorSlab);

  const floorTex = getSoftFloorTexture(roomConfig.roomId, floorBaseColor);
  const floorSurfaceMat = createToonMaterial(floorTex ? '#FFFFFF' : floorBaseColor, {
    map: floorTex,
    roughness: 0.88,
    metalness: 0.03,
  });
  const floorSurface = new THREE.Mesh(new THREE.PlaneGeometry(size, size), floorSurfaceMat);
  floorSurface.rotation.x = -Math.PI / 2;
  floorSurface.position.y = 0.001;
  floorSurface.receiveShadow = true;
  floorSurface.userData = { skipOutline: true, isFloorTile: true };
  group.add(floorSurface);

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

  const northTrim = new THREE.Mesh(new THREE.BoxGeometry(size, 0.16, 0.06), trimMat);
  northTrim.position.set(0, 0.08, -half + 0.02);
  const westTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, size), trimMat);
  westTrim.position.set(-half + 0.02, 0.08, 0);

  group.add(northWall, westWall, northTrim, westTrim);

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
