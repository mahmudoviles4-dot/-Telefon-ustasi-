import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraPreset,
  EngineHoverInfo,
  FaultId,
  GraphicsSettings,
  MultimeterReading,
  PhoneModelSpec,
  RepairProgressState,
  ToolId,
} from './types';
import { buildSmartphone3D, syncPhoneVisuals, type BuiltPhone } from './phoneBuilder';
import { buildLaptop3D, syncLaptopVisuals } from './laptopBuilder';
import { buildWorkshop3D, type WorkshopRefs } from './workshopBuilder';
import { buildCustomer3D, type CustomerCharacterRefs } from './customerBuilder';
import {
  drawBackGlassCanvas,
  drawLaptopScreenCanvas,
  drawMultimeterLcd,
  drawPcMonitorCanvas,
  drawPhoneScreenCanvas,
} from './textures';

const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onInteract: (partId: string) => void;
  onToolPick: (toolId: ToolId) => void;
  onHoverChange: (info: EngineHoverInfo | null) => void;
  onHeatHoldChange: (holding: boolean) => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; look: [number, number, number] }> = {
  overview: { pos: [0.15, 2.35, 3.1], look: [0, 0.2, -0.1] },
  phone: { pos: [0, 1.95, 1.35], look: [0, 0.05, 0.05] },
  closeup: { pos: [-0.28, 1.12, 0.72], look: [-0.14, 0.08, -0.05] },
  side: { pos: [-1.55, 0.45, 0.35], look: [0, 0.08, 0.0] },
  back: { pos: [0.4, -0.95, 1.5], look: [0, 0.02, 0] },
  microscope: { pos: [-0.14, 0.78, 0.14], look: [-0.14, 0.09, -0.04] },
};

const CUSTOMER_CAM_POS = new THREE.Vector3(-0.35, 1.25, 1.9);
const CUSTOMER_CAM_LOOK = new THREE.Vector3(-0.85, 0.92, -1.6);

