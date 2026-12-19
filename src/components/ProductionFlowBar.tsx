import { ZONES } from '../factory/FactoryLayout';
import { ZoneActivity, ZoneId } from '../types/factory';

interface ProductionFlowBarProps {
  zones: ZoneActivity[];
  onFocusZone: (zoneId: ZoneId) => void;
}

export function ProductionFlowBar({ zones, onFocusZone }: ProductionFlowBarProps) {
  return (
    <nav
      aria-label="Production Zones"
      className="relative z-10 flex w-full items-center gap-1 overflow-x-auto border-b border-slate-300/70 bg-white/88 px-3 py-1.5 panel-scroll"
    >
      <div className="flex items-center gap-1 mx-auto min-w-max">
        {ZONES.map((z, idx) => {
          const activity = zones.find((a) => a.zoneId === z.id);
          const count = activity?.vehicleCount ?? 0;
          const active = Boolean(activity?.active);
          return (
            <div key={z.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onFocusZone(z.id)}
                title={`Focus camera on ${z.fullName}`}
                className={`group flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  active
                    ? 'bg-slate-900/90 text-white hover:bg-slate-800'
                    : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                <span className="font-mono-num text-[10px] opacity-70">0{z.id}</span>
                <span>{z.shortName}</span>
                <span
                  className={`font-mono-num text-[10px] ${
                    active ? 'text-sky-300' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
              {idx < ZONES.length - 1 && (
                <span aria-hidden="true" className="text-[10px] text-slate-400 select-none">
                  ›
                </span>
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
