import { Crosshair, X } from 'lucide-react';
import { EquipmentInfo, EquipmentStatus } from '../types/factory';

interface EquipmentInfoCardProps {
  info: EquipmentInfo | null;
  onFocus: () => void;
  onClose: () => void;
}

const STATUS_STYLE: Record<EquipmentStatus, string> = {
  [EquipmentStatus.RUNNING]: 'text-emerald-700',
  [EquipmentStatus.IDLE]: 'text-amber-700',
  [EquipmentStatus.WARNING]: 'text-amber-700',
  [EquipmentStatus.FAULT]: 'text-red-700',
  [EquipmentStatus.OFFLINE]: 'text-slate-500',
};

export function EquipmentInfoCard({ info, onFocus, onClose }: EquipmentInfoCardProps) {
  if (!info) return null;

  return (
    <aside
      aria-label="Selected Equipment Details"
      className="fixed left-3 bottom-[84px] z-20 w-[min(280px,90vw)] rounded-lg border border-slate-300 bg-white/95 p-3.5 shadow-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
            <span className="font-mono-num font-semibold text-slate-700">{info.code}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${STATUS_STYLE[info.status]}`}>{info.status}</span>
          </div>
          <h3 className="font-display mt-0.5 truncate text-sm font-bold text-slate-900">
            {info.title}
          </h3>
          <p className="truncate text-[11px] text-slate-500">{info.location}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close equipment panel"
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2.5 divide-y divide-slate-100 border-t border-slate-200 pt-1">
        {info.metrics.map((m) => (
          <div key={m.label} className="flex items-center justify-between py-1.5 text-xs">
            <span className="text-slate-600">{m.label}</span>
            <span className="font-mono-num font-semibold text-slate-900">{m.value}</span>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onFocus}
        className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
      >
        <Crosshair className="h-3.5 w-3.5" />
        <span>Focus Camera</span>
      </button>
    </aside>
  );
}
