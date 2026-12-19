import { X } from 'lucide-react';
import { SimulationSnapshot } from '../types/factory';

interface DashboardDrawerProps {
  open: boolean;
  snapshot: SimulationSnapshot;
  onClose: () => void;
}

function MetricRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between py-1 text-xs">
      <span className="text-slate-600">{label}</span>
      <span className="font-mono-num font-semibold text-slate-900">{value}</span>
    </div>
  );
}

function BarMetric({ label, ratio, barClass }: { label: string; ratio: number; barClass: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600">{label}</span>
        <span className="font-mono-num font-semibold text-slate-900">{pct}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function DashboardDrawer({ open, snapshot, onClose }: DashboardDrawerProps) {
  if (!open) return null;

  const { production, machines, oee, lastInspectionResult } = snapshot;

  return (
    <aside
      aria-label="Factory Monitoring Dashboard"
      className="fixed right-3 top-[92px] z-20 flex max-h-[calc(100vh-170px)] w-[min(300px,92vw)] flex-col overflow-hidden rounded-lg border border-slate-300 bg-white/95 shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <h2 className="font-display text-sm font-bold tracking-tight text-slate-900">
          Factory Monitoring
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dashboard"
          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 panel-scroll">
        {/* Performance / OEE */}
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              OEE Performance
            </h3>
            <span className="font-mono-num text-xl font-bold text-slate-900">
              {Math.round(oee.oee * 100)}%
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            Availability × Performance × Quality
          </p>
          <div className="space-y-2 pt-0.5">
            <BarMetric label="Availability" ratio={oee.availability} barClass="bg-sky-600" />
            <BarMetric label="Performance" ratio={oee.performance} barClass="bg-indigo-600" />
            <BarMetric label="Quality" ratio={oee.quality} barClass="bg-emerald-600" />
          </div>
        </section>

        <hr className="border-slate-200" />

        {/* Production Monitoring */}
        <section className="space-y-0.5">
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Production
          </h3>
          <MetricRow label="Vehicles Produced" value={`${production.totalProduced} / ${production.target}`} />
          <MetricRow label="In Production" value={production.inProduction} />
          <MetricRow label="Output Rate" value={`${production.ratePerHour} veh/hr`} />
          <MetricRow label="Cycle Time" value={`${production.cycleTimeSeconds.toFixed(1)} s`} />
          <MetricRow label="First-Pass Quality" value={production.passedCount} />
          <MetricRow label="Reworked Units" value={production.reworkedCount} />
        </section>

        <hr className="border-slate-200" />

        {/* Machine Monitoring */}
        <section className="space-y-0.5">
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Equipment
          </h3>
          <MetricRow label="Operating Machines" value={`${machines.operatingMachines} / ${machines.totalMachines}`} />
          <MetricRow label="Active Robots" value={`${machines.activeRobots} / ${machines.totalRobots}`} />
          <MetricRow label="Active AGVs" value={`${machines.activeAgvs} / ${machines.totalAgvs}`} />
          <MetricRow label="Idle Machines" value={machines.idleMachines} />
          <MetricRow label="Faults" value={machines.faultCount} />
        </section>

        {lastInspectionResult && (
          <>
            <hr className="border-slate-200" />
            <section className="flex items-center justify-between text-xs">
              <span className="text-slate-600">Latest QC · {lastInspectionResult.vehicleId}</span>
              <span
                className={`font-mono-num font-semibold ${
                  lastInspectionResult.result === 'PASS'
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {lastInspectionResult.result}
              </span>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
