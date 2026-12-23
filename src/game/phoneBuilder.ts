import * as THREE from 'three';
import type { FaultId, PhoneModelSpec, RepairProgressState } from './types';
import {
  createBatteryTexture,
  createMotherboardTexture,
  createWirelessCoilTexture,
  drawBackGlassCanvas,
  drawPhoneScreenCanvas,
} from './textures';

export interface ScrewRef {
  group: 'exterior' | 'interior' | 'board';
  index: number;
  mesh: THREE.Group;
  homePos: THREE.Vector3;
  homeRot: THREE.Euler;
  trayPos: THREE.Vector3;
}

export interface SolderPadRef {
  id: 'charging_ic' | 'battery_conn' | 'charging_port' | 'short_cap' | 'board_ic';
  label: string;
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
}

export interface BuiltPhone {
  root: THREE.Group;
  spec: PhoneModelSpec;
  isLaptop?: boolean;
  lidPivot?: THREE.Group;
  coolingFans?: THREE.Group[];
  displayPivot: THREE.Group;
  displayAssembly: THREE.Group;
  screenCanvas: HTMLCanvasElement;
  screenTex: THREE.CanvasTexture;
  screenMat: THREE.MeshPhysicalMaterial;
  backPlate: THREE.Group;
  backCanvas: HTMLCanvasElement;
  backTex: THREE.CanvasTexture;
  backMat: THREE.MeshPhysicalMaterial;
  backAdhesiveMesh: THREE.Mesh;
  backAdhesiveMat: THREE.MeshStandardMaterial;
  backResidueSpots: THREE.Mesh[];
  adhesiveMesh: THREE.Mesh;
  adhesiveMat: THREE.MeshStandardMaterial;
  simTray: THREE.Group;
  shieldBracket: THREE.Group;
  battery: THREE.Group;
  batteryMesh: THREE.Mesh;
  batteryMat: THREE.MeshStandardMaterial;
  chargingPort: THREE.Group;
  cameraModule: THREE.Group;
  speakerModule: THREE.Group;
  micModule: THREE.Group;
  sideButtons: THREE.Group;
  biometricModule: THREE.Group;
  displayFlex: THREE.Group;
  batteryFlex: THREE.Group;
  cameraFlex: THREE.Group;
  motherboard: THREE.Group;
  screws: ScrewRef[];
  solderPads: SolderPadRef[];
  corrosionSpots: THREE.Mesh[];
  residueSpots: THREE.Mesh[];
  testPoints: { id: string; label: string; mesh: THREE.Mesh }[];
  interactiveMeshes: THREE.Object3D[];
  dispose: () => void;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.9, hh * 0.9);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function tagInteractive(obj: THREE.Object3D, partId: string, label: string, hint: string, list: THREE.Object3D[]) {
  obj.userData.partId = partId;
  obj.userData.label = label;
  obj.userData.hint = hint;
  obj.traverse((child) => {
    child.userData.partId = partId;
    child.userData.label = label;
    child.userData.hint = hint;
    if ((child as THREE.Mesh).isMesh) {
      child.layers.enable(1);
      list.push(child);
    }
  });
}

function makeScrewMesh(metalMat: THREE.Material, darkMat: THREE.Material, size = 0.016): THREE.Group {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(size, size * 0.85, size * 0.55, 12), metalMat);
  head.position.y = size * 0.35;
  g.add(head);
  const slot1 = new THREE.Mesh(new THREE.BoxGeometry(size * 1.15, 0.004, size * 0.24), darkMat);
  slot1.position.y = size * 0.64;
  g.add(slot1);
  const slot2 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.24, 0.004, size * 1.15), darkMat);
  slot2.position.y = size * 0.64;
  g.add(slot2);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.48, size * 0.4, size * 1.4, 8), darkMat);
  shaft.position.y = -size * 0.5;
  g.add(shaft);
  return g;
}

