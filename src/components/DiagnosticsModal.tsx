import React, { useState } from 'react';
import {
  X,
  Power,
  BatteryCharging,
  MonitorSmartphone,
  Volume2,
  Mic,
  Camera,
  Wifi,
  Bluetooth,
  Fingerprint,
  Sliders,
  Check,
  AlertTriangle,
  Gauge,
} from 'lucide-react';
import type {
  CustomerOrder,
  FaultId,
  MultimeterReading,
  PhoneModelSpec,
  RepairProgressState,
} from '../game/types';
import { FAULT_CATALOG } from '../game/catalog';
import { audio } from '../game/audio';

interface DiagnosticsModalProps {
  order: CustomerOrder;
  phoneSpec: PhoneModelSpec;
  repair: RepairProgressState;
  lastMeterReading: MultimeterReading | null;
  onClose: () => void;
  onRunTest: (key: keyof RepairProgressState['testsRun']) => void;
  onTouchCell: (index: number) => void;
  onToggleDiagnosedFault: (fault: FaultId) => void;
  onSelectMultimeterTool: () => void;
}

export const DiagnosticsModal: React.FC<DiagnosticsModalProps> = ({
  order,
  phoneSpec,
  repair,
  lastMeterReading,
  onClose,
  onRunTest,
  onTouchCell,
  onToggleDiagnosedFault,
  onSelectMultimeterTool,
}) => {
  const [tab, setTab] = useState<'tests' | 'touch' | 'ticket'>('tests');
  const faults = order.faults;

  const isFixed = (fid: FaultId): boolean => {
    const spec = FAULT_CATALOG[fid];
    if (spec.requiredPart && !repair.replacedParts[spec.requiredPart]) return false;
    if (spec.requiresSolder && !repair.solderFixed[spec.requiresSolder]) return false;
    if (spec.requiresCleaning && repair.corrosionCleaned < 0.9) return false;
    if (spec.requiresFlexReseat === 'display' && !repair.displayFlexConnected) return false;
    if (spec.requiresFlexReseat === 'battery' && !repair.batteryFlexConnected) return false;
    return true;
  };

  const has = (fid: FaultId) => faults.includes(fid) && !isFixed(fid);

  const testRows: {
    key: keyof RepairProgressState['testsRun'];
    label: string;
    icon: React.ReactNode;
    reading: string;
    bad: boolean;
    onExtra?: () => void;
  }[] = [
    {
      key: 'power',
      label: 'Yoqish / Yuklanish',
      icon: <Power className="w-4 h-4" />,
      reading: has('short_circuit')
        ? 'Yonmaydi (Qisqa tutashuv)'
        : has('boot_loop')
        ? 'Qayta-qayta o‘chib yonyapti'
        : has('motherboard_damage')
        ? 'Plata javob bermayapti'
        : 'Me’yorida yondi (3.8s)',
      bad: has('short_circuit') || has('boot_loop') || has('motherboard_damage'),
      onExtra: () => audio.playPhoneStartup(),
    },
    {
      key: 'display',
      label: 'OLED Displey',
      icon: <MonitorSmartphone className="w-4 h-4" />,
      reading: has('cracked_display')
        ? 'Oyna singan / chiziq bor'
        : has('black_screen')
        ? 'Qora ekran / chiroq yo‘q'
        : has('loose_display_flex')
        ? 'Tasvir miltillayapti'
        : 'Toza va tiniq tasvir',
      bad: has('cracked_display') || has('black_screen') || has('loose_display_flex'),
    },
    {
      key: 'battery',
      label: 'Batareya holati',
      icon: <BatteryCharging className="w-4 h-4" />,
      reading: has('swollen_battery')
        ? 'XAVFLI: Shishgan (52%)'
        : has('battery_drain')
        ? 'Eskirgan (61% sig‘im)'
        : has('overheating')
        ? 'Qizib ketmoqda (46°C)'
        : has('battery_connector_damaged')
        ? 'Kuchlanish o‘ynayapti'
        : `Sog‘lom (98% · ${phoneSpec.batteryMah} mAh)`,
      bad:
        has('swollen_battery') ||
        has('battery_drain') ||
        has('overheating') ||
        has('battery_connector_damaged'),
    },
    {
      key: 'charging',
      label: 'Zaryad oqimi',
      icon: <BatteryCharging className="w-4 h-4" />,
      reading: has('charging_ic_damaged')
        ? '5.0V / 0.00A (IC kuygan)'
        : has('charging_port_damaged')
        ? '5.0V / 0.12A (Port bo‘sh)'
        : has('not_charging')
        ? '5.0V / 0.00A (Ololmayapti)'
        : has('water_damage')
        ? '4.6V / 0.35A (Beqaror)'
        : '9.0V / 2.24A Tezkor zaryad',
      bad:
        has('charging_ic_damaged') ||
        has('charging_port_damaged') ||
        has('not_charging') ||
        has('water_damage'),
      onExtra: () => audio.playChargingChime(),
    },
    {
      key: 'speaker',
      label: 'Dinamik (Karnay)',
      icon: <Volume2 className="w-4 h-4" />,
      reading: has('no_sound')
        ? 'Ovoz yo‘q (G‘altak uzilgan)'
        : has('speaker_damaged')
        ? 'Xirillagan ovoz'
        : 'Toza 880Hz sinov ovozi',
      bad: has('no_sound') || has('speaker_damaged'),
      onExtra: () => audio.playSpeakerTest(has('speaker_damaged') || has('no_sound')),
    },
    {
      key: 'mic',
      label: 'Mikrofon',
      icon: <Mic className="w-4 h-4" />,
      reading: has('mic_dead') ? 'Ovoz qabul qilmayapti' : 'Me’yorida (-12dB SNR)',
      bad: has('mic_dead'),
    },
    {
      key: 'camera',
      label: 'Orqa kamera',
      icon: <Camera className="w-4 h-4" />,
      reading: has('broken_camera') ? 'OIS xato / qora tasvir' : 'Fokus ishlayapti',
      bad: has('broken_camera'),
    },
    {
      key: 'buttons',
      label: 'Yon tugmalar',
      icon: <Sliders className="w-4 h-4" />,
      reading: has('power_button_broken')
        ? 'Yoqish tugmasi ishlamayapti'
        : has('volume_buttons_broken')
        ? 'Ovoz tugmasi qotgan'
        : 'Barcha tugmalar yaxshi',
      bad: has('power_button_broken') || has('volume_buttons_broken'),
    },
    {
      key: 'biometrics',
      label: 'Biometrika',
      icon: <Fingerprint className="w-4 h-4" />,
      reading: has('fingerprint_broken')
        ? 'Barmoq izi xatosi'
        : has('face_id_failed')
        ? 'Face ID ishlamayapti'
        : 'Tekshiruvdan o‘tdi',
      bad: has('fingerprint_broken') || has('face_id_failed'),
    },
    {
      key: 'wifi',
      label: 'Wi-Fi',
      icon: <Wifi className="w-4 h-4" />,
      reading: has('water_damage') ? 'Signal sust (-88 dBm)' : 'Ulangan (-42 dBm)',
      bad: has('water_damage'),
    },
    {
      key: 'bluetooth',
      label: 'Bluetooth',
      icon: <Bluetooth className="w-4 h-4" />,
      reading: has('motherboard_damage') ? 'Modul javob bermadi' : 'Tayyor (5.3 LE)',
      bad: has('motherboard_damage'),
    },
  ];

  const allFaultIds = Object.keys(FAULT_CATALOG) as FaultId[];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#121720] border border-slate-700 rounded-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Diagnostika va Yakuniy Sinov
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {phoneSpec.name} · {order.customerName}: &ldquo;{order.problemDescription}&rdquo;
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded bg-[#1b2230] hover:bg-[#263042] text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-800">
          {[
            { id: 'tests', label: 'Apparat testlari' },
            { id: 'touch', label: 'Sensor (Touch) testi' },
            { id: 'ticket', label: `Tashxis varaqasi (${repair.diagnosedFaults.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as 'tests' | 'touch' | 'ticket')}
              className={`px-3.5 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'border-amber-500 text-amber-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto workshop-scroll p-5">
          {tab === 'tests' && (
            <div className="space-y-3">
              {lastMeterReading && (
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#18202c] border border-slate-700 rounded text-xs">
                  <div className="flex items-center gap-2 text-slate-200">
                    <Gauge className="w-4 h-4 text-amber-400" />
                    <span className="font-medium">{lastMeterReading.pointName}</span>
                    <span className="text-slate-400">— {lastMeterReading.note}</span>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      lastMeterReading.status === 'normal' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {lastMeterReading.valueText}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {testRows.map((row) => {
                  const ran = repair.testsRun[row.key];
                  return (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-2 p-3 bg-[#171e29] border border-slate-700/70 rounded-md"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                          <span className="text-slate-400">{row.icon}</span>
                          <span>{row.label}</span>
                        </div>
                        <div
                          className={`text-[11px] font-mono mt-1 truncate ${
                            !ran
                              ? 'text-slate-500'
                              : row.bad
                              ? 'text-rose-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {ran ? row.reading : 'Hali tekshirilmadi'}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          row.onExtra?.();
                          onRunTest(row.key);
                        }}
                        className="px-3 py-1.5 min-h-[34px] text-xs font-medium bg-[#222c3c] hover:bg-amber-500 hover:text-[#11151b] text-slate-200 rounded transition-colors whitespace-nowrap shrink-0"
                      >
                        Tekshirish
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>Plata kuchlanishini tekshirish uchun Multimetrni tanlab PCB nuqtalariga teging.</span>
                <button
                  onClick={() => {
                    onSelectMultimeterTool();
                    onClose();
                  }}
                  className="px-3 py-1.5 bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/50 text-sky-200 rounded font-medium"
                >
                  Multimetrni olish
                </button>
              </div>
            </div>
          )}

          {tab === 'touch' && (
            <div className="flex flex-col items-center">
              <p className="text-xs text-slate-300 mb-3 text-center max-w-md">
                Sensor ishlashini tekshirish uchun har bir katakchani bosib chiqing.
                {has('touch_dead') && (
                  <span className="block text-rose-400 mt-1">
                    O‘lik zonalar aniqlandi — OLED displey modulini almashtiring.
                  </span>
                )}
              </p>
              <div className="grid grid-cols-3 gap-2 w-64 h-80 p-3 bg-[#0c1016] border-2 border-slate-600 rounded-2xl">
                {repair.touchGridPassed.map((passed, idx) => {
                  const dead = has('touch_dead') && (idx === 4 || idx === 5 || idx === 7);
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        if (!dead) audio.playClick(1100);
                        else audio.playWarning();
                        onTouchCell(idx);
                      }}
                      className={`rounded-lg border text-xs font-mono font-semibold flex items-center justify-center transition-colors ${
                        dead
                          ? 'bg-rose-950/60 border-rose-600/70 text-rose-300'
                          : passed
                          ? 'bg-emerald-700/60 border-emerald-400/70 text-emerald-100'
                          : 'bg-[#1a2230] border-slate-700 text-slate-400 hover:bg-[#243044]'
                      }`}
                    >
                      {dead ? <AlertTriangle className="w-4 h-4" /> : passed ? <Check className="w-4 h-4" /> : idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'ticket' && (
            <div>
              <p className="text-xs text-slate-300 mb-3">
                Aniqlagan nosozliklaringizni belgilang. To‘g‘ri tashxis uchun qo‘shimcha bonus to‘lanadi.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {allFaultIds.map((fid) => {
                  const spec = FAULT_CATALOG[fid];
                  const selected = repair.diagnosedFaults.includes(fid);
                  return (
                    <button
                      key={fid}
                      onClick={() => onToggleDiagnosedFault(fid)}
                      className={`flex items-center gap-2 px-3 py-2 text-left rounded border text-xs transition-colors ${
                        selected
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200 font-medium'
                          : 'bg-[#171e29] border-slate-700/70 text-slate-300 hover:bg-[#202938]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 ${
                          selected ? 'bg-amber-500 border-amber-500 text-[#111]' : 'border-slate-500'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </span>
                      <span className="truncate">{spec.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
