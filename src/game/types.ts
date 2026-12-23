export type GameScreen = 'title' | 'playing';

export type GameMode = 'career' | 'free';

export type ActiveModal =
  | null
  | 'orders'
  | 'diagnostics'
  | 'parts'
  | 'workshop'
  | 'collection'
  | 'history'
  | 'settings'
  | 'graphics'
  | 'result'
  | 'tutorial'
  | 'customer';

export interface CustomerChatMessage {
  id: string;
  role: 'customer' | 'player';
  text: string;
  timestamp: number;
}

export type ToolId =
  | 'hand'
  | 'tweezers'
  | 'screwdriver'
  | 'heatgun'
  | 'suction'
  | 'pry'
  | 'brush'
  | 'solder'
  | 'multimeter'
  | 'microscope'
  | 'adhesive';

export type CameraPreset =
  | 'overview'
  | 'phone'
  | 'closeup'
  | 'side'
  | 'back'
  | 'microscope';

export type PhoneCategory =
  | 'older_android'
  | 'modern_android'
  | 'flagship'
  | 'foldable'
  | 'iphone_style'
  | 'laptop';

export type FaultId =
  | 'cracked_display'
  | 'black_screen'
  | 'touch_dead'
  | 'swollen_battery'
  | 'battery_drain'
  | 'overheating'
  | 'charging_port_damaged'
  | 'not_charging'
  | 'water_damage'
  | 'motherboard_damage'
  | 'broken_camera'
  | 'no_sound'
  | 'mic_dead'
  | 'speaker_damaged'
  | 'power_button_broken'
  | 'volume_buttons_broken'
  | 'loose_display_flex'
  | 'short_circuit'
  | 'charging_ic_damaged'
  | 'battery_connector_damaged'
  | 'boot_loop'
  | 'fingerprint_broken'
  | 'face_id_failed'
  | 'back_glass_cracked';

export type PartType =
  | 'display'
  | 'back_glass'
  | 'battery'
  | 'charging_port'
  | 'camera_module'
  | 'speaker_module'
  | 'mic_vibration'
  | 'side_buttons'
  | 'biometric_sensor'
  | 'motherboard';

export interface PhoneModelSpec {
  id: string;
  name: string;
  brand: string;
  category: PhoneCategory;
  categoryLabel: string;
  year: number;
  width: number; // world units (1 unit = ~100mm -> ~0.75)
  height: number; // ~1.58
  thickness: number; // ~0.085
  cornerRadius: number;
  frameColor: string;
  backColor: string;
  frameMetalness: number;
  frameRoughness: number;
  backRoughness: number;
  cameraLayout: 'triple_pro' | 'quad_ultra' | 'visor' | 'single' | 'fold_dual';
  deviceType?: 'phone' | 'laptop';
  hasNotch: 'island' | 'punch' | 'bezel' | 'fold';
  isFoldable: boolean;
  unlockCost: number;
  basePayout: number;
  partCostMultiplier: number;
  batteryMah: number;
  description: string;
}

export interface FaultSpec {
  id: FaultId;
  name: string;
  symptomCategory:
    | 'display'
    | 'power'
    | 'charging'
    | 'board'
    | 'audio'
    | 'camera'
    | 'buttons'
    | 'biometrics';
  customerHints: string[];
  requiredPart?: PartType;
  requiresSolder?: 'charging_ic' | 'battery_conn' | 'charging_port' | 'short_cap' | 'board_ic';
  requiresCleaning?: boolean;
  requiresFlexReseat?: 'display' | 'battery' | 'camera';
  difficulty: 1 | 2 | 3;
  baseReward: number;
}

export interface PartCatalogItem {
  id: PartType;
  name: string;
  shortName: string;
  baseCost: number;
  description: string;
}

export interface UpgradeSpec {
  id: string;
  name: string;
  category: 'tool' | 'equipment' | 'workshop' | 'staff';
  cost: number;
  description: string;
  effectLabel: string;
  levelBonus: number;
}

export interface CustomerOrder {
  id: string;
  customerName: string;
  customerVoice?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  customerGender?: 'male' | 'female';
  phoneId: string;
  faults: FaultId[];
  problemDescription: string;
  budget: number;
  deadlineHours: number;
  reward: number;
  difficulty: 1 | 2 | 3;
  isWarrantyReturn?: boolean;
  returnReason?: string;
}

