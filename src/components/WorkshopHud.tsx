import React, { useState } from 'react';
import {
  Hand,
  Scissors,
  Wrench,
  Flame,
  CircleDot,
  Triangle,
  Brush,
  Zap,
  Gauge,
  Microscope,
  Layers,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  ClipboardCheck,
  Package,
  Send,
  Home,
  Power,
  Camera,
  RotateCcw,
  RotateCw,
  MessageSquare,
  BookOpen,
} from 'lucide-react';
import type {
  ActiveModal,
  CameraPreset,
  CustomerOrder,
  EngineHoverInfo,
  GameMode,
  PhoneModelSpec,
  RepairProgressState,
  ToolId,
} from '../game/types';
import { TOOL_LIST } from '../game/catalog';

interface WorkshopHudProps {
  mode: GameMode;
  order: CustomerOrder;
  phoneSpec: PhoneModelSpec;
  repair: RepairProgressState;
  cash: number;
  activeTool: ToolId;
  heatGunTemp: number;
  muted: boolean;
  guidedHints: boolean;
  nextHint: string;
  toast: { text: string; tone: 'info' | 'ok' | 'warn' } | null;
  hoverInfo: EngineHoverInfo | null;
  microscopeActive: boolean;
  microscopeDof: boolean;
  onSelectTool: (tool: ToolId) => void;
  onChangeHeatTemp: (temp: number) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onToggleFlip: () => void;
  onTogglePower: () => void;
  onToggleMute: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  onOpenCustomerChat: () => void;
  onFinishRepair: () => void;
  onReturnTitle: () => void;
  onApplyHeatTap: () => void;
}

const TOOL_ICONS: Record<ToolId, React.ReactNode> = {
  hand: <Hand className="w-4 h-4" />,
  tweezers: <Scissors className="w-4 h-4" />,
  screwdriver: <Wrench className="w-4 h-4" />,
  heatgun: <Flame className="w-4 h-4" />,
  suction: <CircleDot className="w-4 h-4" />,
  pry: <Triangle className="w-4 h-4" />,
  brush: <Brush className="w-4 h-4" />,
  solder: <Zap className="w-4 h-4" />,
  multimeter: <Gauge className="w-4 h-4" />,
  microscope: <Microscope className="w-4 h-4" />,
  adhesive: <Layers className="w-4 h-4" />,
};

const PRESET_LABELS: Record<CameraPreset, string> = {
  overview: 'Stol',
  phone: 'Yuqori',
  closeup: 'Plata',
  side: 'Yon',
  back: 'Orqa',
  microscope: 'Mikro',
};

