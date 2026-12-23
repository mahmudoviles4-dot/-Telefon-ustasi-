import * as THREE from 'three';

export interface CustomerCharacterRefs {
  root: THREE.Group;
  head: THREE.Group;
  mouth: THREE.Mesh;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  heldPhone: THREE.Mesh;
  hitMesh: THREE.Mesh;
  dispose: () => void;
}

const MALE_JACKET_COLORS = [
  '#243447', // navy
  '#3f302c', // espresso brown
  '#2a3d35', // olive pine
  '#475569', // slate grey
  '#7c2d12', // rust bomber
  '#1e3a5f', // denim blue
  '#365314', // army green
  '#3b2f4a', // plum charcoal
  '#854d0e', // mustard tan
  '#1f2937', // charcoal
];

const FEMALE_JACKET_COLORS = [
  '#7c2d3f', // burgundy coat
  '#1e5263', // teal blazer
  '#5b4668', // dusty plum
  '#8a5a44', // camel terracotta
  '#2e5c4e', // emerald sage
  '#3d4f6e', // cobalt slate
  '#a16278', // rosewood
  '#9c8266', // beige trench
  '#384152', // graphite
  '#6b4e3d', // mocha
];

const SHIRT_COLORS = ['#e2e8f0', '#f8fafc', '#cbd5e1', '#fef3c7', '#dbeafe', '#fce7f3', '#dcfce7', '#334155'];
const PANTS_COLORS = ['#161a22', '#1e293b', '#2b3a4a', '#3f362c', '#292524', '#374151'];
const SKIN_TONES = ['#e2bc9c', '#d6a682', '#c89672', '#b98660', '#e7c5a9', '#c2906c'];
const HAIR_COLORS = ['#181410', '#2b2018', '#1f1b18', '#3d2c1f', '#4a3222', '#26211e'];
const SCARF_COLORS = ['#94a3b8', '#7f1d1d', '#1e3a5f', '#14532d', '#78350f', '#581c87', '#c2410c', '#cbd5e1'];

