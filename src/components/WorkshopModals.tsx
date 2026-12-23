import React, { useState } from 'react';
import {
  X,
  Star,
  Check,
  AlertTriangle,
  ShoppingCart,
  Lock,
  Unlock,
  RotateCcw,
} from 'lucide-react';
import type {
  ActiveModal,
  CareerSaveState,
  CustomerOrder,
  FaultId,
  GameMode,
  GraphicsSettings,
  GameSettings,
  PartType,
  PhoneModelSpec,
  RepairProgressState,
  RepairResultSummary,
} from '../game/types';
import {
  FAULT_CATALOG,
  PARTS_CATALOG,
  PHONE_MODELS,
  WORKSHOP_UPGRADES,
  getInventoryKey,
  getPartCost,
  getPhoneById,
} from '../game/catalog';

interface WorkshopModalsProps {
  modal: ActiveModal;
  save: CareerSaveState;
  mode: GameMode;
  activeOrder: CustomerOrder;
  orderQueue: CustomerOrder[];
  repair: RepairProgressState;
  lastResult: RepairResultSummary | null;
  collectionPhoneId: string;
  onClose: () => void;
  onAcceptOrder: (order: CustomerOrder) => void;
  onBuyPart: (phoneId: string, part: PartType) => void;
  onInstallPart: (part: PartType) => void;
  onBuyUpgrade: (upgradeId: string) => void;
  onUnlockPhone: (phoneId: string) => void;
  onSelectCollectionPhone: (phoneId: string) => void;
  onStartFreeRepair: (phoneId: string, faults: FaultId[]) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onUpdateGraphics: (partial: Partial<GraphicsSettings>) => void;
  onResetProgress: () => void;
  onNextOrderAfterResult: () => void;
}

