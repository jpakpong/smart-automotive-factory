import * as THREE from 'three';
import { ProductionState, ZoneId, ZoneMeta } from '../types/factory';

export const FLOOR_WIDTH = 54;
export const FLOOR_DEPTH = 34;
export const CONVEYOR_Y = 0.65;
export const LANE_TOP_Z = -8.5;
export const LANE_BOTTOM_Z = 8.5;
export const BELT_WIDTH = 2.4;

export const ZONES: ZoneMeta[] = [
  {
    id: 1,
    shortName: 'Raw Material',
    fullName: 'Zone 1: Raw Material Handling',
    state: ProductionState.RAW_MATERIAL,
    center: [-16.5, 1.5, LANE_TOP_Z],
    focusOffset: [-8, 11, 14],
    accentHex: '#d97706',
  },
  {
    id: 2,
    shortName: 'Body Assembly',
    fullName: 'Zone 2: Body Assembly & Welding',
    state: ProductionState.WELDING,
    center: [-3.0, 1.5, LANE_TOP_Z],
    focusOffset: [-5, 10, 14],
    accentHex: '#ea580c',
  },
  {
    id: 3,
    shortName: 'Painting',
    fullName: 'Zone 3: Paint Booth & Curing',
    state: ProductionState.PAINTING,
    center: [11.0, 1.8, LANE_TOP_Z],
    focusOffset: [-3, 11, 15],
    accentHex: '#0284c7',
  },
  {
    id: 4,
    shortName: 'Components',
    fullName: 'Zone 4: EV Component Assembly',
    state: ProductionState.COMPONENT_ASSEMBLY,
    center: [11.0, 1.5, LANE_BOTTOM_Z],
    focusOffset: [7, 10, 14],
    accentHex: '#4f46e5',
  },
  {
    id: 5,
    shortName: 'Quality',
    fullName: 'Zone 5: Quality Inspection',
    state: ProductionState.QUALITY_INSPECTION,
    center: [-2.0, 1.8, LANE_BOTTOM_Z],
    focusOffset: [-4, 10, 15],
    accentHex: '#059669',
  },
  {
    id: 6,
    shortName: 'Dispatch',
    fullName: 'Zone 6: Finished Vehicle Handling',
    state: ProductionState.FINISHED_PRODUCT,
    center: [-17.5, 1.2, LANE_BOTTOM_Z],
    focusOffset: [-9, 11, 14],
    accentHex: '#0f766e',
  },
];

export const ZONE_BY_ID: Record<ZoneId, ZoneMeta> = ZONES.reduce(
  (acc, z) => {
    acc[z.id] = z;
    return acc;
  },
  {} as Record<ZoneId, ZoneMeta>,
);

/**
 * Exact U-shaped production line path:
 * Starts at Zone 1 Raw Material input (-21.0, -8.5), runs straight right to +16.5,
 * makes a smooth semicircular turn around X=+16.5..24.0 down to Z=+8.5,
 * then runs straight left from +16.5 to -13.0 (Zone 6 Exit Ramp).
 */
export const CURVE_RADIUS = 8.5; // matches |LANE_TOP_Z| === |LANE_BOTTOM_Z|
export const LANE_START_X = -21.0;
export const LANE_TURN_X = 16.5;
export const LANE_END_X = -13.0;

export interface LineSample {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  yaw: number; // angle around Y where local +X faces forward along travel direction
}

const TOP_LENGTH = LANE_TURN_X - LANE_START_X; // 37.5
const ARC_LENGTH = Math.PI * CURVE_RADIUS; // ~26.7035
const BOTTOM_LENGTH = LANE_TURN_X - LANE_END_X; // 29.5
export const TOTAL_MAIN_LINE_LENGTH = TOP_LENGTH + ARC_LENGTH + BOTTOM_LENGTH;

