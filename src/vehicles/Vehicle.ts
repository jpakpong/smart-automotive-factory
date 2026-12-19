import * as THREE from 'three';
import { FactoryMaterials } from '../factory/materials';
import { PAINT_COLORS, PaintColorKey, ProductionState } from '../types/factory';

/**
 * Composite procedural EV vehicle whose visible sub-assemblies evolve
 * progressively across the six automated production zones:
 * RAW_MATERIAL -> BODY_ASSEMBLY -> WELDING -> PAINTING -> COMPONENT_ASSEMBLY
 * -> QUALITY_INSPECTION -> FINISHED_PRODUCT / DISPATCHED.
 */
export class VehicleModel {
  public readonly id: string;
  public readonly paintKey: PaintColorKey;
  public readonly group: THREE.Group;

  private readonly paintMat: THREE.MeshPhysicalMaterial;
  private readonly rawSheet: THREE.Group;
  private readonly chassisBase: THREE.Group;
  private readonly batteryPack: THREE.Group;
  private readonly bodyFrame: THREE.Group;
  private readonly bodyPanels: THREE.Group;
  private readonly doorsGroup: THREE.Group;
  private readonly greenhouse: THREE.Group;
  private readonly interior: THREE.Group;
  private readonly wheelsGroup: THREE.Group;
  private readonly lightsGroup: THREE.Group;
  private readonly wheelMeshes: THREE.Object3D[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(id: string, paintKey: PaintColorKey, mats: FactoryMaterials) {
    this.id = id;
    this.paintKey = paintKey;
    this.group = new THREE.Group();
    this.group.name = `vehicle-${id}`;

    // Paint material starts as primer grey and transitions smoothly inside the Paint Booth
    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: 0x8f9aa6,
      roughness: 0.62,
      metalness: 0.25,
      clearcoat: 0.0,
      clearcoatRoughness: 0.12,
    });
    this.disposables.push(this.paintMat);

    // Carrier skid tray underneath (always visible while on conveyor)
    const skidGeo = new THREE.BoxGeometry(3.2, 0.1, 1.55);
    const skid = new THREE.Mesh(skidGeo, mats.anodized);
    skid.position.y = 0.05;
    skid.castShadow = true;
    this.group.add(skid);
    this.disposables.push(skidGeo);

    // Stage 1: Raw Steel Sheet blanks
    this.rawSheet = new THREE.Group();
    const sGeo = new THREE.BoxGeometry(2.6, 0.07, 1.3);
    const s1 = new THREE.Mesh(sGeo, mats.rawSteelSheet);
    s1.position.y = 0.16;
    const s2 = new THREE.Mesh(sGeo, mats.rawSteelSheet);
    s2.position.set(0.06, 0.24, -0.04);
    this.rawSheet.add(s1, s2);
    this.group.add(this.rawSheet);
    this.disposables.push(sGeo);

    // Stage 2: Stamped Chassis Floor Pan
    this.chassisBase = new THREE.Group();
    const panGeo = new THREE.BoxGeometry(2.85, 0.14, 1.38);
    const railGeo = new THREE.BoxGeometry(2.95, 0.16, 0.16);
    const pan = new THREE.Mesh(panGeo, mats.darkSteel);
    pan.position.y = 0.26;
    pan.castShadow = true;
    this.chassisBase.add(pan);
    for (const sz of [-0.66, 0.66]) {
      const r = new THREE.Mesh(railGeo, mats.steel);
      r.position.set(0, 0.3, sz);
      this.chassisBase.add(r);
    }
    this.group.add(this.chassisBase);
    this.disposables.push(panGeo, railGeo);

