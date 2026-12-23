import { getInventoryKey } from './catalog';
import type { CareerSaveState } from './types';

const STORAGE_KEY = 'rprs3d_uz_save_v2';

export function createDefaultSave(): CareerSaveState {
  const starterInventory: Record<string, number> = {
    [getInventoryKey('iphone_13', 'display')]: 2,
    [getInventoryKey('iphone_13', 'battery')]: 1,
    [getInventoryKey('iphone_13', 'back_glass')]: 1,
    [getInventoryKey('iphone_15', 'back_glass')]: 2,
    [getInventoryKey('macbook_air_m2', 'battery')]: 1,
    [getInventoryKey('macbook_air_m2', 'back_glass')]: 1,
    [getInventoryKey('samsung_s23', 'battery')]: 2,
    [getInventoryKey('samsung_s23', 'display')]: 1,
    [getInventoryKey('samsung_a34', 'charging_port')]: 1,
    [getInventoryKey('iphone_11', 'display')]: 1,
  };

  return {
    version: 3,
    cash: 750,
    reputation: 45,
    jobsCompleted: 0,
    unlockedPhones: [
      'iphone_x',
      'iphone_11',
      'iphone_13',
      'iphone_15',
      'samsung_a34',
      'samsung_s20',
      'samsung_s23',
      'pixelia_8',
      'macbook_air_m2',
    ],
    ownedUpgrades: [],
    techniciansHired: 0,
    inventory: starterInventory,
    history: [],
    settings: {
      muted: false,
      volume: 0.72,
      cameraSensitivity: 1.0,
      invertZoom: false,
      guidedHints: true,
    },
    graphics: {
      quality: 'high',
      shadows: true,
      reflections: 1.0,
      pixelRatioCap: 2,
      microscopeDof: true,
    },
  };
}

export function loadSave(): CareerSaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<CareerSaveState>;
    const defaults = createDefaultSave();
    return {
      ...defaults,
      ...parsed,
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      graphics: { ...defaults.graphics, ...(parsed.graphics ?? {}) },
      inventory: { ...defaults.inventory, ...(parsed.inventory ?? {}) },
      unlockedPhones: Array.isArray(parsed.unlockedPhones)
        ? Array.from(new Set([...parsed.unlockedPhones, 'macbook_air_m2', 'iphone_15']))
        : defaults.unlockedPhones,
      ownedUpgrades: Array.isArray(parsed.ownedUpgrades)
        ? parsed.ownedUpgrades
        : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 50) : [],
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(state: CareerSaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSave(): CareerSaveState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return createDefaultSave();
}