export interface RepairProgressState {
  poweredOn: boolean;
  simTrayRemoved: boolean;
  adhesiveTemp: number; // 22 to 180 C
  adhesiveSoftened: boolean;
  adhesiveCutProgress: number; // 0 to 1
  screenLifted: boolean;
  screenOpen: boolean;
  displayRemoved: boolean;
  deviceFlipped: boolean;
  backGlassRemoved: boolean;
  backAdhesiveTemp: number;
  backAdhesiveSoftened: boolean;
  backAdhesiveCut: number; // 0 to 1
  backCleaned: number; // 0 to 1
  backAdhesiveApplied: boolean;
  shieldRemoved: boolean;
  exteriorScrewsRemoved: boolean[]; // length 2
  interiorScrewsRemoved: boolean[]; // length 4
  boardScrewsRemoved: boolean[]; // length 2
  batteryFlexConnected: boolean;
  displayFlexConnected: boolean;
  cameraFlexConnected: boolean;
  batteryRemoved: boolean;
  chargingPortRemoved: boolean;
  cameraRemoved: boolean;
  speakerRemoved: boolean;
  micRemoved: boolean;
  sideButtonsRemoved: boolean;
  biometricRemoved: boolean;
  frameCleaned: number; // 0 to 1
  corrosionCleaned: number; // 0 to 1
  adhesiveApplied: boolean;
  // Replaced tracking
  replacedParts: Partial<Record<PartType, boolean>>;
  // Solder joints fixed
  solderFixed: {
    charging_ic: boolean;
    battery_conn: boolean;
    charging_port: boolean;
    short_cap: boolean;
    board_ic: boolean;
  };
  // Thermal warning / overheated damage
  overheatedOnce: boolean;
  // Display visual test mode on the 3D screen
  screenViewMode: 'off' | 'boot' | 'home' | 'bootloop' | 'black' | 'touch_glitch';
  // Diagnosis state
  diagnosedFaults: FaultId[];
  testsRun: {
    power: boolean;
    battery: boolean;
    charging: boolean;
    display: boolean;
    touch: boolean;
    camera: boolean;
    speaker: boolean;
    mic: boolean;
    wifi: boolean;
    bluetooth: boolean;
    buttons: boolean;
    biometrics: boolean;
    multimeter: boolean;
    microscope: boolean;
  };
  touchGridPassed: boolean[]; // 9 cells
}

export interface MultimeterReading {
  pointName: string;
  mode: 'DCV' | 'OHM';
  valueText: string;
  status: 'normal' | 'fault' | 'short';
  note: string;
}

export interface RepairHistoryEntry {
  id: string;
  timestamp: number;
  customerName: string;
  phoneName: string;
  faults: FaultId[];
  success: boolean;
  payout: number;
  partsSpent: number;
  satisfaction: number; // 1..5
  summary: string;
}

export interface GraphicsSettings {
  quality: 'low' | 'medium' | 'high' | 'ultra';
  shadows: boolean;
  reflections: number; // 0.3 to 1.4
  pixelRatioCap: number; // 1 to 2
  microscopeDof: boolean;
}

export interface GameSettings {
  muted: boolean;
  volume: number; // 0 to 1
  cameraSensitivity: number; // 0.5 to 2
  invertZoom: boolean;
  guidedHints: boolean;
}

export interface CareerSaveState {
  version: number;
  cash: number;
  reputation: number; // 0 to 100
  jobsCompleted: number;
  unlockedPhones: string[];
  ownedUpgrades: string[];
  techniciansHired: number;
  inventory: Record<string, number>; // key: `${phoneId}:${partType}`
  history: RepairHistoryEntry[];
  settings: GameSettings;
  graphics: GraphicsSettings;
}

export interface RepairResultSummary {
  success: boolean;
  customerName: string;
  phoneName: string;
  baseReward: number;
  diagnosisBonus: number;
  qualityBonus: number;
  staffBonus: number;
  penalty: number;
  totalPayout: number;
  partsSpent: number;
  satisfaction: number; // 1-5
  unresolvedIssues: string[];
  reassemblyIssues: string[];
  faultsFound: FaultId[];
  actualFaults: FaultId[];
}

export interface EngineHoverInfo {
  id: string;
  label: string;
  actionHint: string;
  screenX: number;
  screenY: number;
}