export const WorkshopModals: React.FC<WorkshopModalsProps> = ({
  modal,
  save,
  mode,
  activeOrder,
  orderQueue,
  repair,
  lastResult,
  collectionPhoneId,
  onClose,
  onAcceptOrder,
  onBuyPart,
  onInstallPart,
  onBuyUpgrade,
  onUnlockPhone,
  onSelectCollectionPhone,
  onStartFreeRepair,
  onUpdateSettings,
  onUpdateGraphics,
  onResetProgress,
  onNextOrderAfterResult,
}) => {
  const [brandFilter, setBrandFilter] = useState<'ALL' | 'Apple' | 'Samsung' | 'Xiaomi' | 'Google' | 'LAPTOP'>('ALL');

  if (!modal || modal === 'diagnostics' || modal === 'tutorial' || modal === 'customer') return null;

  const currentPhone = getPhoneById(activeOrder.phoneId);
  const filteredPhones =
    brandFilter === 'ALL'
      ? PHONE_MODELS
      : brandFilter === 'LAPTOP'
      ? PHONE_MODELS.filter((p) => p.deviceType === 'laptop')
      : PHONE_MODELS.filter((p) => p.brand === brandFilter && p.deviceType !== 'laptop');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#121720] border border-slate-700 rounded-lg overflow-hidden shadow-2xl">
        {/* Sarlavha */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">
            {modal === 'orders' && 'Mijoz buyurtmalari (Karyera)'}
            {modal === 'parts' && `Ehtiyot qismlar — ${currentPhone.name}`}
            {modal === 'workshop' && 'Ustaxona jihozlari va ustalar'}
            {modal === 'collection' && `Barcha telefonlar va noutbuklar (${PHONE_MODELS.length} model)`}
            {modal === 'history' && 'Ta’mirlash tarixi'}
            {modal === 'settings' && 'O‘yin sozlamalari'}
            {modal === 'graphics' && 'Grafika sozlamalari'}
            {modal === 'result' && (lastResult?.success ? 'Ta’mir muvaffaqiyatli yakunlandi!' : 'Mijoz qaytib keldi')}
          </h2>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded bg-[#1b2230] hover:bg-[#263042] text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Asosiy qism */}
        <div className="flex-1 overflow-y-auto workshop-scroll p-5">
          {modal === 'orders' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums pb-2 border-b border-slate-800">
                <span>PUL ${save.cash}</span>
                <span>OBRO‘ {save.reputation}%</span>
                <span>TAYYOR {save.jobsCompleted}</span>
              </div>
              {orderQueue.map((o) => {
                const ph = getPhoneById(o.phoneId);
                const isCurrent = o.id === activeOrder.id;
                return (
                  <div
                    key={o.id}
                    className={`p-4 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      o.isWarrantyReturn
                        ? 'bg-rose-950/35 border-rose-600/60'
                        : isCurrent
                        ? 'bg-[#1b2432] border-amber-500/70'
                        : 'bg-[#171e29] border-slate-700/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                        <span>{ph.name}</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-xs font-normal text-amber-400">{o.customerName}</span>
                        {o.isWarrantyReturn && (
                          <span className="text-xs text-rose-400 font-medium">Kafolat qaytishi</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        {o.problemDescription}
                      </p>
                      <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 mt-2 tabular-nums">
                        <span>TO‘LOV ${o.reward}</span>
                        <span>·</span>
                        <span>MUDDAT {o.deadlineHours}s</span>
                        <span>·</span>
                        <span>QIYINLIK {'I'.repeat(o.difficulty)}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => onAcceptOrder(o)}
                      className="px-4 py-2 min-h-[40px] bg-amber-500 hover:bg-amber-400 text-[#11151b] text-xs font-semibold rounded whitespace-nowrap shrink-0"
                    >
                      {isCurrent ? 'Davom etish' : 'Qabul qilish'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'parts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-800">
                <span>Yangi qism o‘rnatishdan oldin eskisini yechib oling.</span>
                <span className="font-mono text-amber-400 tabular-nums">
                  {mode === 'free' ? 'ERKIN REJIM ∞' : `PUL $${save.cash}`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PARTS_CATALOG.map((item) => {
                  const key = getInventoryKey(currentPhone.id, item.id);
                  const qty = mode === 'free' ? 99 : save.inventory[key] ?? 0;
                  const cost = getPartCost(currentPhone.id, item.id);
                  const replaced = Boolean(repair.replacedParts[item.id]);
                  const canBuy = mode === 'free' || save.cash >= cost;
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 bg-[#171e29] border border-slate-700/70 rounded-md flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100">{item.name}</span>
                          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                            {mode === 'free' ? '∞' : `x${qty}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">{item.description}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-amber-400 tabular-nums">
                          {mode === 'free' ? '$0' : `$${cost}`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {mode !== 'free' && (
                            <button
                              disabled={!canBuy}
                              onClick={() => onBuyPart(currentPhone.id, item.id)}
                              className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#222c3c] hover:bg-[#2d3b50] disabled:opacity-40 text-slate-100 rounded whitespace-nowrap"
                            >
                              <ShoppingCart className="w-3 h-3" />
                              Sotib olish
                            </button>
                          )}
                          <button
                            disabled={qty <= 0}
                            onClick={() => onInstallPart(item.id)}
                            className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                              replaced
                                ? 'bg-emerald-800/70 text-emerald-100'
                                : 'bg-amber-500 hover:bg-amber-400 text-[#11151b] disabled:opacity-35'
                            }`}
                          >
                            {replaced ? 'O‘rnatildi' : 'O‘rnatish'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {modal === 'workshop' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400 pb-2 border-b border-slate-800 tabular-nums">
                <span>MAVJUD PUL ${save.cash}</span>
                <span>YOLLANGAN USTALAR {save.techniciansHired}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WORKSHOP_UPGRADES.map((u) => {
                  const owned = save.ownedUpgrades.includes(u.id);
                  const canBuy = !owned && save.cash >= u.cost;
                  return (
                    <div
                      key={u.id}
                      className={`p-4 rounded-md border flex flex-col justify-between gap-3 ${
                        owned
                          ? 'bg-emerald-950/25 border-emerald-700/50'
                          : 'bg-[#171e29] border-slate-700/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-100">{u.name}</span>
                          <span className="text-sky-400 font-mono whitespace-nowrap">{u.effectLabel}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{u.description}</p>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-amber-400 tabular-nums">
                          {owned ? 'BOR' : `$${u.cost}`}
                        </span>
                        <button
                          disabled={!canBuy}
                          onClick={() => onBuyUpgrade(u.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap ${
                            owned
                              ? 'bg-emerald-800/60 text-emerald-200 cursor-default'
                              : canBuy
                              ? 'bg-amber-500 hover:bg-amber-400 text-[#11151b]'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {owned ? 'Faol' : 'Xarid qilish'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {modal === 'collection' && (
            <div className="space-y-4">
              {/* Brend bo'yicha saralash */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'ALL', label: `Hammasi (${PHONE_MODELS.length})` },
                    { id: 'Apple', label: 'iPhone' },
                    { id: 'Samsung', label: 'Samsung' },
                    { id: 'Xiaomi', label: 'Xiaomi' },
                    { id: 'Google', label: 'Pixel' },
                    { id: 'LAPTOP', label: 'Noutbuk' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setBrandFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                      brandFilter === tab.id
                        ? 'bg-amber-500 border-amber-400 text-[#111]'
                        : 'bg-[#171e29] border-slate-700 text-slate-300 hover:bg-[#222c3c]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredPhones.map((ph: PhoneModelSpec) => {
                  const unlocked = save.unlockedPhones.includes(ph.id);
                  const selected = collectionPhoneId === ph.id;
                  return (
                    <div
                      key={ph.id}
                      className={`p-4 rounded-md border flex flex-col justify-between gap-3 ${
                        selected
                          ? 'bg-[#1b2432] border-amber-500'
                          : 'bg-[#171e29] border-slate-700/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-100">{ph.name}</span>
                          <span className="text-[11px] font-mono text-slate-400">{ph.brand}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{ph.description}</p>
                        <div className="text-[11px] font-mono text-slate-400 mt-2 tabular-nums">
                          {ph.batteryMah} mAh · To‘lov ${ph.basePayout} · {ph.year}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onSelectCollectionPhone(ph.id)}
                          className="px-3 py-1.5 text-xs bg-[#222c3c] hover:bg-[#2d3b50] text-slate-200 rounded"
                        >
                          3D ko‘rish
                        </button>
                        {unlocked ? (
                          <button
                            onClick={() =>
                              onStartFreeRepair(
                                ph.id,
                                ph.deviceType === 'laptop'
                                  ? ['swollen_battery', 'overheating']
                                  : ['cracked_display', 'back_glass_cracked']
                              )
                            }
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#11151b] rounded"
                          >
                            <Unlock className="w-3 h-3" /> Ta’mirlash
                          </button>
                        ) : (
                          <button
                            disabled={save.cash < ph.unlockCost}
                            onClick={() => onUnlockPhone(ph.id)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded tabular-nums"
                          >
                            <Lock className="w-3 h-3" /> Ochish ${ph.unlockCost}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {modal === 'history' && (
            <div>
              {save.history.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-400">
                  Hozircha tugallangan ta’mirlar yo‘q. Birinchi buyurtmani bajaring!
                </div>
              ) : (
                <div className="space-y-2">
                  {save.history.map((h) => (
                    <div
                      key={h.id}
                      className="p-3.5 bg-[#171e29] border border-slate-700/70 rounded flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-100">
                          {h.phoneName} · {h.customerName}
                        </div>
                        <div className="text-slate-400 mt-0.5">{h.summary}</div>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className={h.success ? 'text-emerald-400' : 'text-rose-400'}>
                          {h.success ? `+$${h.payout}` : 'QAYTARILDI'}
                        </span>
                        <span className="flex items-center text-amber-400">
                          {h.satisfaction}
                          <Star className="w-3 h-3 fill-amber-400 ml-0.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {modal === 'settings' && (
            <div className="space-y-5 max-w-lg">
              <label className="flex items-center justify-between text-sm text-slate-200">
                <span>Ovozni o‘chirish</span>
                <input
                  type="checkbox"
                  checked={save.settings.muted}
                  onChange={(e) => onUpdateSettings({ muted: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1.5">
                  <span>Ovoz balandligi</span>
                  <span className="font-mono tabular-nums">{Math.round(save.settings.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.volume}
                  onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                  className="workshop-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1.5">
                  <span>Kamera sezgirligi</span>
                  <span className="font-mono tabular-nums">{save.settings.cameraSensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={save.settings.cameraSensitivity}
                  onChange={(e) => onUpdateSettings({ cameraSensitivity: Number(e.target.value) })}
                  className="workshop-slider w-full"
                />
              </div>
              <label className="flex items-center justify-between text-sm text-slate-200">
                <span>Yaqinlashtirishni teskari qilish</span>
                <input
                  type="checkbox"
                  checked={save.settings.invertZoom}
                  onChange={(e) => onUpdateSettings({ invertZoom: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-200">
                <span>Qadam ko‘rsatmalarini yoqish</span>
                <input
                  type="checkbox"
                  checked={save.settings.guidedHints}
                  onChange={(e) => onUpdateSettings({ guidedHints: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
              <div className="pt-4 border-t border-slate-800">
                <button
                  onClick={onResetProgress}
                  className="flex items-center gap-2 px-4 py-2 bg-rose-950/70 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 text-xs font-medium rounded"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Karyera progressini tozalash
                </button>
              </div>
            </div>
          )}

          {modal === 'graphics' && (
            <div className="space-y-5 max-w-lg">
              <div>
                <div className="text-xs text-slate-300 mb-2">Grafika sifati</div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'low', label: 'Past' },
                      { id: 'medium', label: 'O‘rta' },
                      { id: 'high', label: 'Yuqori' },
                      { id: 'ultra', label: 'Ultra' },
                    ] as const
                  ).map((q) => (
                    <button
                      key={q.id}
                      onClick={() =>
                        onUpdateGraphics({
                          quality: q.id,
                          shadows: q.id !== 'low',
                          pixelRatioCap: q.id === 'low' ? 1 : q.id === 'medium' ? 1.5 : 2,
                          reflections: q.id === 'low' ? 0.6 : q.id === 'medium' ? 0.85 : q.id === 'high' ? 1.0 : 1.25,
                        })
                      }
                      className={`py-2 text-xs font-medium rounded border ${
                        save.graphics.quality === q.id
                          ? 'bg-amber-500 border-amber-400 text-[#111]'
                          : 'bg-[#171e29] border-slate-700 text-slate-300'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center justify-between text-sm text-slate-200">
                <span>Jonli soyalar</span>
                <input
                  type="checkbox"
                  checked={save.graphics.shadows}
                  onChange={(e) => onUpdateGraphics({ shadows: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1.5">
                  <span>Metall va shisha aks ettirish</span>
                  <span className="font-mono tabular-nums">{save.graphics.reflections.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1.4}
                  step={0.05}
                  value={save.graphics.reflections}
                  onChange={(e) => onUpdateGraphics({ reflections: Number(e.target.value) })}
                  className="workshop-slider w-full"
                />
              </div>
              <label className="flex items-center justify-between text-sm text-slate-200">
                <span>Mikroskop optik linza effekti</span>
                <input
                  type="checkbox"
                  checked={save.graphics.microscopeDof}
                  onChange={(e) => onUpdateGraphics({ microscopeDof: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
            </div>
          )}

          {modal === 'result' && lastResult && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center ${
                    lastResult.success ? 'bg-emerald-900/70 text-emerald-300' : 'bg-rose-900/70 text-rose-300'
                  }`}
                >
                  {lastResult.success ? <Check className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                </div>
                <div>
                  <div className="text-lg font-semibold text-slate-100">
                    {lastResult.success ? 'Mijoz juda xursand!' : 'Ta’mir tugallanmagan'}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{lastResult.customerName}</span>
                    <span>·</span>
                    <span>{lastResult.phoneName}</span>
                    <span>·</span>
                    <span className="inline-flex items-center text-amber-400">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < lastResult.satisfaction ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-4 bg-[#171e29] border border-slate-700/70 rounded text-xs font-mono tabular-nums">
                <div>Asosiy to‘lov: <span className="text-slate-100">${lastResult.baseReward}</span></div>
                <div>Tashxis bonusi: <span className="text-emerald-400">+${lastResult.diagnosisBonus}</span></div>
                <div>Sifat bonusi: <span className="text-emerald-400">+${lastResult.qualityBonus}</span></div>
                <div>Ustalar daromadi: <span className="text-sky-400">+${lastResult.staffBonus}</span></div>
                <div>Jarima: <span className="text-rose-400">-${lastResult.penalty}</span></div>
                <div className="font-semibold text-amber-400">Jami: ${lastResult.totalPayout}</div>
              </div>

              {lastResult.unresolvedIssues.length > 0 && (
                <div className="p-3 bg-rose-950/40 border border-rose-700/50 rounded text-xs text-rose-200">
                  <div className="font-semibold mb-1">Hal etilmagan nosozliklar:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {lastResult.unresolvedIssues.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {lastResult.reassemblyIssues.length > 0 && (
                <div className="p-3 bg-amber-950/40 border border-amber-700/50 rounded text-xs text-amber-200">
                  <div className="font-semibold mb-1">Yig‘ishdagi kamchiliklar:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {lastResult.reassemblyIssues.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="text-xs text-slate-400">
                Haqiqiy nosozliklar:{' '}
                <span className="text-slate-200">
                  {lastResult.actualFaults.map((f) => FAULT_CATALOG[f].name).join(', ')}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                {!lastResult.success && (
                  <button
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-medium bg-[#222c3c] hover:bg-[#2d3b50] text-slate-200 rounded"
                  >
                    Tuzatishda davom etish
                  </button>
                )}
                <button
                  onClick={onNextOrderAfterResult}
                  className="px-5 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#11151b] rounded"
                >
                  Keyingi mijoz
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
