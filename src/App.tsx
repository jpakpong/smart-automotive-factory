import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { DashboardDrawer } from './components/DashboardDrawer';
import { EquipmentInfoCard } from './components/EquipmentInfoCard';
import { ProductionFlowBar } from './components/ProductionFlowBar';
import { TopBar } from './components/TopBar';
import { FactoryScene } from './core/FactoryScene';
import { CameraPreset, SimulationMode, SimulationSnapshot, ZoneId } from './types/factory';

const INITIAL_SNAPSHOT: SimulationSnapshot = {
  mode: SimulationMode.RUNNING,
  speed: 1,
  elapsedSimSeconds: 0,
  production: {
    totalProduced: 0,
    inProduction: 7,
    target: 50,
    ratePerHour: 0,
    cycleTimeSeconds: 4.9,
    passedCount: 0,
    reworkedCount: 0,
    rejectedCount: 0,
  },
  machines: {
    totalMachines: 22,
    operatingMachines: 0,
    activeRobots: 0,
    totalRobots: 12,
    activeAgvs: 0,
    totalAgvs: 4,
    idleMachines: 22,
    faultCount: 0,
  },
  oee: {
    availability: 1,
    performance: 0.94,
    quality: 1,
    oee: 0.94,
  },
  zones: [
    { zoneId: 1, vehicleCount: 1, active: true },
    { zoneId: 2, vehicleCount: 1, active: true },
    { zoneId: 3, vehicleCount: 2, active: true },
    { zoneId: 4, vehicleCount: 1, active: true },
    { zoneId: 5, vehicleCount: 1, active: true },
    { zoneId: 6, vehicleCount: 2, active: true },
  ],
  selectedEquipment: null,
  lastInspectionResult: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<FactoryScene | null>(null);

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(INITIAL_SNAPSHOT);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Mount Three.js scene exactly once in an isolated ref container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const factory = new FactoryScene(
      el,
      (snap) => setSnapshot(snap),
      (lost) => setContextLost(lost),
    );
    sceneRef.current = factory;

    return () => {
      factory.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Keyboard shortcut 'H' to hide/show bottom controls dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        sceneRef.current?.clearSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Keep fullscreen toggle synced with browser state (e.g. exiting via Esc)
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    onFullscreenChange();
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen?.();
      } else {
        await document.documentElement.requestFullscreen?.();
      }
    } catch {
      // Fullscreen may be unavailable or restricted in embedded environments
    }
  }, []);

  const handleFocusZone = useCallback((zoneId: ZoneId) => {
    sceneRef.current?.focusZone(zoneId);
  }, []);

  const handlePreset = useCallback((preset: CameraPreset) => {
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#dde3ea] flex flex-col">
      {/* Compact top navigation bar */}
      <TopBar
        snapshot={snapshot}
        dashboardOpen={dashboardOpen}
        onToggleDashboard={() => setDashboardOpen((prev) => !prev)}
      />

      {/* Interactive 6-zone production flow strip */}
      <ProductionFlowBar zones={snapshot.zones} onFocusZone={handleFocusZone} />

      {/* Full-bleed unobstructed 3D WebGL viewport */}
      <main className="relative flex-1 w-full min-h-0 overflow-hidden">
        <div ref={mountRef} className="h-full w-full touch-none" />

        {contextLost && (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/75 text-white p-6">
            <div className="max-w-sm rounded-lg bg-slate-800 p-5 text-center shadow-xl border border-slate-700">
              <h2 className="font-display text-lg font-bold">Graphics Context Restoring</h2>
              <p className="mt-1 text-xs text-slate-300">
                The 3D factory viewport temporarily lost WebGL access. Please wait or reload the page.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Collapsible Monitoring Dashboard Drawer */}
      <DashboardDrawer
        open={dashboardOpen}
        snapshot={snapshot}
        onClose={() => setDashboardOpen(false)}
      />

      {/* Selected Equipment Inspection Card */}
      <EquipmentInfoCard
        info={snapshot.selectedEquipment}
        onFocus={() => sceneRef.current?.focusSelected()}
        onClose={() => sceneRef.current?.clearSelection()}
      />

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        mode={snapshot.mode}
        speed={snapshot.speed}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        onStart={() => sceneRef.current?.start()}
        onPause={() => sceneRef.current?.pause()}
        onResume={() => sceneRef.current?.resume()}
        onRestart={() => sceneRef.current?.restart()}
        onSpeedChange={(s) => sceneRef.current?.setSpeed(s)}
        onCameraPreset={handlePreset}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
      />
    </div>
  );
}
