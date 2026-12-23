import React from 'react';
import {
  Play,
  Briefcase,
  Wrench,
  Smartphone,
  History,
  Settings,
  MonitorCog,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import type { ActiveModal } from '../game/types';

interface TitleScreenProps {
  cash: number;
  jobsCompleted: number;
  reputation: number;
  onStartRepair: () => void;
  onStartFreeMode: () => void;
  onOpenModal: (modal: ActiveModal) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  cash,
  jobsCompleted,
  reputation,
  onStartRepair,
  onStartFreeMode,
  onOpenModal,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(12,16,22,0.88) 0%, rgba(12,16,22,0.52) 42%, rgba(12,16,22,0.08) 100%)',
        }}
      />

      {/* Yuqori qator qisqa holat */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs font-mono tracking-wider text-slate-300 tabular-nums">
          <span>PUL ${cash}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>OBRO‘ {reputation}%</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{jobsCompleted} TA’MIR</span>
        </div>
      </div>

      {/* Asosiy sarlavha va menyu */}
      <div className="relative z-10 my-auto max-w-md pointer-events-auto">
        <div className="mb-6">
          <svg
            viewBox="0 0 380 88"
            className="w-full max-w-[360px] h-auto"
            role="img"
            aria-label="Real Telefon Ta'mirlash Simulyatori 3D"
          >
            <g transform="translate(0, 6)">
              <rect
                x="1"
                y="1"
                width="44"
                height="72"
                rx="9"
                fill="#141a23"
                stroke="#f59e0b"
                strokeWidth="2"
              />
              <rect x="16" y="6" width="14" height="3" rx="1.5" fill="#f59e0b" />
              <path
                d="M12 24 L26 36 L19 44 L34 58"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="23" cy="64" r="3" fill="#f59e0b" />
            </g>
            <text
              x="60"
              y="34"
              fill="#f8fafc"
              fontFamily="Outfit, sans-serif"
              fontSize="24"
              fontWeight="700"
              letterSpacing="0.02em"
            >
              TELEFON TA’MIRLASH
            </text>
            <text
              x="60"
              y="60"
              fill="#f59e0b"
              fontFamily="Outfit, sans-serif"
              fontSize="20"
              fontWeight="600"
              letterSpacing="0.06em"
            >
              SIMULYATOR 3D
            </text>
            <line x1="60" y1="71" x2="362" y2="71" stroke="rgba(148,163,184,0.3)" strokeWidth="1" />
          </svg>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed max-w-sm">
            Haqiqiy 3D ustaxona: mijozlar o‘zbekcha gapirib telefon olib kelishadi, siz mikrofon bilan suhbatlashasiz, barcha iPhone va Samsung modellarini ta’mirlaysiz.
          </p>
        </div>

        {/* Asosiy tugmalar */}
        <div className="flex flex-wrap gap-2.5 mb-4">
          <button
            onClick={onStartRepair}
            className="flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] bg-amber-500 hover:bg-amber-400 text-[#11151b] font-semibold text-sm rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Ta’mirlashni boshlash
          </button>
          <button
            onClick={onStartFreeMode}
            className="flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] bg-[#18202c] hover:bg-[#222d3d] border border-slate-600/60 text-slate-100 font-medium text-sm rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4 text-sky-400" />
            Erkin rejim
          </button>
        </div>

        {/* Menyu bo'limlari */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <MenuBtn icon={<BookOpen className="w-4 h-4 text-amber-400" />} label="Qo‘llanma (Tutorial)" onClick={() => onOpenModal('tutorial')} />
          <MenuBtn icon={<Briefcase className="w-4 h-4" />} label="Karyera rejimi" onClick={() => onOpenModal('orders')} />
          <MenuBtn icon={<Wrench className="w-4 h-4" />} label="Ustaxona" onClick={() => onOpenModal('workshop')} />
          <MenuBtn icon={<Smartphone className="w-4 h-4" />} label="Telefonlar" onClick={() => onOpenModal('collection')} />
          <MenuBtn icon={<History className="w-4 h-4" />} label="Tarix" onClick={() => onOpenModal('history')} />
          <MenuBtn icon={<Settings className="w-4 h-4" />} label="Sozlamalar" onClick={() => onOpenModal('settings')} />
          <MenuBtn icon={<MonitorCog className="w-4 h-4" />} label="Grafika" onClick={() => onOpenModal('graphics')} />
        </div>
      </div>

      {/* Boshqaruv yordami */}
      <div className="relative z-10 text-xs font-mono text-slate-400">
        Sudrab aylantirish · Yaqinlashtirish · Asboblarni bosish · 1–0 Tezkor tugmalar · Enter Boshlash
      </div>
    </div>
  );
};

const MenuBtn: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({
  icon,
  label,
  onClick,
}) => (
  <button
    onClick={onClick}
    className="flex items-center gap-2 px-3 py-2.5 min-h-[42px] bg-[#141922]/90 hover:bg-[#1e2633] border border-slate-700/70 text-slate-200 text-xs font-medium rounded-md transition-colors whitespace-nowrap"
  >
    <span className="text-slate-400 shrink-0">{icon}</span>
    <span className="truncate">{label}</span>
  </button>
);
