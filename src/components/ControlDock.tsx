import {
  Camera,
  ChevronDown,
  ChevronUp,
  Expand,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Shrink,
} from 'lucide-react';
import { CameraPreset, SimulationMode } from '../types/factory';

interface ControlDockProps {
  mode: SimulationMode;
  speed: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onSpeedChange: (speed: number) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

const SPEEDS = [0.5, 1, 2];

export function ControlDock({
  mode,
  speed,
  collapsed,
  onToggleCollapse,
  onStart,
  onPause,
  onResume,
  onRestart,
  onSpeedChange,
  onCameraPreset,
  isFullscreen,
  onToggleFullscreen,
}: ControlDockProps) {
  const isRunning = mode === SimulationMode.RUNNING;
  const isPaused = mode === SimulationMode.PAUSED;

  return (
    <div
      className={`fixed bottom-4 left-1/2 z-20 -translate-x-1/2 max-w-[95vw] transition-transform duration-200 ease-out ${
        collapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
      }`}
    >
      {/* Collapse / Expand tab attached cleanly to top edge */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="inline-flex items-center gap-1 rounded-t-md border border-b-0 border-slate-300 bg-white/95 px-3 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Main horizontal control bar — solid translucent backing (no backdrop-blur over WebGL) */}
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white/95 px-3 py-2 shadow-lg sm:flex-nowrap sm:gap-3">
        {/* Simulation transport controls */}
        <div className="flex items-center gap-1.5">
          {!isRunning && !isPaused && (
            <button
              type="button"
              onClick={onStart}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Start</span>
            </button>
          )}
          {isRunning && (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <Pause className="h-3.5 w-3.5 fill-current" />
              <span>Pause</span>
            </button>
          )}
          {isPaused && (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Resume</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            title="Restart simulation"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Restart</span>
          </button>
        </div>

        <div aria-hidden="true" className="hidden h-5 w-px bg-slate-200 sm:block" />

        {/* Simulation speed selector */}
        <div className="flex items-center gap-0.5 rounded-md bg-slate-100 p-0.5 border border-slate-200">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSpeedChange(s)}
              className={`font-mono-num min-h-[30px] rounded px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                speed === s
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>

        <div aria-hidden="true" className="hidden h-5 w-px bg-slate-200 sm:block" />

        {/* Camera views */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onCameraPreset(CameraPreset.ISOMETRIC)}
            title="Reset isometric camera"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => onCameraPreset(CameraPreset.FULL)}
            title="Fit entire factory"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fit All</span>
          </button>
          <button
            type="button"
            onClick={() => onCameraPreset(CameraPreset.TOP)}
            title="Top-down view"
            className="min-h-[34px] rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            Top
          </button>
          <button
            type="button"
            onClick={() => onCameraPreset(CameraPreset.PERSPECTIVE)}
            title="Perspective eye-level angle"
            className="min-h-[34px] rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            3D
          </button>
        </div>

        <div aria-hidden="true" className="hidden h-5 w-px bg-slate-200 sm:block" />

        {/* Display fullscreen toggle */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          aria-pressed={isFullscreen}
          className={`inline-flex min-h-[34px] items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
            isFullscreen
              ? 'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-200'
          }`}
        >
          {isFullscreen ? (
            <>
              <Shrink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exit Full</span>
            </>
          ) : (
            <>
              <Expand className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Fullscreen</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