export function sampleMainConveyor(distance: number, outPos: THREE.Vector3, outTan: THREE.Vector3): number {
  const d = THREE.MathUtils.clamp(distance, 0, TOTAL_MAIN_LINE_LENGTH);

  if (d <= TOP_LENGTH) {
    outPos.set(LANE_START_X + d, CONVEYOR_Y, LANE_TOP_Z);
    outTan.set(1, 0, 0);
    return 0;
  }

  if (d <= TOP_LENGTH + ARC_LENGTH) {
    const arcDist = d - TOP_LENGTH;
    const angle = -Math.PI / 2 + (arcDist / ARC_LENGTH) * Math.PI;
    outPos.set(
      LANE_TURN_X + Math.cos(angle) * CURVE_RADIUS,
      CONVEYOR_Y,
      Math.sin(angle) * CURVE_RADIUS,
    );
    outTan.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
    return -Math.atan2(outTan.z, outTan.x);
  }

  const botDist = d - TOP_LENGTH - ARC_LENGTH;
  outPos.set(LANE_TURN_X - botDist, CONVEYOR_Y, LANE_BOTTOM_Z);
  outTan.set(-1, 0, 0);
  return Math.PI;
}

/**
 * Determine which normalized production stage a vehicle belongs to given
 * its exact distance along the main conveyor line.
 */
export function getStateAtDistance(d: number, isReworkActive: boolean): { state: ProductionState; zoneId: ZoneId } {
  if (isReworkActive) {
    return { state: ProductionState.REWORK, zoneId: 5 };
  }

  // Top lane: X = -21.0 + d
  const xTop = LANE_START_X + d;
  if (d <= TOP_LENGTH) {
    if (xTop < -10.5) return { state: ProductionState.RAW_MATERIAL, zoneId: 1 };
    if (xTop < -4.5) return { state: ProductionState.BODY_ASSEMBLY, zoneId: 2 };
    if (xTop < 3.5) return { state: ProductionState.WELDING, zoneId: 2 };
    return { state: ProductionState.PAINTING, zoneId: 3 };
  }

  // Right curve: cooling & transfer from Zone 3 to Zone 4
  if (d <= TOP_LENGTH + ARC_LENGTH) {
    return d < TOP_LENGTH + ARC_LENGTH * 0.55
      ? { state: ProductionState.PAINTING, zoneId: 3 }
      : { state: ProductionState.COMPONENT_ASSEMBLY, zoneId: 4 };
  }

  // Bottom lane: X = 16.5 - (d - TOP_LENGTH - ARC_LENGTH)
  const xBot = LANE_TURN_X - (d - TOP_LENGTH - ARC_LENGTH);
  if (xBot > 3.5) return { state: ProductionState.COMPONENT_ASSEMBLY, zoneId: 4 };
  if (xBot > -9.2) return { state: ProductionState.QUALITY_INSPECTION, zoneId: 5 };
  return { state: ProductionState.FINISHED_PRODUCT, zoneId: 6 };
}

/** Distance markers for exact synchronized station triggers */
export const STATION_DIST = {
  stampPress: -17.5 - LANE_START_X, // 3.5
  loadingRobot: -12.5 - LANE_START_X, // 8.5
  weldTurntable: -3.0 - LANE_START_X, // 18.0
  paintCenter: 9.0 - LANE_START_X, // 30.0
  cureTunnel: 14.5 - LANE_START_X, // 35.5
  batteryLift: TOP_LENGTH + ARC_LENGTH + (LANE_TURN_X - 13.5),
  wheelDoorStation: TOP_LENGTH + ARC_LENGTH + (LANE_TURN_X - 9.2),
  interiorStation: TOP_LENGTH + ARC_LENGTH + (LANE_TURN_X - 5.2),
  scanTunnel: TOP_LENGTH + ARC_LENGTH + (LANE_TURN_X - -1.2),
  diverter: TOP_LENGTH + ARC_LENGTH + (LANE_TURN_X - -7.2),
  exitEnd: TOTAL_MAIN_LINE_LENGTH,
};

