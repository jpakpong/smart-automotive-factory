import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildConveyorSystem, ConveyorSegmentMeta } from '../factory/ConveyorSystem';
import { buildFactoryEnvironment } from '../factory/FactoryEnvironment';
import {
  AGV_ROUTES,
  CONVEYOR_Y,
  FINISHED_PARKING_SLOTS,
  getStateAtDistance,
  LANE_BOTTOM_Z,
  LANE_TOP_Z,
  REWORK_BAY_POS,
  sampleMainConveyor,
  STATION_DIST,
  TOTAL_MAIN_LINE_LENGTH,
  ZONE_BY_ID,
} from '../factory/FactoryLayout';
import { createFactoryMaterials, FactoryMaterials } from '../factory/materials';
import { buildProductionStations, StationHandle } from '../factory/ProductionStations';
import { AGVUnit } from '../logistics/AGV';
import { calculateOEE } from '../monitoring/OEECalculator';
import { RoboticArm } from '../robots/RoboticArm';
import { AssemblyRobot, PaintingRobot, WeldingRobot } from '../robots/SpecializedRobots';
import {
  CameraPreset,
  EquipmentInfo,
  EquipmentStatus,
  PAINT_COLORS,
  PaintColorKey,
  ProductionState,
  SimulationMode,
  SimulationSnapshot,
  ZoneActivity,
  ZoneId,
} from '../types/factory';
import { VehicleModel } from '../vehicles/Vehicle';
import { CameraController } from './CameraController';

const PAINT_CYCLE: PaintColorKey[] = ['red', 'white', 'blue', 'silver'];
const CONVEYOR_SPEED_MPS = 2.6; // visual conveyor speed in world meters/sec at 1x
const VEHICLE_SPACING = 12.8;   // evenly spaced vehicles across full ~93.7m loop
const PRODUCTION_TARGET = 50;
const IDEAL_CYCLE_SECONDS = VEHICLE_SPACING / CONVEYOR_SPEED_MPS; // ~4.9s per car at 1x
const REWORK_TRANSFER_SPEED = 3.8; // m/s linear transfer on rework spur
const REWORK_LANE_ENTRY_MARGIN_Z = 2.2; // distance north of main lane where exiting car enters clearance envelope
const REWORK_MERGE_CLEARANCE = 4.9; // min center-to-center spacing (car length 3.2m => >=1.7m bumper gap)

interface ActiveVehicle {
  model: VehicleModel;
  distance: number;
  paintBlend: number;
  state: ProductionState;
  zoneId: ZoneId;
  inspected: boolean;
  needsRework: boolean;
  reworkStage: 'none' | 'entering' | 'repairing' | 'waiting' | 'exiting' | 'done';
  reworkTimer: number;
}

interface ParkedVehicle {
  model: VehicleModel;
  slotIdx: number;
  dwellSeconds: number;
}

interface ClickableEntry {
  object: THREE.Object3D;
  kind: 'robot' | 'agv' | 'conveyor' | 'station';
  ref: RoboticArm | AGVUnit | ConveyorSegmentMeta | StationHandle;
}

