export enum ProductionState {
  RAW_MATERIAL = 'RAW_MATERIAL',
  BODY_ASSEMBLY = 'BODY_ASSEMBLY',
  WELDING = 'WELDING',
  PAINTING = 'PAINTING',
  COMPONENT_ASSEMBLY = 'COMPONENT_ASSEMBLY',
  QUALITY_INSPECTION = 'QUALITY_INSPECTION',
  REWORK = 'REWORK',
  FINISHED_PRODUCT = 'FINISHED_PRODUCT',
  DISPATCHED = 'DISPATCHED',
}

export enum EquipmentStatus {
  RUNNING = 'RUNNING',
  IDLE = 'IDLE',
  WARNING = 'WARNING',
  FAULT = 'FAULT',
  OFFLINE = 'OFFLINE',
}

export enum SimulationMode {
  READY = 'READY',
  RUNNING = 'RUNNING',
  PAUSED = 'PAUSED',
}

export enum CameraPreset {
  ISOMETRIC = 'ISOMETRIC',
  FULL = 'FULL',
  TOP = 'TOP',
  PERSPECTIVE = 'PERSPECTIVE',
}

export type PaintColorKey = 'white' | 'red' | 'blue' | 'silver';

export interface PaintColorSpec {
  key: PaintColorKey;
  label: string;
  hex: number;
  css: string;
}

export const PAINT_COLORS: Record<PaintColorKey, PaintColorSpec> = {
  white: { key: 'white', label: 'Pearl White', hex: 0xf1f5f9, css: '#f1f5f9' },
  red: { key: 'red', label: 'Crimson Red', hex: 0xd62828, css: '#d62828' },
  blue: { key: 'blue', label: 'Cobalt Blue', hex: 0x1d4ed8, css: '#1d4ed8' },
  silver: { key: 'silver', label: 'Metallic Silver', hex: 0x94a3b8, css: '#94a3b8' },
};

export type ZoneId = 1 | 2 | 3 | 4 | 5 | 6;

export interface ZoneMeta {
  id: ZoneId;
  shortName: string;
  fullName: string;
  state: ProductionState;
  center: [number, number, number];
  focusOffset: [number, number, number];
  accentHex: string;
}

export interface EquipmentInfo {
  id: string;
  code: string;
  title: string;
  equipmentType: string;
  location: string;
  zoneId: ZoneId;
  status: EquipmentStatus;
  focusPoint: [number, number, number];
  metrics: Array<{ label: string; value: string }>;
}

export interface ZoneActivity {
  zoneId: ZoneId;
  vehicleCount: number;
  active: boolean;
}

export interface ProductionMetrics {
  totalProduced: number;
  inProduction: number;
  target: number;
  ratePerHour: number;
  cycleTimeSeconds: number;
  passedCount: number;
  reworkedCount: number;
  rejectedCount: number;
}

export interface MachineMetrics {
  totalMachines: number;
  operatingMachines: number;
  activeRobots: number;
  totalRobots: number;
  activeAgvs: number;
  totalAgvs: number;
  idleMachines: number;
  faultCount: number;
}

export interface OEEMetrics {
  availability: number; // 0-1
  performance: number; // 0-1
  quality: number; // 0-1
  oee: number; // 0-1
}

export interface SimulationSnapshot {
  mode: SimulationMode;
  speed: number;
  elapsedSimSeconds: number;
  production: ProductionMetrics;
  machines: MachineMetrics;
  oee: OEEMetrics;
  zones: ZoneActivity[];
  selectedEquipment: EquipmentInfo | null;
  lastInspectionResult: {
    vehicleId: string;
    result: 'PASS' | 'REWORK';
    timestamp: number;
  } | null;
}