export function buildCustomer3D(seedName: string, isFemale = false, isLaptop = false): CustomerCharacterRefs {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  let hash = 0;
  for (let i = 0; i < seedName.length; i++) {
    hash = (hash * 37 + seedName.charCodeAt(i) * (i + 3)) | 0;
  }
  hash = Math.abs(hash);
  const pick = <T>(arr: T[], shift: number): T => arr[(hash >> shift) % arr.length];

  const jacketPool = isFemale ? FEMALE_JACKET_COLORS : MALE_JACKET_COLORS;
  const jacketCol = pick(jacketPool, 0);
  const shirtCol = pick(SHIRT_COLORS, 3);
  const pantsCol = pick(PANTS_COLORS, 5);
  const skinCol = pick(SKIN_TONES, 2);
  const hairCol = pick(HAIR_COLORS, 4);
  const accentCol = pick(SCARF_COLORS, 6);

  const hasGlasses = ((hash >> 7) % 3) === 0;
  const hasBag = ((hash >> 8) % 2) === 0;
  const hasWatch = ((hash >> 9) % 2) === 0;
  const maleHatStyle = !isFemale ? (hash >> 10) % 4 : 0; // 0 none, 1 doppi, 2 cap, 3 beanie
  const hasBeard = !isFemale && maleHatStyle !== 2 && ((hash >> 11) % 3) === 0;
  const femaleStyle = isFemale ? (hash >> 10) % 3 : 0; // 0 long hair, 1 ponytail, 2 hijab/scarf
  const collarStyle = (hash >> 12) % 3; // 0 open jacket, 1 zip hoodie/neck scarf, 2 v-neck sweater

  const jacketMat = track(new THREE.MeshStandardMaterial({ color: jacketCol, roughness: 0.8, metalness: 0.04 }));
  const shirtMat = track(new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.86 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: pantsCol, roughness: 0.84 }));
  const skinMat = track(new THREE.MeshStandardMaterial({ color: skinCol, roughness: 0.62, metalness: 0.02 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.88 }));
  const accentMat = track(new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.82 }));
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: '#11151b' }));
  const mouthMat = track(new THREE.MeshBasicMaterial({ color: '#6b3a36' }));
  const metalMat = track(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 }));

  const root = new THREE.Group();
  const heightScale = 0.94 + ((hash % 13) / 100);
  const widthScale = isFemale ? 0.92 + (((hash >> 3) % 7) / 100) : 0.98 + (((hash >> 3) % 9) / 100);

  // Legs (standing behind desk floor)
  const legGeo = track(new THREE.CylinderGeometry(0.108, 0.092, 1.35, 14));
  [-0.14, 0.14].forEach((ox) => {
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.set(ox, -0.65, 0);
    root.add(leg);
  });

  // Torso jacket + varied inner layer
  const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.58 * widthScale, 0.84, 0.30)), jacketMat);
  torso.position.y = 0.42;
  torso.castShadow = true;
  root.add(torso);

  if (collarStyle === 0) {
    const shirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.24 * widthScale, 0.42, 0.315)), shirtMat);
    shirt.position.set(0, 0.60, 0.01);
    root.add(shirt);
    // Jacket lapels
    [-0.15, 0.15].forEach((ox) => {
      const lapel = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.38, 0.03)), jacketMat);
      lapel.position.set(ox * widthScale, 0.61, 0.155);
      lapel.rotation.z = ox > 0 ? -0.18 : 0.18;
      root.add(lapel);
    });
  } else if (collarStyle === 1) {
    // Cozy scarf / collar ring
    const scarf = new THREE.Mesh(track(new THREE.TorusGeometry(0.13, 0.055, 10, 18)), accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.82, 0.02);
    root.add(scarf);
    const scarfTail = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.32, 0.03)), accentMat);
    scarfTail.position.set(0.08, 0.64, 0.16);
    scarfTail.rotation.z = -0.1;
    root.add(scarfTail);
  } else {
    // Sweater/polo front panel + zipper line
    const inner = new THREE.Mesh(track(new THREE.BoxGeometry(0.16 * widthScale, 0.24, 0.315)), shirtMat);
    inner.position.set(0, 0.70, 0.01);
    root.add(inner);
    const zip = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.56, 0.02)), metalMat);
    zip.position.set(0, 0.30, 0.155);
    root.add(zip);
  }

  // Optional crossbody bag strap
  if (hasBag) {
    const strap = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.92, 0.325)), pantsMat);
    strap.position.set(0, 0.45, 0);
    strap.rotation.z = -0.58;
    root.add(strap);
  }

  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.084, 0.094, 0.18, 14)), skinMat);
  neck.position.set(0, 0.90, 0);
  root.add(neck);

  // Head group (nods while talking!)
  const head = new THREE.Group();
  head.position.set(0, 1.12, 0);
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.195, 22, 20)), skinMat);
  skull.scale.set(0.92, 1.08, 0.98);
  skull.castShadow = true;
  head.add(skull);

  // Ears
  [-0.175, 0.175].forEach((ox) => {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.038, 10, 10)), skinMat);
    ear.position.set(ox, 0.0, -0.01);
    ear.scale.set(0.55, 1.0, 0.8);
    head.add(ear);
  });

  // Hair / Headwear variety
  if (isFemale && femaleStyle === 2) {
    // Neat headscarf / hijab framing face
    const wrap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.214, 20, 18, 0, Math.PI * 2, 0, Math.PI * 0.78)),
      accentMat
    );
    wrap.position.set(0, 0.025, -0.025);
    head.add(wrap);
    const drape = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.23, 0.34, 16)), accentMat);
    drape.position.set(0, -0.18, -0.04);
    head.add(drape);
  } else {
    const hair = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.205, 20, 14, 0, Math.PI * 2, 0, isFemale ? Math.PI * 0.62 : Math.PI * 0.5)),
      hairMat
    );
    hair.position.set(0, 0.035, -0.02);
    head.add(hair);

    if (isFemale && femaleStyle === 0) {
      const backHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.44, 0.15)), hairMat);
      backHair.position.set(0, -0.08, -0.14);
      head.add(backHair);
    } else if (isFemale && femaleStyle === 1) {
      const tail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.08, 0.34, 10)), hairMat);
      tail.position.set(0, -0.06, -0.22);
      tail.rotation.x = 0.35;
      head.add(tail);
    }

    if (!isFemale && maleHatStyle === 1) {
      // Classic Uzbek square-ish do'ppi
      const doppiMat = track(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.75 }));
      const doppiTrim = track(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.6 }));
      const doppi = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.175, 0.085, 4)), doppiMat);
      doppi.position.set(0, 0.17, 0);
      doppi.rotation.y = Math.PI / 4;
      const trim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.155, 0.178, 0.018, 4)), doppiTrim);
      trim.position.set(0, 0.135, 0);
      trim.rotation.y = Math.PI / 4;
      head.add(doppi, trim);
    } else if (!isFemale && maleHatStyle === 2) {
      // Baseball cap
      const cap = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.208, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46)),
        accentMat
      );
      cap.position.set(0, 0.06, 0);
      const brim = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.018, 0.16)), accentMat);
      brim.position.set(0, 0.095, 0.21);
      brim.rotation.x = 0.1;
      head.add(cap, brim);
    } else if (!isFemale && maleHatStyle === 3) {
      // Knit beanie
      const beanie = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.212, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
        accentMat
      );
      beanie.position.set(0, 0.055, -0.01);
      const cuff = new THREE.Mesh(track(new THREE.TorusGeometry(0.19, 0.028, 8, 18)), accentMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.075, -0.005);
      head.add(beanie, cuff);
    }
  }

  // Optional beard/stubble on men
  if (hasBeard) {
    const beard = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.42)),
      hairMat
    );
    beard.scale.set(0.96, 1.0, 0.96);
    beard.position.set(0, -0.04, 0.032);
    head.add(beard);
  }

  // Eyes, eyebrows, nose & animated mouth
  [-0.066, 0.066].forEach((ox) => {
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 10, 10)), eyeMat);
    eye.position.set(ox, 0.03, 0.175);
    const brow = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.012, 0.015)), hairMat);
    brow.position.set(ox, 0.068, 0.178);
    brow.rotation.z = ox > 0 ? -0.08 : 0.08;
    head.add(eye, brow);
  });

  if (hasGlasses) {
    const rimGeo = track(new THREE.TorusGeometry(0.042, 0.006, 8, 16));
    const lRim = new THREE.Mesh(rimGeo, metalMat);
    lRim.position.set(-0.066, 0.03, 0.192);
    const rRim = new THREE.Mesh(rimGeo, metalMat);
    rRim.position.set(0.066, 0.03, 0.192);
    const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.008, 0.008)), metalMat);
    bridge.position.set(0, 0.032, 0.194);
    head.add(lRim, rRim, bridge);
  }

  const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.062, 0.04)), skinMat);
  nose.position.set(0, -0.012, 0.192);
  head.add(nose);

  const mouth = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.014, 0.015)), mouthMat);
  mouth.position.set(0, -0.082, 0.178);
  head.add(mouth);

  root.add(head);

  // Left arm relaxed (+ optional wristwatch)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.35 * widthScale, 0.72, 0);
  const lUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.074, 0.064, 0.64, 12)), jacketMat);
  lUpper.position.y = -0.28;
  const lHand = new THREE.Mesh(track(new THREE.SphereGeometry(0.066, 12, 12)), skinMat);
  lHand.position.y = -0.62;
  leftArm.add(lUpper, lHand);
  if (hasWatch) {
    const watch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.068, 0.035, 14)), metalMat);
    watch.position.y = -0.54;
    leftArm.add(watch);
  }
  root.add(leftArm);

  // Right arm holding the damaged phone or laptop!
  const rightArm = new THREE.Group();
  rightArm.position.set(0.35 * widthScale, 0.72, 0);
  const rUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.074, 0.064, 0.62, 12)), jacketMat);
  rUpper.position.y = -0.27;
  const rHand = new THREE.Mesh(track(new THREE.SphereGeometry(0.066, 12, 12)), skinMat);
  rHand.position.y = -0.6;
  const heldPhone = isLaptop
    ? new THREE.Mesh(
        track(new THREE.BoxGeometry(0.56, 0.036, 0.38)),
        track(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.78, roughness: 0.25 }))
      )
    : new THREE.Mesh(
        track(new THREE.BoxGeometry(0.16, 0.025, 0.32)),
        track(new THREE.MeshStandardMaterial({ color: '#1b2029', metalness: 0.7, roughness: 0.28 }))
      );
  heldPhone.position.set(isLaptop ? -0.18 : -0.02, -0.62, isLaptop ? 0.22 : 0.14);
  rightArm.add(rUpper, rHand, heldPhone);
  rightArm.rotation.x = -0.95;
  root.add(rightArm);

  // Invisible hit proxy so player can click customer directly to talk
  const hitMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.88, 1.92, 0.62)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitMesh.position.set(0, 0.55, 0);
  hitMesh.layers.enable(1);
  hitMesh.userData.partId = 'customer';
  hitMesh.userData.label = seedName;
  hitMesh.userData.hint = 'Mijoz bilan gaplashish (AI va Mikrofon)';
  root.add(hitMesh);

  root.scale.set(1, heightScale, 1);

  return {
    root,
    head,
    mouth,
    rightArm,
    leftArm,
    heldPhone,
    hitMesh,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