export class RepairSimEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private workshop: WorkshopRefs;
  private phone: BuiltPhone | null = null;
  private customer: CustomerCharacterRefs | null = null;
  private customerTargetX = -0.88;
  private customerTalking = false;
  private customerHandedOver = true;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private lastRaycastMs = 0;
  private downPos = { x: 0, y: 0 };
  private isPointerDown = false;
  private activeHeatHold = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private lastScreenKey = '';
  private lastBackKey = '';

  // Animated state
  private isTitleMode = true;
  private activeTool: ToolId = 'hand';
  private cameraGoalActive = false;
  private cameraGoalPos = new THREE.Vector3(0.15, 2.35, 3.1);
  private cameraGoalLook = new THREE.Vector3(0, 0.2, -0.1);
  private repairState: RepairProgressState | null = null;
  private currentFaults: FaultId[] = [];
  private shakeTime = 0;
  private shakeMag = 0;
  private phoneCollectionMode = false;

  // Lights kept for graphics tweaks
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  // Active 3D Tool Animation Prop
  private toolCursor = new THREE.Group();
  private toolAnimTimer = 0;
  private toolAnimPos = new THREE.Vector3();
  private toolDriverBit: THREE.Mesh;
  private toolSolderTip: THREE.Mesh;
  private toolHeatNozzle: THREE.Mesh;
  private toolBrushMesh: THREE.Mesh;
  private toolSuctionCup: THREE.Mesh;

  // Pooled particles (solder smoke, cleaning mist, heat glow)
  private particles: Particle[] = [];
  private particleGeo = new THREE.SphereGeometry(0.016, 6, 6);

  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, graphics: GraphicsSettings) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && graphics.shadows;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, graphics.pixelRatioCap)
    );
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#13171e');
    this.scene.fog = new THREE.FogExp2('#13171e', 0.085);

    // Mandatory RoomEnvironment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.05, 45);
    this.camera.position.set(1.6, 1.8, 2.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.48;
    this.controls.maxDistance = 5.4;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.target.set(0, 0.14, 0);
    this.controls.addEventListener('start', () => {
      this.cameraGoalActive = false;
    });

    // Warm/cool 3-point studio lighting rig (<= 3 shadow casters)
    this.hemiLight = new THREE.HemisphereLight('#c4d8f2', '#2f2720', 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff1d8', 1.65);
    this.keyLight.position.set(3.2, 4.8, 3.0);
    this.keyLight.castShadow = !this.isSoftwareGl && graphics.shadows;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -3.8;
    this.keyLight.shadow.camera.right = 3.8;
    this.keyLight.shadow.camera.top = 3.8;
    this.keyLight.shadow.camera.bottom = -3.8;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#8ec5fc', 0.72);
    this.rimLight.position.set(-3.2, 2.5, -2.6);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.workshop = buildWorkshop3D(maxAniso);
    this.scene.add(this.workshop.root);

    // Build active 3D tool animation prop
    this.toolDriverBit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.018, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.94, roughness: 0.2 })
    );
    this.toolDriverBit.position.y = 0.18;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.032, 0.32, 12),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.4, roughness: 0.35 })
    );
    handle.position.y = 0.32;
    this.toolDriverBit.add(handle);

    this.toolSolderTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.012, 0.26, 10),
      new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        emissive: '#f97316',
        emissiveIntensity: 0.85,
        metalness: 0.8,
        roughness: 0.25,
      })
    );
    this.toolSolderTip.rotation.x = Math.PI;
    this.toolSolderTip.position.y = 0.13;

    this.toolHeatNozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.048, 0.32, 14),
      new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        emissive: '#f59e0b',
        emissiveIntensity: 0.35,
        metalness: 0.85,
        roughness: 0.25,
      })
    );
    this.toolHeatNozzle.position.y = 0.22;

    this.toolBrushMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.18, 0.1),
      new THREE.MeshStandardMaterial({ color: '#d4b483', roughness: 0.9 })
    );
    this.toolBrushMesh.position.y = 0.09;

    this.toolSuctionCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.05, 18),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 })
    );
    this.toolSuctionCup.position.y = 0.03;

    this.toolCursor.add(
      this.toolDriverBit,
      this.toolSolderTip,
      this.toolHeatNozzle,
      this.toolBrushMesh,
      this.toolSuctionCup
    );
    this.toolCursor.visible = false;
    this.scene.add(this.toolCursor);

    // Pre-allocate pooled particles
    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#cbd5e1',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 1 });
    }

    // Raycaster strictly checks layer 1
    this.raycaster.layers.set(1);

    this.applyGraphics(graphics);
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.tick();
  }

  public loadPhone(spec: PhoneModelSpec, faults: FaultId[], state: RepairProgressState) {
    if (this.phone) {
      this.scene.remove(this.phone.root);
      this.phone.dispose();
      this.phone = null;
    }
    this.currentFaults = faults;
    this.repairState = state;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.phone = spec.deviceType === 'laptop'
      ? buildLaptop3D(spec, faults, maxAniso)
      : buildSmartphone3D(spec, faults, maxAniso);
    this.phone.root.position.set(0, spec.deviceType === 'laptop' ? 0.03 : 0.025, 0.02);
    this.scene.add(this.phone.root);
    this.lastScreenKey = '';
    this.lastBackKey = '';
    this.updatePhoneScreen(state, faults);
    this.updateBackGlass(state, faults);
    if (this.phone.isLaptop) {
      syncLaptopVisuals(this.phone, state, faults, 0.016, false);
    } else {
      syncPhoneVisuals(this.phone, state, faults, 0.016, false);
    }
  }

  public updateState(state: RepairProgressState, faults: FaultId[]) {
    this.repairState = state;
    this.currentFaults = faults;
    this.updatePhoneScreen(state, faults);
    this.updateBackGlass(state, faults);
  }

  private updatePhoneScreen(state: RepairProgressState, faults: FaultId[]) {
    if (!this.phone) return;
    const cracked = faults.includes('cracked_display') && !state.replacedParts.display;
    const key = `${this.phone.spec.id}:${state.screenViewMode}:${cracked}:${state.poweredOn}:${Boolean(state.replacedParts.battery)}`;
    if (key === this.lastScreenKey) return;
    this.lastScreenKey = key;
    const mode = state.poweredOn ? state.screenViewMode : 'off';
    if (this.phone.isLaptop) {
      drawLaptopScreenCanvas(this.phone.screenCanvas, {
        brand: this.phone.spec.brand,
        modelName: this.phone.spec.name,
        mode,
        cracked,
        batteryPct: state.replacedParts.battery ? 96 : 48,
      });
    } else {
      drawPhoneScreenCanvas(this.phone.screenCanvas, {
        brand: this.phone.spec.brand,
        modelName: this.phone.spec.name,
        mode,
        cracked,
        notch: this.phone.spec.hasNotch,
        batteryPct: state.replacedParts.battery ? 92 : 48,
      });
    }
    this.phone.screenTex.needsUpdate = true;
  }

  private updateBackGlass(state: RepairProgressState, faults: FaultId[]) {
    if (!this.phone) return;
    const backCracked = faults.includes('back_glass_cracked') && !state.replacedParts.back_glass;
    const key = `${this.phone.spec.id}:${backCracked}`;
    if (key === this.lastBackKey) return;
    this.lastBackKey = key;
    drawBackGlassCanvas(this.phone.backCanvas, {
      baseColor: this.phone.spec.backColor,
      brand: this.phone.spec.brand,
      modelName: this.phone.spec.name,
      cracked: backCracked,
      isLaptop: Boolean(this.phone.isLaptop),
    });
    this.phone.backTex.needsUpdate = true;
  }

  public updateMonitor(customer: string, phoneName: string, orderId: string, cash: number, jobs: number) {
    drawPcMonitorCanvas(this.workshop.pcCanvas, customer, phoneName, orderId, cash, jobs);
    this.workshop.pcTex.needsUpdate = true;
  }

  public updateMultimeter(reading: MultimeterReading) {
    const unit = reading.mode === 'DCV' ? 'V' : 'Ω';
    drawMultimeterLcd(
      this.workshop.multimeterCanvas,
      reading.valueText.replace(/[^0-9.OFL-]/g, '').slice(0, 5) || '0.00',
      unit,
      reading.pointName,
      reading.status
    );
    this.workshop.multimeterTex.needsUpdate = true;
  }

  public setTitleMode(active: boolean) {
    this.isTitleMode = active;
    if (!active) {
      this.setCameraPreset('phone');
    }
  }

  public setCollectionShowcase(active: boolean) {
    this.phoneCollectionMode = active;
    if (active) {
      this.cameraGoalPos.set(0.95, 1.35, 1.55);
      this.cameraGoalLook.set(0, 0.14, 0.0);
      this.cameraGoalActive = true;
    }
  }

  public spawnCustomer(name: string, isFemale: boolean, walkingIn: boolean, isLaptop = false) {
    if (this.customer) {
      this.scene.remove(this.customer.root);
      this.customer.dispose();
      this.customer = null;
    }
    const c = buildCustomer3D(name, isFemale, isLaptop);
    c.root.position.set(walkingIn ? -3.4 : -0.88, 0.05, -1.78);
    c.root.rotation.y = 0.25;
    c.heldPhone.visible = walkingIn;
    this.customerHandedOver = !walkingIn;
    this.customerTargetX = -0.88;
    this.customer = c;
    this.scene.add(c.root);
    if (walkingIn) {
      this.cameraGoalPos.copy(CUSTOMER_CAM_POS);
      this.cameraGoalLook.copy(CUSTOMER_CAM_LOOK);
      this.cameraGoalActive = true;
    }
  }

  public setCustomerTalking(talking: boolean) {
    this.customerTalking = talking;
  }

  public focusCustomerCamera() {
    this.cameraGoalPos.copy(CUSTOMER_CAM_POS);
    this.cameraGoalLook.copy(CUSTOMER_CAM_LOOK);
    this.cameraGoalActive = true;
  }

  public handOverPhoneToDesk() {
    this.customerHandedOver = true;
    if (this.customer) {
      this.customer.heldPhone.visible = false;
    }
    this.setCameraPreset('phone');
  }

  public setTool(tool: ToolId) {
    this.activeTool = tool;
    if (tool === 'microscope') {
      this.setCameraPreset('microscope');
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    const p = CAMERA_PRESETS[preset];
    const isLaptop = Boolean(this.phone?.isLaptop);
    if (isLaptop && (preset === 'phone' || preset === 'back')) {
      this.cameraGoalPos.set(0, 2.35, 2.15);
      this.cameraGoalLook.set(0, 0.14, 0.0);
    } else if (isLaptop && preset === 'overview') {
      this.cameraGoalPos.set(0.25, 2.75, 3.85);
      this.cameraGoalLook.set(0, 0.25, -0.1);
    } else if (preset === 'back') {
      // When flipped via HUD, top-down camera views the rear glass directly under the lamp!
      this.cameraGoalPos.set(0, 1.9, 1.15);
      this.cameraGoalLook.set(0, 0.08, 0.02);
    } else {
      this.cameraGoalPos.set(p.pos[0], p.pos[1], p.pos[2]);
      this.cameraGoalLook.set(p.look[0], p.look[1], p.look[2]);
    }
    this.cameraGoalActive = true;
  }

  public setSensitivity(sens: number, invertZoom: boolean) {
    this.controls.rotateSpeed = sens * 0.85;
    this.controls.zoomSpeed = (invertZoom ? -1 : 1) * sens * 0.9;
  }

  public applyGraphics(graphics: GraphicsSettings) {
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, graphics.pixelRatioCap);
    this.renderer.setPixelRatio(dpr);
    const shadowsOn = !this.isSoftwareGl && graphics.shadows;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.keyLight.castShadow = shadowsOn;
    this.workshop.lampLight.castShadow = shadowsOn;
    this.scene.environmentIntensity = graphics.reflections;
    const exposureMap = { low: 1.0, medium: 1.05, high: 1.08, ultra: 1.12 };
    this.renderer.toneMappingExposure = exposureMap[graphics.quality];
  }

  public triggerToolFx(tool: ToolId, colorHex = '#e2e8f0', shake = 0) {
    if (!this.phone) return;
    this.toolAnimTimer = 0.55;
    this.toolAnimPos.copy(this.phone.root.position).add(_vec3.set(0, 0.12, 0));
    this.toolDriverBit.visible = tool === 'screwdriver';
    this.toolSolderTip.visible = tool === 'solder';
    this.toolHeatNozzle.visible = tool === 'heatgun';
    this.toolBrushMesh.visible = tool === 'brush';
    this.toolSuctionCup.visible = tool === 'suction';
    this.toolCursor.visible =
      tool === 'screwdriver' ||
      tool === 'solder' ||
      tool === 'heatgun' ||
      tool === 'brush' ||
      tool === 'suction';

    const count = tool === 'solder' ? 10 : tool === 'brush' ? 8 : tool === 'heatgun' ? 6 : 4;
    this.spawnParticles(this.toolAnimPos, count, colorHex, tool === 'solder' ? 0.55 : 0.35);

    if (shake > 0) {
      this.shakeTime = 0.16;
      this.shakeMag = shake;
    }
  }

  private spawnParticles(origin: THREE.Vector3, count: number, colorHex: string, speed: number) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life > 0) continue;
      p.life = 0.65 + Math.random() * 0.45;
      p.maxLife = p.life;
      p.mesh.visible = true;
      p.mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.25,
        origin.y + Math.random() * 0.08,
        origin.z + (Math.random() - 0.5) * 0.25
      );
      p.vel.set(
        (Math.random() - 0.5) * speed * 0.6,
        speed * (0.65 + Math.random() * 0.7),
        (Math.random() - 0.5) * speed * 0.6
      );
      const m = p.mesh.material as THREE.MeshBasicMaterial;
      m.color.set(colorHex);
      m.opacity = 0.65;
      p.mesh.scale.setScalar(0.7 + Math.random() * 1.1);
      spawned++;
    }
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private updatePointer(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getRaycastHit(): THREE.Intersection | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets: THREE.Object3D[] = [
      ...(this.phone ? this.phone.interactiveMeshes : []),
      ...this.workshop.toolPickMeshes,
      ...(this.customer ? [this.customer.hitMesh] : []),
    ];
    const hits = this.raycaster.intersectObjects(targets, false);
    for (const h of hits) {
      let vis = true;
      let cur: THREE.Object3D | null = h.object;
      while (cur) {
        if (!cur.visible) {
          vis = false;
          break;
        }
        cur = cur.parent;
      }
      if (vis) return h;
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.downPos.x = e.clientX;
    this.downPos.y = e.clientY;
    this.isPointerDown = true;
    this.updatePointer(e.clientX, e.clientY);

    if (this.activeTool === 'heatgun' && !this.isTitleMode && !this.phoneCollectionMode) {
      const hit = this.getRaycastHit();
      const pid = hit?.object.userData.partId;
      if (pid === 'display' || pid === 'adhesive_edge' || pid === 'back_glass' || pid === 'back_adhesive') {
        this.activeHeatHold = true;
        this.callbacks.onHeatHoldChange(true);
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.isTitleMode) return;
    const now = performance.now();
    if (now - this.lastRaycastMs < 55) return;
    this.lastRaycastMs = now;
    this.updatePointer(e.clientX, e.clientY);
    const hit = this.getRaycastHit();
    if (hit) {
      const ud = hit.object.userData;
      const id = String(ud.partId ?? ud.toolPick ?? '');
      if (id) {
        this.renderer.domElement.style.cursor = 'pointer';
        this.callbacks.onHoverChange({
          id,
          label: String(ud.label ?? id),
          actionHint: String(ud.hint ?? 'Interact'),
          screenX: e.clientX,
          screenY: e.clientY,
        });
        return;
      }
    }
    this.renderer.domElement.style.cursor = 'grab';
    this.callbacks.onHoverChange(null);
  };

  private onPointerUp = (e: PointerEvent) => {
    this.isPointerDown = false;
    if (this.activeHeatHold) {
      this.activeHeatHold = false;
      this.callbacks.onHeatHoldChange(false);
    }
    if (this.isTitleMode || this.phoneCollectionMode) return;

    const dx = e.clientX - this.downPos.x;
    const dy = e.clientY - this.downPos.y;
    if (Math.hypot(dx, dy) > 8) return; // Was an orbit drag

    this.updatePointer(e.clientX, e.clientY);
    const hit = this.getRaycastHit();
    if (!hit) return;

    const ud = hit.object.userData;
    if (ud.toolPick) {
      this.callbacks.onToolPick(ud.toolPick as ToolId);
      return;
    }
    if (ud.partId) {
      this.toolAnimPos.copy(hit.point);
      this.callbacks.onInteract(String(ud.partId));
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    // Gentle live camera orbit on Title Screen or Phone Collection view
    if (this.isTitleMode) {
      const ang = this.elapsed * 0.14;
      _targetPos.set(Math.sin(ang) * 2.15 + 0.5, 1.55 + Math.sin(ang * 0.7) * 0.12, Math.cos(ang) * 2.25);
      _targetLook.set(0.0, 0.22, -0.08);
      this.camera.position.lerp(_targetPos, 1 - Math.exp(-2.5 * dt));
      this.controls.target.lerp(_targetLook, 1 - Math.exp(-2.5 * dt));
      this.camera.lookAt(this.controls.target);
    } else if (this.phoneCollectionMode && this.phone) {
      this.phone.root.rotation.y += dt * 0.35;
      if (this.cameraGoalActive) {
        this.camera.position.lerp(this.cameraGoalPos, 1 - Math.exp(-5 * dt));
        this.controls.target.lerp(this.cameraGoalLook, 1 - Math.exp(-5 * dt));
        if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.02) {
          this.cameraGoalActive = false;
        }
      }
      this.controls.update();
    } else {
      if (this.phone && this.phone.root.rotation.y !== 0) {
        this.phone.root.rotation.y = THREE.MathUtils.lerp(this.phone.root.rotation.y, 0, 1 - Math.exp(-8 * dt));
      }
      if (this.cameraGoalActive) {
        this.camera.position.lerp(this.cameraGoalPos, 1 - Math.exp(-6 * dt));
        this.controls.target.lerp(this.cameraGoalLook, 1 - Math.exp(-6 * dt));
        if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.015) {
          this.cameraGoalActive = false;
        }
      }
      this.controls.update();
    }

    // Subtle bootloop visual pulse on 3D screen
    if (this.phone && this.repairState?.poweredOn && this.repairState.screenViewMode === 'bootloop') {
      const pulse = Math.sin(this.elapsed * 3.5) > 0.2 ? 0.35 : 0.04;
      this.phone.screenMat.emissiveIntensity = pulse;
    }

    // Smooth 3D flip animation (lifts gently off ESD mat while rotating 180 deg)
    if (this.phone && this.repairState && !this.phoneCollectionMode) {
      const flipTarget = this.repairState.deviceFlipped ? Math.PI : 0;
      const rz = THREE.MathUtils.lerp(this.phone.root.rotation.z, flipTarget, 1 - Math.exp(-7 * dt));
      this.phone.root.rotation.z = rz;
      const baseRestY = this.repairState.deviceFlipped
        ? this.phone.spec.thickness + (this.phone.isLaptop ? 0.08 : 0.042)
        : this.phone.isLaptop ? 0.03 : 0.025;
      const flipArc = Math.abs(Math.sin(rz)) * (this.phone.isLaptop ? 0.72 : 0.42);
      this.phone.root.position.y = THREE.MathUtils.lerp(this.phone.root.position.y, baseRestY + flipArc, 1 - Math.exp(-10 * dt));
    }

    // Sync removable 3D phone or laptop parts smoothly
    if (this.phone && this.repairState) {
      if (this.phone.isLaptop) {
        syncLaptopVisuals(this.phone, this.repairState, this.currentFaults, dt, true);
      } else {
        syncPhoneVisuals(this.phone, this.repairState, this.currentFaults, dt, true);
      }
    }

    // Animate 3D customer walking into the shop & gesturing while talking
    if (this.customer) {
      const cx = this.customer.root.position.x;
      this.customer.root.position.x = THREE.MathUtils.lerp(cx, this.customerTargetX, 1 - Math.exp(-3.2 * dt));
      const walking = Math.abs(this.customer.root.position.x - this.customerTargetX) > 0.08;
      if (walking) {
        this.customer.root.position.y = 0.05 + Math.abs(Math.sin(this.elapsed * 9)) * 0.04;
      } else {
        this.customer.root.position.y = THREE.MathUtils.lerp(this.customer.root.position.y, 0.05, 1 - Math.exp(-6 * dt));
      }
      const talkBob = this.customerTalking ? Math.sin(this.elapsed * 10) * 0.08 : Math.sin(this.elapsed * 1.4) * 0.02;
      this.customer.head.rotation.x = THREE.MathUtils.lerp(this.customer.head.rotation.x, talkBob, 1 - Math.exp(-8 * dt));
      const mouthTarget = this.customerTalking ? 1.0 + Math.abs(Math.sin(this.elapsed * 14)) * 2.1 : 1.0;
      this.customer.mouth.scale.y = THREE.MathUtils.lerp(this.customer.mouth.scale.y, mouthTarget, 1 - Math.exp(-18 * dt));
      const armTarget = !this.customerHandedOver ? -1.12 : this.customerTalking ? -0.45 + Math.sin(this.elapsed * 6) * 0.14 : -0.05;
      this.customer.rightArm.rotation.x = THREE.MathUtils.lerp(this.customer.rightArm.rotation.x, armTarget, 1 - Math.exp(-6 * dt));
    }

    // Tool cursor animation
    if (this.toolAnimTimer > 0) {
      this.toolAnimTimer = Math.max(0, this.toolAnimTimer - dt);
      this.toolCursor.position.copy(this.toolAnimPos);
      this.toolCursor.position.y += 0.04 + Math.sin(this.toolAnimTimer * 12) * 0.018;
      if (this.toolDriverBit.visible) {
        this.toolDriverBit.rotation.y += dt * 18;
      }
      if (this.toolBrushMesh.visible) {
        this.toolBrushMesh.position.x = Math.sin(this.elapsed * 22) * 0.06;
      }
      if (this.toolAnimTimer <= 0) {
        this.toolCursor.visible = false;
      }
    }

    // Heat hold continuous particle glow
    if (this.activeHeatHold && this.phone) {
      this.spawnParticles(this.phone.root.position, 1, '#f59e0b', 0.45);
    }

    // Update pooled particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.addScalar(dt * 0.8);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (p.life / p.maxLife) * 0.55;
    }

    // Subtle decaying impact camera shake
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime * 5;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeMag * decay;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeMag * decay;
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    this.controls.dispose();
    if (this.phone) this.phone.dispose();
    if (this.customer) this.customer.dispose();
    this.workshop.dispose();
    this.particleGeo.dispose();
    this.particles.forEach((p) => (p.mesh.material as THREE.Material).dispose());
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