export function buildSmartphone3D(
  spec: PhoneModelSpec,
  faults: FaultId[],
  maxAniso: number
): BuiltPhone {
  const disposables: { dispose: () => void }[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const W = spec.width;
  const H = spec.height;
  const T = spec.thickness;
  const R = spec.cornerRadius;

  // Shared realistic PBR materials
  const frameMat = track(
    new THREE.MeshPhysicalMaterial({
      color: spec.frameColor,
      metalness: spec.frameMetalness,
      roughness: spec.frameRoughness,
      clearcoat: 0.25,
      clearcoatRoughness: 0.25,
    })
  );
  const backMat = track(
    new THREE.MeshPhysicalMaterial({
      color: spec.backColor,
      metalness: 0.12,
      roughness: spec.backRoughness,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    })
  );
  const innerBayMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1b1f26',
      metalness: 0.62,
      roughness: 0.48,
    })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4d8de',
      metalness: 0.96,
      roughness: 0.16,
    })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: '#20242c',
      metalness: 0.78,
      roughness: 0.36,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4aa4c',
      metalness: 0.92,
      roughness: 0.22,
    })
  );
  const flexMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e1c1a',
      metalness: 0.15,
      roughness: 0.45,
    })
  );
  const copperMat = track(
    new THREE.MeshStandardMaterial({
      color: '#b87342',
      metalness: 0.88,
      roughness: 0.28,
    })
  );

  // Outer Chassis (horizontal flat on mat, screen facing +Y)
  const outerShape = makeRoundedRectShape(W, H, R);
  const chassisGeo = track(
    new THREE.ExtrudeGeometry(outerShape, {
      depth: T * 0.78,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.007,
      bevelSegments: 4,
    })
  );
  chassisGeo.rotateX(Math.PI / 2);
  chassisGeo.translate(0, T * 0.78, 0);
  const chassis = new THREE.Mesh(chassisGeo, frameMat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  root.add(chassis);

  // Subtle recessed dark interior floor cavity
  const cavityShape = makeRoundedRectShape(W - 0.045, H - 0.045, Math.max(0.02, R - 0.018));
  const cavityGeo = track(new THREE.ShapeGeometry(cavityShape, 12));
  cavityGeo.rotateX(-Math.PI / 2);
  const cavity = new THREE.Mesh(cavityGeo, innerBayMat);
  cavity.position.y = T * 0.78 + 0.0095;
  cavity.receiveShadow = true;
  root.add(cavity);

  // Foldable machined spine hinge strip
  if (spec.isFoldable) {
    const hinge = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.042, T * 0.92, H - 0.02)),
      chromeMat
    );
    hinge.position.set(0, T * 0.42, 0);
    root.add(hinge);
  }

  // Inner rear midplate with MagSafe / Qi wireless charging coil (revealed when back glass is removed!)
  const coilTex = track(createWirelessCoilTexture(maxAniso));
  const coilMat = track(
    new THREE.MeshStandardMaterial({
      map: coilTex,
      roughness: 0.42,
      metalness: 0.45,
    })
  );
  const rearInnerPlate = new THREE.Mesh(
    track(new THREE.PlaneGeometry(W - 0.055, H - 0.055)),
    coilMat
  );
  rearInnerPlate.rotation.x = Math.PI / 2;
  rearInnerPlate.position.y = -0.008;
  tagInteractive(
    rearInnerPlate,
    'back_frame',
    'Orqa korpus (Simsiz quvvatlash g‘altagi)',
    'Cho‘tka va Spirt bilan tozalab, yangi Yelim torting',
    interactiveMeshes
  );
  root.add(rearInnerPlate);

  // Back adhesive gasket strip (visible when flipped & back glass removed)
  const backSealShape = makeRoundedRectShape(W - 0.016, H - 0.016, Math.max(0.02, R - 0.008));
  const backHoleShape = makeRoundedRectShape(W - 0.06, H - 0.06, Math.max(0.015, R - 0.025));
  backSealShape.holes.push(backHoleShape);
  const backAdhesiveGeo = track(new THREE.ShapeGeometry(backSealShape, 12));
  backAdhesiveGeo.rotateX(Math.PI / 2);
  const backAdhesiveMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1b1f25',
      roughness: 0.78,
      metalness: 0.05,
      emissive: '#000000',
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const backAdhesiveMesh = new THREE.Mesh(backAdhesiveGeo, backAdhesiveMat);
  backAdhesiveMesh.position.y = -0.0105;
  tagInteractive(
    backAdhesiveMesh,
    'back_adhesive',
    'Orqa oyna yelim qistirmasi',
    'Isitish (Fen) -> Kesish (Mediator) -> Tozalash -> Yangi Yelim',
    interactiveMeshes
  );
  root.add(backAdhesiveMesh);

  // Back glass old adhesive residue spots
  const backResidueSpots: THREE.Mesh[] = [];
  const backResMat = track(new THREE.MeshStandardMaterial({ color: '#5c6066', roughness: 0.95 }));
  [
    [-W / 2 + 0.024, -0.35],
    [-W / 2 + 0.024, 0.25],
    [W / 2 - 0.024, -0.25],
    [W / 2 - 0.024, 0.35],
  ].forEach(([x, z]) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.006, 0.032)), backResMat);
    m.position.set(x, -0.012, z);
    m.rotation.y = Math.PI / 2;
    m.visible = false;
    tagInteractive(m, 'back_residue', 'Orqa oyna eski yelimi', 'Cho‘tka va Spirt bilan tozalash', interactiveMeshes);
    root.add(m);
    backResidueSpots.push(m);
  });

  // Dynamic textured removable rear glass back panel
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 512;
  backCanvas.height = 1024;
  drawBackGlassCanvas(backCanvas, {
    baseColor: spec.backColor,
    brand: spec.brand,
    modelName: spec.name,
    cracked: faults.includes('back_glass_cracked'),
    isLaptop: false,
  });
  const backTex = track(new THREE.CanvasTexture(backCanvas));
  backTex.anisotropy = maxAniso;
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.needsUpdate = true;

  const backGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      map: backTex,
      metalness: 0.14,
      roughness: spec.backRoughness,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
    })
  );

  const backPlate = new THREE.Group();
  const backSlab = new THREE.Mesh(
    track(new THREE.BoxGeometry(W - 0.026, 0.012, H - 0.026)),
    backGlassMat
  );
  backSlab.castShadow = true;
  backSlab.receiveShadow = true;
  backPlate.add(backSlab);

  // Rear camera bump, flash LED, LiDAR & sapphire lens rings (move with the rear glass panel!)
  const bumpGroup = new THREE.Group();
  const lensGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#0e2440',
      metalness: 0.28,
      roughness: 0.03,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
    })
  );
  const flashMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fde68a',
      emissiveIntensity: 0.15,
      roughness: 0.25,
    })
  );
  const addLens = (x: number, z: number, rad: number) => {
    const ring = new THREE.Mesh(track(new THREE.CylinderGeometry(rad, rad * 1.04, 0.026, 28)), chromeMat);
    ring.position.set(x, -0.016, z);
    const lens = new THREE.Mesh(track(new THREE.CylinderGeometry(rad * 0.72, rad * 0.72, 0.03, 28)), lensGlassMat);
    lens.position.set(x, -0.018, z);
    const innerRing = new THREE.Mesh(track(new THREE.CylinderGeometry(rad * 0.34, rad * 0.34, 0.032, 20)), antMatLocal());
    innerRing.position.set(x, -0.019, z);
    bumpGroup.add(ring, lens, innerRing);
  };
  function antMatLocal() {
    return darkMetalMat;
  }
  const addFlashAndLidar = (fx: number, fz: number, lx?: number, lz?: number) => {
    const flash = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 16)), flashMat);
    flash.position.set(fx, -0.012, fz);
    bumpGroup.add(flash);
    if (lx !== undefined && lz !== undefined) {
      const lidar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.022, 16)), darkMetalMat);
      lidar.position.set(lx, -0.012, lz);
      bumpGroup.add(lidar);
    }
  };
  if (spec.cameraLayout === 'triple_pro') {
    const plateau = new THREE.Mesh(track(new THREE.BoxGeometry(0.30, 0.018, 0.32)), backMat);
    plateau.position.set(-W * 0.22, -0.008, -H * 0.31);
    bumpGroup.add(plateau);
    addLens(-W * 0.29, -H * 0.36, 0.056);
    addLens(-W * 0.29, -H * 0.26, 0.056);
    addLens(-W * 0.15, -H * 0.31, 0.056);
    addFlashAndLidar(-W * 0.15, -H * 0.37, -W * 0.15, -H * 0.25);
  } else if (spec.cameraLayout === 'quad_ultra') {
    addLens(-W * 0.27, -H * 0.37, 0.052);
    addLens(-W * 0.27, -H * 0.25, 0.052);
    addLens(-W * 0.27, -H * 0.13, 0.048);
    addLens(-W * 0.12, -H * 0.33, 0.038);
    addFlashAndLidar(-W * 0.12, -H * 0.24, -W * 0.12, -H * 0.16);
  } else if (spec.cameraLayout === 'visor') {
    const visor = new THREE.Mesh(track(new THREE.BoxGeometry(W - 0.045, 0.022, 0.16)), chromeMat);
    visor.position.set(0, -0.012, -H * 0.31);
    bumpGroup.add(visor);
    addLens(-0.18, -H * 0.31, 0.048);
    addLens(-0.04, -H * 0.31, 0.045);
    addFlashAndLidar(0.14, -H * 0.31);
  } else if (spec.cameraLayout === 'fold_dual') {
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.02, 0.35)), chromeMat);
    bar.position.set(-W * 0.33, -0.012, -H * 0.26);
    bumpGroup.add(bar);
    addLens(-W * 0.33, -H * 0.35, 0.044);
    addLens(-W * 0.33, -H * 0.26, 0.044);
    addLens(-W * 0.33, -H * 0.17, 0.038);
    addFlashAndLidar(-W * 0.2, -H * 0.26);
  } else {
    addLens(0, -H * 0.32, 0.048);
    addFlashAndLidar(0.12, -H * 0.32);
  }
  backPlate.add(bumpGroup);
  backPlate.position.set(0, -0.015, 0);
  tagInteractive(
    backPlate,
    'back_glass',
    'Orqa shisha panel',
    'Ag‘darib -> Fen -> So‘rg‘ich -> Mediator -> Almashtirish',
    interactiveMeshes
  );
  root.add(backPlate);

  // Antenna breaks on frame sides
  const antMat = track(new THREE.MeshStandardMaterial({ color: '#11141a', roughness: 0.6 }));
  [-H * 0.34, H * 0.34].forEach((z) => {
    const a1 = new THREE.Mesh(track(new THREE.BoxGeometry(W + 0.018, T * 0.72, 0.012)), antMat);
    a1.position.set(0, T * 0.42, z);
    root.add(a1);
  });

  // SIM Tray on left edge
  const simTray = new THREE.Group();
  const simFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.028, 0.15)), frameMat);
  const simHolder = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.01, 0.12)), darkMetalMat);
  simHolder.position.x = 0.055;
  const simCard = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.012, 0.09)), goldMat);
  simCard.position.x = 0.052;
  const simHole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 10)), antMat);
  simHole.rotation.z = Math.PI / 2;
  simHole.position.set(-0.003, 0, -0.05);
  simTray.add(simFrame, simHolder, simCard, simHole);
  simTray.position.set(-W / 2 - 0.004, T * 0.44, -0.14);
  tagInteractive(simTray, 'sim_tray', 'SIM karta lotogi', 'Pinset / Igna bilan chiqarish yoki kiritish', interactiveMeshes);
  root.add(simTray);

  // Exterior bottom USB-C port cutout
  const portCutout = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.028, 0.024)), antMat);
  portCutout.position.set(0, T * 0.4, H / 2 + 0.001);
  root.add(portCutout);

  // Internal Motherboard PCB
  const pcbY = T * 0.78 + 0.016;
  const motherboard = new THREE.Group();
  const pcbW = spec.isFoldable ? W * 0.42 : W * 0.36;
  const pcbH = H * 0.64;
  const pcbTex = track(createMotherboardTexture(maxAniso, spec.id === 'aether_15_pro'));
  const pcbMat = track(
    new THREE.MeshStandardMaterial({
      map: pcbTex,
      roughness: 0.42,
      metalness: 0.25,
    })
  );
  const pcbBoard = new THREE.Mesh(track(new THREE.BoxGeometry(pcbW, 0.014, pcbH)), pcbMat);
  pcbBoard.receiveShadow = true;
  motherboard.add(pcbBoard);

  // BGA SoC Processor + RF Shield Cans
  const soc = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.016, 0.11)), darkMetalMat);
  soc.position.set(-0.01, 0.013, -0.14);
  const rfShield1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.018, 0.16)), chromeMat);
  rfShield1.position.set(0.01, 0.014, 0.05);
  const rfShield2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.014, 0.1)), chromeMat);
  rfShield2.position.set(-0.02, 0.012, 0.24);
  const nand = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.013, 0.08)), darkMetalMat);
  nand.position.set(0.02, 0.012, -0.28);
  motherboard.add(soc, rfShield1, rfShield2, nand);

  // FPC sockets (gold rims)
  const fpcDisp = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.012, 0.095)), goldMat);
  fpcDisp.position.set(pcbW * 0.34, 0.012, 0.16);
  const fpcBat = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.012, 0.068)), goldMat);
  fpcBat.position.set(pcbW * 0.35, 0.012, -0.02);
  const fpcCam = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.012, 0.042)), goldMat);
  fpcCam.position.set(-0.01, 0.012, -0.37);
  motherboard.add(fpcDisp, fpcBat, fpcCam);

  motherboard.position.set(spec.isFoldable ? -W * 0.25 : -W * 0.26, pcbY, -0.06);
  tagInteractive(motherboard, 'motherboard', 'Asosiy Ona Plata (PCB)', 'Mikroskop bilan ko‘rish yoki Multimetr bilan o‘lchash', interactiveMeshes);
  root.add(motherboard);

  // Solder joints (5 clickable micro-joints on PCB & charging board)
  const solderConfigs: {
    id: SolderPadRef['id'];
    label: string;
    pos: [number, number, number];
    faulty: boolean;
  }[] = [
    {
      id: 'charging_ic',
      label: 'Zaryad mikrosxemasi (U4200)',
      pos: [motherboard.position.x + 0.02, pcbY + 0.022, 0.14],
      faulty: faults.includes('charging_ic_damaged'),
    },
    {
      id: 'battery_conn',
      label: 'Batareya ulagich kontaktlari',
      pos: [motherboard.position.x + pcbW * 0.32, pcbY + 0.022, -0.08],
      faulty: faults.includes('battery_connector_damaged'),
    },
    {
      id: 'board_ic',
      label: 'PMIC / Asosiy quvvat mikrosxemasi',
      pos: [motherboard.position.x - 0.04, pcbY + 0.022, -0.2],
      faulty: faults.includes('motherboard_damage') || faults.includes('boot_loop'),
    },
    {
      id: 'short_cap',
      label: 'VDD_MAIN filtr kondensatori',
      pos: [motherboard.position.x - 0.05, pcbY + 0.022, 0.28],
      faulty: faults.includes('short_circuit') || faults.includes('water_damage'),
    },
    {
      id: 'charging_port',
      label: 'USB-C port payvand nuqtasi',
      pos: [0, pcbY + 0.022, H * 0.39],
      faulty: faults.includes('charging_port_damaged'),
    },
  ];
  const solderPads: SolderPadRef[] = solderConfigs.map((sc) => {
    const padMat = track(
      new THREE.MeshStandardMaterial({
        color: sc.faulty ? '#6f5c4d' : '#dce3ea',
        metalness: sc.faulty ? 0.35 : 0.96,
        roughness: sc.faulty ? 0.85 : 0.14,
        emissive: sc.faulty ? '#441608' : '#000000',
        emissiveIntensity: sc.faulty ? 0.6 : 0,
      })
    );
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: sc.faulty ? '#ef4444' : '#38bdf8',
        transparent: true,
        opacity: sc.faulty ? 0.55 : 0.18,
      })
    );
    const mesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.024, 0.012, 16)), padMat);
    mesh.position.set(sc.pos[0], sc.pos[1], sc.pos[2]);
    const ring = new THREE.Mesh(track(new THREE.RingGeometry(0.027, 0.036, 20)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sc.pos[0], sc.pos[1] + 0.008, sc.pos[2]);
    tagInteractive(mesh, `solder:${sc.id}`, sc.label, 'Payalnik bilan payka qiling yoki Multimetrda tekshiring', interactiveMeshes);
    root.add(mesh, ring);
    return { id: sc.id, label: sc.label, mesh, ring };
  });

  // Multimeter test points (gold pads across PCB)
  const testPointDefs = [
    { id: 'vbat', label: 'VBAT Rail (4.1V)', pos: [motherboard.position.x + 0.08, pcbY + 0.018, -0.02] },
    { id: 'vbus', label: 'VBUS USB-C (5.0V)', pos: [0.06, pcbY + 0.018, H * 0.38] },
    { id: 'vdd_main', label: 'VDD_MAIN Rail', pos: [motherboard.position.x - 0.01, pcbY + 0.018, 0.2] },
    { id: 'vdisp', label: 'Display 1.8V Rail', pos: [motherboard.position.x + 0.07, pcbY + 0.018, 0.15] },
  ];
  const testPoints = testPointDefs.map((tp) => {
    const m = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 12)), goldMat);
    m.position.set(tp.pos[0], tp.pos[1], tp.pos[2]);
    tagInteractive(m, `probe:${tp.id}`, tp.label, 'Multimetr bilan kuchlanishni o‘lchash', interactiveMeshes);
    root.add(m);
    return { id: tp.id, label: tp.label, mesh: m };
  });

  // Water corrosion / dust spots
  const hasCorrosion = faults.includes('water_damage') || faults.includes('short_circuit') || faults.includes('overheating');
  const corrosionSpots: THREE.Mesh[] = [];
  const corrMat = track(
    new THREE.MeshStandardMaterial({
      color: '#4ea88a',
      roughness: 0.92,
      metalness: 0.05,
      transparent: true,
      opacity: hasCorrosion ? 0.9 : 0,
    })
  );
  for (let i = 0; i < 6; i++) {
    const spot = new THREE.Mesh(
      track(new THREE.DodecahedronGeometry(0.028 + (i % 3) * 0.012, 0)),
      corrMat.clone()
    );
    spot.scale.y = 0.22;
    spot.position.set(
      motherboard.position.x + (i % 2 === 0 ? -0.05 : 0.06),
      pcbY + 0.018,
      -0.3 + i * 0.14
    );
    spot.visible = hasCorrosion;
    tagInteractive(spot, 'corrosion', 'Suv korroziyasi / Chang', 'Cho‘tka va Spirt bilan tozalash', interactiveMeshes);
    root.add(spot);
    corrosionSpots.push(spot);
  }

  // Frame adhesive residue spots (visible once display is removed)
  const residueSpots: THREE.Mesh[] = [];
  const resMat = track(new THREE.MeshStandardMaterial({ color: '#5c6066', roughness: 0.95 }));
  const resPositions: [number, number][] = [
    [-W / 2 + 0.02, -0.4],
    [-W / 2 + 0.02, 0.25],
    [W / 2 - 0.02, -0.2],
    [W / 2 - 0.02, 0.42],
    [0, -H / 2 + 0.02],
    [0, H / 2 - 0.02],
  ];
  resPositions.forEach(([x, z]) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.008, 0.032)), resMat);
    m.position.set(x, T * 0.78 + 0.013, z);
    if (Math.abs(x) > W * 0.3) m.rotation.y = Math.PI / 2;
    m.visible = false;
    tagInteractive(m, 'frame_residue', 'Eski yelim qoldig‘i', 'Cho‘tka va Spirt bilan tozalash', interactiveMeshes);
    root.add(m);
    residueSpots.push(m);
  });

  // Li-ion Pouch Battery
  const isSwollen = faults.includes('swollen_battery');
  const battery = new THREE.Group();
  const batW = spec.isFoldable ? W * 0.42 : W * 0.46;
  const batH = H * 0.56;
  const batTex = track(createBatteryTexture(maxAniso, spec.brand, spec.batteryMah, isSwollen));
  const batteryMat = track(
    new THREE.MeshStandardMaterial({
      map: batTex,
      roughness: 0.46,
      metalness: 0.18,
    })
  );
  const batteryMesh = new THREE.Mesh(track(new THREE.BoxGeometry(batW, isSwollen ? 0.058 : 0.034, batH)), batteryMat);
  if (isSwollen) {
    batteryMesh.scale.set(1.02, 1.0, 1.01);
  }
  batteryMesh.castShadow = true;
  battery.add(batteryMesh);

  // Battery pull tabs
  const tabMat = track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 }));
  [-0.08, 0.08].forEach((ox) => {
    const tab = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.006, 0.06)), tabMat);
    tab.position.set(ox, -0.01, batH / 2 + 0.012);
    battery.add(tab);
  });
  battery.position.set(spec.isFoldable ? W * 0.24 : W * 0.16, pcbY + 0.015, 0.03);
  tagInteractive(battery, 'battery', isSwollen ? 'Shishgan Li-Ion Batareya' : 'Li-Ion Batareya', 'Avval shleyfni uzing, keyin Pinset/Qo‘l bilan oling', interactiveMeshes);
  root.add(battery);

  // Camera Module (top rear inside cavity)
  const cameraModule = new THREE.Group();
  const camBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.032, 0.22)), darkMetalMat);
  const camSensor = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.036, 18)), lensGlassMat);
  camSensor.position.set(-0.05, 0.004, -0.02);
  const camSensor2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.036, 18)), lensGlassMat);
  camSensor2.position.set(0.05, 0.004, 0.03);
  cameraModule.add(camBody, camSensor, camSensor2);
  cameraModule.position.set(-W * 0.15, pcbY + 0.015, -H * 0.34);
  tagInteractive(cameraModule, 'camera_module', 'Orqa kamera moduli', 'Pinset bilan yechish yoki almashtirish', interactiveMeshes);
  root.add(cameraModule);

  // USB-C Charging Port Daughterboard
  const chargingPort = new THREE.Group();
  const cpBoard = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.56, 0.018, 0.14)), pcbMat);
  const cpShield = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.028, 0.085)), chromeMat);
  cpShield.position.set(0, 0.012, 0.032);
  chargingPort.add(cpBoard, cpShield);
  chargingPort.position.set(0, pcbY, H * 0.38);
  tagInteractive(chargingPort, 'charging_port', 'Zaryad port sub-platasi', 'Pinset bilan yechish yoki almashtirish', interactiveMeshes);
  root.add(chargingPort);

  // Loudspeaker Chamber
  const speakerModule = new THREE.Group();
  const spkBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.03, 0.13)), darkMetalMat);
  const spkMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.033, 0.05)), copperMat);
  spkMesh.position.set(0, 0.002, 0.02);
  speakerModule.add(spkBody, spkMesh);
  speakerModule.position.set(W * 0.22, pcbY + 0.012, H * 0.36);
  tagInteractive(speakerModule, 'speaker_module', 'Pastki dinamik (Karnay)', 'Pinset bilan yechish yoki almashtirish', interactiveMeshes);
  root.add(speakerModule);

  // Mic & Taptic Vibration Actuator
  const micModule = new THREE.Group();
  const vibBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.026, 0.1)), chromeMat);
  const micDot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.028, 12)), goldMat);
  micDot.position.set(-0.04, 0.002, 0);
  micModule.add(vibBody, micDot);
  micModule.position.set(-W * 0.24, pcbY + 0.012, H * 0.36);
  tagInteractive(micModule, 'mic_vibration', 'Mikrofon va Vibromotor', 'Pinset bilan yechish yoki almashtirish', interactiveMeshes);
  root.add(micModule);

  // Side Buttons Flex Assembly
  const sideButtons = new THREE.Group();
  const pwrBtn = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.028, 0.16)), chromeMat);
  pwrBtn.position.set(0, 0, -0.14);
  const volBtn = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.028, 0.24)), chromeMat);
  volBtn.position.set(0, 0, 0.14);
  const btnFlex = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.018, 0.56)), copperMat);
  btnFlex.position.x = -0.022;
  sideButtons.add(pwrBtn, volBtn, btnFlex);
  sideButtons.position.set(W / 2 + 0.006, T * 0.48, -0.16);
  tagInteractive(sideButtons, 'side_buttons', 'Yoqish va ovoz tugmalari', 'Yoqish/o‘chirish (Qo‘l) yoki almashtirish (Pinset)', interactiveMeshes);
  root.add(sideButtons);

  // Biometric Sensor Module
  const biometricModule = new THREE.Group();
  const bioBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.024, 0.075)), darkMetalMat);
  const bioLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.028, 12)), lensGlassMat);
  bioLens.position.set(-0.04, 0.002, 0);
  const bioDot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.028, 12)), goldMat);
  bioDot.position.set(0.04, 0.002, 0);
  biometricModule.add(bioBar, bioLens, bioDot);
  biometricModule.position.set(0.08, pcbY + 0.012, -H * 0.37);
  tagInteractive(biometricModule, 'biometric_sensor', 'Biometrik sensor moduli', 'Pinset bilan yechish yoki almashtirish', interactiveMeshes);
  root.add(biometricModule);

  // Ribbon Flex Connectors
  const displayFlex = new THREE.Group();
  const dfStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.008, 0.038)), flexMat);
  const dfClip = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.014, 0.076)), copperMat);
  dfClip.position.x = -0.05;
  displayFlex.add(dfStrip, dfClip);
  displayFlex.position.set(motherboard.position.x + pcbW * 0.42, pcbY + 0.022, 0.16);
  tagInteractive(displayFlex, 'flex_display', 'Ekran shleyf konnektori', 'Mediator / Pinset bilan uzish yoki ulash', interactiveMeshes);
  root.add(displayFlex);

  const batteryFlex = new THREE.Group();
  const bfStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.008, 0.035)), flexMat);
  const bfClip = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.014, 0.058)), goldMat);
  bfClip.position.x = -0.04;
  batteryFlex.add(bfStrip, bfClip);
  batteryFlex.position.set(motherboard.position.x + pcbW * 0.42, pcbY + 0.022, -0.02);
  tagInteractive(batteryFlex, 'flex_battery', 'Batareya shleyf konnektori', 'Plataga tegishdan oldin xavfsiz uzib qo‘ying', interactiveMeshes);
  root.add(batteryFlex);

  const cameraFlex = new THREE.Group();
  const cfStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.008, 0.08)), flexMat);
  const cfClip = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.014, 0.03)), copperMat);
  cfClip.position.z = 0.036;
  cameraFlex.add(cfStrip, cfClip);
  cameraFlex.position.set(motherboard.position.x - 0.01, pcbY + 0.022, -0.34);
  tagInteractive(cameraFlex, 'flex_camera', 'Kamera shleyf konnektori', 'Mediator / Pinset bilan uzish yoki ulash', interactiveMeshes);
  root.add(cameraFlex);

  // Metal EMI Shield Bracket covering display & battery FPC connectors
  const shieldBracket = new THREE.Group();
  const shPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.01, 0.34)), chromeMat);
  shieldBracket.add(shPlate);
  shieldBracket.position.set(motherboard.position.x + pcbW * 0.39, pcbY + 0.036, 0.07);
  tagInteractive(shieldBracket, 'shield_bracket', 'EMI qopqoq (Konnektor himoyasi)', 'Avval 4 vintni yeching, so‘ng Pinset bilan oling', interactiveMeshes);
  root.add(shieldBracket);

  // Precision Screws (2 exterior P2 + 4 internal shield + 2 board screws)
  const screws: ScrewRef[] = [];
  const trayStartX = -1.24;
  const trayZ = -0.78;

  const addScrew = (
    group: ScrewRef['group'],
    index: number,
    pos: THREE.Vector3,
    rot: THREE.Euler,
    traySlot: number
  ) => {
    const sm = makeScrewMesh(chromeMat, darkMetalMat, group === 'exterior' ? 0.015 : 0.013);
    sm.position.copy(pos);
    sm.rotation.copy(rot);
    const trayPos = new THREE.Vector3(trayStartX + traySlot * 0.165, 0.03, trayZ + (index % 2) * 0.045);
    tagInteractive(sm, `screw:${group}:${index}`, `${group === 'exterior' ? 'P2 Tashqi' : group === 'interior' ? 'EMI Qopqoq' : 'Plata'} Vinti #${index + 1}`, 'Otvyortka bilan yechish yoki qotirish', interactiveMeshes);
    root.add(sm);
    screws.push({ group, index, mesh: sm, homePos: pos.clone(), homeRot: rot.clone(), trayPos });
  };

  // Exterior bottom P2 pentalobe screws
  addScrew('exterior', 0, new THREE.Vector3(-0.14, T * 0.4, H / 2 + 0.01), new THREE.Euler(Math.PI / 2, 0, 0), 0);
  addScrew('exterior', 1, new THREE.Vector3(0.14, T * 0.4, H / 2 + 0.01), new THREE.Euler(Math.PI / 2, 0, 0), 1);

  // Internal EMI shield screws
  const shx = shieldBracket.position.x;
  const shz = shieldBracket.position.z;
  addScrew('interior', 0, new THREE.Vector3(shx - 0.052, pcbY + 0.045, shz - 0.14), new THREE.Euler(0, 0, 0), 2);
  addScrew('interior', 1, new THREE.Vector3(shx + 0.052, pcbY + 0.045, shz - 0.14), new THREE.Euler(0, 0, 0), 3);
  addScrew('interior', 2, new THREE.Vector3(shx - 0.052, pcbY + 0.045, shz + 0.14), new THREE.Euler(0, 0, 0), 4);
  addScrew('interior', 3, new THREE.Vector3(shx + 0.052, pcbY + 0.045, shz + 0.14), new THREE.Euler(0, 0, 0), 5);

  // Board clamp screws
  addScrew('board', 0, new THREE.Vector3(motherboard.position.x - 0.09, pcbY + 0.02, -0.34), new THREE.Euler(0, 0, 0), 6);
  addScrew('board', 1, new THREE.Vector3(motherboard.position.x + 0.08, pcbY + 0.02, 0.36), new THREE.Euler(0, 0, 0), 7);

  // Perimeter Waterproof Adhesive Gasket Strip
  const sealShape = makeRoundedRectShape(W - 0.014, H - 0.014, Math.max(0.02, R - 0.006));
  const holeShape = makeRoundedRectShape(W - 0.056, H - 0.056, Math.max(0.015, R - 0.025));
  sealShape.holes.push(holeShape);
  const adhesiveGeo = track(new THREE.ShapeGeometry(sealShape, 12));
  adhesiveGeo.rotateX(-Math.PI / 2);
  const adhesiveMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1b1f25',
      roughness: 0.78,
      metalness: 0.05,
      emissive: '#000000',
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const adhesiveMesh = new THREE.Mesh(adhesiveGeo, adhesiveMat);
  adhesiveMesh.position.y = T * 0.78 + 0.011;
  tagInteractive(adhesiveMesh, 'adhesive_edge', 'Ramka yelim qistirmasi', 'Isitish (Fen) -> Kesish (Mediator) -> Tozalash -> Yangi Yelim', interactiveMeshes);
  root.add(adhesiveMesh);

  // Hinged Front Display Assembly
  const displayPivot = new THREE.Group();
  // Pivot sits on the right edge like a real book opening!
  displayPivot.position.set(W / 2 - 0.01, T * 0.78 + 0.018, 0);

  const displayAssembly = new THREE.Group();
  displayAssembly.position.set(-(W / 2 - 0.01), 0, 0);

  const dispShape = makeRoundedRectShape(W - 0.016, H - 0.016, Math.max(0.02, R - 0.006));
  const dispFrameGeo = track(
    new THREE.ExtrudeGeometry(dispShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    })
  );
  dispFrameGeo.rotateX(Math.PI / 2);
  dispFrameGeo.translate(0, 0.018, 0);
  const dispBezel = new THREE.Mesh(dispFrameGeo, antMat);
  dispBezel.castShadow = true;
  displayAssembly.add(dispBezel);

  // Dynamic OLED Screen Canvas Texture
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512;
  screenCanvas.height = 1024;
  drawPhoneScreenCanvas(screenCanvas, {
    brand: spec.brand,
    modelName: spec.name,
    mode: 'home',
    cracked: faults.includes('cracked_display'),
    notch: spec.hasNotch,
  });
  const screenTex = track(new THREE.CanvasTexture(screenCanvas));
  screenTex.anisotropy = maxAniso;
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.needsUpdate = true;

  const screenMat = track(
    new THREE.MeshPhysicalMaterial({
      map: screenTex,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: '#ffffff',
      emissiveMap: screenTex,
      emissiveIntensity: 0.25,
    })
  );
  const screenGeo = track(new THREE.PlaneGeometry(W - 0.036, H - 0.036));
  screenGeo.rotateX(-Math.PI / 2);
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.y = 0.022;
  displayAssembly.add(screenMesh);

  // Subtle metallic backing shield on inside of display
  const backShield = new THREE.Mesh(
    track(new THREE.BoxGeometry(W - 0.075, 0.005, H - 0.09)),
    darkMetalMat
  );
  backShield.position.y = -0.002;
  displayAssembly.add(backShield);

  tagInteractive(displayAssembly, 'display', 'OLED Displey Oynasi', 'Fen -> So‘rg‘ich -> Mediator -> Ko‘tarish', interactiveMeshes);
  displayPivot.add(displayAssembly);
  root.add(displayPivot);

  return {
    root,
    spec,
    displayPivot,
    displayAssembly,
    screenCanvas,
    screenTex,
    screenMat,
    backPlate,
    backCanvas,
    backTex,
    backMat: backGlassMat,
    backAdhesiveMesh,
    backAdhesiveMat,
    backResidueSpots,
    adhesiveMesh,
    adhesiveMat,
    simTray,
    shieldBracket,
    battery,
    batteryMesh,
    batteryMat,
    chargingPort,
    cameraModule,
    speakerModule,
    micModule,
    sideButtons,
    biometricModule,
    displayFlex,
    batteryFlex,
    cameraFlex,
    motherboard,
    screws,
    solderPads,
    corrosionSpots,
    residueSpots,
    testPoints,
    interactiveMeshes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function syncPhoneVisuals(
  phone: BuiltPhone,
  state: RepairProgressState,
  faults: FaultId[],
  dt: number,
  animate = true
) {
  const k = animate ? 1 - Math.exp(-8 * dt) : 1;

  // Screen canvas texture visual update handled explicitly by engine when mode changes
  const hasCrack = faults.includes('cracked_display') && !state.replacedParts.display;
  const isSwollen = faults.includes('swollen_battery') && !state.replacedParts.battery;

  // SIM tray slide
  const simTargetX = state.simTrayRemoved ? -phone.spec.width / 2 - 0.38 : -phone.spec.width / 2 - 0.004;
  phone.simTray.position.x = THREE.MathUtils.lerp(phone.simTray.position.x, simTargetX, k);

  // Display pivot & lift/park to right tray
  if (state.displayRemoved) {
    // Parked neatly in the ESD right parts tray
    phone.displayPivot.position.x = THREE.MathUtils.lerp(phone.displayPivot.position.x, 1.55, k);
    phone.displayPivot.position.y = THREE.MathUtils.lerp(phone.displayPivot.position.y, 0.04, k);
    phone.displayPivot.position.z = THREE.MathUtils.lerp(phone.displayPivot.position.z, -0.35, k);
    phone.displayPivot.rotation.z = THREE.MathUtils.lerp(phone.displayPivot.rotation.z, 0, k);
    phone.displayPivot.scale.setScalar(THREE.MathUtils.lerp(phone.displayPivot.scale.x, 0.72, k));
  } else {
    phone.displayPivot.scale.setScalar(THREE.MathUtils.lerp(phone.displayPivot.scale.x, 1.0, k));
    phone.displayPivot.position.x = THREE.MathUtils.lerp(phone.displayPivot.position.x, phone.spec.width / 2 - 0.01, k);
    phone.displayPivot.position.z = THREE.MathUtils.lerp(phone.displayPivot.position.z, 0, k);
    const liftY = state.screenOpen
      ? phone.spec.thickness * 0.78 + 0.045
      : state.screenLifted
      ? phone.spec.thickness * 0.78 + 0.085
      : isSwollen
      ? phone.spec.thickness * 0.78 + 0.036
      : phone.spec.thickness * 0.78 + 0.018;
    phone.displayPivot.position.y = THREE.MathUtils.lerp(phone.displayPivot.position.y, liftY, k);
    // Open book angle right-side hinge
    const openAngle = state.screenOpen ? -Math.PI * 0.54 : state.screenLifted ? -0.14 : 0;
    phone.displayPivot.rotation.z = THREE.MathUtils.lerp(phone.displayPivot.rotation.z, openAngle, k);
  }

  // Adhesive seal color feedback (heat glow -> clean -> fresh blue gasket)
  if (state.adhesiveApplied) {
    phone.adhesiveMat.color.set('#38bdf8');
    phone.adhesiveMat.emissive.set('#0284c7');
    phone.adhesiveMat.emissiveIntensity = 0.25;
    phone.adhesiveMat.opacity = 0.92;
  } else if (state.adhesiveTemp > 38) {
    const heat = Math.min(1, (state.adhesiveTemp - 38) / 65);
    phone.adhesiveMat.color.set('#5a2d18');
    phone.adhesiveMat.emissive.set(state.adhesiveTemp > 120 ? '#ef4444' : '#f59e0b');
    phone.adhesiveMat.emissiveIntensity = 0.15 + heat * 1.1;
    phone.adhesiveMat.opacity = 0.95;
  } else {
    phone.adhesiveMat.color.set(state.frameCleaned > 0.85 ? '#334155' : '#1b1f25');
    phone.adhesiveMat.emissive.set('#000000');
    phone.adhesiveMat.emissiveIntensity = 0;
    phone.adhesiveMat.opacity = state.adhesiveCutProgress > 0.8 && state.frameCleaned > 0.85 ? 0.28 : 0.9;
  }

  // Residue visible after display removed until cleaned
  phone.residueSpots.forEach((spot, i) => {
    const threshold = (i + 1) / phone.residueSpots.length;
    spot.visible = state.displayRemoved && !state.adhesiveApplied && state.frameCleaned < threshold;
  });

  // Screws animate between home holes and magnetic ESD tray slots S1..S8
  phone.screws.forEach((sc) => {
    const removed =
      sc.group === 'exterior'
        ? state.exteriorScrewsRemoved[sc.index]
        : sc.group === 'interior'
        ? state.interiorScrewsRemoved[sc.index]
        : state.boardScrewsRemoved[sc.index];
    const targetPos = removed ? sc.trayPos : sc.homePos;
    sc.mesh.position.lerp(targetPos, k);
    if (removed) {
      sc.mesh.rotation.x = THREE.MathUtils.lerp(sc.mesh.rotation.x, 0, k);
    } else {
      sc.mesh.rotation.x = THREE.MathUtils.lerp(sc.mesh.rotation.x, sc.homeRot.x, k);
    }
  });

  // EMI shield bracket
  const shieldTargetX = state.shieldRemoved ? 1.05 : phone.motherboard.position.x + (phone.spec.isFoldable ? phone.spec.width * 0.42 : phone.spec.width * 0.36) * 0.39;
  const shieldTargetZ = state.shieldRemoved ? -0.58 : 0.07;
  const shieldTargetY = state.shieldRemoved ? 0.032 : phone.spec.thickness * 0.78 + 0.052;
  phone.shieldBracket.position.x = THREE.MathUtils.lerp(phone.shieldBracket.position.x, shieldTargetX, k);
  phone.shieldBracket.position.y = THREE.MathUtils.lerp(phone.shieldBracket.position.y, shieldTargetY, k);
  phone.shieldBracket.position.z = THREE.MathUtils.lerp(phone.shieldBracket.position.z, shieldTargetZ, k);

  // Flex cable lift visual when disconnected
  phone.displayFlex.position.y = THREE.MathUtils.lerp(
    phone.displayFlex.position.y,
    phone.spec.thickness * 0.78 + (state.displayFlexConnected ? 0.038 : 0.068),
    k
  );
  phone.batteryFlex.position.y = THREE.MathUtils.lerp(
    phone.batteryFlex.position.y,
    phone.spec.thickness * 0.78 + (state.batteryFlexConnected ? 0.038 : 0.068),
    k
  );
  phone.cameraFlex.position.y = THREE.MathUtils.lerp(
    phone.cameraFlex.position.y,
    phone.spec.thickness * 0.78 + (state.cameraFlexConnected ? 0.038 : 0.066),
    k
  );

  // Removable sub-parts slide cleanly to tray or back into chassis
  const animatePart = (obj: THREE.Group, removed: boolean, homePos: [number, number, number], trayPos: [number, number, number]) => {
    const tx = removed ? trayPos[0] : homePos[0];
    const ty = removed ? trayPos[1] : homePos[1];
    const tz = removed ? trayPos[2] : homePos[2];
    obj.position.x = THREE.MathUtils.lerp(obj.position.x, tx, k);
    obj.position.y = THREE.MathUtils.lerp(obj.position.y, ty, k);
    obj.position.z = THREE.MathUtils.lerp(obj.position.z, tz, k);
  };

  const pcbY = phone.spec.thickness * 0.78 + 0.016;
  const W = phone.spec.width;
  const H = phone.spec.height;
  animatePart(phone.battery, state.batteryRemoved, [phone.spec.isFoldable ? W * 0.24 : W * 0.16, pcbY + 0.015, 0.03], [-1.25, 0.04, 0.15]);
  phone.batteryMesh.scale.y = THREE.MathUtils.lerp(phone.batteryMesh.scale.y, isSwollen ? 1.0 : 0.62, k);
  animatePart(phone.cameraModule, state.cameraRemoved, [-W * 0.15, pcbY + 0.015, -H * 0.34], [-1.18, 0.04, -0.35]);
  animatePart(phone.chargingPort, state.chargingPortRemoved, [0, pcbY, H * 0.38], [1.05, 0.035, 0.56]);
  animatePart(phone.speakerModule, state.speakerRemoved, [W * 0.22, pcbY + 0.012, H * 0.36], [1.35, 0.035, 0.35]);
  animatePart(phone.micModule, state.micRemoved, [-W * 0.24, pcbY + 0.012, H * 0.36], [-1.25, 0.035, 0.62]);
  animatePart(phone.sideButtons, state.sideButtonsRemoved, [W / 2 + 0.006, phone.spec.thickness * 0.48, -0.16], [1.4, 0.035, 0.68]);
  animatePart(phone.biometricModule, state.biometricRemoved, [0.08, pcbY + 0.012, -H * 0.37], [-0.88, 0.035, -0.45]);

  // Solder pads visual
  phone.solderPads.forEach((sp) => {
    const fixed = state.solderFixed[sp.id];
    const mat = sp.mesh.material as THREE.MeshStandardMaterial;
    const rmat = sp.ring.material as THREE.MeshBasicMaterial;
    if (fixed) {
      mat.color.set('#dce3ea');
      mat.metalness = 0.96;
      mat.roughness = 0.14;
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0;
      rmat.color.set('#38bdf8');
      rmat.opacity = 0.12;
    } else {
      mat.color.set('#6f5c4d');
      mat.metalness = 0.32;
      mat.roughness = 0.85;
      mat.emissive.set('#ef4444');
      mat.emissiveIntensity = 0.42;
      rmat.color.set('#ef4444');
      rmat.opacity = 0.58;
    }
  });

  // Corrosion spots fade out as cleaned
  const hasCorr = faults.includes('water_damage') || faults.includes('short_circuit') || faults.includes('overheating');
  phone.corrosionSpots.forEach((spot, i) => {
    const threshold = (i + 1) / phone.corrosionSpots.length;
    const visible = hasCorr && state.corrosionCleaned < threshold;
    spot.visible = visible;
    if (visible) {
      const m = spot.material as THREE.MeshStandardMaterial;
      m.opacity = Math.max(0.25, 1 - state.corrosionCleaned * 0.7);
    }
  });

  // Back glass plate remove / park to right-front tray area (in local coords; flipped rotates cleanly)
  if (state.backGlassRemoved) {
    phone.backPlate.position.x = THREE.MathUtils.lerp(phone.backPlate.position.x, -1.52, k);
    phone.backPlate.position.y = THREE.MathUtils.lerp(phone.backPlate.position.y, -0.03, k);
    phone.backPlate.position.z = THREE.MathUtils.lerp(phone.backPlate.position.z, -0.22, k);
    phone.backPlate.scale.setScalar(THREE.MathUtils.lerp(phone.backPlate.scale.x, 0.72, k));
  } else {
    phone.backPlate.scale.setScalar(THREE.MathUtils.lerp(phone.backPlate.scale.x, 1.0, k));
    phone.backPlate.position.x = THREE.MathUtils.lerp(phone.backPlate.position.x, 0, k);
    const backLift = state.backAdhesiveSoftened && state.backAdhesiveCut > 0 ? -0.065 : -0.015;
    phone.backPlate.position.y = THREE.MathUtils.lerp(phone.backPlate.position.y, backLift, k);
    phone.backPlate.position.z = THREE.MathUtils.lerp(phone.backPlate.position.z, 0, k);
  }

  // Back adhesive gasket glow feedback
  if (state.backAdhesiveApplied) {
    phone.backAdhesiveMat.color.set('#38bdf8');
    phone.backAdhesiveMat.emissive.set('#0284c7');
    phone.backAdhesiveMat.emissiveIntensity = 0.25;
  } else if (state.backAdhesiveTemp > 38) {
    const heat = Math.min(1, (state.backAdhesiveTemp - 38) / 65);
    phone.backAdhesiveMat.color.set('#5a2d18');
    phone.backAdhesiveMat.emissive.set(state.backAdhesiveTemp > 120 ? '#ef4444' : '#f59e0b');
    phone.backAdhesiveMat.emissiveIntensity = 0.15 + heat * 1.1;
  } else {
    phone.backAdhesiveMat.color.set(state.backCleaned > 0.85 ? '#334155' : '#1b1f25');
    phone.backAdhesiveMat.emissive.set('#000000');
    phone.backAdhesiveMat.emissiveIntensity = 0;
  }

  phone.backResidueSpots.forEach((spot, i) => {
    const thr = (i + 1) / phone.backResidueSpots.length;
    spot.visible = state.backGlassRemoved && !state.backAdhesiveApplied && state.backCleaned < thr;
  });

  // Keep subtle crack sheen hint synced
  phone.screenMat.emissiveIntensity = state.screenViewMode === 'off' || state.screenViewMode === 'black' ? 0.02 : hasCrack ? 0.24 : 0.34;
}