export class FactoryScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cameraCtrl: CameraController;
  private readonly mats: FactoryMaterials;
  private readonly isSoftwareGl: boolean;
  private readonly onSnapshot: (snap: SimulationSnapshot) => void;
  private readonly onContextLost?: (lost: boolean) => void;

  private readonly envResult: ReturnType<typeof buildFactoryEnvironment>;
  private readonly conveyorResult: ReturnType<typeof buildConveyorSystem>;
  private readonly stationsResult: ReturnType<typeof buildProductionStations>;
  private readonly robots: RoboticArm[] = [];
  private readonly weldingRobots: WeldingRobot[] = [];
  private readonly paintingRobots: PaintingRobot[] = [];
  private readonly assemblyRobots: AssemblyRobot[] = [];
  private readonly agvs: AGVUnit[] = [];
  private readonly clickables: ClickableEntry[] = [];
  private readonly clickableMeshes: THREE.Object3D[] = [];

  private readonly vehiclesGroup = new THREE.Group();
  private activeVehicles: ActiveVehicle[] = [];
  private parkedVehicles: ParkedVehicle[] = [];
  private vehicleSeq = 1;
  private paintSeq = 0;

  // Simulation state
  private mode: SimulationMode = SimulationMode.RUNNING;
  private speedMultiplier = 1;
  private simTime = 0;
  private operatingSeconds = 0;
  private downtimeSeconds = 0;
  private producedCount = 0;
  private passedFirstTime = 0;
  private reworkedCount = 0;
  private rejectedCount = 0;
  private spawnTimer = 0;
  private lastInspectionResult: SimulationSnapshot['lastInspectionResult'] = null;
  private selectedEntry: ClickableEntry | null = null;

  // Selection highlight ring placed flush beneath selected equipment
  private readonly selectionRing: THREE.Mesh;
  private readonly selectionRingMat: THREE.MeshBasicMaterial;

  // Loop & raycasting helpers (zero GC in animation loop)
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly _pos = new THREE.Vector3();
  private readonly _tan = new THREE.Vector3();
  private frameId = 0;
  private lastFrameMs = 0;
  private lastSnapshotMs = 0;
  private disposed = false;

  // Event handlers
  private readonly resizeObserver: ResizeObserver;
  private pointerDownPos = { x: 0, y: 0 };
  private lastTapTime = 0;
  private handlePointerDown: (e: PointerEvent) => void;
  private handlePointerUp: (e: PointerEvent) => void;
  private handleDoubleClick: (e: MouseEvent) => void;
  private handleContextLostEv: (e: Event) => void;
  private handleContextRestoredEv: () => void;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: SimulationSnapshot) => void,
    onContextLost?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onContextLost = onContextLost;

    // Software WebGL probe (renderer string only)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene + horizon-matched muted industrial slate fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xb4bec9);
    this.scene.fog = new THREE.Fog(0xb4bec9, 86, 170);

    // Procedural studio environment reflections attenuated for grounded lighting
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.48;
    pmrem.dispose();

    // Balanced, subdued 3-point lighting rig (1 shadow caster for crisp shadows)
    const hemi = new THREE.HemisphereLight(0xbccbdc, 0x4b5563, 0.52);
    hemi.position.set(0, 45, 0);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffeed9, 1.28);
    key.position.set(28, 42, 26);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 10;
    key.shadow.camera.far = 115;
    key.shadow.camera.left = -36;
    key.shadow.camera.right = 36;
    key.shadow.camera.top = 28;
    key.shadow.camera.bottom = -28;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x9fb8d4, 0.36);
    rim.position.set(-30, 22, -26);
    this.scene.add(rim);

    // Camera controller
    this.cameraCtrl = new CameraController(this.renderer.domElement, width / height, this.isSoftwareGl);

    // Shared procedural PBR material library
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.mats = createFactoryMaterials(maxAniso, this.isSoftwareGl);

    // Build factory environment, conveyors, and stations
    this.envResult = buildFactoryEnvironment(this.mats, maxAniso);
    this.scene.add(this.envResult.group);

    this.conveyorResult = buildConveyorSystem(this.mats);
    this.scene.add(this.conveyorResult.group);
    for (const c of this.conveyorResult.clickTargets) {
      this.registerClickable(c.mesh, 'conveyor', c.meta);
    }

    this.stationsResult = buildProductionStations(this.mats);
    this.scene.add(this.stationsResult.group);
    for (const st of this.stationsResult.stations) {
      this.registerClickable(st.mesh, 'station', st);
    }

    // Build 12 articulated 6-axis industrial robotic arms
    this.buildRobots();

    // Build 4 autonomous AGVs
    AGV_ROUTES.forEach((route, idx) => {
      const agv = new AGVUnit(route, this.mats, idx * 0.27);
      this.agvs.push(agv);
      this.scene.add(agv.group);
      this.registerClickable(agv.clickProxy, 'agv', agv);
    });

    // Selection highlight ring
    const ringGeo = new THREE.RingGeometry(1.15, 1.38, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.selectionRingMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, this.selectionRingMat);
    this.selectionRing.position.y = 0.05;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    // Vehicles group
    this.scene.add(this.vehiclesGroup);
    this.seedInitialVehicles();

    // Pre-warm shaders once on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    // Wire interaction listeners
    this.handlePointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    this.handlePointerUp = (e) => {
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved > 8) return; // drag orbit/pan, not a click/tap
      const now = performance.now();
      const entry = this.pickAtClient(e.clientX, e.clientY);
      this.selectEntry(entry);
      // Double-tap support on touch devices
      if (entry && now - this.lastTapTime < 320 && e.pointerType === 'touch') {
        this.focusSelected();
      }
      this.lastTapTime = now;
    };
    this.handleDoubleClick = (e) => {
      const entry = this.pickAtClient(e.clientX, e.clientY);
      if (entry) {
        this.selectEntry(entry);
        this.focusSelected();
      } else {
        this.cameraCtrl.setPreset(CameraPreset.ISOMETRIC);
      }
    };
    this.handleContextLostEv = (e) => {
      e.preventDefault();
      this.onContextLost?.(true);
    };
    this.handleContextRestoredEv = () => {
      this.onContextLost?.(false);
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('dblclick', this.handleDoubleClick);
    dom.addEventListener('webglcontextlost', this.handleContextLostEv);
    dom.addEventListener('webglcontextrestored', this.handleContextRestoredEv);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Emit initial snapshot immediately
    this.emitSnapshot();

    // Start centralized animation loop
    this.lastFrameMs = performance.now();
    this.loop();
  }

  private registerClickable(
    object: THREE.Object3D,
    kind: ClickableEntry['kind'],
    ref: ClickableEntry['ref'],
  ): void {
    object.userData.clickableEntry = { object, kind, ref } as ClickableEntry;
    this.clickables.push(object.userData.clickableEntry);
    this.clickableMeshes.push(object);
  }

  private buildRobots(): void {
    // Zone 1: Material Handling Robots (vacuum sheet loader & transfer gripper)
    const mat1 = new AssemblyRobot(
      {
        id: 'robot-mat-01',
        code: 'ROBOT #01',
        title: 'Sheet Vacuum Loader',
        equipmentType: '6-Axis Material Handler',
        location: 'Zone 1: Raw Material Handling',
        zoneId: 1,
        position: [-14.2, 0, LANE_TOP_Z + 2.55],
        baseYaw: Math.PI / 2,
        bodyMaterial: this.mats.safetyYellow,
        toolType: 'vacuum',
      },
      this.mats,
      'material',
      0.0,
    );
    const mat2 = new AssemblyRobot(
      {
        id: 'robot-mat-02',
        code: 'ROBOT #02',
        title: 'Chassis Transfer Robot',
        equipmentType: '6-Axis Articulated Gripper',
        location: 'Zone 1: Raw Material Handling',
        zoneId: 1,
        position: [-11.8, 0, LANE_TOP_Z - 2.55],
        baseYaw: -Math.PI / 2,
        bodyMaterial: this.mats.safetyYellow,
        toolType: 'gripper',
      },
      this.mats,
      'material',
      1.6,
    );
    this.assemblyRobots.push(mat1, mat2);

    // Zone 2: Four synchronized industrial spot-welding robots
    const weldCoords: Array<[string, string, number, number, number, number]> = [
      ['robot-weld-01', 'WELD ARM #01', -5.1, LANE_TOP_Z + 2.55, Math.PI / 2, 0.0],
      ['robot-weld-02', 'WELD ARM #02', -0.9, LANE_TOP_Z + 2.55, Math.PI / 2, 0.9],
      ['robot-weld-03', 'WELD ARM #03', -5.1, LANE_TOP_Z - 2.55, -Math.PI / 2, 0.45],
      ['robot-weld-04', 'WELD ARM #04', -0.9, LANE_TOP_Z - 2.55, -Math.PI / 2, 1.35],
    ];
    for (const [id, code, x, z, yaw, ph] of weldCoords) {
      const wr = new WeldingRobot(
        {
          id,
          code,
          title: 'Industrial Welding Robot',
          equipmentType: '6-Axis Spot Welder',
          location: 'Zone 2: Body Assembly',
          zoneId: 2,
          position: [x, 0, z],
          baseYaw: yaw,
          bodyMaterial: this.mats.safetyOrange,
          toolType: 'weld',
        },
        this.mats,
        ph,
      );
      this.weldingRobots.push(wr);
    }

    // Zone 3: Dual electrostatic spray-painting robots inside the glass booth
    const paintCoords: Array<[string, string, number, number, number, number]> = [
      ['robot-paint-01', 'PAINT ARM #01', 8.8, LANE_TOP_Z + 2.05, Math.PI / 2, 0.0],
      ['robot-paint-02', 'PAINT ARM #02', 8.8, LANE_TOP_Z - 2.05, -Math.PI / 2, 1.1],
    ];
    for (const [id, code, x, z, yaw, ph] of paintCoords) {
      const pr = new PaintingRobot(
        {
          id,
          code,
          title: 'Electrostatic Spray Robot',
          equipmentType: '6-Axis Paint Atomizer',
          location: 'Zone 3: Painting',
          zoneId: 3,
          position: [x, 0, z],
          baseYaw: yaw,
          bodyMaterial: this.mats.paintRobotTeal,
          scale: 0.9,
          toolType: 'paint',
        },
        this.mats,
        ph,
      );
      this.paintingRobots.push(pr);
    }

    // Zone 4: Wheel installation, door mounting & interior cockpit assembly robots
    const asmConfigs: Array<[string, string, string, number, number, number, 'wheel' | 'interior', 'wheel' | 'gripper', number]> = [
      ['robot-wheel-01', 'WHEEL ARM #01', 'Wheel Mounting Robot', 9.2, LANE_BOTTOM_Z - 2.55, -Math.PI / 2, 'wheel', 'wheel', 0.2],
      ['robot-wheel-02', 'WHEEL ARM #02', 'Wheel Mounting Robot', 9.2, LANE_BOTTOM_Z + 2.55, Math.PI / 2, 'wheel', 'wheel', 1.2],
      ['robot-int-01', 'ASSEMBLY #01', 'Interior Cockpit Manipulator', 5.2, LANE_BOTTOM_Z - 2.55, -Math.PI / 2, 'interior', 'gripper', 0.5],
      ['robot-door-01', 'DOOR ARM #01', 'Door Hinged Mount Robot', 5.2, LANE_BOTTOM_Z + 2.55, Math.PI / 2, 'wheel', 'gripper', 1.7],
    ];
    for (const [id, code, title, x, z, yaw, mode, tool, ph] of asmConfigs) {
      const ar = new AssemblyRobot(
        {
          id,
          code,
          title,
          equipmentType: '6-Axis Precision Assembler',
          location: 'Zone 4: Component Assembly',
          zoneId: 4,
          position: [x, 0, z],
          baseYaw: yaw,
          bodyMaterial: this.mats.assemblyWhite,
          toolType: tool,
        },
        this.mats,
        mode,
        ph,
      );
      this.assemblyRobots.push(ar);
    }

    const all: RoboticArm[] = [...this.assemblyRobots, ...this.weldingRobots, ...this.paintingRobots];
    for (const r of all) {
      this.robots.push(r);
      this.scene.add(r.group);
      this.registerClickable(r.clickProxy, 'robot', r);
    }
  }

  private spawnVehicleAt(distance: number): ActiveVehicle {
    const id = `EV-${String(this.vehicleSeq++).padStart(3, '0')}`;
    const paintKey = PAINT_CYCLE[this.paintSeq % PAINT_CYCLE.length];
    this.paintSeq++;

    const model = new VehicleModel(id, paintKey, this.mats);
    const { state, zoneId } = getStateAtDistance(distance, false);
    const paintBlend = distance > STATION_DIST.paintCenter ? 1 : 0;

    model.applyStage(state, paintBlend, false, this.getAssemblyFlags(distance));
    const yaw = sampleMainConveyor(distance, this._pos, this._tan);
    model.group.position.copy(this._pos);
    model.group.rotation.y = yaw;
    this.vehiclesGroup.add(model.group);

    return {
      model,
      distance,
      paintBlend,
      state,
      zoneId,
      inspected: distance > STATION_DIST.scanTunnel,
      needsRework: false,
      reworkStage: 'none',
      reworkTimer: 0,
    };
  }

  private getAssemblyFlags(distance: number) {
    return {
      hasBattery: distance >= STATION_DIST.batteryLift,
      hasWheels: distance >= STATION_DIST.wheelDoorStation - 0.8,
      wheelSlide: THREE.MathUtils.clamp((distance - (STATION_DIST.wheelDoorStation - 0.8)) / 1.8, 0, 1),
      hasDoorsAndInterior: distance >= STATION_DIST.interiorStation - 0.6,
      hasGlass: distance >= STATION_DIST.interiorStation + 1.0,
      hasLights: distance >= STATION_DIST.scanTunnel - 1.5,
    };
  }

  private seedInitialVehicles(): void {
    // Clear existing vehicles
    for (const v of this.activeVehicles) {
      this.vehiclesGroup.remove(v.model.group);
      v.model.dispose();
    }
    for (const p of this.parkedVehicles) {
      this.vehiclesGroup.remove(p.model.group);
      p.model.dispose();
    }
    this.activeVehicles = [];
    this.parkedVehicles = [];

    // Seed 7 vehicles distributed across every production zone immediately
    const count = Math.floor(TOTAL_MAIN_LINE_LENGTH / VEHICLE_SPACING);
    for (let i = 0; i < count; i++) {
      const dist = i * VEHICLE_SPACING + 2.2;
      if (dist < TOTAL_MAIN_LINE_LENGTH - 2) {
        this.activeVehicles.push(this.spawnVehicleAt(dist));
      }
    }

    // Seed 2 finished EVs parked neatly in Zone 6 storage bays
    for (let s = 0; s < 2; s++) {
      const slot = FINISHED_PARKING_SLOTS[s];
      const paintKey = PAINT_CYCLE[s];
      const model = new VehicleModel(`EV-P${s + 1}`, paintKey, this.mats);
      model.applyStage(ProductionState.FINISHED_PRODUCT, 1, false);
      model.group.position.set(slot.x, 0, slot.z);
      model.group.rotation.y = slot.yaw;
      this.vehiclesGroup.add(model.group);
      this.parkedVehicles.push({ model, slotIdx: s, dwellSeconds: s * 3 });
    }
  }

  // ---- Public UI Commands ----

  public start(): void {
    this.mode = SimulationMode.RUNNING;
    this.emitSnapshot();
  }

  public pause(): void {
    if (this.mode === SimulationMode.RUNNING) {
      this.mode = SimulationMode.PAUSED;
      this.emitSnapshot();
    }
  }

  public resume(): void {
    if (this.mode === SimulationMode.PAUSED) {
      this.mode = SimulationMode.RUNNING;
      this.emitSnapshot();
    }
  }

  public restart(): void {
    this.simTime = 0;
    this.operatingSeconds = 0;
    this.downtimeSeconds = 0;
    this.producedCount = 0;
    this.passedFirstTime = 0;
    this.reworkedCount = 0;
    this.rejectedCount = 0;
    this.vehicleSeq = 1;
    this.paintSeq = 0;
    this.spawnTimer = 0;
    this.lastInspectionResult = null;
    this.agvs.forEach((a, i) => a.reset(i * 0.27));
    this.seedInitialVehicles();
    this.mode = SimulationMode.RUNNING;
    this.emitSnapshot();
  }

  public setSpeed(speed: number): void {
    this.speedMultiplier = speed === 0.5 || speed === 2 ? speed : 1;
    this.emitSnapshot();
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraCtrl.setPreset(preset);
  }

  public focusZone(zoneId: ZoneId): void {
    const z = ZONE_BY_ID[zoneId];
    this.cameraCtrl.focusOn(z.center, z.focusOffset);
  }

  public focusSelected(): void {
    if (!this.selectedEntry) return;
    const info = this.buildEquipmentInfo(this.selectedEntry);
    this.cameraCtrl.focusOn(info.focusPoint, [8.5, 8.5, 11]);
  }

  public clearSelection(): void {
    this.selectEntry(null);
  }

  // ---- Raycasting ----

  private pickAtClient(clientX: number, clientY: number): ClickableEntry | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.cameraCtrl.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.clickableEntry as ClickableEntry) ?? null;
  }

  private selectEntry(entry: ClickableEntry | null): void {
    this.selectedEntry = entry;
    if (!entry) {
      this.selectionRing.visible = false;
    } else {
      const info = this.buildEquipmentInfo(entry);
      this.selectionRing.position.set(info.focusPoint[0], 0.05, info.focusPoint[2]);
      this.selectionRing.visible = true;
    }
    this.emitSnapshot();
  }

  // ---- Simulation Tick ----

  // Predict whether merging from the rework bay back onto the main line is collision-free
  private isMainLineClearForMerge(vehicle: ActiveVehicle): boolean {
    const mergeDist = STATION_DIST.diverter;
    const travelDist = Math.max(0, LANE_BOTTOM_Z - REWORK_BAY_POS.z);
    const tEnter = Math.max(0, (travelDist - REWORK_LANE_ENTRY_MARGIN_Z) / REWORK_TRANSFER_SPEED);
    const tMerge = travelDist / REWORK_TRANSFER_SPEED;

    for (const other of this.activeVehicles) {
      if (other === vehicle) continue;
      if (other.reworkStage === 'exiting') return false;
      if (other.reworkStage !== 'none' && other.reworkStage !== 'done') continue;

      const dAtEnter = other.distance + CONVEYOR_SPEED_MPS * tEnter;
      const dAtMerge = other.distance + CONVEYOR_SPEED_MPS * tMerge;
      if (dAtMerge >= mergeDist - REWORK_MERGE_CLEARANCE && dAtEnter <= mergeDist + REWORK_MERGE_CLEARANCE) {
        return false;
      }
    }
    return true;
  }

  private stepSimulation(dtSim: number): void {
    this.simTime += dtSim;
    this.operatingSeconds += dtSim;

    // 1. Scroll conveyor belt texture
    this.conveyorResult.updateBeltScroll(dtSim, 1);

    // 2. Spawn new raw material carrier when input end is clear
    const minDistance = this.activeVehicles.reduce(
      (min, v) => (v.reworkStage === 'none' ? Math.min(min, v.distance) : min),
      Infinity,
    );
    this.spawnTimer += dtSim;
    if (minDistance > VEHICLE_SPACING - 0.6 && this.spawnTimer > 1.2) {
      this.activeVehicles.push(this.spawnVehicleAt(0));
      this.spawnTimer = 0;
    }

    // 3. Advance every vehicle through its independent state machine
    let hasZone1 = false;
    let hasZone2 = false;
    let hasZone3Paint = false;
    let paintHexActive: number | null = null;
    let hasZone3Cure = false;
    let hasZone4Battery = false;
    let hasZone4Wheel = false;
    let hasZone4Interior = false;
    let hasZone5Scan = false;

    const toPark: ActiveVehicle[] = [];

    for (const v of this.activeVehicles) {
      // Handle rework spur branch routing in Zone 5
      if (v.reworkStage === 'entering') {
        const nextZ = v.model.group.position.z - REWORK_TRANSFER_SPEED * dtSim;
        v.model.group.position.x = REWORK_BAY_POS.x;
        v.model.group.rotation.y = Math.PI / 2;
        v.state = ProductionState.REWORK;
        if (nextZ <= REWORK_BAY_POS.z) {
          v.model.group.position.z = REWORK_BAY_POS.z;
          v.reworkStage = 'repairing';
          v.reworkTimer = 2.6;
        } else {
          v.model.group.position.z = nextZ;
        }
        v.model.applyStage(v.state, v.paintBlend, false);
        continue;
      }

      if (v.reworkStage === 'repairing') {
        v.reworkTimer -= dtSim;
        v.state = ProductionState.REWORK;
        if (v.reworkTimer <= 0) {
          v.reworkStage = 'waiting';
          this.reworkedCount++;
        }
        v.model.applyStage(v.state, v.paintBlend, false);
        continue;
      }

      if (v.reworkStage === 'waiting') {
        v.model.group.position.set(REWORK_BAY_POS.x, CONVEYOR_Y, REWORK_BAY_POS.z);
        v.model.group.rotation.y = Math.PI;
        v.state = ProductionState.REWORK;
        if (this.isMainLineClearForMerge(v)) {
          v.reworkStage = 'exiting';
        }
        v.model.applyStage(v.state, v.paintBlend, false);
        continue;
      }

      if (v.reworkStage === 'exiting') {
        const nextZ = v.model.group.position.z + REWORK_TRANSFER_SPEED * dtSim;
        v.model.group.position.x = REWORK_BAY_POS.x;
        v.model.group.rotation.y = Math.PI;
        if (nextZ >= LANE_BOTTOM_Z) {
          v.model.group.position.z = LANE_BOTTOM_Z;
          v.distance = STATION_DIST.diverter;
          v.reworkStage = 'done';
          v.needsRework = false;
          this.lastInspectionResult = {
            vehicleId: v.model.id,
            result: 'PASS',
            timestamp: Date.now(),
          };
        } else {
          v.model.group.position.z = nextZ;
        }
        v.model.applyStage(ProductionState.QUALITY_INSPECTION, v.paintBlend, false);
        continue;
      }

      // Advance smoothly along main U-shaped conveyor
      v.distance += CONVEYOR_SPEED_MPS * dtSim;

      // Smoothly blend paint color inside Paint Booth (Zone 3)
      if (Math.abs(v.distance - STATION_DIST.paintCenter) < 3.6) {
        v.paintBlend = Math.min(1, v.paintBlend + dtSim * 0.48);
        hasZone3Paint = true;
        paintHexActive = PAINT_COLORS[v.model.paintKey].hex;
      } else if (v.distance > STATION_DIST.paintCenter + 3.6) {
        v.paintBlend = 1;
      }

      // Trigger quality inspection result passing through scanner tunnel
      if (!v.inspected && v.distance >= STATION_DIST.scanTunnel + 1.2) {
        v.inspected = true;
        // ~15% realistic rework rate so users see both Green PASS & Red REWORK routing in action
        const isDefect = this.producedCount > 0 && ((this.passedFirstTime + this.reworkedCount + 1) % 7 === 0);
        if (isDefect) {
          v.needsRework = true;
          this.lastInspectionResult = {
            vehicleId: v.model.id,
            result: 'REWORK',
            timestamp: Date.now(),
          };
        } else {
          this.passedFirstTime++;
          this.lastInspectionResult = {
            vehicleId: v.model.id,
            result: 'PASS',
            timestamp: Date.now(),
          };
        }
      }

      // Route defective unit north onto the rework spur at the diverter
      if (v.needsRework && v.reworkStage === 'none' && Math.abs(v.distance - STATION_DIST.diverter) < 0.7) {
        v.reworkStage = 'entering';
        v.distance = STATION_DIST.diverter;
        continue;
      }

      // State & transform update
      const { state, zoneId } = getStateAtDistance(v.distance, false);
      v.state = state;
      v.zoneId = zoneId;

      const yaw = sampleMainConveyor(v.distance, this._pos, this._tan);
      v.model.group.position.copy(this._pos);
      v.model.group.rotation.y = yaw;
      v.model.applyStage(
        state,
        v.paintBlend,
        v.distance > STATION_DIST.wheelDoorStation + 1.0,
        this.getAssemblyFlags(v.distance),
      );

      // Station activity triggers based on real vehicle presence
      if (Math.abs(v.distance - STATION_DIST.stampPress) < 4.5 || Math.abs(v.distance - STATION_DIST.loadingRobot) < 4.0) {
        hasZone1 = true;
      }
      if (Math.abs(v.distance - STATION_DIST.weldTurntable) < 5.0) {
        hasZone2 = true;
      }
      if (Math.abs(v.distance - STATION_DIST.cureTunnel) < 3.0) {
        hasZone3Cure = true;
      }
      if (Math.abs(v.distance - STATION_DIST.batteryLift) < 3.4) {
        hasZone4Battery = true;
      }
      if (Math.abs(v.distance - STATION_DIST.wheelDoorStation) < 3.4) {
        hasZone4Wheel = true;
      }
      if (Math.abs(v.distance - STATION_DIST.interiorStation) < 3.4) {
        hasZone4Interior = true;
      }
      if (Math.abs(v.distance - STATION_DIST.scanTunnel) < 3.0) {
        hasZone5Scan = true;
      }

      if (v.distance >= STATION_DIST.exitEnd) {
        toPark.push(v);
      }
    }

    // 4. Transition completed vehicles into Zone 6 storage parking slots / dispatch
    for (const doneV of toPark) {
      this.activeVehicles = this.activeVehicles.filter((x) => x !== doneV);
      this.producedCount++;
      this.parkFinishedVehicle(doneV.model);
    }

    // Recycle oldest parked EVs once storage bay fills up (simulates autonomous truck dispatch)
    for (const p of this.parkedVehicles) {
      p.dwellSeconds += dtSim;
    }
    if (this.parkedVehicles.length > FINISHED_PARKING_SLOTS.length) {
      const oldest = this.parkedVehicles.shift()!;
      this.vehiclesGroup.remove(oldest.model.group);
      oldest.model.dispose();
    }

    // 5. Animate all stations & articulated 6-axis robots synced to live line activity
    this.stationsResult.update(this.simTime, {
      pressActive: hasZone1,
      turntableActive: hasZone2,
      paintColorHex: paintHexActive,
      cureActive: hasZone3Cure,
      batteryLiftActive: hasZone4Battery,
      scanActive: hasZone5Scan,
      lastInspection: this.lastInspectionResult?.result ?? 'PASS',
    });

    this.assemblyRobots[0]?.update(this.simTime, dtSim, hasZone1);
    this.assemblyRobots[1]?.update(this.simTime, dtSim, hasZone1);
    for (const wr of this.weldingRobots) {
      wr.update(this.simTime, dtSim, hasZone2);
    }
    for (const pr of this.paintingRobots) {
      pr.update(this.simTime, dtSim, hasZone3Paint, paintHexActive);
    }
    this.assemblyRobots[2]?.update(this.simTime, dtSim, hasZone4Wheel);
    this.assemblyRobots[3]?.update(this.simTime, dtSim, hasZone4Wheel);
    this.assemblyRobots[4]?.update(this.simTime, dtSim, hasZone4Interior);
    this.assemblyRobots[5]?.update(this.simTime, dtSim, hasZone4Interior);

    // 6. Advance AGVs autonomously
    for (const agv of this.agvs) {
      agv.update(dtSim, true);
    }

    // Keep selection ring tracking moving AGVs smoothly
    if (this.selectedEntry && this.selectedEntry.kind === 'agv') {
      const agv = this.selectedEntry.ref as AGVUnit;
      this.selectionRing.position.set(agv.group.position.x, 0.05, agv.group.position.z);
    }
  }

  private parkFinishedVehicle(model: VehicleModel): void {
    const usedSlots = new Set(this.parkedVehicles.map((p) => p.slotIdx));
    let slotIdx = FINISHED_PARKING_SLOTS.findIndex((_, i) => !usedSlots.has(i));
    if (slotIdx === -1) {
      const evicted = this.parkedVehicles.shift()!;
      slotIdx = evicted.slotIdx;
      this.vehiclesGroup.remove(evicted.model.group);
      evicted.model.dispose();
    }
    const slot = FINISHED_PARKING_SLOTS[slotIdx];
    model.applyStage(ProductionState.FINISHED_PRODUCT, 1, false);
    model.group.position.set(slot.x, 0, slot.z);
    model.group.rotation.y = slot.yaw;
    this.parkedVehicles.push({ model, slotIdx, dwellSeconds: 0 });
  }

  // ---- Telemetry Snapshot Builder ----

  private buildEquipmentInfo(entry: ClickableEntry): EquipmentInfo {
    if (entry.kind === 'robot') {
      const r = entry.ref as RoboticArm;
      return {
        id: r.config.id,
        code: r.config.code,
        title: r.config.title,
        equipmentType: r.config.equipmentType,
        location: r.config.location,
        zoneId: r.config.zoneId,
        status: this.mode === SimulationMode.PAUSED
          ? EquipmentStatus.IDLE
          : r.active
            ? EquipmentStatus.RUNNING
            : EquipmentStatus.IDLE,
        focusPoint: r.config.position,
        metrics: [
          { label: 'Operating Cycle', value: r.active ? 'Active' : 'Standby' },
          { label: 'Cycle Progress', value: `${Math.round(r.cycleProgress * 100)}%` },
          { label: 'Drive Temperature', value: `${Math.round(r.temperatureC)} °C` },
          { label: 'Axes Articulated', value: '6 Axes' },
        ],
      };
    }

    if (entry.kind === 'agv') {
      const a = entry.ref as AGVUnit;
      return {
        id: a.route.id,
        code: a.route.code,
        title: 'Automated Guided Vehicle',
        equipmentType: 'Autonomous Material Carrier',
        location: a.route.destination,
        zoneId: a.route.cargo === 'steel' ? 1 : a.route.cargo === 'battery' ? 4 : a.route.cargo === 'wheels' ? 4 : 5,
        status: this.mode === SimulationMode.PAUSED
          ? EquipmentStatus.IDLE
          : a.isMoving
            ? EquipmentStatus.RUNNING
            : EquipmentStatus.WARNING,
        focusPoint: [a.group.position.x, 0.5, a.group.position.z],
        metrics: [
          { label: 'Current Task', value: a.currentTask },
          { label: 'Destination', value: a.route.destination },
          { label: 'Battery Level', value: `${Math.round(a.batteryLevel)}%` },
          { label: 'Cruise Speed', value: `${(a.route.speed * 0.45).toFixed(1)} m/s` },
        ],
      };
    }

    if (entry.kind === 'conveyor') {
      const c = entry.ref as ConveyorSegmentMeta;
      const countOnZone = this.activeVehicles.filter((v) => v.zoneId === c.zoneId).length;
      return {
        id: c.id,
        code: c.code,
        title: c.title,
        equipmentType: 'Motorized Roller Conveyor',
        location: c.location,
        zoneId: c.zoneId,
        status: this.mode === SimulationMode.RUNNING ? EquipmentStatus.RUNNING : EquipmentStatus.IDLE,
        focusPoint: c.focusPoint,
        metrics: [
          { label: 'Belt Speed', value: `${(c.speedMs * this.speedMultiplier).toFixed(2)} m/s` },
          { label: 'Units on Section', value: String(countOnZone) },
          { label: 'Speed Factor', value: `${this.speedMultiplier}x` },
          { label: 'Drive Mode', value: 'Synchronous' },
        ],
      };
    }

    const st = entry.ref as StationHandle;
    const zoneCount = this.activeVehicles.filter((v) => v.zoneId === st.zoneId).length;
    return {
      id: st.id,
      code: st.code,
      title: st.title,
      equipmentType: st.type,
      location: st.location,
      zoneId: st.zoneId,
      status: this.mode === SimulationMode.RUNNING
        ? zoneCount > 0 ? EquipmentStatus.RUNNING : EquipmentStatus.IDLE
        : EquipmentStatus.IDLE,
      focusPoint: st.focusPoint,
      metrics: [
        { label: 'Vehicles in Zone', value: String(zoneCount) },
        { label: 'Inspection Mode', value: st.zoneId === 5 ? 'Laser 3D Scan' : 'Automated' },
        { label: 'Line Sync', value: `${this.speedMultiplier}x Speed` },
        { label: 'Last QC Check', value: this.lastInspectionResult?.result ?? 'PASS' },
      ],
    };
  }

  private emitSnapshot(): void {
    const zoneCounts: Record<ZoneId, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: this.parkedVehicles.length };
    for (const v of this.activeVehicles) {
      if (v.zoneId !== 6) zoneCounts[v.zoneId]++;
      else zoneCounts[6]++;
    }

    const zones: ZoneActivity[] = ([1, 2, 3, 4, 5, 6] as ZoneId[]).map((id) => ({
      zoneId: id,
      vehicleCount: zoneCounts[id],
      active: zoneCounts[id] > 0,
    }));

    const activeRobots = this.robots.filter((r) => r.active && this.mode === SimulationMode.RUNNING).length;
    const activeAgvs = this.agvs.filter((a) => a.isMoving && this.mode === SimulationMode.RUNNING).length;
    const totalMachines = this.robots.length + this.agvs.length + this.stationsResult.stations.length;
    const operatingMachines = this.mode === SimulationMode.RUNNING
      ? activeRobots + activeAgvs + this.stationsResult.stations.length
      : 0;
    const idleMachines = Math.max(0, totalMachines - operatingMachines);

    const oee = calculateOEE({
      operatingSeconds: this.operatingSeconds,
      downtimeSeconds: this.downtimeSeconds,
      producedCount: this.producedCount,
      idealCycleSeconds: IDEAL_CYCLE_SECONDS,
      passedFirstTime: this.passedFirstTime,
      reworkedCount: this.reworkedCount,
      rejectedCount: this.rejectedCount,
    });

    const ratePerHour = this.operatingSeconds > 1
      ? Math.round((this.producedCount / this.operatingSeconds) * 3600)
      : 0;

    this.onSnapshot({
      mode: this.mode,
      speed: this.speedMultiplier,
      elapsedSimSeconds: this.simTime,
      production: {
        totalProduced: this.producedCount,
        inProduction: this.activeVehicles.length,
        target: PRODUCTION_TARGET,
        ratePerHour,
        cycleTimeSeconds: IDEAL_CYCLE_SECONDS / Math.max(0.5, this.speedMultiplier),
        passedCount: this.passedFirstTime,
        reworkedCount: this.reworkedCount,
        rejectedCount: this.rejectedCount,
      },
      machines: {
        totalMachines,
        operatingMachines,
        activeRobots,
        totalRobots: this.robots.length,
        activeAgvs,
        totalAgvs: this.agvs.length,
        idleMachines,
        faultCount: 0,
      },
      oee,
      zones,
      selectedEquipment: this.selectedEntry ? this.buildEquipmentInfo(this.selectedEntry) : null,
      lastInspectionResult: this.lastInspectionResult,
    });
  }

  // ---- Centralized Loop with Software WebGL Pacing ----

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private readonly loop = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDelta = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    if (this.mode === SimulationMode.RUNNING) {
      this.stepSimulation(rawDelta * this.speedMultiplier);
    } else if (this.mode === SimulationMode.PAUSED) {
      this.downtimeSeconds += rawDelta;
    }

    this.cameraCtrl.update(rawDelta);

    // Subtle selection ring breathing scale (no UI pulse dots!)
    if (this.selectionRing.visible) {
      const s = 1 + Math.sin(now * 0.004) * 0.06;
      this.selectionRing.scale.set(s, s, 1);
    }

    this.renderer.render(this.scene, this.cameraCtrl.camera);

    // Throttle React telemetry updates to ~6 Hz
    if (now - this.lastSnapshotMs > 160) {
      this.lastSnapshotMs = now;
      this.emitSnapshot();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.cameraCtrl.resize(w, h);
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('dblclick', this.handleDoubleClick);
    dom.removeEventListener('webglcontextlost', this.handleContextLostEv);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestoredEv);

    this.robots.forEach((r) => r.dispose());
    this.agvs.forEach((a) => a.dispose());
    this.activeVehicles.forEach((v) => v.model.dispose());
    this.parkedVehicles.forEach((p) => p.model.dispose());
    this.envResult.dispose();
    this.conveyorResult.dispose();
    this.stationsResult.dispose();
    this.selectionRing.geometry.dispose();
    this.selectionRingMat.dispose();
    this.mats.dispose();
    this.cameraCtrl.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