    // EV Skateboard Battery Pack + Front/Rear Electric Motors
    this.batteryPack = new THREE.Group();
    const battGeo = new THREE.BoxGeometry(1.75, 0.14, 1.08);
    const busGeo = new THREE.BoxGeometry(1.4, 0.04, 0.14);
    const motorGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.72, 12);
    motorGeo.rotateX(Math.PI / 2);
    const batt = new THREE.Mesh(battGeo, mats.batteryPack);
    batt.position.y = 0.21;
    const bus = new THREE.Mesh(busGeo, mats.copper);
    bus.position.y = 0.29;
    const motorF = new THREE.Mesh(motorGeo, mats.aluminum);
    motorF.position.set(0.95, 0.26, 0);
    const motorR = new THREE.Mesh(motorGeo, mats.aluminum);
    motorR.position.set(-0.95, 0.26, 0);
    this.batteryPack.add(batt, bus, motorF, motorR);
    this.group.add(this.batteryPack);
    this.disposables.push(battGeo, busGeo, motorGeo);

    // Stage 2B: Welded Structural Body-In-White Pillars/Frame
    this.bodyFrame = new THREE.Group();
    const pillarGeo = new THREE.BoxGeometry(0.12, 0.62, 0.1);
    const roofBarGeo = new THREE.BoxGeometry(1.65, 0.08, 0.1);
    for (const sz of [-0.62, 0.62]) {
      const aP = new THREE.Mesh(pillarGeo, this.paintMat);
      aP.position.set(0.45, 0.78, sz);
      aP.rotation.z = 0.48;
      const bP = new THREE.Mesh(pillarGeo, this.paintMat);
      bP.position.set(-0.18, 0.8, sz);
      const cP = new THREE.Mesh(pillarGeo, this.paintMat);
      cP.position.set(-0.88, 0.78, sz);
      cP.rotation.z = -0.32;
      const bar = new THREE.Mesh(roofBarGeo, this.paintMat);
      bar.position.set(-0.22, 1.07, sz);
      this.bodyFrame.add(aP, bP, cP, bar);
    }
    this.group.add(this.bodyFrame);
    this.disposables.push(pillarGeo, roofBarGeo);

    // Stage 3/4: Sculpted Automotive Body Panels (hood, roof, trunk, bumpers)
    this.bodyPanels = new THREE.Group();
    const lowerHullGeo = new THREE.BoxGeometry(2.96, 0.42, 1.44);
    const hoodGeo = new THREE.BoxGeometry(0.95, 0.16, 1.4);
    const roofGeo = new THREE.BoxGeometry(1.38, 0.1, 1.24);
    const trunkGeo = new THREE.BoxGeometry(0.68, 0.24, 1.4);
    const bumperGeo = new THREE.BoxGeometry(0.14, 0.22, 1.48);

    const hull = new THREE.Mesh(lowerHullGeo, this.paintMat);
    hull.position.set(0, 0.52, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    const hood = new THREE.Mesh(hoodGeo, this.paintMat);
    hood.position.set(1.0, 0.72, 0);
    hood.rotation.z = -0.1;
    hood.castShadow = true;
    const roof = new THREE.Mesh(roofGeo, this.paintMat);
    roof.position.set(-0.22, 1.12, 0);
    roof.castShadow = true;
    const trunk = new THREE.Mesh(trunkGeo, this.paintMat);
    trunk.position.set(-1.14, 0.72, 0);
    trunk.castShadow = true;
    const bumperF = new THREE.Mesh(bumperGeo, mats.anodized);
    bumperF.position.set(1.48, 0.38, 0);
    const bumperR = new THREE.Mesh(bumperGeo, mats.anodized);
    bumperR.position.set(-1.48, 0.38, 0);
    this.bodyPanels.add(hull, hood, roof, trunk, bumperF, bumperR);
    this.group.add(this.bodyPanels);
    this.disposables.push(lowerHullGeo, hoodGeo, roofGeo, trunkGeo, bumperGeo);

    // Doors (installed in Zone 4)
    this.doorsGroup = new THREE.Group();
    const doorGeo = new THREE.BoxGeometry(1.42, 0.38, 0.08);
    const handleGeo = new THREE.BoxGeometry(0.18, 0.04, 0.04);
    for (const sz of [-0.73, 0.73]) {
      const door = new THREE.Mesh(doorGeo, this.paintMat);
      door.position.set(-0.08, 0.52, sz);
      door.castShadow = true;
      this.doorsGroup.add(door);
      const handle = new THREE.Mesh(handleGeo, mats.alloy);
      handle.position.set(-0.32, 0.58, sz + Math.sign(sz) * 0.05);
      this.doorsGroup.add(handle);
    }
    this.group.add(this.doorsGroup);
    this.disposables.push(doorGeo, handleGeo);

    // Interior cockpit (seats + dashboard)
    this.interior = new THREE.Group();
    const dashGeo = new THREE.BoxGeometry(0.32, 0.24, 1.18);
    const seatGeo = new THREE.BoxGeometry(0.38, 0.38, 0.42);
    const dash = new THREE.Mesh(dashGeo, mats.interiorDark);
    dash.position.set(0.36, 0.68, 0);
    const seatFL = new THREE.Mesh(seatGeo, mats.interiorDark);
    seatFL.position.set(0.02, 0.66, -0.32);
    const seatFR = new THREE.Mesh(seatGeo, mats.interiorDark);
    seatFR.position.set(0.02, 0.66, 0.32);
    const seatR = new THREE.Mesh(seatGeo, mats.interiorDark);
    seatR.scale.z = 2.4;
    seatR.position.set(-0.56, 0.66, 0);
    this.interior.add(dash, seatFL, seatFR, seatR);
    this.group.add(this.interior);
    this.disposables.push(dashGeo, seatGeo);

    // Glass greenhouse (windshield, rear glass, side windows)
    this.greenhouse = new THREE.Group();
    const glassBoxGeo = new THREE.BoxGeometry(1.42, 0.36, 1.24);
    const glassMesh = new THREE.Mesh(glassBoxGeo, mats.evGlass);
    glassMesh.position.set(-0.22, 0.9, 0);
    const windshieldGeo = new THREE.BoxGeometry(0.55, 0.06, 1.2);
    const ws = new THREE.Mesh(windshieldGeo, mats.evGlass);
    ws.position.set(0.54, 0.92, 0);
    ws.rotation.z = -0.68;
    const rearGlass = new THREE.Mesh(windshieldGeo, mats.evGlass);
    rearGlass.position.set(-0.96, 0.92, 0);
    rearGlass.rotation.z = 0.62;
    this.greenhouse.add(glassMesh, ws, rearGlass);
    this.group.add(this.greenhouse);
    this.disposables.push(glassBoxGeo, windshieldGeo);

    // Wheels & alloy rims (Zone 4)
    this.wheelsGroup = new THREE.Group();
    const tireGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16);
    tireGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.22, 10);
    rimGeo.rotateX(Math.PI / 2);
    this.disposables.push(tireGeo, rimGeo);

    const wheelCoords: Array<[number, number]> = [
      [0.92, -0.74],
      [0.92, 0.74],
      [-0.92, -0.74],
      [-0.92, 0.74],
    ];
    for (const [wx, wz] of wheelCoords) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.28, wz);
      wg.add(new THREE.Mesh(tireGeo, mats.tire));
      wg.add(new THREE.Mesh(rimGeo, mats.alloy));
      this.wheelMeshes.push(wg);
      this.wheelsGroup.add(wg);
    }
    this.group.add(this.wheelsGroup);

    // Headlights & Taillights
    this.lightsGroup = new THREE.Group();
    const hlGeo = new THREE.BoxGeometry(0.06, 0.1, 0.36);
    for (const sz of [-0.46, 0.46]) {
      const hl = new THREE.Mesh(hlGeo, mats.headlight);
      hl.position.set(1.5, 0.56, sz);
      this.lightsGroup.add(hl);
    }
    const tlGeo = new THREE.BoxGeometry(0.06, 0.08, 1.18);
    const tl = new THREE.Mesh(tlGeo, mats.taillight);
    tl.position.set(-1.5, 0.62, 0);
    this.lightsGroup.add(tl);
    this.group.add(this.lightsGroup);
    this.disposables.push(hlGeo, tlGeo);

    this.applyStage(ProductionState.RAW_MATERIAL, 0, false);
  }

  public applyStage(
    state: ProductionState,
    paintBlend: number,
    isRolling: boolean,
    assembly?: {
      hasBattery?: boolean;
      hasWheels?: boolean;
      wheelSlide?: number; // 0 = outer approach, 1 = seated flush on axle
      hasDoorsAndInterior?: boolean;
      hasGlass?: boolean;
      hasLights?: boolean;
    },
  ): void {
    const targetHex = PAINT_COLORS[this.paintKey].hex;
    const t = THREE.MathUtils.clamp(paintBlend, 0, 1);

    // Blend from primer grey to glossy EV clearcoat
    const primerR = ((0x8f9aa6 >> 16) & 255) / 255;
    const primerG = ((0x8f9aa6 >> 8) & 255) / 255;
    const primerB = (0x8f9aa6 & 255) / 255;
    const targetR = ((targetHex >> 16) & 255) / 255;
    const targetG = ((targetHex >> 8) & 255) / 255;
    const targetB = (targetHex & 255) / 255;
    this.paintMat.color.setRGB(
      THREE.MathUtils.lerp(primerR, targetR, t),
      THREE.MathUtils.lerp(primerG, targetG, t),
      THREE.MathUtils.lerp(primerB, targetB, t),
    );
    this.paintMat.clearcoat = t;
    this.paintMat.roughness = THREE.MathUtils.lerp(0.62, 0.22, t);
    this.paintMat.metalness = THREE.MathUtils.lerp(0.25, 0.48, t);

    const isRaw = state === ProductionState.RAW_MATERIAL;
    const isBodyAsm = state === ProductionState.BODY_ASSEMBLY;
    const isWelding = state === ProductionState.WELDING;
    const isPainting = state === ProductionState.PAINTING;
    const isDone =
      state === ProductionState.QUALITY_INSPECTION ||
      state === ProductionState.REWORK ||
      state === ProductionState.FINISHED_PRODUCT ||
      state === ProductionState.DISPATCHED;

    this.rawSheet.visible = isRaw;
    this.chassisBase.visible = !isRaw;
    this.bodyFrame.visible = isBodyAsm || isWelding || isPainting || state === ProductionState.COMPONENT_ASSEMBLY || isDone;
    this.bodyPanels.visible = isWelding || isPainting || state === ProductionState.COMPONENT_ASSEMBLY || isDone;

    if (assembly) {
      this.batteryPack.visible = Boolean(assembly.hasBattery) || isDone;
      this.wheelsGroup.visible = Boolean(assembly.hasWheels) || isDone;
      this.interior.visible = Boolean(assembly.hasDoorsAndInterior) || isDone;
      this.doorsGroup.visible = Boolean(assembly.hasDoorsAndInterior) || isDone;
      this.greenhouse.visible = Boolean(assembly.hasGlass) || isDone;
      this.lightsGroup.visible = Boolean(assembly.hasLights) || isDone;
    } else {
      this.batteryPack.visible = isDone;
      this.wheelsGroup.visible = isDone;
      this.interior.visible = isDone;
      this.doorsGroup.visible = isDone;
      this.greenhouse.visible = isDone;
      this.lightsGroup.visible = isDone;
    }

    // Smoothly slide wheels inward along Z onto the axles during Station 4 wheel mounting
    if (this.wheelsGroup.visible) {
      const slide = THREE.MathUtils.clamp(assembly?.wheelSlide ?? 1, 0, 1);
      const offset = (1 - slide) * 0.48;
      this.wheelMeshes[0].position.z = -0.74 - offset;
      this.wheelMeshes[1].position.z = 0.74 + offset;
      this.wheelMeshes[2].position.z = -0.74 - offset;
      this.wheelMeshes[3].position.z = 0.74 + offset;
    }

    if (isRolling && this.wheelsGroup.visible) {
      for (const w of this.wheelMeshes) {
        w.rotation.z -= 0.08;
      }
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
