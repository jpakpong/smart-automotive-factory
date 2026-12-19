import { BarChart3, X } from 'lucide-react';
import { SimulationMode, SimulationSnapshot } from '../types/factory';

interface TopBarProps {
  snapshot: SimulationSnapshot;
  dashboardOpen: boolean;
  onToggleDashboard: () => void;
}

function formatSimTime(totalSeconds: number): string {
  const s = Math.floor(totalSeconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TopBar({ snapshot, dashboardOpen, onToggleDashboard }: TopBarProps) {
  const isRunning = snapshot.mode === SimulationMode.RUNNING;
  const oeePct = Math.round(snapshot.oee.oee * 100);

  return (
    <header className="relative z-20 flex h-12 w-full items-center justify-between gap-4 border-b border-slate-300/90 bg-white/95 px-4 shadow-xs">
      {/* Zone 1: Single-line brand title */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap sm:text-lg">
          Smart Automotive Factory
        </span>
      </div>

      {/* Zone 2: Quiet unboxed live metrics separated by typographic middots */}
      <div className="hidden md:flex items-center gap-3 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
        <span
          className={`font-semibold ${
            isRunning ? 'text-emerald-700' : 'text-amber-700'
          }`}
        >
          {isRunning ? 'Running' : 'Paused'}
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          Produced{' '}
          <strong className="font-mono-num text-slate-900">
            {snapshot.production.totalProduced}
          </strong>
          <span className="text-slate-400">/{snapshot.production.target}</span>
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          OEE{' '}
          <strong className="font-mono-num text-slate-900">{oeePct}%</strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="font-mono-num text-slate-700">
          {formatSimTime(snapshot.elapsedSimSeconds)}
        </span>
      </div>

      {/* Zone 3: Single primary dashboard toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleDashboard}
          aria-expanded={dashboardOpen}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${
            dashboardOpen
              ? 'bg-slate-900 text-white hover:bg-slate-800'
              : 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300/80'
          }`}
        >
          {dashboardOpen ? (
            <>
              <X className="h-3.5 w-3.5" />
              <span>Close Metrics</span>
            </>
          ) : (
            <>
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