export const WorkshopHud: React.FC<WorkshopHudProps> = ({
  mode,
  order,
  phoneSpec,
  repair,
  cash,
  activeTool,
  heatGunTemp,
  muted,
  guidedHints,
  nextHint,
  toast,
  hoverInfo,
  microscopeActive,
  microscopeDof,
  onSelectTool,
  onChangeHeatTemp,
  onCameraPreset,
  onToggleFlip,
  onTogglePower,
  onToggleMute,
  onOpenModal,
  onOpenCustomerChat,
  onFinishRepair,
  onReturnTitle,
  onApplyHeatTap,
}) => {
  const [dockOpen, setDockOpen] = useState(true);
  const screwsRemovedCount =
    repair.exteriorScrewsRemoved.filter(Boolean).length +
    repair.interiorScrewsRemoved.filter(Boolean).length +
    repair.boardScrewsRemoved.filter(Boolean).length;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Mikroskop okulyari effekti */}
      {microscopeActive && microscopeDof && (
        <div className="pointer-events-none fixed inset-0 microscope-vignette flex items-center justify-center">
          <div className="w-56 h-56 rounded-full border border-sky-300/35 relative">
            <div className="absolute top-1/2 left-0 right-0 h-px bg-sky-300/25" />
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-sky-300/25" />
          </div>
        </div>
      )}

      {/* Yuqori panel */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#11151d]/92 border-b border-slate-700/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onReturnTitle}
            title="Asosiy menyu"
            className="flex items-center justify-center w-9 h-9 bg-[#1a202c] hover:bg-[#252e3f] border border-slate-700 rounded text-slate-200 transition-colors shrink-0"
          >
            <Home className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100 whitespace-nowrap truncate">
              <span>{phoneSpec.name}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-amber-400 font-normal">
                {mode === 'free' ? 'Erkin rejim' : order.customerName}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
              <span>{mode === 'free' ? 'SANDBOX' : order.id}</span>
              <span aria-hidden="true" className="text-slate-700">/</span>
              <span>VINT {8 - screwsRemovedCount}/8</span>
              <span aria-hidden="true" className="text-slate-700">/</span>
              <span>{Math.round(repair.adhesiveTemp)}°C</span>
            </div>
          </div>
        </div>

        {/* O'ng tugmalar */}
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <div className="hidden xl:flex items-center gap-1 mr-1 bg-[#181e28] border border-slate-700/60 rounded p-0.5">
            {(['overview', 'phone', 'closeup', 'side', 'back'] as CameraPreset[]).map((p) => (
              <button
                key={p}
                onClick={() => onCameraPreset(p)}
                className="px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-700/60 rounded transition-colors whitespace-nowrap"
              >
                {PRESET_LABELS[p]}
              </button>
            ))}
          </div>

          <button
            onClick={onOpenCustomerChat}
            title="Mijoz bilan AI ovozli suhbat"
            className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] bg-sky-700/40 hover:bg-sky-600/50 border border-sky-500/60 text-sky-100 text-xs font-medium rounded transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mijoz (AI)</span>
          </button>

          <button
            onClick={() => onOpenModal('tutorial')}
            title="Qo‘llanma"
            className="flex items-center justify-center w-9 h-9 bg-[#1a202c] hover:bg-[#252e3f] border border-slate-700 text-amber-400 rounded transition-colors shrink-0"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleFlip}
            title="Qurilmani ag‘darish (Old / Orqa tomon) [F]"
            className={`flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium rounded border transition-colors whitespace-nowrap ${
              repair.deviceFlipped
                ? 'bg-amber-600/35 border-amber-500/70 text-amber-200'
                : 'bg-[#1a202c] border-slate-700 text-slate-200 hover:bg-[#252e3f]'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{repair.deviceFlipped ? 'Oldi' : 'Orqasi'}</span>
          </button>

          <button
            onClick={onTogglePower}
            title="Qurilmani yoqish / o‘chirish"
            className={`flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium rounded border transition-colors whitespace-nowrap ${
              repair.poweredOn
                ? 'bg-emerald-900/60 border-emerald-500/60 text-emerald-200'
                : 'bg-[#1a202c] border-slate-700 text-slate-300 hover:bg-[#252e3f]'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{repair.poweredOn ? 'YONIQ' : 'O‘CHIQ'}</span>
          </button>

          <button
            onClick={() => onOpenModal('diagnostics')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] bg-[#1a202c] hover:bg-[#252e3f] border border-slate-700 text-sky-300 text-xs font-medium rounded transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Diagnostika</span>
          </button>

          <button
            onClick={() => onOpenModal('parts')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] bg-[#1a202c] hover:bg-[#252e3f] border border-slate-700 text-slate-200 text-xs font-medium rounded transition-colors whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Qismlar</span>
          </button>

          <button
            onClick={() => onOpenModal('orders')}
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] bg-[#1a202c] hover:bg-[#252e3f] border border-slate-700 text-slate-200 text-xs font-medium rounded transition-colors whitespace-nowrap"
          >
            Buyurtmalar
          </button>

          <button
            onClick={onToggleMute}
            title={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
            className="flex items-center justify-center w-9 h-9 bg-[#1a202c] hover:bg-[#252e3f] border border-slate-700 text-slate-300 rounded transition-colors shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <div className="px-2 py-1.5 font-mono text-xs font-semibold text-amber-400 tabular-nums whitespace-nowrap">
            {mode === 'free' ? '∞' : `$${cash}`}
          </div>

          <button
            onClick={onFinishRepair}
            className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] bg-amber-500 hover:bg-amber-400 text-[#11151b] text-xs font-semibold rounded transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Topshirish</span>
          </button>
        </div>
      </div>

      {/* Yo'l-yo'riq va bildirishnoma */}
      <div className="pointer-events-none flex flex-col items-center gap-1.5 px-3 mt-2">
        {guidedHints && nextHint && (
          <div className="px-3 py-1 bg-[#11151d]/88 border border-slate-700/70 rounded text-xs text-slate-200 max-w-xl text-center">
            <span className="text-amber-400 font-semibold mr-1.5">Qadam:</span>
            {nextHint}
          </div>
        )}
        {toast && (
          <div
            className={`px-3 py-1.5 rounded text-xs font-medium border ${
              toast.tone === 'ok'
                ? 'bg-emerald-950/95 border-emerald-600/70 text-emerald-200'
                : toast.tone === 'warn'
                ? 'bg-rose-950/95 border-rose-600/70 text-rose-200'
                : 'bg-[#141a24]/95 border-sky-600/60 text-sky-100'
            }`}
          >
            {toast.text}
          </div>
        )}
      </div>

      {/* Obyekt ustiga olib borganda yordam yozuvi */}
      {hoverInfo && (
        <div
          className="pointer-events-none fixed z-30 px-2.5 py-1.5 bg-[#0f131a]/95 border border-slate-600/80 rounded text-[11px] max-w-[240px]"
          style={{
            left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 255),
            top: Math.max(hoverInfo.screenY - 46, 56),
          }}
        >
          <div className="font-semibold text-slate-100 leading-tight">{hoverInfo.label}</div>
          <div className="text-amber-300/90 leading-tight mt-0.5">{hoverInfo.actionHint}</div>
        </div>
      )}

      <div className="flex-1" />

      {/* Pastki yig'iladigan asboblar paneli */}
      <div className="pointer-events-none flex flex-col items-center pb-2.5 px-2">
        <button
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 bg-[#11151d]/92 hover:bg-[#1a202c] border border-b-0 border-slate-700/80 rounded-t-md text-[11px] font-medium text-slate-300 transition-colors"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'Asboblarni yashirish' : 'Asboblarni ko‘rsatish'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-[980px] bg-[#11151d]/94 border border-slate-700/80 rounded-lg p-2 shadow-2xl">
            {activeTool === 'heatgun' && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-2 mb-2 border-b border-slate-800">
                <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                  <span className="text-xs font-mono text-amber-400 tabular-nums whitespace-nowrap">
                    FEN {heatGunTemp}°C
                  </span>
                  <input
                    type="range"
                    min={100}
                    max={350}
                    step={5}
                    value={heatGunTemp}
                    onChange={(e) => onChangeHeatTemp(Number(e.target.value))}
                    className="workshop-slider flex-1 max-w-[220px]"
                  />
                  <span className="text-xs font-mono text-slate-300 tabular-nums whitespace-nowrap">
                    {repair.deviceFlipped
                      ? `ORQA ${Math.round(repair.backAdhesiveTemp)}°C`
                      : `RAMKA ${Math.round(repair.adhesiveTemp)}°C`}
                  </span>
                </div>
                <button
                  onClick={onApplyHeatTap}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#11151b] text-xs font-semibold rounded whitespace-nowrap"
                >
                  Isitish
                </button>
              </div>
            )}

            <div className="flex sm:hidden items-center justify-between gap-1 mb-1.5 overflow-x-auto pb-1">
              <button
                onClick={() => onCameraPreset('phone')}
                className="flex items-center gap-1 px-2 py-1 text-[11px] bg-[#1a202c] text-slate-300 rounded whitespace-nowrap"
              >
                <Camera className="w-3 h-3" /> Yuqori
              </button>
              <button
                onClick={() => onCameraPreset('closeup')}
                className="px-2 py-1 text-[11px] bg-[#1a202c] text-slate-300 rounded whitespace-nowrap"
              >
                Plata
              </button>
              <button
                onClick={() => onCameraPreset('side')}
                className="px-2 py-1 text-[11px] bg-[#1a202c] text-slate-300 rounded whitespace-nowrap"
              >
                Yon
              </button>
              <button
                onClick={() => onCameraPreset('back')}
                className="px-2 py-1 text-[11px] bg-[#1a202c] text-slate-300 rounded whitespace-nowrap"
              >
                Orqa
              </button>
              <button
                onClick={() => onCameraPreset('overview')}
                className="flex items-center gap-1 px-2 py-1 text-[11px] bg-[#1a202c] text-slate-300 rounded whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" /> Stol
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto workshop-scroll pb-0.5">
              {TOOL_LIST.map((tool) => {
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    onClick={() => onSelectTool(tool.id)}
                    title={`${tool.name} (${tool.key}) — ${tool.desc}`}
                    className={`flex flex-col items-center justify-center gap-1 px-2.5 py-2 min-w-[70px] min-h-[54px] rounded-md border transition-colors shrink-0 ${
                      active
                        ? 'bg-amber-500 border-amber-400 text-[#10141a] font-semibold'
                        : 'bg-[#181e28] hover:bg-[#222b3a] border-slate-700/70 text-slate-200'
                    }`}
                  >
                    {TOOL_ICONS[tool.id]}
                    <span className="text-[11px] leading-none whitespace-nowrap">{tool.short}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
