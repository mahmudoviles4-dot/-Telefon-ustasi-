import * as THREE from 'three';
import type { FaultId, PhoneModelSpec, RepairProgressState } from './types';
import type { BuiltPhone, ScrewRef, SolderPadRef } from './phoneBuilder';
import {
  createBatteryTexture,
  createLaptopKeyboardTexture,
  createMotherboardTexture,
  drawBackGlassCanvas,
  drawLaptopScreenCanvas,
} from './textures';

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

function makeScrewMesh(metalMat: THREE.Material, darkMat: THREE.Material, size = 0.022): THREE.Group {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(size, size * 0.85, size * 0.5, 12), metalMat);
  head.position.y = size * 0.32;
  g.add(head);
  const slot1 = new THREE.Mesh(new THREE.BoxGeometry(size * 1.15, 0.005, size * 0.24), darkMat);
  slot1.position.y = size * 0.58;
  g.add(slot1);
  const slot2 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.24, 0.005, size * 1.15), darkMat);
  slot2.position.y = size * 0.58;
  g.add(slot2);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.45, size * 0.4, size * 1.1, 8), darkMat);
  shaft.position.y = -size * 0.4;
  g.add(shaft);
  return g;
}

export function buildLaptop3D(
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
  const W = spec.width; // ~2.05
  const D = spec.height; // ~1.44 depth (Z axis)
  const T = spec.thickness; // ~0.095

  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: spec.frameColor,
      metalness: spec.frameMetalness,
      roughness: spec.frameRoughness,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({ color: '#d4d8de', metalness: 0.96, roughness: 0.16 })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: '#1b1f27', metalness: 0.72, roughness: 0.42 })
  );
  const copperMat = track(
    new THREE.MeshStandardMaterial({ color: '#c47b43', metalness: 0.92, roughness: 0.24 })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({ color: '#d4aa4c', metalness: 0.92, roughness: 0.22 })
  );
  const flexMat = track(
    new THREE.MeshStandardMaterial({ color: '#1e1c1a', metalness: 0.15, roughness: 0.48 })
  );

  // Lower unibody aluminum chassis deck
  const baseSlab = new THREE.Mesh(track(new THREE.BoxGeometry(W, T, D)), bodyMat);
  baseSlab.position.y = T / 2;
  baseSlab.castShadow = true;
  baseSlab.receiveShadow = true;
  root.add(baseSlab);

  // Side I/O ports (USB-C, MagSafe, HDMI, 3.5mm)
  const portMat = track(new THREE.MeshStandardMaterial({ color: '#0b0d12', roughness: 0.8 }));
  [-0.28, -0.06, 0.16].forEach((oz) => {
    const p = new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.022, 0.095)), portMat);
    p.position.set(-W / 2 - 0.002, T * 0.5, oz);
    root.add(p);
  });
  [-0.22, 0.02].forEach((oz) => {
    const p = new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.022, 0.085)), portMat);
    p.position.set(W / 2 + 0.002, T * 0.5, oz);
    root.add(p);
  });

  // Top keyboard + glass trackpad surface
  const kbTex = track(createLaptopKeyboardTexture(maxAniso, spec.brand));
  const kbMat = track(
    new THREE.MeshStandardMaterial({
      map: kbTex,
      roughness: 0.38,
      metalness: 0.25,
    })
  );
  const kbPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(W - 0.06, D - 0.06)), kbMat);
  kbPlane.rotation.x = -Math.PI / 2;
  kbPlane.position.y = T + 0.002;
  tagInteractive(kbPlane, 'side_buttons', 'Noutbuk klaviaturasi va Quvvat tugmasi', 'Yoqish/o‘chirish (Qo‘l) yoki ag‘darib ichini oching', interactiveMeshes);
  root.add(kbPlane);

  // Hinged LCD Clamshell Lid (opens smoothly when face-up!)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, T, -D / 2 + 0.04);

  const lidGroup = new THREE.Group();
  const lidSlab = new THREE.Mesh(track(new THREE.BoxGeometry(W, 0.045, D - 0.04)), bodyMat);
  lidSlab.position.set(0, 0.0225, D / 2 - 0.04);
  lidSlab.castShadow = true;
  lidSlab.receiveShadow = true;
  lidGroup.add(lidSlab);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1024;
  screenCanvas.height = 640;
  drawLaptopScreenCanvas(screenCanvas, {
    brand: spec.brand,
    modelName: spec.name,
    mode: 'home',
    cracked: faults.includes('cracked_display'),
    batteryPct: 78,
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
      emissiveIntensity: 0.28,
    })
  );
  const screenPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(W - 0.14, D - 0.18)), screenMat);
  screenPlane.rotation.x = Math.PI / 2;
  screenPlane.position.set(0, -0.002, D / 2 - 0.04);
  lidGroup.add(screenPlane);

  // Hinge cylinder strip
  const hingeBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, W * 0.72, 16)), darkMetalMat);
  hingeBar.rotation.z = Math.PI / 2;
  hingeBar.position.set(0, 0, 0);
  lidGroup.add(hingeBar);

  tagInteractive(lidGroup, 'display', 'Noutbuk ekrani (LCD / Retina)', 'Yoqish (Qo‘l) yoki ag‘darib pastki qopqoqni oching', interactiveMeshes);
  lidPivot.add(lidGroup);
  lidPivot.rotation.x = -1.95; // Open comfortably (~112 deg) when upright
  root.add(lidPivot);

  // === UNDERSIDE INTERNAL HARDWARE (exposed when flipped upside-down & bottom cover removed!) ===
  const innerY = -0.006;

  // Dark internal cavity base lining
  const innerFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(W - 0.08, D - 0.08)),
    track(new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.65, metalness: 0.35 }))
  );
  innerFloor.rotation.x = Math.PI / 2;
  innerFloor.position.y = 0.003;
  root.add(innerFloor);

  // Logic Board PCB
  const motherboard = new THREE.Group();
  const pcbTex = track(createMotherboardTexture(maxAniso, spec.brand === 'Apple'));
  const pcbMat = track(new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.42, metalness: 0.25 }));
  const pcbBoard = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.78, 0.016, D * 0.42)), pcbMat);
  motherboard.add(pcbBoard);

  // CPU & GPU dies + Copper Heatpipes
  const cpuDie = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.022, 0.22)), chromeMat);
  cpuDie.position.set(-0.14, -0.012, 0);
  const heatPipe1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.018, 0.055)), copperMat);
  heatPipe1.position.set(-0.08, -0.018, -0.04);
  const heatPipe2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.016, 0.045)), copperMat);
  heatPipe2.position.set(0.02, -0.018, 0.04);
  motherboard.add(cpuDie, heatPipe1, heatPipe2);

  // Dual RAM SO-DIMM Sticks & NVMe SSD
  const ramMat = track(new THREE.MeshStandardMaterial({ color: '#0f2b1f', roughness: 0.45 }));
  const ram1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.014, 0.11)), ramMat);
  ram1.position.set(0.22, -0.014, 0.12);
  const ssd = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.014, 0.095)), darkMetalMat);
  ssd.position.set(-0.46, -0.014, 0.14);
  motherboard.add(ram1, ssd);

  motherboard.position.set(0, innerY, -D * 0.21);
  tagInteractive(motherboard, 'motherboard', 'Noutbuk Ona Platasi', 'Mikroskop, Multimetr yoki Cho‘tka bilan tekshiring', interactiveMeshes);
  root.add(motherboard);

  // Dual Spinning Cooling Fans!
  const coolingFans: THREE.Group[] = [];
  [-W * 0.34, W * 0.34].forEach((fx) => {
    const housing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.21, 0.21, 0.028, 22)), darkMetalMat);
    housing.position.set(fx, innerY - 0.008, -D * 0.24);
    root.add(housing);

    const fanRotor = new THREE.Group();
    fanRotor.position.set(fx, innerY - 0.012, -D * 0.24);
    for (let b = 0; b < 9; b++) {
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.018, 0.16)), chromeMat);
      const a = (b / 9) * Math.PI * 2;
      blade.position.set(Math.sin(a) * 0.09, 0, Math.cos(a) * 0.09);
      blade.rotation.y = a + 0.35;
      fanRotor.add(blade);
    }
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.024, 16)), darkMetalMat);
    fanRotor.add(hub);
    root.add(fanRotor);
    coolingFans.push(fanRotor);
  });

  // Large Multi-Cell Li-Polymer Battery Pack
  const isSwollen = faults.includes('swollen_battery');
  const battery = new THREE.Group();
  const batTex = track(createBatteryTexture(maxAniso, spec.brand, spec.batteryMah, isSwollen));
  const batteryMat = track(new THREE.MeshStandardMaterial({ map: batTex, roughness: 0.48, metalness: 0.18 }));
  const batteryMesh = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.72, isSwollen ? 0.055 : 0.028, D * 0.36)), batteryMat);
  batteryMesh.rotation.x = Math.PI;
  battery.add(batteryMesh);
  battery.position.set(0, innerY - 0.01, D * 0.23);
  tagInteractive(battery, 'battery', isSwollen ? 'Shishgan Noutbuk Batareyasi' : 'Li-Poly Batareya bloki', 'Shleyfni uzib Pinset bilan almashtiring', interactiveMeshes);
  root.add(battery);

  // Sub-modules (speakers, charging board, camera/wifi, mic)
  const chargingPort = new THREE.Group();
  chargingPort.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.018, 0.14)), pcbMat));
  chargingPort.position.set(-W * 0.41, innerY - 0.008, -D * 0.02);
  tagInteractive(chargingPort, 'charging_port', 'USB-C / MagSafe zaryad platasi', 'Pinset bilan almashtirish', interactiveMeshes);
  root.add(chargingPort);

  const speakerModule = new THREE.Group();
  speakerModule.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.024, 0.44)), darkMetalMat));
  speakerModule.position.set(W * 0.41, innerY - 0.008, D * 0.18);
  tagInteractive(speakerModule, 'speaker_module', 'Stereo dinamik moduli', 'Pinset bilan almashtirish', interactiveMeshes);
  root.add(speakerModule);

  const micModule = new THREE.Group();
  micModule.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.022, 0.16)), chromeMat));
  micModule.position.set(-W * 0.41, innerY - 0.008, D * 0.26);
  tagInteractive(micModule, 'mic_vibration', 'Mikrofon va Wi-Fi moduli', 'Pinset bilan almashtirish', interactiveMeshes);
  root.add(micModule);

  const cameraModule = new THREE.Group();
  cameraModule.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.02, 0.12)), darkMetalMat));
  cameraModule.position.set(0.55, innerY - 0.008, -D * 0.36);
  tagInteractive(cameraModule, 'camera_module', 'Webcam / Kamera kabeli', 'Pinset bilan almashtirish', interactiveMeshes);
  root.add(cameraModule);

  const sideButtons = new THREE.Group();
  sideButtons.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.018, 0.12)), goldMat));
  sideButtons.position.set(W * 0.42, innerY - 0.008, -D * 0.35);
  tagInteractive(sideButtons, 'side_buttons', 'Quvvat tugmasi shleyfi', 'Pinset bilan almashtirish', interactiveMeshes);
  root.add(sideButtons);

  const biometricModule = new THREE.Group();
  biometricModule.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.018, 0.12)), chromeMat));
  biometricModule.position.set(0.68, innerY - 0.008, -D * 0.32);
  tagInteractive(biometricModule, 'biometric_sensor', 'Touch ID / Barmoq izi sensori', 'Pinset bilan almashtirish', interactiveMeshes);
  root.add(biometricModule);

  // Flex connectors
  const makeFlex = (x: number, z: number, id: string, label: string) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.012, 0.05)), flexMat));
    const clip = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.016, 0.075)), goldMat);
    g.add(clip);
    g.position.set(x, innerY - 0.018, z);
    tagInteractive(g, id, label, 'Mediator / Pinset bilan uzish yoki ulash', interactiveMeshes);
    root.add(g);
    return g;
  };
  const batteryFlex = makeFlex(0, 0.02, 'flex_battery', 'Batareya shleyfi');
  const displayFlex = makeFlex(-0.28, -D * 0.36, 'flex_display', 'Displey eDP shleyfi');
  const cameraFlex = makeFlex(0.32, -D * 0.36, 'flex_camera', 'Kamera shleyfi');

  const shieldBracket = new THREE.Group();
  shieldBracket.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.012, 0.12)), chromeMat));
  shieldBracket.position.set(0, innerY - 0.026, 0.02);
  tagInteractive(shieldBracket, 'shield_bracket', 'Batareya konnektor qopqog‘i', 'Vintlarni yechib Pinset bilan oling', interactiveMeshes);
  root.add(shieldBracket);

  // Solder pads on laptop board
  const solderConfigs: { id: SolderPadRef['id']; label: string; pos: [number, number, number]; faulty: boolean }[] = [
    { id: 'charging_ic', label: 'Zaryad IC (CD3217)', pos: [-0.46, innerY - 0.02, -D * 0.18], faulty: faults.includes('charging_ic_damaged') },
    { id: 'battery_conn', label: 'Batareya BMS kontakti', pos: [0.12, innerY - 0.02, 0.02], faulty: faults.includes('battery_connector_damaged') },
    { id: 'board_ic', label: 'Asosiy quvvat PMIC', pos: [0.0, innerY - 0.02, -D * 0.25], faulty: faults.includes('motherboard_damage') || faults.includes('boot_loop') },
    { id: 'short_cap', label: 'PPBUS Filtr kondensatori', pos: [-0.26, innerY - 0.02, -D * 0.16], faulty: faults.includes('short_circuit') || faults.includes('water_damage') },
    { id: 'charging_port', label: 'USB-C payvand nuqtasi', pos: [-W * 0.36, innerY - 0.02, -D * 0.04], faulty: faults.includes('charging_port_damaged') },
  ];
  const solderPads: SolderPadRef[] = solderConfigs.map((sc) => {
    const padMat = track(new THREE.MeshStandardMaterial({ color: sc.faulty ? '#6f5c4d' : '#dce3ea', metalness: sc.faulty ? 0.35 : 0.96, roughness: sc.faulty ? 0.85 : 0.14 }));
    const mesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.03, 0.014, 16)), padMat);
    mesh.position.set(sc.pos[0], sc.pos[1], sc.pos[2]);
    const ring = new THREE.Mesh(track(new THREE.RingGeometry(0.035, 0.048, 20)), track(new THREE.MeshBasicMaterial({ color: sc.faulty ? '#ef4444' : '#38bdf8', transparent: true, opacity: sc.faulty ? 0.65 : 0.2, side: THREE.DoubleSide })));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(sc.pos[0], sc.pos[1] - 0.008, sc.pos[2]);
    tagInteractive(mesh, `solder:${sc.id}`, sc.label, 'Payalnik bilan payka qiling', interactiveMeshes);
    root.add(mesh, ring);
    return { id: sc.id, label: sc.label, mesh, ring };
  });

  // Corrosion / dust spots inside fans & board
  const hasCorr = faults.includes('water_damage') || faults.includes('short_circuit') || faults.includes('overheating');
  const corrosionSpots: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const spot = new THREE.Mesh(
      track(new THREE.DodecahedronGeometry(0.045 + (i % 2) * 0.018, 0)),
      track(new THREE.MeshStandardMaterial({ color: faults.includes('overheating') ? '#64748b' : '#4ea88a', roughness: 0.95, transparent: true, opacity: hasCorr ? 0.92 : 0 }))
    );
    spot.scale.y = 0.25;
    spot.position.set(i < 3 ? -W * 0.34 + (i - 1) * 0.08 : W * 0.34 + (i - 4) * 0.08, innerY - 0.025, -D * 0.24 + (i % 2 === 0 ? -0.05 : 0.06));
    spot.visible = hasCorr;
    tagInteractive(spot, 'corrosion', faults.includes('overheating') ? 'Ventilyator changi' : 'Suv korroziyasi', 'Cho‘tka va Spirt bilan tozalash', interactiveMeshes);
    root.add(spot);
    corrosionSpots.push(spot);
  }

  // Test points
  const testPoints = [
    { id: 'vbat', label: 'VBAT (12.6V)', pos: [0.05, innerY - 0.018, 0.05] },
    { id: 'vbus', label: 'VBUS USB-C (20V)', pos: [-W * 0.33, innerY - 0.018, -0.02] },
    { id: 'vdd_main', label: 'PPBUS_AON', pos: [-0.2, innerY - 0.018, -D * 0.22] },
    { id: 'vdisp', label: 'eDP 3.3V', pos: [-0.36, innerY - 0.018, -D * 0.35] },
  ].map((tp) => {
    const m = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12)), goldMat);
    m.position.set(tp.pos[0], tp.pos[1], tp.pos[2]);
    tagInteractive(m, `probe:${tp.id}`, tp.label, 'Multimetr bilan o‘lchash', interactiveMeshes);
    root.add(m);
    return { id: tp.id, label: tp.label, mesh: m };
  });

  // Back / Bottom Aluminum Cover Plate (removable when laptop is flipped!)
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 1024;
  backCanvas.height = 720;
  drawBackGlassCanvas(backCanvas, {
    baseColor: spec.backColor,
    brand: spec.brand,
    modelName: spec.name,
    cracked: faults.includes('back_glass_cracked'),
    isLaptop: true,
  });
  const backTex = track(new THREE.CanvasTexture(backCanvas));
  backTex.anisotropy = maxAniso;
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.needsUpdate = true;

  const backMat = track(
    new THREE.MeshPhysicalMaterial({
      map: backTex,
      metalness: 0.72,
      roughness: spec.backRoughness,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
    })
  );

  const backPlate = new THREE.Group();
  const coverMesh = new THREE.Mesh(track(new THREE.BoxGeometry(W - 0.02, 0.014, D - 0.02)), backMat);
  backPlate.add(coverMesh);
  backPlate.position.set(0, -0.014, 0);
  tagInteractive(backPlate, 'back_glass', 'Noutbuk pastki alyuminiy qopqog‘i', 'Vintlarni yechib, So‘rg‘ich / Qo‘l bilan oching', interactiveMeshes);
  root.add(backPlate);

  // Dummy invisible adhesive/residue placeholders to satisfy shared interface
  const backAdhesiveMat = track(new THREE.MeshStandardMaterial({ color: '#1b1f25', transparent: true, opacity: 0.0 }));
  const backAdhesiveMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.1, 0.1)), backAdhesiveMat);
  backAdhesiveMesh.visible = false;
  root.add(backAdhesiveMesh);

  const adhesiveMat = track(new THREE.MeshStandardMaterial({ color: '#1b1f25', transparent: true, opacity: 0.0 }));
  const adhesiveMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.1, 0.1)), adhesiveMat);
  adhesiveMesh.visible = false;
  root.add(adhesiveMesh);

  // Bottom cover screws (6 real screws mapped into exterior[2] + interior[4] groups)
  const screws: ScrewRef[] = [];
  const trayStartX = -1.24;
  const trayZ = -0.82;
  const addScrew = (group: ScrewRef['group'], index: number, pos: THREE.Vector3, slot: number) => {
    const sm = makeScrewMesh(chromeMat, darkMetalMat, 0.024);
    sm.position.copy(pos);
    sm.rotation.x = Math.PI;
    const trayPos = new THREE.Vector3(trayStartX + slot * 0.18, -0.04, trayZ);
    tagInteractive(sm, `screw:${group}:${index}`, `Pastki Qopqoq Vinti #${slot + 1}`, 'Otvyortka bilan yechish yoki qotirish', interactiveMeshes);
    root.add(sm);
    screws.push({ group, index, mesh: sm, homePos: pos.clone(), homeRot: new THREE.Euler(Math.PI, 0, 0), trayPos });
  };
  addScrew('exterior', 0, new THREE.Vector3(-W * 0.42, -0.024, D * 0.42), 0);
  addScrew('exterior', 1, new THREE.Vector3(W * 0.42, -0.024, D * 0.42), 1);
  addScrew('interior', 0, new THREE.Vector3(-W * 0.42, -0.024, -D * 0.42), 2);
  addScrew('interior', 1, new THREE.Vector3(W * 0.42, -0.024, -D * 0.42), 3);
  addScrew('interior', 2, new THREE.Vector3(0, -0.024, D * 0.42), 4);
  addScrew('interior', 3, new THREE.Vector3(0, -0.024, -D * 0.42), 5);

  const simTray = new THREE.Group();
  simTray.visible = false;
  root.add(simTray);

  return {
    root,
    spec,
    isLaptop: true,
    lidPivot,
    coolingFans,
    displayPivot: lidPivot,
    displayAssembly: lidGroup,
    screenCanvas,
    screenTex,
    screenMat,
    backPlate,
    backCanvas,
    backTex,
    backMat,
    backAdhesiveMesh,
    backAdhesiveMat,
    backResidueSpots: [],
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
    residueSpots: [],
    testPoints,
    interactiveMeshes,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function syncLaptopVisuals(
  laptop: BuiltPhone,
  state: RepairProgressState,
  faults: FaultId[],
  dt: number,
  animate = true
) {
  const k = animate ? 1 - Math.exp(-8 * dt) : 1;
  const W = laptop.spec.width;
  const D = laptop.spec.height;
  const innerY = -0.006;

  // Close lid neatly when laptop is flipped upside down so it lies flat on mat!
  if (laptop.lidPivot) {
    const targetLidAngle = state.deviceFlipped ? 0 : -1.95;
    laptop.lidPivot.rotation.x = THREE.MathUtils.lerp(laptop.lidPivot.rotation.x, targetLidAngle, k);
  }

  // Spin cooling fans smoothly when powered on!
  if (laptop.coolingFans && state.poweredOn) {
    const spinSpeed = faults.includes('overheating') && state.corrosionCleaned < 0.8 ? 4 : 18;
    laptop.coolingFans.forEach((fan) => {
      fan.rotation.y += dt * spinSpeed;
    });
  }

  // Bottom cover slides off neatly when removed
  if (state.backGlassRemoved || state.displayRemoved) {
    laptop.backPlate.position.x = THREE.MathUtils.lerp(laptop.backPlate.position.x, -W * 0.95, k);
    laptop.backPlate.position.y = THREE.MathUtils.lerp(laptop.backPlate.position.y, -0.02, k);
    laptop.backPlate.scale.setScalar(THREE.MathUtils.lerp(laptop.backPlate.scale.x, 0.72, k));
  } else {
    laptop.backPlate.scale.setScalar(THREE.MathUtils.lerp(laptop.backPlate.scale.x, 1.0, k));
    laptop.backPlate.position.x = THREE.MathUtils.lerp(laptop.backPlate.position.x, 0, k);
    laptop.backPlate.position.y = THREE.MathUtils.lerp(laptop.backPlate.position.y, state.screenLifted ? -0.08 : -0.014, k);
  }

  // Screws animate to tray
  laptop.screws.forEach((sc) => {
    const removed =
      sc.group === 'exterior'
        ? state.exteriorScrewsRemoved[sc.index]
        : state.interiorScrewsRemoved[sc.index];
    sc.mesh.position.lerp(removed ? sc.trayPos : sc.homePos, k);
  });

  // Battery & removable sub-parts
  const isSwollen = faults.includes('swollen_battery') && !state.replacedParts.battery;
  laptop.batteryMesh.scale.y = THREE.MathUtils.lerp(laptop.batteryMesh.scale.y, isSwollen ? 1.0 : 0.65, k);
  laptop.battery.position.z = THREE.MathUtils.lerp(laptop.battery.position.z, state.batteryRemoved ? D * 0.78 : D * 0.23, k);
  laptop.chargingPort.position.x = THREE.MathUtils.lerp(laptop.chargingPort.position.x, state.chargingPortRemoved ? -W * 0.68 : -W * 0.41, k);
  laptop.speakerModule.position.x = THREE.MathUtils.lerp(laptop.speakerModule.position.x, state.speakerRemoved ? W * 0.68 : W * 0.41, k);
  laptop.micModule.position.x = THREE.MathUtils.lerp(laptop.micModule.position.x, state.micRemoved ? -W * 0.68 : -W * 0.41, k);
  laptop.shieldBracket.position.y = THREE.MathUtils.lerp(laptop.shieldBracket.position.y, state.shieldRemoved ? -0.14 : innerY - 0.026, k);
  laptop.batteryFlex.position.y = THREE.MathUtils.lerp(laptop.batteryFlex.position.y, state.batteryFlexConnected ? innerY - 0.018 : innerY - 0.06, k);
  laptop.displayFlex.position.y = THREE.MathUtils.lerp(laptop.displayFlex.position.y, state.displayFlexConnected ? innerY - 0.018 : innerY - 0.06, k);

  // Corrosion / dust spots
  const hasCorr = faults.includes('water_damage') || faults.includes('short_circuit') || faults.includes('overheating');
  laptop.corrosionSpots.forEach((spot, i) => {
    const threshold = (i + 1) / laptop.corrosionSpots.length;
    spot.visible = hasCorr && state.corrosionCleaned < threshold;
  });

  // Solder pads
  laptop.solderPads.forEach((sp) => {
    const fixed = state.solderFixed[sp.id];
    const mat = sp.mesh.material as THREE.MeshStandardMaterial;
    const rmat = sp.ring.material as THREE.MeshBasicMaterial;
    mat.color.set(fixed ? '#dce3ea' : '#6f5c4d');
    rmat.color.set(fixed ? '#38bdf8' : '#ef4444');
    rmat.opacity = fixed ? 0.14 : 0.62;
  });

  // Screen brightness
  laptop.screenMat.emissiveIntensity = state.screenViewMode === 'off' || state.screenViewMode === 'black' ? 0.02 : 0.36;
}
