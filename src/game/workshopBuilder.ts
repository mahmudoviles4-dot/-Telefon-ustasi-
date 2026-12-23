import * as THREE from 'three';
import type { ToolId } from './types';
import {
  createContactShadowTexture,
  createEsdMatTexture,
  createPegboardTexture,
  createWalnutDeskTextures,
  drawMultimeterLcd,
  drawPcMonitorCanvas,
} from './textures';

export interface WorkshopRefs {
  root: THREE.Group;
  lampLight: THREE.SpotLight;
  lampHead: THREE.Mesh;
  multimeterCanvas: HTMLCanvasElement;
  multimeterTex: THREE.CanvasTexture;
  pcCanvas: HTMLCanvasElement;
  pcTex: THREE.CanvasTexture;
  toolPickMeshes: THREE.Object3D[];
  dispose: () => void;
}

function tagTool(obj: THREE.Object3D, toolId: ToolId, label: string, list: THREE.Object3D[]) {
  obj.traverse((child) => {
    child.userData.toolPick = toolId;
    child.userData.label = label;
    child.userData.hint = `Olish: ${label}`;
    if ((child as THREE.Mesh).isMesh) {
      child.layers.enable(1);
      list.push(child);
    }
  });
}

export function buildWorkshop3D(maxAniso: number): WorkshopRefs {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };
  const toolPickMeshes: THREE.Object3D[] = [];
  const root = new THREE.Group();

  // Materials
  const steelMat = track(
    new THREE.MeshStandardMaterial({ color: '#272c34', metalness: 0.78, roughness: 0.38 })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.94, roughness: 0.18 })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: '#c49642', metalness: 0.88, roughness: 0.28 })
  );
  const rubberMat = track(
    new THREE.MeshStandardMaterial({ color: '#171b21', metalness: 0.04, roughness: 0.86 })
  );
  const yellowToolMat = track(
    new THREE.MeshStandardMaterial({ color: '#d89b1c', metalness: 0.08, roughness: 0.45 })
  );
  const blueToolMat = track(
    new THREE.MeshStandardMaterial({ color: '#2563a8', metalness: 0.12, roughness: 0.42 })
  );
  const redAccentMat = track(
    new THREE.MeshStandardMaterial({ color: '#b93832', metalness: 0.12, roughness: 0.48 })
  );

  // 1. Heavy Walnut Workbench
  const deskTex = createWalnutDeskTextures(maxAniso);
  track(deskTex.map);
  track(deskTex.bumpMap);
  const deskMat = track(
    new THREE.MeshStandardMaterial({
      map: deskTex.map,
      bumpMap: deskTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.56,
      metalness: 0.06,
    })
  );
  const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.18, 4.0)), deskMat);
  deskTop.position.set(0, -0.09, -0.1);
  deskTop.receiveShadow = true;
  root.add(deskTop);

  // Steel apron & legs
  const apron = new THREE.Mesh(track(new THREE.BoxGeometry(7.1, 0.14, 3.85)), steelMat);
  apron.position.set(0, -0.25, -0.1);
  root.add(apron);
  [
    [-3.2, -1.65, -1.75],
    [3.2, -1.65, -1.75],
    [-3.2, -1.65, 1.55],
    [3.2, -1.65, 1.55],
  ].forEach(([x, y, z]) => {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 2.8, 0.16)), steelMat);
    leg.position.set(x, y, z);
    root.add(leg);
  });

  // Back room wall + perforated tool pegboard
  const wallMat = track(new THREE.MeshStandardMaterial({ color: '#1a1f28', roughness: 0.88, metalness: 0.05 }));
  const backWall = new THREE.Mesh(track(new THREE.PlaneGeometry(14, 7)), wallMat);
  backWall.position.set(0, 2.4, -2.18);
  backWall.receiveShadow = true;
  root.add(backWall);

  const pegTex = track(createPegboardTexture(maxAniso));
  const pegMat = track(new THREE.MeshStandardMaterial({ map: pegTex, roughness: 0.62, metalness: 0.42 }));
  const pegboard = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 2.35, 0.05)), pegMat);
  pegboard.position.set(0, 1.35, -2.06);
  root.add(pegboard);

  // Floor plane underneath bench so wide angles stay grounded
  const floorMat = track(new THREE.MeshStandardMaterial({ color: '#14181f', roughness: 0.92, metalness: 0.04 }));
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(24, 24)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.05;
  root.add(floor);

  // 2. Anti-static ESD silicone mat sitting flush on desk
  const esdTex = track(createEsdMatTexture(maxAniso));
  const esdMat = track(
    new THREE.MeshStandardMaterial({
      map: esdTex,
      roughness: 0.82,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const matSlab = new THREE.Mesh(track(new THREE.BoxGeometry(3.45, 0.022, 2.22)), esdMat);
  matSlab.position.set(0.08, 0.011, 0.14);
  matSlab.receiveShadow = true;
  root.add(matSlab);

  // Soft contact shadow directly under phone resting spot
  const shadowTex = track(createContactShadowTexture());
  const shadowPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.42, 2.15)),
    track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 }))
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.025, 0.02);
  root.add(shadowPlane);

  // 3. Articulated Professional LED Desk Lamp (upper-left arc illuminating phone)
  const lampGroup = new THREE.Group();
  const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.21, 0.07, 24)), steelMat);
  lampBase.position.set(-2.25, 0.035, -0.95);
  lampBase.castShadow = true;
  const arm1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 1.35, 0.05)), steelMat);
  arm1.position.set(-2.2, 0.72, -0.92);
  arm1.rotation.z = -0.22;
  const elbow = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 14, 14)), chromeMat);
  elbow.position.set(-2.02, 1.38, -0.88);
  const arm2 = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.045, 0.045)), steelMat);
  arm2.position.set(-1.35, 1.66, -0.58);
  arm2.rotation.z = 0.36;
  arm2.rotation.y = -0.4;
  const shade = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 0.06, 0.2)), steelMat);
  shade.position.set(-0.62, 1.92, -0.25);
  shade.rotation.z = -0.18;
  shade.rotation.y = -0.2;
  const lampHead = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.68, 0.015, 0.14)),
    track(new THREE.MeshBasicMaterial({ color: '#fff4df' }))
  );
  lampHead.position.set(-0.62, 1.886, -0.25);
  lampHead.rotation.z = -0.18;
  lampHead.rotation.y = -0.2;
  lampGroup.add(lampBase, arm1, elbow, arm2, shade, lampHead);
  root.add(lampGroup);

  const lampLight = new THREE.SpotLight('#fff0d4', 18, 9, Math.PI * 0.34, 0.65, 1.4);
  lampLight.position.set(-0.62, 1.84, -0.25);
  lampLight.target.position.set(0, 0, 0.1);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.bias = -0.0005;
  lampLight.shadow.normalBias = 0.02;
  root.add(lampLight, lampLight.target);

  // 4. Stereo Binocular Microscope (Right Side - clickable!)
  const scope = new THREE.Group();
  const scBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.06, 0.72)), track(new THREE.MeshStandardMaterial({ color: '#d7dde4', metalness: 0.2, roughness: 0.42 })));
  scBase.position.y = 0.03;
  scBase.castShadow = true;
  const scPillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.042, 1.25, 20)), chromeMat);
  scPillar.position.set(0.18, 0.65, -0.22);
  const scArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.12, 0.42)), steelMat);
  scArm.position.set(0.12, 1.05, -0.04);
  const scHead = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.11, 0.28, 24)), track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.15, roughness: 0.36 })));
  scHead.position.set(0.02, 1.02, 0.12);
  const ringLight = new THREE.Mesh(track(new THREE.TorusGeometry(0.1, 0.018, 12, 24)), track(new THREE.MeshBasicMaterial({ color: '#e0f2fe' })));
  ringLight.rotation.x = Math.PI / 2;
  ringLight.position.set(0.02, 0.87, 0.12);
  [-0.055, 0.055].forEach((ox) => {
    const eye = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.034, 0.22, 16)), rubberMat);
    eye.rotation.x = -0.55;
    eye.position.set(0.02 + ox, 1.22, 0.22);
    scope.add(eye);
  });
  const knob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 16)), steelMat);
  knob.rotation.z = Math.PI / 2;
  knob.position.set(0.18, 0.96, -0.14);
  scope.add(scBase, scPillar, scArm, scHead, ringLight, knob);
  scope.position.set(2.38, 0, -0.25);
  scope.rotation.y = -0.45;
  tagTool(scope, 'microscope', 'Stereo Mikroskop', toolPickMeshes);
  root.add(scope);

  // 5. Hot Air Rework Station & Heat Gun (Left rear)
  const rework = new THREE.Group();
  const rwBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.36, 0.62)), steelMat);
  rwBox.position.y = 0.18;
  rwBox.castShadow = true;
  const rwFace = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.28, 0.03)), rubberMat);
  rwFace.position.set(0, 0.2, 0.31);
  const rwLed = new THREE.Mesh(track(new THREE.PlaneGeometry(0.24, 0.09)), track(new THREE.MeshBasicMaterial({ color: '#f59e0b' })));
  rwLed.position.set(-0.08, 0.24, 0.328);
  const rwDial = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16)), chromeMat);
  rwDial.rotation.x = Math.PI / 2;
  rwDial.position.set(0.14, 0.2, 0.33);
  const gunHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.042, 0.38, 16)), rubberMat);
  gunHandle.rotation.z = 0.3;
  gunHandle.position.set(-0.34, 0.32, 0.12);
  const gunNozzle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.034, 0.2, 16)), chromeMat);
  gunNozzle.rotation.z = 0.3;
  gunNozzle.position.set(-0.42, 0.56, 0.12);
  rework.add(rwBox, rwFace, rwLed, rwDial, gunHandle, gunNozzle);
  rework.position.set(-2.32, 0, -0.18);
  rework.rotation.y = 0.32;
  tagTool(rework, 'heatgun', 'Issiq havo (Fen)', toolPickMeshes);
  root.add(rework);

  // 6. Soldering Station (Right front-back edge)
  const solderStation = new THREE.Group();
  const sBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.24, 0.44)), blueToolMat);
  sBox.position.y = 0.12;
  sBox.castShadow = true;
  const sLcd = new THREE.Mesh(track(new THREE.PlaneGeometry(0.22, 0.08)), track(new THREE.MeshBasicMaterial({ color: '#38bdf8' })));
  sLcd.position.set(0, 0.16, 0.223);
  const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.05, 16)), steelMat);
  stand.position.set(0.32, 0.025, 0.12);
  const brassCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.068, 0.08, 16)), brassMat);
  brassCup.position.set(0.32, 0.08, 0.12);
  const ironPen = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.022, 0.42, 12)), rubberMat);
  ironPen.rotation.x = 0.6;
  ironPen.position.set(0.32, 0.26, 0.06);
  const ironTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.014, 0.1, 10)), chromeMat);
  ironTip.rotation.x = 0.6;
  ironTip.position.set(0.32, 0.11, 0.16);
  solderStation.add(sBox, sLcd, stand, brassCup, ironPen, ironTip);
  solderStation.position.set(2.05, 0, 0.78);
  solderStation.rotation.y = -0.35;
  tagTool(solderStation, 'solder', 'Payalnik', toolPickMeshes);
  root.add(solderStation);

  // 7. Digital Multimeter with LIVE updating LCD canvas (Left front edge)
  const meter = new THREE.Group();
  const mBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.12, 0.74)), yellowToolMat);
  mBody.position.y = 0.06;
  mBody.castShadow = true;
  const multimeterCanvas = document.createElement('canvas');
  multimeterCanvas.width = 256;
  multimeterCanvas.height = 128;
  drawMultimeterLcd(multimeterCanvas, '0.00', 'V', 'DC AUTO', 'normal');
  const multimeterTex = track(new THREE.CanvasTexture(multimeterCanvas));
  multimeterTex.colorSpace = THREE.SRGBColorSpace;
  multimeterTex.anisotropy = maxAniso;
  const lcdScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.32, 0.17)),
    track(new THREE.MeshBasicMaterial({ map: multimeterTex }))
  );
  lcdScreen.rotation.x = -Math.PI / 2;
  lcdScreen.position.set(0, 0.123, -0.2);
  const mDial = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 24)), rubberMat);
  mDial.position.set(0, 0.125, 0.05);
  const mBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.05, 0.19)), chromeMat);
  mBar.position.set(0, 0.135, 0.05);
  mBar.rotation.y = -0.4;
  [-0.1, 0, 0.1].forEach((ox, idx) => {
    const jack = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 16)),
      idx === 0 ? redAccentMat : rubberMat
    );
    jack.position.set(ox, 0.122, 0.28);
    meter.add(jack);
  });
  meter.add(mBody, lcdScreen, mDial, mBar);
  meter.position.set(-2.12, 0, 0.72);
  meter.rotation.y = 0.28;
  meter.rotation.x = -0.14;
  tagTool(meter, 'multimeter', 'Raqamli Multimetr', toolPickMeshes);
  root.add(meter);

  // 8. Screen Separator Hotplate & Ultrasonic Cleaner (Back-Left Bench)
  const separator = new THREE.Group();
  const sepBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.22, 0.92)), blueToolMat);
  sepBase.position.y = 0.11;
  sepBase.castShadow = true;
  const sepPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.04, 0.72)), chromeMat);
  sepPlate.position.set(0, 0.24, -0.02);
  const sepDisplay = new THREE.Mesh(track(new THREE.PlaneGeometry(0.28, 0.07)), track(new THREE.MeshBasicMaterial({ color: '#ef4444' })));
  sepDisplay.position.set(-0.14, 0.12, 0.463);
  separator.add(sepBase, sepPlate, sepDisplay);
  separator.position.set(-2.35, 0, -1.25);
  root.add(separator);

  const ultrasonic = new THREE.Group();
  const uBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.42, 0.56)), chromeMat);
  uBody.position.y = 0.21;
  uBody.castShadow = true;
  const uLid = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.04, 0.48)), steelMat);
  uLid.position.set(0, 0.43, 0);
  const uPanel = new THREE.Mesh(track(new THREE.PlaneGeometry(0.32, 0.12)), track(new THREE.MeshBasicMaterial({ color: '#10b981' })));
  uPanel.position.set(0, 0.22, 0.282);
  ultrasonic.add(uBody, uLid, uPanel);
  ultrasonic.position.set(-1.42, 0, -1.42);
  root.add(ultrasonic);

  // 9. Workshop Computer Monitor with live ticket canvas (Back Center-Right)
  const monitor = new THREE.Group();
  const mStand = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.04, 0.32)), steelMat);
  mStand.position.y = 0.02;
  const mNeck = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.48, 0.06)), steelMat);
  mNeck.position.set(0, 0.26, -0.06);
  const mBezel = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 1.02, 0.06)), rubberMat);
  mBezel.position.set(0, 0.72, 0);
  mBezel.castShadow = true;
  const pcCanvas = document.createElement('canvas');
  pcCanvas.width = 512;
  pcCanvas.height = 320;
  drawPcMonitorCanvas(pcCanvas, 'Hannah Brooks', 'Pixelia 8', 'ORD-0001', 480, 0);
  const pcTex = track(new THREE.CanvasTexture(pcCanvas));
  pcTex.colorSpace = THREE.SRGBColorSpace;
  pcTex.anisotropy = maxAniso;
  const mScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.68, 0.92)),
    track(new THREE.MeshBasicMaterial({ map: pcTex }))
  );
  mScreen.position.set(0, 0.72, 0.032);
  monitor.add(mStand, mNeck, mBezel, mScreen);
  monitor.position.set(0.35, 0, -1.55);
  monitor.rotation.y = -0.08;
  root.add(monitor);

  // 10. Precision Screwdriver Set Rack (Resting nicely near upper-left mat edge)
  const driverRack = new THREE.Group();
  const rackBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 24)), steelMat);
  rackBase.position.y = 0.04;
  driverRack.add(rackBase);
  const driverColors = ['#f59e0b', '#38bdf8', '#ef4444', '#10b981', '#94a3b8'];
  driverColors.forEach((col, i) => {
    const ang = (i / driverColors.length) * Math.PI * 2;
    const drv = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 12)),
      track(new THREE.MeshStandardMaterial({ color: col, metalness: 0.75, roughness: 0.28 }))
    );
    drv.position.set(Math.cos(ang) * 0.11, 0.26, Math.sin(ang) * 0.11);
    driverRack.add(drv);
  });
  driverRack.position.set(-1.72, 0, -0.52);
  tagTool(driverRack, 'screwdriver', 'Otvyortkalar', toolPickMeshes);
  root.add(driverRack);

  // 11. Bench Hand Tools laid flush on mat edge (Suction Cup, Pry Pick, Tweezers, IPA Bottle & Brush)
  const suctionProp = new THREE.Group();
  const sCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.04, 24)), track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 })));
  const sHandle = new THREE.Mesh(track(new THREE.TorusGeometry(0.08, 0.02, 10, 20)), redAccentMat);
  sHandle.position.y = 0.09;
  suctionProp.add(sCup, sHandle);
  suctionProp.position.set(-1.42, 0.04, 0.85);
  tagTool(suctionProp, 'suction', 'So‘rg‘ich', toolPickMeshes);
  root.add(suctionProp);

  const pryProp = new THREE.Group();
  const pryShape = new THREE.Shape();
  pryShape.moveTo(0, 0.08);
  pryShape.lineTo(-0.07, -0.06);
  pryShape.lineTo(0.07, -0.06);
  pryShape.closePath();
  const pryGeo = track(new THREE.ExtrudeGeometry(pryShape, { depth: 0.012, bevelEnabled: false }));
  pryGeo.rotateX(-Math.PI / 2);
  const pryMesh = new THREE.Mesh(pryGeo, blueToolMat);
  pryProp.add(pryMesh);
  pryProp.position.set(-1.12, 0.028, 0.96);
  pryProp.rotation.y = 0.4;
  tagTool(pryProp, 'pry', 'Mediator', toolPickMeshes);
  root.add(pryProp);

  const tweezerProp = new THREE.Group();
  [-0.016, 0.016].forEach((ox, idx) => {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.008, 0.42)), chromeMat);
    leg.position.set(ox, 0, 0);
    leg.rotation.y = idx === 0 ? -0.04 : 0.04;
    tweezerProp.add(leg);
  });
  tweezerProp.position.set(-0.88, 0.032, 0.94);
  tweezerProp.rotation.y = 0.16;
  tagTool(tweezerProp, 'tweezers', 'Pinset', toolPickMeshes);
  root.add(tweezerProp);

  // Isopropyl Alcohol Pump Bottle + Cleaning Brush
  const ipaGroup = new THREE.Group();
  const bottle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 20)),
    track(new THREE.MeshPhysicalMaterial({ color: '#d8eef7', roughness: 0.2, metalness: 0.0, transparent: true, opacity: 0.72 }))
  );
  bottle.position.y = 0.17;
  const pump = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.055, 0.07, 16)), chromeMat);
  pump.position.y = 0.37;
  const brushHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.014, 0.36, 10)), deskMat);
  brushHandle.rotation.z = Math.PI / 2;
  brushHandle.position.set(-0.28, 0.02, 0.22);
  ipaGroup.add(bottle, pump, brushHandle);
  ipaGroup.position.set(1.58, 0.02, 0.95);
  tagTool(ipaGroup, 'brush', 'Cho‘tka va Spirt', toolPickMeshes);
  root.add(ipaGroup);

  // 12. Wall Parts Storage Shelves & Component Bins
  const shelfMat = track(new THREE.MeshStandardMaterial({ color: '#2b313c', roughness: 0.55, metalness: 0.3 }));
  [1.45, 2.05].forEach((sy) => {
    const shelf = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.04, 0.36)), shelfMat);
    shelf.position.set(2.1, sy, -1.85);
    root.add(shelf);
    for (let i = 0; i < 4; i++) {
      const bin = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.42, 0.22, 0.28)),
        i % 2 === 0 ? blueToolMat : rubberMat
      );
      bin.position.set(1.32 + i * 0.52, sy + 0.13, -1.84);
      root.add(bin);
    }
  });
  const shelfLeft = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.04, 0.36)), shelfMat);
  shelfLeft.position.set(-2.2, 1.65, -1.85);
  root.add(shelfLeft);
  for (let i = 0; i < 3; i++) {
    const bin = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.26, 0.28)), i === 1 ? redAccentMat : steelMat);
    bin.position.set(-2.75 + i * 0.56, 1.8, -1.84);
    root.add(bin);
  }

  return {
    root,
    lampLight,
    lampHead,
    multimeterCanvas,
    multimeterTex,
    pcCanvas,
    pcTex,
    toolPickMeshes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
