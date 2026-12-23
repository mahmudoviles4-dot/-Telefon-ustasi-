import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RepairSimEngine } from './game/engine';
import {
  FAULT_CATALOG,
  PARTS_CATALOG,
  TOOL_LIST,
  WORKSHOP_UPGRADES,
  createInitialRepairState,
  generateCustomerOrder,
  generateOrderQueue,
  getInventoryKey,
  getPartCost,
  getPhoneById,
} from './game/catalog';
import { clearSave, loadSave, persistSave } from './game/storage';
import { audio } from './game/audio';
import type {
  ActiveModal,
  CameraPreset,
  CareerSaveState,
  CustomerChatMessage,
  CustomerOrder,
  EngineHoverInfo,
  FaultId,
  GameMode,
  GameScreen,
  GameSettings,
  GraphicsSettings,
  MultimeterReading,
  PartType,
  RepairProgressState,
  RepairResultSummary,
  ToolId,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { WorkshopHud } from './components/WorkshopHud';
import { DiagnosticsModal } from './components/DiagnosticsModal';
import { WorkshopModals } from './components/WorkshopModals';
import { CustomerDialog } from './components/CustomerDialog';
import { TutorialOverlay } from './components/TutorialOverlay';

function getNextGuidedStep(
  repair: RepairProgressState,
  faults: FaultId[],
  awaitingHandover: boolean,
  isLaptop = false
): string {
  if (awaitingHandover) {
    return 'Mijoz bilan o‘zbekcha gaplashing (mikrofon yoki matn) va "Telefonni qabul qilish" tugmasini bosing.';
  }
  if (isLaptop) {
    if (!repair.deviceFlipped) {
      return 'Noutbuk ichini ochish uchun yuqoridagi "Orqasi" (F) tugmasi bilan ag‘daring.';
    }
    if (!repair.backGlassRemoved) {
      if (repair.exteriorScrewsRemoved.some((r) => !r) || repair.interiorScrewsRemoved.some((r) => !r)) {
        return 'Otvyortka (3) bilan pastki qopqoqdagi 6 ta vintni yeching.';
      }
      return 'So‘rg‘ich (5) yoki Qo‘l (1) bilan pastki alyuminiy qopqoqni oling.';
    }
    if (repair.corrosionCleaned < 0.9) {
      return 'Cho‘tka va Spirt (7) bilan ventilyator changi / korroziyani tozalang.';
    }
    const neededParts = faults.map((f) => FAULT_CATALOG[f].requiredPart).filter(Boolean) as PartType[];
    const pendingPart = neededParts.find((p) => !repair.replacedParts[p]);
    if (pendingPart) {
      const label = PARTS_CATALOG.find((c) => c.id === pendingPart)?.name ?? pendingPart;
      return `Eski qismni yechib, "Qismlar" bo‘limidan yangi ${label} o‘rnating.`;
    }
    if (repair.backGlassRemoved) {
      return 'Qo‘l (1) bilan pastki qopqoqni yoping yoki "Qismlar"dan joylang.';
    }
    return 'Noutbukni oldi tomonga ag‘darib YOQING va "Topshirish" tugmasini bosing!';
  }

  // Phone back-glass-only repair guide
  const onlyBackGlass = faults.includes('back_glass_cracked') && !repair.replacedParts.back_glass;
  if (onlyBackGlass) {
    if (!repair.deviceFlipped) {
      return 'Orqa oynani almashtirish uchun "Orqasi" (F) tugmasi bilan telefonni ag‘daring.';
    }
    if (!repair.backGlassRemoved) {
      if (!repair.backAdhesiveSoftened) {
        return 'Fen (4) bilan orqa shisha chetini qizdiring (>68°C).';
      }
      if (repair.backAdhesiveCut < 1) {
        return 'Mediator (6) bilan orqa shisha chetidagi yelimni kesing.';
      }
      return 'So‘rg‘ich (5) yoki Qo‘l (1) bilan singan orqa shishani yeching.';
    }
    if (repair.backCleaned < 0.9) {
      return 'Cho‘tka va Spirt (7) bilan orqa korpusdagi eski yelimni tozalang.';
    }
    if (!repair.backAdhesiveApplied) {
      return 'Yelim Lentasi (A) bilan yangi orqa shisha yelimini torting.';
    }
    return '"Qismlar" bo‘limidan yangi Orqa Shisha / Qopqoqni o‘rnating!';
  }

  if (repair.poweredOn && !repair.screenOpen && !repair.displayRemoved && !repair.replacedParts.display) {
    return 'Diagnostika o‘tkazing yoki ochishdan oldin telefonni O‘CHIRING.';
  }
  if (!repair.simTrayRemoved && !repair.displayRemoved) {
    return 'Pinset (2) bilan chap chetdagi SIM karta lotogini chiqaring.';
  }
  if (!repair.displayRemoved) {
    if (repair.exteriorScrewsRemoved.some((r) => !r)) {
      return 'Otvyortka (3) bilan pastki 2 ta P2 vintni yeching.';
    }
    if (!repair.adhesiveSoftened && !repair.screenLifted) {
      return 'Fen (4) bilan ekran chetini 70°C dan yuqori qizdiring.';
    }
    if (!repair.screenLifted) {
      return 'So‘rg‘ich (5) bilan isitilgan OLED oynani ko‘taring.';
    }
    if (repair.adhesiveCutProgress < 1) {
      return 'Mediator (6) bilan ekran chetini bosib yelimni kesing.';
    }
    if (!repair.screenOpen) {
      return 'Qo‘l (1) yoki Mediator (6) bilan ekranni kitob kabi oching.';
    }
    if (!repair.shieldRemoved) {
      if (repair.interiorScrewsRemoved.some((r) => !r)) {
        return 'Otvyortka (3) bilan ichki EMI qopqoqdagi 4 ta vintni yeching.';
      }
      return 'Pinset (2) bilan EMI qopqoqni olib qo‘ying.';
    }
    if (repair.batteryFlexConnected) {
      return 'Avval Batareya shleyfini Mediator (6) yoki Pinset (2) bilan uzing.';
    }
    if (repair.displayFlexConnected) {
      return 'Ekran shleyfini uzib, displeyni o‘ngdagi qismlar joyiga oling.';
    }
    return 'Qo‘l (1) bilan ochilgan ekranni bosib qismlar joyiga qo‘ying.';
  }

  if (repair.corrosionCleaned < 0.9) {
    return 'Cho‘tka va Spirt (7) bilan platadagi suv korroziyasini tozalang.';
  }
  const neededSolder = faults
    .map((f) => FAULT_CATALOG[f].requiresSolder)
    .filter(Boolean) as Array<keyof RepairProgressState['solderFixed']>;
  const brokenJoint = neededSolder.find((j) => !repair.solderFixed[j]);
  if (brokenJoint) {
    return 'Payalnik (8) bilan xira/sinib qolgan payka nuqtasini qayta payka qiling.';
  }
  const neededParts = faults.map((f) => FAULT_CATALOG[f].requiredPart).filter(Boolean) as PartType[];
  const pendingPart = neededParts.find((p) => !repair.replacedParts[p]);
  if (pendingPart) {
    const label = PARTS_CATALOG.find((c) => c.id === pendingPart)?.name ?? pendingPart;
    return `Eski qismni yechib, "Qismlar" bo‘limidan yangi ${label} o‘rnating.`;
  }
  if (repair.frameCleaned < 0.9) {
    return 'Cho‘tka va Spirt (7) bilan ramkadagi eski yelim qoldig‘ini tozalang.';
  }
  if (!repair.adhesiveApplied) {
    return 'Yelim Lentasi (A) bilan ramka chetiga yangi yelim torting.';
  }
  if (!repair.displayFlexConnected || !repair.batteryFlexConnected) {
    return 'Pinset (2) bilan Ekran va Batareya shleyflarini qayta ulang.';
  }
  if (!repair.shieldRemoved && repair.interiorScrewsRemoved.some(Boolean)) {
    return 'Otvyortka (3) bilan EMI qopqoqdagi 4 ta vintni qotiring.';
  }
  if (repair.shieldRemoved) {
    return 'Pinset (2) bilan EMI qopqoqni joyiga qo‘ying.';
  }
  if (repair.displayRemoved) {
    return '"Qismlar" bo‘limidan OLED Displeyni joyiga qaytaring.';
  }
  if (repair.exteriorScrewsRemoved.some(Boolean)) {
    return 'Otvyortka (3) bilan pastki 2 ta P2 vintni qotiring.';
  }
  if (repair.simTrayRemoved) {
    return 'Pinset (2) bilan SIM karta lotogini joyiga kiriting.';
  }
  return 'Telefonni YOQING, Diagnostika o‘tkazing va "Topshirish" tugmasini bosing!';
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RepairSimEngine | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsReqIdRef = useRef(0);

  const [save, setSave] = useState<CareerSaveState>(() => loadSave());
  const [screen, setScreen] = useState<GameScreen>('title');
  const [mode, setMode] = useState<GameMode>('career');
  const [modal, setModal] = useState<ActiveModal>(null);

  const [orderQueue, setOrderQueue] = useState<CustomerOrder[]>(() => {
    const s = loadSave();
    return generateOrderQueue(s.unlockedPhones, s.reputation);
  });
  const [activeOrder, setActiveOrder] = useState<CustomerOrder>(() => orderQueue[0]);
  const [repair, setRepair] = useState<RepairProgressState>(() =>
    createInitialRepairState(orderQueue[0].faults)
  );
  const [partsSpentOnJob, setPartsSpentOnJob] = useState(0);

  // Customer AI Voice state
  const [customerMessages, setCustomerMessages] = useState<CustomerChatMessage[]>([]);
  const [customerAiBusy, setCustomerAiBusy] = useState(false);
  const [customerSpeaking, setCustomerSpeaking] = useState(false);
  const [awaitingHandover, setAwaitingHandover] = useState(false);

  const [activeTool, setActiveTool] = useState<ToolId>('hand');
  const [heatGunTemp, setHeatGunTemp] = useState(185);
  const [heatHolding, setHeatHolding] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'ok' | 'warn' } | null>(null);
  const [hoverInfo, setHoverInfo] = useState<EngineHoverInfo | null>(null);
  const [lastMeterReading, setLastMeterReading] = useState<MultimeterReading | null>(null);
  const [lastResult, setLastResult] = useState<RepairResultSummary | null>(null);
  const [collectionPhoneId, setCollectionPhoneId] = useState<string>('iphone_13');

  const toastTimerRef = useRef<number>(0);
  const showToast = useCallback((text: string, tone: 'info' | 'ok' | 'warn' = 'info') => {
    setToast({ text, tone });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const toolRef = useRef(activeTool);
  const repairRef = useRef(repair);
  const orderRef = useRef(activeOrder);
  const orderQueueRef = useRef(orderQueue);
  const saveRef = useRef(save);
  const heatTempRef = useRef(heatGunTemp);
  const chatRef = useRef(customerMessages);
  toolRef.current = activeTool;
  repairRef.current = repair;
  orderRef.current = activeOrder;
  orderQueueRef.current = orderQueue;
  saveRef.current = save;
  heatTempRef.current = heatGunTemp;
  chatRef.current = customerMessages;

  // Uzbek Voice TTS helper (calls server Gemini TTS; never falls back to a garbled non-Uzbek voice)
  const speakCustomerUzbek = useCallback(
    async (text: string, voice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr' = 'Puck') => {
      const cleanText = text.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
      if (saveRef.current.settings.muted || !cleanText) return;

      const reqId = ++ttsReqIdRef.current;
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
        ttsAbortRef.current = null;
      }
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      const stopSpeaking = () => {
        if (ttsReqIdRef.current !== reqId) return;
        setCustomerSpeaking(false);
        engineRef.current?.setCustomerTalking(false);
      };

      const controller = new AbortController();
      ttsAbortRef.current = controller;
      setCustomerSpeaking(true);
      engineRef.current?.setCustomerTalking(true);

      let errMsg = 'Mijoz ovozini yaratib bo‘lmadi.';
      try {
        const resp = await fetch('/api/customer/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText, voice }),
          signal: controller.signal,
        });

        if (ttsReqIdRef.current !== reqId) return;

        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data?.audioBase64) {
          const el = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          el.volume = Math.min(1, Math.max(0.05, saveRef.current.settings.volume));
          audioElRef.current = el;
          el.onended = stopSpeaking;
          el.onerror = stopSpeaking;
          await el.play().catch(() => stopSpeaking());
          return;
        }

        if (typeof data?.error === 'string' && data.error.trim()) {
          errMsg = data.error.trim();
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (ttsReqIdRef.current !== reqId) return;
      } finally {
        if (ttsAbortRef.current === controller) {
          ttsAbortRef.current = null;
        }
      }

      // Only use browser SpeechSynthesis if a real native Uzbek voice is installed
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const uzVoice = window.speechSynthesis.getVoices().find((v) => /^uz\b/i.test(v.lang));
        if (uzVoice) {
          const utt = new SpeechSynthesisUtterance(cleanText);
          utt.voice = uzVoice;
          utt.lang = uzVoice.lang;
          utt.volume = Math.min(1, Math.max(0.05, saveRef.current.settings.volume));
          utt.onend = stopSpeaking;
          utt.onerror = stopSpeaking;
          window.speechSynthesis.speak(utt);
          return;
        }
      }

      stopSpeaking();
      showToast(errMsg, 'warn');
    },
    [showToast]
  );

  // Ask AI Customer to greet or respond in Uzbek
  const askCustomerAi = useCallback(
    async (order: CustomerOrder, playerMessage: string, isGreeting: boolean, mood: 'normal' | 'happy' | 'unhappy' = 'normal') => {
      const ph = getPhoneById(order.phoneId);
      setCustomerAiBusy(true);
      try {
        const resp = await fetch('/api/customer/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: order.customerName,
            phoneName: ph.name,
            problemDescription: order.problemDescription,
            actualFaults: order.faults.map((f) => FAULT_CATALOG[f].name),
            history: chatRef.current.map((m) => ({ role: m.role, text: m.text })),
            playerMessage,
            isGreeting,
            mood,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.reply) {
          const errText =
            typeof data?.error === 'string' && data.error.trim()
              ? data.error.trim()
              : 'AI mijoz bilan bog‘lanib bo‘lmadi.';
          showToast(errText, 'warn');
          if (isGreeting) {
            const msg: CustomerChatMessage = {
              id: `c-${Date.now()}`,
              role: 'customer',
              text: order.problemDescription,
              timestamp: Date.now(),
            };
            setCustomerMessages((prev) => [...prev, msg]);
            speakCustomerUzbek(order.problemDescription, order.customerVoice ?? 'Puck');
          }
          return;
        }

        const replyText = String(data.reply);
        const msg: CustomerChatMessage = {
          id: `c-${Date.now()}`,
          role: 'customer',
          text: replyText,
          timestamp: Date.now(),
        };
        setCustomerMessages((prev) => [...prev, msg]);
        speakCustomerUzbek(replyText, order.customerVoice ?? 'Puck');
      } catch {
        showToast('Server bilan bog‘lanishda xatolik yuz berdi.', 'warn');
        if (isGreeting) {
          setCustomerMessages((prev) => [
            ...prev,
            { id: `c-${Date.now()}`, role: 'customer', text: order.problemDescription, timestamp: Date.now() },
          ]);
          speakCustomerUzbek(order.problemDescription, order.customerVoice ?? 'Puck');
        }
      } finally {
        setCustomerAiBusy(false);
      }
    },
    [showToast, speakCustomerUzbek]
  );

  const handleSendPlayerMessage = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      const pMsg: CustomerChatMessage = {
        id: `p-${Date.now()}`,
        role: 'player',
        text,
        timestamp: Date.now(),
      };
      setCustomerMessages((prev) => [...prev, pMsg]);
      askCustomerAi(orderRef.current, text, false, 'normal');
    },
    [askCustomerAi]
  );

  useEffect(() => {
    audio.muted = save.settings.muted;
    audio.volume = save.settings.volume;
    persistSave(save);
  }, [save]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.applyGraphics(save.graphics);
      engineRef.current.setSensitivity(save.settings.cameraSensitivity, save.settings.invertZoom);
    }
  }, [save.graphics, save.settings.cameraSensitivity, save.settings.invertZoom]);

  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.updateState(repair, activeOrder.faults);
  }, [repair, activeOrder.faults]);

  useEffect(() => {
    const ph = getPhoneById(activeOrder.phoneId);
    engineRef.current?.updateMonitor(
      mode === 'free' ? 'Erkin ustaxona' : activeOrder.customerName,
      ph.name,
      mode === 'free' ? 'SANDBOX' : activeOrder.id,
      save.cash,
      save.jobsCompleted
    );
  }, [activeOrder, mode, save.cash, save.jobsCompleted]);

  // Continuous heating / cooling
  useEffect(() => {
    audio.setHeatGunActive(heatHolding && activeTool === 'heatgun' && screen === 'playing', heatGunTemp);
    const id = window.setInterval(() => {
      setRepair((prev) => {
        if (heatHolding && activeTool === 'heatgun') {
          const hasProHeat = saveRef.current.ownedUpgrades.includes('heat_station_pro');
          const rate = (heatGunTemp / 95) * (hasProHeat ? 3.8 : 2.3);
          if (prev.deviceFlipped && !prev.backGlassRemoved) {
            const nextTemp = Math.min(165, prev.backAdhesiveTemp + rate);
            const softened = prev.backAdhesiveSoftened || nextTemp >= 68;
            if (!prev.backAdhesiveSoftened && softened) {
              showToast('Orqa oyna yelimi yumshadi! Mediator (6) bilan kesing.', 'ok');
            }
            return { ...prev, backAdhesiveTemp: nextTemp, backAdhesiveSoftened: softened };
          }
          if (!prev.displayRemoved) {
            const nextTemp = Math.min(165, prev.adhesiveTemp + rate);
            const softened = prev.adhesiveSoftened || nextTemp >= 68;
            const overheated = prev.overheatedOnce || nextTemp >= 135;
            if (!prev.adhesiveSoftened && softened) {
              showToast('Yelim yumshadi! So‘rg‘ich (5) ga o‘ting.', 'ok');
            }
            if (!prev.overheatedOnce && overheated) {
              audio.playWarning();
              showToast('Ogohlantirish: Yelim haddan tashqari qizib ketdi (>135°C)!', 'warn');
            }
            return { ...prev, adhesiveTemp: nextTemp, adhesiveSoftened: softened, overheatedOnce: overheated };
          }
        }
        const coolFront = prev.adhesiveTemp > 22 ? Math.max(22, prev.adhesiveTemp - 0.35) : prev.adhesiveTemp;
        const coolBack = prev.backAdhesiveTemp > 22 ? Math.max(22, prev.backAdhesiveTemp - 0.35) : prev.backAdhesiveTemp;
        if (coolFront !== prev.adhesiveTemp || coolBack !== prev.backAdhesiveTemp) {
          return { ...prev, adhesiveTemp: coolFront, backAdhesiveTemp: coolBack };
        }
        return prev;
      });
    }, 120);
    return () => {
      window.clearInterval(id);
      audio.setHeatGunActive(false);
    };
  }, [heatHolding, activeTool, heatGunTemp, screen, showToast]);

  const computeProperScreenMode = (r: RepairProgressState, faults: FaultId[]): RepairProgressState['screenViewMode'] => {
    if (!r.poweredOn) return 'off';
    if (faults.includes('short_circuit') && (!r.solderFixed.short_cap || r.corrosionCleaned < 0.9)) return 'off';
    if (faults.includes('black_screen') && !r.replacedParts.display) return 'black';
    if (faults.includes('boot_loop') && !r.solderFixed.board_ic) return 'bootloop';
    if (faults.includes('touch_dead') && !r.replacedParts.display) return 'touch_glitch';
    return 'home';
  };

  const handleWorldInteract = useCallback(
    (partId: string) => {
      // Clicking the 3D customer opens the AI voice chat!
      if (partId === 'customer') {
        audio.playClick(900);
        engineRef.current?.focusCustomerCamera();
        setModal('customer');
        return;
      }

      const tool = toolRef.current;
      const cur = repairRef.current;
      const ord = orderRef.current;
      const faults = ord.faults;

      const patch = (fn: (prev: RepairProgressState) => RepairProgressState) => {
        setRepair((prev) => fn(prev));
      };

      if (tool === 'multimeter') {
        let reading: MultimeterReading | null = null;
        if (partId.startsWith('probe:')) {
          const p = partId.replace('probe:', '');
          if (p === 'vbat') {
            const bad = faults.includes('swollen_battery') && !cur.replacedParts.battery;
            const connBad = faults.includes('battery_connector_damaged') && !cur.solderFixed.battery_conn;
            reading = {
              pointName: 'VBAT Liniyasi',
              mode: 'DCV',
              valueText: connBad ? '0.42V' : bad ? '3.12V' : '4.12V',
              status: connBad || bad ? 'fault' : 'normal',
              note: connBad ? 'Konnektor paykasi uzilgan' : bad ? 'Batareya zaiflashgan' : 'Batareya kuchlanishi yaxshi',
            };
          } else if (p === 'vbus') {
            const bad = (faults.includes('charging_port_damaged') || faults.includes('not_charging')) && !cur.replacedParts.charging_port;
            const icBad = faults.includes('charging_ic_damaged') && !cur.solderFixed.charging_ic;
            reading = {
              pointName: 'VBUS USB-C',
              mode: 'DCV',
              valueText: bad ? '0.10V' : icBad ? '4.98V (0A)' : '5.04V',
              status: bad || icBad ? 'fault' : 'normal',
              note: bad ? 'Port liniyasi shikastlangan' : icBad ? 'Zaryad IC ishlamayapti' : 'Quvvat uzatish yaxshi',
            };
          } else if (p === 'vdd_main') {
            const short = (faults.includes('short_circuit') || faults.includes('water_damage')) && !cur.solderFixed.short_cap;
            reading = {
              pointName: 'VDD_MAIN',
              mode: short ? 'OHM' : 'DCV',
              valueText: short ? '0.02Ω' : '3.95V',
              status: short ? 'short' : 'normal',
              note: short ? 'QISQA TUTASHUV ANIQLANDI' : 'Liniya qarshiligi me’yorda',
            };
          } else {
            const loose = faults.includes('loose_display_flex') && !cur.displayFlexConnected;
            reading = {
              pointName: 'DISP 1.8V',
              mode: 'DCV',
              valueText: loose ? '0.00V' : '1.80V',
              status: loose ? 'fault' : 'normal',
              note: loose ? 'Shleyf ulanmagan' : 'Ekran quvvati barqaror',
            };
          }
        } else if (partId.startsWith('solder:')) {
          const jid = partId.replace('solder:', '') as keyof RepairProgressState['solderFixed'];
          const fixed = cur.solderFixed[jid];
          reading = {
            pointName: jid.toUpperCase(),
            mode: 'OHM',
            valueText: fixed ? '0.4Ω' : 'OL / OCHIQ',
            status: fixed ? 'normal' : 'fault',
            note: fixed ? 'Ulanish mustahkam' : 'Payka singan — Payalnik bilan tuzating',
          };
        }
        if (reading) {
          setLastMeterReading(reading);
          engineRef.current?.updateMultimeter(reading);
          audio.playMultimeterBeep(reading.status !== 'normal');
          patch((prev) => ({ ...prev, testsRun: { ...prev.testsRun, multimeter: true } }));
          showToast(`${reading.pointName}: ${reading.valueText} — ${reading.note}`, reading.status === 'normal' ? 'ok' : 'warn');
        } else {
          showToast('Multimetrni oltin PCB nuqtalariga yoki paykalarga tegizing.', 'info');
        }
        return;
      }

      if (tool === 'heatgun' && (partId === 'back_glass' || partId === 'back_adhesive')) {
        audio.setHeatGunActive(true, heatTempRef.current);
        engineRef.current?.triggerToolFx('heatgun', '#f59e0b');
        patch((prev) => {
          const next = Math.min(165, prev.backAdhesiveTemp + 24);
          const softened = prev.backAdhesiveSoftened || next >= 68;
          showToast(
            !prev.backAdhesiveSoftened && softened
              ? 'Orqa oyna yelimi yumshadi! Mediator (6) bilan kesing.'
              : `Orqa shisha qizimoqda: ${Math.round(next)}°C`,
            softened ? 'ok' : 'info'
          );
          return { ...prev, backAdhesiveTemp: next, backAdhesiveSoftened: softened };
        });
        window.setTimeout(() => audio.setHeatGunActive(false), 380);
        return;
      }

      if (partId === 'back_glass' || partId === 'back_adhesive' || partId === 'back_residue' || partId === 'back_frame') {
        const isLap = getPhoneById(ord.phoneId).deviceType === 'laptop';
        if (tool === 'brush' && (partId === 'back_residue' || partId === 'back_frame' || partId === 'back_adhesive')) {
          audio.playBrushScrub();
          engineRef.current?.triggerToolFx('brush', '#bae6fd');
          patch((prev) => {
            const next = Math.min(1, prev.backCleaned + 0.5);
            showToast(next >= 1 ? 'Orqa yuzasi tozalandi! Endi yangi Yelim (A) torting.' : `Tozalanmoqda (${Math.round(next * 100)}%)`, 'ok');
            return { ...prev, backCleaned: next };
          });
          return;
        }
        if (tool === 'adhesive' && (partId === 'back_adhesive' || partId === 'back_frame' || partId === 'back_residue')) {
          if (!cur.backGlassRemoved) {
            showToast('Yangi yelim tortishdan oldin eski orqa oynani yeching.', 'info');
            return;
          }
          audio.playPrySnap();
          patch((prev) => ({ ...prev, backAdhesiveApplied: true, backCleaned: 1 }));
          showToast('Yangi orqa oyna yelimi tortildi! Endi "Qismlar"dan yangi oynani qo‘ying.', 'ok');
          return;
        }
        if (partId === 'back_glass' || partId === 'back_adhesive') {
          if (isLap) {
            const allScrewsOut = cur.exteriorScrewsRemoved.every(Boolean) && cur.interiorScrewsRemoved.every(Boolean);
            if (!cur.backGlassRemoved && !allScrewsOut) {
              audio.playWarning();
              showToast('Avval Otvyortka (3) bilan pastki qopqoqdagi 6 ta vintni yeching!', 'warn');
              return;
            }
            audio.playMetalClink();
            patch((prev) => {
              const next = !prev.backGlassRemoved;
              showToast(next ? 'Noutbuk pastki qopqog‘i yechildi!' : 'Pastki qopqoq joyiga qo‘yildi.', 'ok');
              return { ...prev, backGlassRemoved: next };
            });
            return;
          }
          if (tool === 'pry' && !cur.backGlassRemoved) {
            if (!cur.backAdhesiveSoftened && cur.backAdhesiveTemp < 60) {
              showToast('Avval Fen (4) bilan orqa oyna yelimini qizdiring!', 'warn');
              return;
            }
            audio.playPrySnap();
            patch((prev) => {
              const nextCut = Math.min(1, prev.backAdhesiveCut + 0.55);
              showToast(nextCut >= 1 ? 'Yelim kesildi! So‘rg‘ich (5) yoki Qo‘l (1) bilan ko‘taring.' : 'Kesilmoqda... yana bir marta bosing!', 'ok');
              return { ...prev, backAdhesiveCut: nextCut };
            });
            return;
          }
          if ((tool === 'suction' || tool === 'hand' || tool === 'tweezers') && !cur.backGlassRemoved) {
            if (!cur.backAdhesiveSoftened && cur.backAdhesiveTemp < 60) {
              showToast('Avval Fen (4) bilan orqa oynani qizdiring!', 'warn');
              return;
            }
            audio.playSuctionPop();
            engineRef.current?.triggerToolFx('suction', '#e2e8f0', 0.01);
            patch((prev) => ({ ...prev, backGlassRemoved: true, backAdhesiveCut: 1 }));
            showToast('Orqa shisha yechib olindi! Eski yelimni tozalab, yangisini qo‘ying.', 'ok');
            return;
          }
        }
        return;
      }

      if (tool === 'heatgun' && (partId === 'display' || partId === 'adhesive_edge')) {
        audio.setHeatGunActive(true, heatTempRef.current);
        engineRef.current?.triggerToolFx('heatgun', '#f59e0b');
        patch((prev) => {
          const next = Math.min(165, prev.adhesiveTemp + 24);
          const softened = prev.adhesiveSoftened || next >= 68;
          if (!prev.adhesiveSoftened && softened) {
            showToast('Yelim yumshadi! So‘rg‘ich (5) bilan ko‘taring.', 'ok');
          } else {
            showToast(`Ramka qizimoqda: ${Math.round(next)}°C`, 'info');
          }
          return { ...prev, adhesiveTemp: next, adhesiveSoftened: softened };
        });
        window.setTimeout(() => audio.setHeatGunActive(false), 380);
        return;
      }

      if (partId === 'sim_tray') {
        if (tool === 'tweezers' || tool === 'hand') {
          audio.playMetalClink();
          patch((prev) => {
            const next = !prev.simTrayRemoved;
            showToast(next ? 'SIM karta lotogi chiqarildi.' : 'SIM karta lotogi qayta joylandi.', 'ok');
            return { ...prev, simTrayRemoved: next };
          });
        } else {
          showToast('SIM lotok uchun Pinset (2) yoki Qo‘l (1) ni tanlang.', 'info');
        }
        return;
      }

      if (partId.startsWith('screw:')) {
        if (tool !== 'screwdriver') {
          showToast('Vintlarni yechish/qotirish uchun Otvyortka (3) ni tanlang.', 'info');
          return;
        }
        const [, group, idxStr] = partId.split(':');
        const idx = Number(idxStr);
        patch((prev) => {
          if (group === 'exterior') {
            const arr = [...prev.exteriorScrewsRemoved];
            const removing = !arr[idx];
            if (!removing && prev.displayRemoved) {
              showToast('Tashqi vintlarni qotirishdan oldin ekranni yoping.', 'warn');
              return prev;
            }
            arr[idx] = removing;
            audio.playScrewdriver(!removing);
            engineRef.current?.triggerToolFx('screwdriver', '#cbd5e1');
            showToast(removing ? `P2 vint #${idx + 1} magnit uyachaga olindi.` : `P2 vint #${idx + 1} qotirildi.`, 'ok');
            return { ...prev, exteriorScrewsRemoved: arr };
          }
          if (group === 'interior') {
            const isLap = getPhoneById(ord.phoneId).deviceType === 'laptop';
            if (!isLap && !prev.screenOpen && !prev.displayRemoved) {
              showToast('Ichki vintlarga yetish uchun avval ekranni oching.', 'warn');
              return prev;
            }
            const arr = [...prev.interiorScrewsRemoved];
            const removing = !arr[idx];
            arr[idx] = removing;
            audio.playScrewdriver(!removing);
            engineRef.current?.triggerToolFx('screwdriver', '#cbd5e1');
            showToast(removing ? `Vint #${idx + 1} magnit uyachaga olindi.` : `Vint #${idx + 1} qotirildi.`, 'ok');
            return { ...prev, interiorScrewsRemoved: arr };
          }
          if (group === 'board') {
            if (!prev.displayRemoved) {
              showToast('Avval displeyni olib qo‘ying.', 'warn');
              return prev;
            }
            const arr = [...prev.boardScrewsRemoved];
            arr[idx] = !arr[idx];
            audio.playScrewdriver(!arr[idx]);
            engineRef.current?.triggerToolFx('screwdriver', '#cbd5e1');
            showToast(arr[idx] ? `Plata vinti #${idx + 1} yechildi.` : `Plata vinti #${idx + 1} qotirildi.`, 'ok');
            return { ...prev, boardScrewsRemoved: arr };
          }
          return prev;
        });
        return;
      }

      if (partId === 'display' && tool === 'suction') {
        if (cur.exteriorScrewsRemoved.some((r) => !r)) {
          audio.playWarning();
          showToast('Avval pastki 2 ta P2 vintni yeching!', 'warn');
          return;
        }
        if (!cur.adhesiveSoftened && cur.adhesiveTemp < 60) {
          audio.playWarning();
          showToast('Avval Fen (4) bilan yelimni qizdiring (>68°C)!', 'warn');
          return;
        }
        audio.playSuctionPop();
        engineRef.current?.triggerToolFx('suction', '#e2e8f0', 0.012);
        patch((prev) => ({ ...prev, screenLifted: true }));
        showToast('Oyna biroz ko‘tarildi! Mediator (6) bilan yelimni kesing.', 'ok');
        return;
      }

      if ((partId === 'display' || partId === 'adhesive_edge') && tool === 'pry' && !cur.displayRemoved) {
        if (!cur.screenLifted) {
          showToast('Avval So‘rg‘ich (5) bilan oynani ko‘tarib oling.', 'info');
          return;
        }
        audio.playPrySnap();
        patch((prev) => {
          const nextCut = Math.min(1, prev.adhesiveCutProgress + 0.52);
          const openNow = nextCut >= 1;
          showToast(
            openNow ? 'Yelim kesildi! Ekran kitob kabi ochildi.' : 'Yelim kesilmoqda... yana bir marta bosing!',
            'ok'
          );
          return { ...prev, adhesiveCutProgress: nextCut, screenOpen: openNow };
        });
        return;
      }

      if (tool === 'brush' && (partId === 'corrosion' || partId === 'motherboard' || partId === 'frame_residue' || partId === 'adhesive_edge')) {
        audio.playBrushScrub();
        engineRef.current?.triggerToolFx('brush', '#bae6fd');
        const speed = saveRef.current.ownedUpgrades.includes('ultrasonic_cleaner_pro') ? 0.55 : 0.34;
        if (partId === 'corrosion' || partId === 'motherboard') {
          patch((prev) => {
            const next = Math.min(1, prev.corrosionCleaned + speed);
            showToast(next >= 1 ? 'Plata 99% spirt bilan tozalandi!' : `Korroziya tozalanmoqda (${Math.round(next * 100)}%)`, 'ok');
            return { ...prev, corrosionCleaned: next };
          });
        } else {
          patch((prev) => {
            const next = Math.min(1, prev.frameCleaned + 0.5);
            showToast(next >= 1 ? 'Ramka tozalandi! Yangi Yelim (A) torting.' : `Yelim qoldig‘i tozalanmoqda (${Math.round(next * 100)}%)`, 'ok');
            return { ...prev, frameCleaned: next };
          });
        }
        return;
      }

      if (tool === 'adhesive' && (partId === 'adhesive_edge' || partId === 'frame_residue')) {
        if (!cur.displayRemoved) {
          showToast('Yangi yelim tortishdan oldin eski ekranni yeching.', 'info');
          return;
        }
        audio.playPrySnap();
        patch((prev) => ({ ...prev, adhesiveApplied: true, frameCleaned: 1 }));
        showToast('Yangi suv o‘tkazmaydigan yelim lentasi tortildi!', 'ok');
        return;
      }

      if (partId.startsWith('solder:')) {
        if (tool !== 'solder') {
          showToast('Payka qilish uchun Payalnik (8) ni tanlang.', 'info');
          return;
        }
        const jid = partId.replace('solder:', '') as keyof RepairProgressState['solderFixed'];
        audio.playSolderSizzle();
        engineRef.current?.triggerToolFx('solder', '#cbd5e1', 0.008);
        patch((prev) => ({
          ...prev,
          solderFixed: { ...prev.solderFixed, [jid]: true },
        }));
        showToast(`${jid.replace('_', ' ')} nuqtasi toza payka qilindi!`, 'ok');
        return;
      }

      if (partId === 'display' && (tool === 'hand' || tool === 'tweezers')) {
        if (!cur.screenLifted && !cur.displayRemoved) {
          if (cur.poweredOn) {
            showToast('Avval telefonni o‘chiring (yon tugma yoki yuqori ON/OFF).', 'info');
            return;
          }
          showToast('Ketma-ketlik: P2 Vintlar -> Fen -> So‘rg‘ich -> Mediator.', 'info');
          return;
        }
        if (cur.screenLifted && !cur.screenOpen && cur.adhesiveCutProgress >= 0.5) {
          audio.playPrySnap();
          patch((prev) => ({ ...prev, screenOpen: true }));
          showToast('Ekran ochildi! Endi EMI qopqoq vintlarini yeching.', 'ok');
          return;
        }
        if (cur.screenOpen && !cur.displayRemoved) {
          if (cur.batteryFlexConnected || cur.displayFlexConnected) {
            audio.playWarning();
            showToast('Avval Batareya va Ekran shleyflarini uzing!', 'warn');
            return;
          }
          audio.playMetalClink();
          patch((prev) => ({ ...prev, displayRemoved: true }));
          showToast('Eski ekran o‘ngdagi qismlar joyiga qo‘yildi.', 'ok');
        }
        return;
      }

      if (partId === 'shield_bracket') {
        if (tool !== 'tweezers' && tool !== 'hand') {
          showToast('EMI qopqoq uchun Pinset (2) dan foydalaning.', 'info');
          return;
        }
        if (!cur.shieldRemoved && cur.interiorScrewsRemoved.some((r) => !r)) {
          audio.playWarning();
          showToast('Avval EMI qopqoqdagi 4 ta vintni yeching!', 'warn');
          return;
        }
        audio.playMetalClink();
        patch((prev) => {
          const next = !prev.shieldRemoved;
          showToast(next ? 'EMI qopqoq olib qo‘yildi.' : 'EMI qopqoq joylandi. 4 ta vintni qotiring!', 'ok');
          return { ...prev, shieldRemoved: next };
        });
        return;
      }

      if (partId === 'flex_battery' || partId === 'flex_display' || partId === 'flex_camera') {
        if (!cur.shieldRemoved && partId !== 'flex_camera') {
          showToast('Avval EMI qopqoqni yechib oling.', 'warn');
          return;
        }
        if (tool !== 'pry' && tool !== 'tweezers' && tool !== 'hand') {
          showToast('Shleyflar uchun Mediator (6) yoki Pinset (2) dan foydalaning.', 'info');
          return;
        }
        audio.playPrySnap();
        if (partId === 'flex_battery') {
          patch((prev) => {
            const next = !prev.batteryFlexConnected;
            showToast(next ? 'Batareya shleyfi ulandi.' : 'Batareya shleyfi xavfsiz uzildi.', 'ok');
            return { ...prev, batteryFlexConnected: next };
          });
        } else if (partId === 'flex_display') {
          patch((prev) => {
            const next = !prev.displayFlexConnected;
            showToast(next ? 'Ekran shleyfi ulandi.' : 'Ekran shleyfi uzildi.', 'ok');
            return { ...prev, displayFlexConnected: next };
          });
        } else {
          patch((prev) => {
            const next = !prev.cameraFlexConnected;
            showToast(next ? 'Kamera shleyfi ulandi.' : 'Kamera shleyfi uzildi.', 'ok');
            return { ...prev, cameraFlexConnected: next };
          });
        }
        return;
      }

      if (partId === 'side_buttons') {
        if (tool === 'hand' && !cur.displayRemoved) {
          audio.playClick(760);
          patch((prev) => {
            const nextOn = !prev.poweredOn;
            if (nextOn) audio.playVibration();
            const nextMode = computeProperScreenMode({ ...prev, poweredOn: nextOn }, faults);
            showToast(nextOn ? 'Telefon yoqildi.' : 'Telefon o‘chirildi.', 'info');
            return { ...prev, poweredOn: nextOn, screenViewMode: nextMode };
          });
          return;
        }
        if (cur.displayRemoved && (tool === 'tweezers' || tool === 'hand')) {
          audio.playMetalClink();
          patch((prev) => {
            const next = !prev.sideButtonsRemoved;
            showToast(next ? 'Tugmalar shleyfi yechildi — Qismlardan yangisini o‘rnating.' : 'Tugmalar shleyfi joylandi.', 'ok');
            return { ...prev, sideButtonsRemoved: next };
          });
          return;
        }
      }

      const moduleMap: Record<string, { field: keyof RepairProgressState; label: string }> = {
        battery: { field: 'batteryRemoved', label: 'Batareya' },
        camera_module: { field: 'cameraRemoved', label: 'Kamera moduli' },
        charging_port: { field: 'chargingPortRemoved', label: 'Zaryad port platasi' },
        speaker_module: { field: 'speakerRemoved', label: 'Dinamik' },
        mic_vibration: { field: 'micRemoved', label: 'Mikrofon va vibromotor' },
        biometric_sensor: { field: 'biometricRemoved', label: 'Biometrik sensor' },
      };
      if (moduleMap[partId]) {
        const isLap = getPhoneById(ord.phoneId).deviceType === 'laptop';
        if (!cur.displayRemoved && !(isLap && cur.backGlassRemoved)) {
          showToast(isLap ? 'Avval noutbukning pastki qopqog‘ini yeching.' : 'Ichki qismlarga yetish uchun avval displeyni oling.', 'warn');
          return;
        }
        if (partId === 'battery' && cur.batteryFlexConnected) {
          audio.playWarning();
          showToast('Avval Batareya shleyfini uzing!', 'warn');
          return;
        }
        const entry = moduleMap[partId];
        audio.playMetalClink();
        patch((prev) => {
          const removedNow = !prev[entry.field];
          showToast(
            removedNow
              ? `${entry.label} olindi. "Qismlar"dan yangisini o‘rnating!`
              : `${entry.label} korpusga qayta qo‘yildi.`,
            'ok'
          );
          return { ...prev, [entry.field]: removedNow } as RepairProgressState;
        });
        return;
      }

      if (partId === 'motherboard' && tool === 'microscope') {
        engineRef.current?.setCameraPreset('microscope');
        patch((prev) => ({ ...prev, testsRun: { ...prev.testsRun, microscope: true } }));
        showToast('Mikroskop ona plataga qaratildi.', 'info');
      }
    },
    [showToast]
  );

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new RepairSimEngine(
      el,
      {
        onInteract: (partId) => handleWorldInteract(partId),
        onToolPick: (toolId) => {
          audio.playClick(1050);
          setActiveTool(toolId);
          engine.setTool(toolId);
          const name = TOOL_LIST.find((t) => t.id === toolId)?.name ?? toolId;
          showToast(`Tanlandi: ${name}`, 'info');
        },
        onHoverChange: (info) => setHoverInfo(info),
        onHeatHoldChange: (holding) => setHeatHolding(holding),
      },
      saveRef.current.graphics
    );
    engineRef.current = engine;
    const startPhone = getPhoneById(orderRef.current.phoneId);
    engine.loadPhone(startPhone, orderRef.current.faults, repairRef.current);
    engine.spawnCustomer(
      orderRef.current.customerName,
      orderRef.current.customerGender === 'female',
      false,
      startPhone.deviceType === 'laptop'
    );
    engine.setTitleMode(true);
    engine.setSensitivity(saveRef.current.settings.cameraSensitivity, saveRef.current.settings.invertZoom);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleStartRepair();
        return;
      }
      if (e.key === 'Escape') {
        if (modal) setModal(null);
        else if (activeTool === 'microscope') {
          setActiveTool('hand');
          engineRef.current?.setCameraPreset('phone');
        }
        return;
      }
      if (screen !== 'playing' || modal === 'customer') return;
      const map: Record<string, ToolId> = {
        '1': 'hand',
        '2': 'tweezers',
        '3': 'screwdriver',
        '4': 'heatgun',
        '5': 'suction',
        '6': 'pry',
        '7': 'brush',
        '8': 'solder',
        '9': 'multimeter',
        '0': 'microscope',
        a: 'adhesive',
        A: 'adhesive',
      };
      if (e.key === 'f' || e.key === 'F') {
        audio.playClick(760);
        setRepair((prev) => {
          const nextFlip = !prev.deviceFlipped;
          showToast(nextFlip ? 'Qurilma orqa tomonga ag‘darildi.' : 'Qurilma oldi tomonga ag‘darildi.', 'info');
          return { ...prev, deviceFlipped: nextFlip };
        });
        return;
      }
      if (map[e.key]) {
        audio.playClick(950);
        setActiveTool(map[e.key]);
        engineRef.current?.setTool(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const loadOrderIntoBench = useCallback(
    (order: CustomerOrder, nextMode: GameMode, walkIn = true) => {
      setMode(nextMode);
      setActiveOrder(order);
      const fresh = createInitialRepairState(order.faults);
      setRepair(fresh);
      setPartsSpentOnJob(0);
      setLastMeterReading(null);
      setActiveTool('hand');
      setScreen('playing');
      setCustomerMessages([]);
      const ph = getPhoneById(order.phoneId);
      engineRef.current?.setCollectionShowcase(false);
      engineRef.current?.setTitleMode(false);
      engineRef.current?.loadPhone(ph, order.faults, fresh);

      if (walkIn && nextMode === 'career') {
        setAwaitingHandover(true);
        setModal('customer');
        engineRef.current?.spawnCustomer(
          order.customerName,
          order.customerGender === 'female',
          true,
          ph.deviceType === 'laptop'
        );
        askCustomerAi(order, '', true, order.isWarrantyReturn ? 'unhappy' : 'normal');
      } else {
        setAwaitingHandover(false);
        setModal(null);
        engineRef.current?.spawnCustomer(
          order.customerName,
          order.customerGender === 'female',
          false,
          ph.deviceType === 'laptop'
        );
        engineRef.current?.setCameraPreset('phone');
        showToast(`${ph.name} ustaxona stoliga qo‘yildi.`, 'info');
      }
    },
    [askCustomerAi, showToast]
  );

  const handleStartRepair = useCallback(() => {
    audio.playClick(980);
    loadOrderIntoBench(activeOrder, 'career', true);
  }, [activeOrder, loadOrderIntoBench]);

  const handleStartFreeMode = useCallback(() => {
    audio.playClick(980);
    const order = generateCustomerOrder(
      ['iphone_13', 'iphone_15_pro', 'iphone_16_pro_max', 'samsung_s23', 'samsung_s24_ultra', 'samsung_z_fold_6'],
      80,
      ['cracked_display', 'swollen_battery', 'charging_port_damaged'],
      collectionPhoneId
    );
    loadOrderIntoBench({ ...order, customerName: 'Sinov qurilmasi' }, 'free', false);
  }, [collectionPhoneId, loadOrderIntoBench]);

  const handleBuyPart = (phoneId: string, part: PartType) => {
    const cost = getPartCost(phoneId, part);
    if (save.cash < cost) {
      audio.playWarning();
      showToast('Ushbu qism uchun pulingiz yetarli emas.', 'warn');
      return;
    }
    const key = getInventoryKey(phoneId, part);
    setSave((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      inventory: { ...prev.inventory, [key]: (prev.inventory[key] ?? 0) + 1 },
    }));
    audio.playClick(1200);
    showToast(`Sotib olindi: ${PARTS_CATALOG.find((p) => p.id === part)?.shortName} (-$${cost}).`, 'ok');
  };

  const handleInstallPart = (part: PartType) => {
    const phoneId = activeOrder.phoneId;
    const key = getInventoryKey(phoneId, part);
    const qty = mode === 'free' ? 99 : save.inventory[key] ?? 0;
    if (qty <= 0) {
      audio.playWarning();
      showToast('Omborda yo‘q — avval sotib oling.', 'warn');
      return;
    }
    const isLap = getPhoneById(phoneId).deviceType === 'laptop';
    if (part !== 'display' && part !== 'back_glass' && !repair.displayRemoved && !(isLap && repair.backGlassRemoved)) {
      showToast(isLap ? 'Ichki qismni o‘rnatishdan oldin pastki qopqoqni yeching.' : 'Ichki qismni o‘rnatishdan oldin ekranni yeching.', 'warn');
      return;
    }
    const cost = mode === 'free' ? 0 : getPartCost(phoneId, part);
    if (mode !== 'free') {
      setSave((prev) => ({
        ...prev,
        inventory: { ...prev.inventory, [key]: Math.max(0, (prev.inventory[key] ?? 0) - 1) },
      }));
      setPartsSpentOnJob((p) => p + cost);
    }
    audio.playMetalClink();
    setRepair((prev) => {
      const next: RepairProgressState = {
        ...prev,
        replacedParts: { ...prev.replacedParts, [part]: true },
      };
      if (part === 'display') {
        next.displayRemoved = false;
        next.screenOpen = false;
        next.screenLifted = false;
      }
      if (part === 'back_glass') {
        next.backGlassRemoved = false;
        next.backAdhesiveApplied = true;
        next.backCleaned = 1;
      }
      if (part === 'battery') next.batteryRemoved = false;
      if (part === 'charging_port') next.chargingPortRemoved = false;
      if (part === 'camera_module') next.cameraRemoved = false;
      if (part === 'speaker_module') next.speakerRemoved = false;
      if (part === 'mic_vibration') next.micRemoved = false;
      if (part === 'side_buttons') next.sideButtonsRemoved = false;
      if (part === 'biometric_sensor') next.biometricRemoved = false;
      if (part === 'motherboard') {
        next.corrosionCleaned = 1;
        next.solderFixed = {
          charging_ic: true,
          battery_conn: true,
          charging_port: true,
          short_cap: true,
          board_ic: true,
        };
      }
      next.screenViewMode = computeProperScreenMode(next, activeOrder.faults);
      return next;
    });
    showToast(`Yangi ${PARTS_CATALOG.find((p) => p.id === part)?.name} o‘rnatildi!`, 'ok');
    setModal(null);
  };

  const handleFinishRepair = () => {
    const unresolvedIssues: string[] = [];
    activeOrder.faults.forEach((fid) => {
      const spec = FAULT_CATALOG[fid];
      if (spec.requiredPart && !repair.replacedParts[spec.requiredPart]) {
        unresolvedIssues.push(`${spec.name} (yangi qism kerak)`);
      }
      if (spec.requiresSolder && !repair.solderFixed[spec.requiresSolder]) {
        unresolvedIssues.push(`${spec.name} (payka qilinmagan)`);
      }
      if (spec.requiresCleaning && repair.corrosionCleaned < 0.9) {
        unresolvedIssues.push(`${spec.name} (korroziya tozalanmagan)`);
      }
      if (spec.requiresFlexReseat === 'display' && !repair.displayFlexConnected) {
        unresolvedIssues.push(`${spec.name} (ekran shleyfi ulanmagan)`);
      }
      if (spec.requiresFlexReseat === 'battery' && !repair.batteryFlexConnected) {
        unresolvedIssues.push(`${spec.name} (batareya shleyfi ulanmagan)`);
      }
    });

    const isLapFinish = getPhoneById(activeOrder.phoneId).deviceType === 'laptop';
    const reassemblyIssues: string[] = [];
    if (repair.displayRemoved || repair.screenOpen) reassemblyIssues.push('Ekran yopilmagan');
    if (repair.backGlassRemoved) reassemblyIssues.push(isLapFinish ? 'Pastki qopqoq yopilmagan' : 'Orqa oyna yopilmagan');
    if (repair.shieldRemoved) reassemblyIssues.push('EMI qopqoq qo‘yilmagan');
    if (!repair.batteryFlexConnected) reassemblyIssues.push('Batareya shleyfi ulanmagan');
    if (!repair.displayFlexConnected) reassemblyIssues.push('Ekran shleyfi ulanmagan');
    if (repair.exteriorScrewsRemoved.some(Boolean)) reassemblyIssues.push('Pastki vintlar yetishmayapti');
    if (repair.interiorScrewsRemoved.some(Boolean)) reassemblyIssues.push('Ichki vintlar yetishmayapti');
    if (!isLapFinish && repair.simTrayRemoved) reassemblyIssues.push('SIM karta lotogi kiritilmagan');
    if (!isLapFinish && !repair.adhesiveApplied && repair.displayRemoved) reassemblyIssues.push('Yangi ramka yelim lentasi tortilmagan');

    const success = unresolvedIssues.length === 0 && reassemblyIssues.length <= 1;
    const matchedDiag = repair.diagnosedFaults.filter((f) => activeOrder.faults.includes(f)).length;
    const diagMult = save.ownedUpgrades.includes('stereo_microscope_hd') ? 1.15 : 1.0;
    const diagnosisBonus = Math.round(matchedDiag * 25 * diagMult);
    const qualityBonus = reassemblyIssues.length === 0 && success ? 30 : 0;
    const tipMult = save.ownedUpgrades.includes('screen_separator_pro') ? 0.2 : 0;
    const staffBonus =
      (save.ownedUpgrades.includes('tech_apprentice_1') ? 45 : 0) +
      (save.ownedUpgrades.includes('tech_apprentice_2') ? 85 : 0);
    const penalty = reassemblyIssues.length * 12 + (repair.overheatedOnce ? 18 : 0);
    const baseReward = success ? Math.round(activeOrder.reward * (1 + tipMult)) : 0;
    const totalPayout = success ? Math.max(20, baseReward + diagnosisBonus + qualityBonus + staffBonus - penalty) : 0;
    const satisfaction = !success ? 1 : reassemblyIssues.length === 0 ? 5 : 4;

    const ph = getPhoneById(activeOrder.phoneId);
    const result: RepairResultSummary = {
      success,
      customerName: activeOrder.customerName,
      phoneName: ph.name,
      baseReward,
      diagnosisBonus,
      qualityBonus,
      staffBonus: mode === 'free' ? 0 : staffBonus,
      penalty,
      totalPayout: mode === 'free' ? 0 : totalPayout,
      partsSpent: partsSpentOnJob,
      satisfaction,
      unresolvedIssues,
      reassemblyIssues,
      faultsFound: repair.diagnosedFaults,
      actualFaults: activeOrder.faults,
    };

    if (mode === 'career') {
      setSave((prev) => ({
        ...prev,
        cash: prev.cash + totalPayout,
        reputation: Math.max(5, Math.min(100, prev.reputation + (success ? 6 : -8))),
        jobsCompleted: prev.jobsCompleted + (success ? 1 : 0),
        history: [
          {
            id: `${activeOrder.id}-${Date.now()}`,
            timestamp: Date.now(),
            customerName: activeOrder.customerName,
            phoneName: ph.name,
            faults: activeOrder.faults,
            success,
            payout: totalPayout,
            partsSpent: partsSpentOnJob,
            satisfaction,
            summary: success
              ? 'To‘liq tuzatildi va testdan o‘tdi.'
              : `Qaytarildi: ${unresolvedIssues[0] ?? reassemblyIssues[0] ?? 'Tugallanmagan'}`,
          },
          ...prev.history.slice(0, 49),
        ],
      }));
      if (!success) {
        audio.playWarning();
        setOrderQueue((prev) => {
          const updated = prev.map((o) =>
            o.id === activeOrder.id
              ? { ...o, isWarrantyReturn: true, returnReason: unresolvedIssues[0] ?? 'Yig‘ish xatosi' }
              : o
          );
          orderQueueRef.current = updated;
          return updated;
        });
        speakCustomerUzbek(
          `Usta, afsuski ${isLapFinish ? 'noutbuk' : 'telefon'} hali ham tuzalmabdi. ${unresolvedIssues[0] ?? reassemblyIssues[0] ?? ''}. Iltimos yana ko‘rib bering.`,
          activeOrder.customerVoice ?? 'Puck'
        );
      } else {
        audio.playSuccess();
        setOrderQueue((prev) => {
          const filtered = prev.filter((o) => o.id !== activeOrder.id);
          const exclude = [activeOrder.customerName, ...filtered.map((o) => o.customerName)];
          const updated = [
            ...filtered,
            generateCustomerOrder(save.unlockedPhones, save.reputation + 6, undefined, undefined, exclude),
          ];
          orderQueueRef.current = updated;
          return updated;
        });
        speakCustomerUzbek(
          `Katta rahmat usta! ${isLapFinish ? 'Noutbuk' : 'Telefon'} yangidek bo‘libdi, ishingizga baraka!`,
          activeOrder.customerVoice ?? 'Puck'
        );
      }
    } else {
      audio.playSuccess();
    }

    setLastResult(result);
    setModal('result');
  };

  const handleBuyUpgrade = (id: string) => {
    const spec = WORKSHOP_UPGRADES.find((u) => u.id === id);
    if (!spec || save.ownedUpgrades.includes(id) || save.cash < spec.cost) return;
    setSave((prev) => ({
      ...prev,
      cash: prev.cash - spec.cost,
      ownedUpgrades: [...prev.ownedUpgrades, id],
      techniciansHired: prev.techniciansHired + (spec.category === 'staff' ? 1 : 0),
    }));
    audio.playSuccess();
    showToast(`Xarid qilindi: ${spec.name}!`, 'ok');
  };

  const handleUnlockPhone = (phoneId: string) => {
    const ph = getPhoneById(phoneId);
    if (save.unlockedPhones.includes(phoneId) || save.cash < ph.unlockCost) return;
    setSave((prev) => ({
      ...prev,
      cash: prev.cash - ph.unlockCost,
      unlockedPhones: [...prev.unlockedPhones, phoneId],
    }));
    audio.playSuccess();
    showToast(`Ochildi: ${ph.name}!`, 'ok');
  };

  const phoneSpec = useMemo(() => getPhoneById(activeOrder.phoneId), [activeOrder.phoneId]);
  const nextHint = useMemo(
    () => getNextGuidedStep(repair, activeOrder.faults, awaitingHandover, phoneSpec.deviceType === 'laptop'),
    [repair, activeOrder.faults, awaitingHandover, phoneSpec.deviceType]
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1116]">
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {screen === 'title' && (
        <TitleScreen
          cash={save.cash}
          jobsCompleted={save.jobsCompleted}
          reputation={save.reputation}
          onStartRepair={handleStartRepair}
          onStartFreeMode={handleStartFreeMode}
          onOpenModal={(m) => {
            audio.playClick(900);
            if (m === 'collection') {
              engineRef.current?.setTitleMode(false);
              engineRef.current?.setCollectionShowcase(true);
            }
            setModal(m);
          }}
        />
      )}

      {screen === 'playing' && (
        <WorkshopHud
          mode={mode}
          order={activeOrder}
          phoneSpec={phoneSpec}
          repair={repair}
          cash={save.cash}
          activeTool={activeTool}
          heatGunTemp={heatGunTemp}
          muted={save.settings.muted}
          guidedHints={save.settings.guidedHints}
          nextHint={nextHint}
          toast={toast}
          hoverInfo={hoverInfo}
          microscopeActive={activeTool === 'microscope'}
          microscopeDof={save.graphics.microscopeDof}
          onSelectTool={(t) => {
            audio.playClick(950);
            setActiveTool(t);
            engineRef.current?.setTool(t);
          }}
          onChangeHeatTemp={setHeatGunTemp}
          onCameraPreset={(p: CameraPreset) => {
            audio.playClick(820);
            if (p === 'back') {
              setRepair((prev) => ({ ...prev, deviceFlipped: true }));
            } else if (p === 'phone') {
              setRepair((prev) => ({ ...prev, deviceFlipped: false }));
            }
            engineRef.current?.setCameraPreset(p);
          }}
          onToggleFlip={() => {
            audio.playClick(780);
            setRepair((prev) => {
              const nextFlip = !prev.deviceFlipped;
              showToast(nextFlip ? 'Qurilma orqa tomonga ag‘darildi.' : 'Qurilma oldi tomonga ag‘darildi.', 'info');
              return { ...prev, deviceFlipped: nextFlip };
            });
            engineRef.current?.setCameraPreset('phone');
          }}
          onTogglePower={() => {
            audio.playClick(760);
            setRepair((prev) => {
              const nextOn = !prev.poweredOn;
              if (nextOn) audio.playVibration();
              return {
                ...prev,
                poweredOn: nextOn,
                screenViewMode: computeProperScreenMode({ ...prev, poweredOn: nextOn }, activeOrder.faults),
              };
            });
          }}
          onToggleMute={() => {
            setSave((prev) => ({ ...prev, settings: { ...prev.settings, muted: !prev.settings.muted } }));
          }}
          onOpenModal={(m) => {
            audio.playClick(900);
            setModal(m);
          }}
          onOpenCustomerChat={() => {
            audio.playClick(900);
            engineRef.current?.focusCustomerCamera();
            setModal('customer');
          }}
          onFinishRepair={handleFinishRepair}
          onReturnTitle={() => {
            audio.playClick(820);
            setModal(null);
            setScreen('title');
            engineRef.current?.setCollectionShowcase(false);
            engineRef.current?.setTitleMode(true);
          }}
          onApplyHeatTap={() =>
            handleWorldInteract(repair.deviceFlipped ? 'back_adhesive' : 'adhesive_edge')
          }
        />
      )}

      {/* O'zbekcha AI Ovozli Mijoz Muloqoti */}
      {modal === 'customer' && (
        <CustomerDialog
          order={activeOrder}
          phoneSpec={phoneSpec}
          messages={customerMessages}
          aiBusy={customerAiBusy}
          isSpeaking={customerSpeaking}
          awaitingHandover={awaitingHandover}
          onClose={() => {
            setModal(null);
            if (awaitingHandover) {
              setAwaitingHandover(false);
              engineRef.current?.handOverPhoneToDesk();
            }
          }}
          onSendMessage={handleSendPlayerMessage}
          onAcceptPhone={() => {
            audio.playMetalClink();
            setAwaitingHandover(false);
            setModal(null);
            engineRef.current?.handOverPhoneToDesk();
            showToast(`${phoneSpec.name} stoldagi ESD gilamchaga qo‘yildi. Endi diagnostika qiling!`, 'ok');
          }}
          onSpeakText={(txt) => speakCustomerUzbek(txt, activeOrder.customerVoice ?? 'Puck')}
          onSwitchCustomer={() => {
            const currentQueue = orderQueueRef.current;
            const others = currentQueue.filter((o) => o.id !== activeOrder.id);
            const nextOrder =
              others[0] ??
              generateCustomerOrder(save.unlockedPhones, save.reputation, undefined, undefined, [
                activeOrder.customerName,
              ]);
            const updatedQueue = others.length > 0 ? [...others, activeOrder] : [nextOrder];
            orderQueueRef.current = updatedQueue;
            setOrderQueue(updatedQueue);
            loadOrderIntoBench(nextOrder, 'career', true);
          }}
        />
      )}

      {/* O'zbekcha O'quv qo'llanma (Tutorial) */}
      {modal === 'tutorial' && (
        <TutorialOverlay
          onClose={() => setModal(null)}
          onStartFirstRepair={() => {
            setModal(null);
            handleStartRepair();
          }}
        />
      )}

      {modal === 'diagnostics' && (
        <DiagnosticsModal
          order={activeOrder}
          phoneSpec={phoneSpec}
          repair={repair}
          lastMeterReading={lastMeterReading}
          onClose={() => setModal(null)}
          onRunTest={(key) =>
            setRepair((prev) => ({ ...prev, testsRun: { ...prev.testsRun, [key]: true } }))
          }
          onTouchCell={(idx) =>
            setRepair((prev) => {
              const arr = [...prev.touchGridPassed];
              arr[idx] = true;
              return { ...prev, touchGridPassed: arr, testsRun: { ...prev.testsRun, touch: true } };
            })
          }
          onToggleDiagnosedFault={(fid: FaultId) =>
            setRepair((prev) => {
              const exists = prev.diagnosedFaults.includes(fid);
              return {
                ...prev,
                diagnosedFaults: exists
                  ? prev.diagnosedFaults.filter((f) => f !== fid)
                  : [...prev.diagnosedFaults, fid],
              };
            })
          }
          onSelectMultimeterTool={() => {
            setActiveTool('multimeter');
            engineRef.current?.setTool('multimeter');
          }}
        />
      )}

      <WorkshopModals
        modal={modal}
        save={save}
        mode={mode}
        activeOrder={activeOrder}
        orderQueue={orderQueue}
        repair={repair}
        lastResult={lastResult}
        collectionPhoneId={collectionPhoneId}
        onClose={() => {
          if (screen === 'title' && modal === 'collection') {
            engineRef.current?.setCollectionShowcase(false);
            engineRef.current?.setTitleMode(true);
          }
          setModal(null);
        }}
        onAcceptOrder={(o) => loadOrderIntoBench(o, 'career', true)}
        onBuyPart={handleBuyPart}
        onInstallPart={handleInstallPart}
        onBuyUpgrade={handleBuyUpgrade}
        onUnlockPhone={handleUnlockPhone}
        onSelectCollectionPhone={(pid) => {
          setCollectionPhoneId(pid);
          const ph = getPhoneById(pid);
          engineRef.current?.loadPhone(ph, [], createInitialRepairState([]));
          engineRef.current?.setCollectionShowcase(true);
        }}
        onStartFreeRepair={(pid, flts) => {
          const order = generateCustomerOrder([pid], 80, flts, pid);
          loadOrderIntoBench({ ...order, customerName: 'Sinov qurilmasi' }, 'free', false);
        }}
        onUpdateSettings={(partial: Partial<GameSettings>) =>
          setSave((prev) => ({ ...prev, settings: { ...prev.settings, ...partial } }))
        }
        onUpdateGraphics={(partial: Partial<GraphicsSettings>) =>
          setSave((prev) => ({ ...prev, graphics: { ...prev.graphics, ...partial } }))
        }
        onResetProgress={() => {
          const fresh = clearSave();
          setSave(fresh);
          const q = generateOrderQueue(fresh.unlockedPhones, fresh.reputation);
          setOrderQueue(q);
          setActiveOrder(q[0]);
          setRepair(createInitialRepairState(q[0].faults));
          showToast('Karyera progressi tozalandi.', 'info');
        }}
        onNextOrderAfterResult={() => {
          const q = orderQueueRef.current;
          const next =
            q.find((o) => o.id !== activeOrder.id) ??
            q[0] ??
            generateCustomerOrder(save.unlockedPhones, save.reputation, undefined, undefined, [
              activeOrder.customerName,
            ]);
          loadOrderIntoBench(next, 'career', true);
        }}
      />
    </div>
  );
}

export default App;