/** Build a Three.js Curve path matching the exact main conveyor geometry */
export function buildMainLineCurvePoints(curveSegments = 32): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  pts.push(new THREE.Vector3(LANE_START_X, CONVEYOR_Y, LANE_TOP_Z));
  pts.push(new THREE.Vector3(LANE_TURN_X, CONVEYOR_Y, LANE_TOP_Z));
  for (let i = 1; i <= curveSegments; i++) {
    const a = -Math.PI / 2 + (i / curveSegments) * Math.PI;
    pts.push(
      new THREE.Vector3(
        LANE_TURN_X + Math.cos(a) * CURVE_RADIUS,
        CONVEYOR_Y,
        Math.sin(a) * CURVE_RADIUS,
      ),
    );
  }
  pts.push(new THREE.Vector3(LANE_END_X, CONVEYOR_Y, LANE_BOTTOM_Z));
  return pts;
}

/** Finished EV storage bay slots (Zone 6 left side) */
export const FINISHED_PARKING_SLOTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -16.2, z: 12.2, yaw: Math.PI / 2 },
  { x: -19.0, z: 12.2, yaw: Math.PI / 2 },
  { x: -21.8, z: 12.2, yaw: Math.PI / 2 },
  { x: -16.2, z: 5.0, yaw: -Math.PI / 2 },
  { x: -19.0, z: 5.0, yaw: -Math.PI / 2 },
  { x: -21.8, z: 5.0, yaw: -Math.PI / 2 },
];

/** Rework bay position just north of the Zone 5 diverter */
export const REWORK_BAY_POS = new THREE.Vector3(-7.2, CONVEYOR_Y, 3.0);

/** AGV Loops (carefully routed inside clear aisles with zero collisions) */
export interface AgvRouteDef {
  id: string;
  code: string;
  task: string;
  destination: string;
  cargo: 'steel' | 'battery' | 'wheels' | 'parts';
  accentColor: number;
  waypoints: Array<{ x: number; z: number; wait?: number }>;
  pickupIndex: number;
  dropoffIndex: number;
  speed: number;
}

export const AGV_ROUTES: AgvRouteDef[] = [
  {
    id: 'agv-01',
    code: 'AGV #01',
    task: 'Transporting Steel Blanks',
    destination: 'Zone 1 Press Feeder',
    cargo: 'steel',
    accentColor: 0xd97706,
    pickupIndex: 0,
    dropoffIndex: 1,
    speed: 3.1,
    waypoints: [
      { x: -21.5, z: -3.8, wait: 2.2 },
      { x: -13.5, z: -3.8, wait: 1.8 },
      { x: -13.5, z: -1.4 },
      { x: -21.5, z: -1.4 },
    ],
  },
  {
    id: 'agv-02',
    code: 'AGV #02',
    task: 'Transporting EV Battery Pack',
    destination: 'Zone 4 Marriage Station',
    cargo: 'battery',
    accentColor: 0x0284c7,
    pickupIndex: 0,
    dropoffIndex: 3,
    speed: 3.4,
    waypoints: [
      { x: 10.8, z: -2.4, wait: 1.8 },
      { x: 19.2, z: -2.4, wait: 0.2 },
      { x: 19.2, z: 3.4, wait: 0.2 },
      { x: 10.8, z: 3.4, wait: 2.4 },
    ],
  },
  {
    id: 'agv-03',
    code: 'AGV #03',
    task: 'Transporting Wheels',
    destination: 'Zone 4 Wheel Station',
    cargo: 'wheels',
    accentColor: 0x4f46e5,
    pickupIndex: 0,
    dropoffIndex: 2,
    speed: 2.9,
    waypoints: [
      { x: 1.2, z: -3.6, wait: 1.6 },
      { x: 8.2, z: -3.6, wait: 0.2 },
      { x: 8.2, z: 3.4, wait: 2.1 },
      { x: 1.2, z: 3.4 },
    ],
  },
  {
    id: 'agv-04',
    code: 'AGV #04',
    task: 'Inspection Tooling & Rework',
    destination: 'Zone 5 Rework Bay',
    cargo: 'parts',
    accentColor: 0x059669,
    pickupIndex: 0,
    dropoffIndex: 2,
    speed: 2.6,
    waypoints: [
      { x: -11.5, z: -3.4, wait: 1.6 },
      { x: -1.4, z: -3.4, wait: 0.2 },
      { x: -1.4, z: 0.4, wait: 2.2 },
      { x: -11.5, z: 0.4 },
    ],
  },
];
