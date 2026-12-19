import * as THREE from 'three';
import { FactoryMaterials } from '../factory/materials';

export interface RobotPose {
  yaw: number;       // J1 Base turret rotation (rad)
  shoulder: number;  // J2 Lower arm pitch (rad)
  elbow: number;     // J3 Upper arm pitch (rad)
  roll: number;      // J4 Forearm roll (rad)
  wristPitch: number;// J5 Wrist pitch (rad)
  toolSpin: number;  // J6 Flange/tool rotation (rad)
}

export interface RobotArmConfig {
  id: string;
  code: string;
  title: string;
  equipmentType: string;
  location: string;
  zoneId: 1 | 2 | 3 | 4 | 5 | 6;
  position: [number, number, number];
  baseYaw: number;
  bodyMaterial: THREE.Material;
  scale?: number;
  toolType: 'weld' | 'paint' | 'gripper' | 'vacuum' | 'wheel';
}

/**
 * Reusable articulated 6-axis industrial robotic arm (KUKA/ABB-inspired composite geometry).
 * Joints: J1 Turret Yaw -> J2 Shoulder -> J3 Elbow -> J4 Forearm Roll -> J5 Wrist -> J6 Tool Flange.
 */
export class RoboticArm {
  public readonly group: THREE.Group;
  public readonly config: RobotArmConfig;
  public readonly clickProxy: THREE.Mesh;
  public readonly toolTip: THREE.Object3D;

  protected readonly j1: THREE.Group;
  protected readonly j2: THREE.Group;
  protected readonly j3: THREE.Group;
  protected readonly j4: THREE.Group;
  protected readonly j5: THREE.Group;
  protected readonly j6: THREE.Group;

  protected currentPose: RobotPose = {
    yaw: 0,
    shoulder: 0.25,
    elbow: -0.7,
    roll: 0,
    wristPitch: -0.5,
    toolSpin: 0,
  };

  protected statusMat: THREE.MeshStandardMaterial;
  public cycleProgress = 0;
  public active = false;
  public temperatureC = 36;

  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(config: RobotArmConfig, mats: FactoryMaterials) {
    this.config = config;
    const s = config.scale ?? 1.0;

    this.group = new THREE.Group();
    this.group.name = config.id;
    this.group.position.set(...config.position);
    this.group.rotation.y = config.baseYaw;
    this.group.scale.setScalar(s);

    // Pedestal base sitting flush at y=0
    const plinthGeo = new THREE.CylinderGeometry(0.56, 0.64, 0.22, 16);
    const pedestalGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.56, 16);
    this.disposables.push(plinthGeo, pedestalGeo);

    const plinth = new THREE.Mesh(plinthGeo, mats.anodized);
    plinth.position.y = 0.11;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.group.add(plinth);

    const pedestal = new THREE.Mesh(pedestalGeo, mats.darkSteel);
    pedestal.position.y = 0.5;
    pedestal.castShadow = true;
    this.group.add(pedestal);

    // Status LED ring on base
    this.statusMat = mats.statusGreen.clone();
    this.disposables.push(this.statusMat);
    const ledRingGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.06, 16);
    this.disposables.push(ledRingGeo);
    const ledRing = new THREE.Mesh(ledRingGeo, this.statusMat);
    ledRing.position.y = 0.77;
    this.group.add(ledRing);

    // J1: Turret Yaw
    this.j1 = new THREE.Group();
    this.j1.position.y = 0.8;
    const turretGeo = new THREE.BoxGeometry(0.68, 0.48, 0.68);
    const collarGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.26, 14);
    this.disposables.push(turretGeo, collarGeo);
    const turret = new THREE.Mesh(turretGeo, config.bodyMaterial);
    turret.position.y = 0.24;
    turret.castShadow = true;
    this.j1.add(turret);
    const collar = new THREE.Mesh(collarGeo, mats.robotJoint);
    collar.position.set(0.18, 0.42, 0);
    collar.rotation.x = Math.PI / 2;
    this.j1.add(collar);
    this.group.add(this.j1);

    // J2: Shoulder Pitch
    this.j2 = new THREE.Group();
    this.j2.position.set(0.18, 0.44, 0);
    const lowerArmLen = 1.45;
    const lowerArmGeo = new THREE.BoxGeometry(0.26, lowerArmLen, 0.3);
    const shoulderCapGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.48, 12);
    shoulderCapGeo.rotateX(Math.PI / 2);
    this.disposables.push(lowerArmGeo, shoulderCapGeo);

    const shoulderCap = new THREE.Mesh(shoulderCapGeo, mats.robotJoint);
    this.j2.add(shoulderCap);
    const lowerArm = new THREE.Mesh(lowerArmGeo, config.bodyMaterial);
    lowerArm.position.y = lowerArmLen / 2;
    lowerArm.castShadow = true;
    this.j2.add(lowerArm);
    // Servo actuator piston detail
    const actGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.72, 8);
    this.disposables.push(actGeo);
    const act = new THREE.Mesh(actGeo, mats.aluminum);
    act.position.set(-0.2, 0.45, 0);
    this.j2.add(act);
    this.j1.add(this.j2);

    // J3: Elbow Pitch
    this.j3 = new THREE.Group();
    this.j3.position.set(0, lowerArmLen, 0);
    const elbowCapGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.42, 12);
    elbowCapGeo.rotateX(Math.PI / 2);
    const elbowHubGeo = new THREE.BoxGeometry(0.42, 0.28, 0.32);
    this.disposables.push(elbowCapGeo, elbowHubGeo);

    const elbowCap = new THREE.Mesh(elbowCapGeo, mats.robotJoint);
    this.j3.add(elbowCap);
    const elbowHub = new THREE.Mesh(elbowHubGeo, config.bodyMaterial);
    elbowHub.position.set(0.12, 0.08, 0);
    elbowHub.castShadow = true;
    this.j3.add(elbowHub);
    this.j2.add(this.j3);

    // J4: Forearm Roll (extends along +X)
    this.j4 = new THREE.Group();
    this.j4.position.set(0.28, 0.08, 0);
    const forearmLen = 1.25;
    const forearmGeo = new THREE.CylinderGeometry(0.11, 0.15, forearmLen, 10);
    forearmGeo.rotateZ(Math.PI / 2);
    this.disposables.push(forearmGeo);
    const forearm = new THREE.Mesh(forearmGeo, config.bodyMaterial);
    forearm.position.x = forearmLen / 2;
    forearm.castShadow = true;
    this.j4.add(forearm);
    this.j3.add(this.j4);

    // J5: Wrist Pitch
    this.j5 = new THREE.Group();
    this.j5.position.set(forearmLen, 0, 0);
    const wristGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10);
    wristGeo.rotateX(Math.PI / 2);
    this.disposables.push(wristGeo);
    const wrist = new THREE.Mesh(wristGeo, mats.robotJoint);
    this.j5.add(wrist);
    this.j4.add(this.j5);

    // J6: Tool Flange + End Effector
    this.j6 = new THREE.Group();
    this.j6.position.set(0.12, 0, 0);
    const flangeGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12);
    flangeGeo.rotateZ(Math.PI / 2);
    this.disposables.push(flangeGeo);
    const flange = new THREE.Mesh(flangeGeo, mats.aluminum);
    this.j6.add(flange);
    this.j5.add(this.j6);

    this.toolTip = new THREE.Object3D();
    this.buildEndEffector(config.toolType, mats);
    this.j6.add(this.toolTip);

    // Invisible simplified click proxy box for snappy raycasting
    const proxyGeo = new THREE.BoxGeometry(1.8, 3.2, 1.8);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.clickProxy = new THREE.Mesh(proxyGeo, proxyMat);
    this.clickProxy.position.y = 1.6;
    this.group.add(this.clickProxy);
    this.disposables.push(proxyGeo, proxyMat);

    this.applyPose(this.currentPose);
  }

  private buildEndEffector(type: RobotArmConfig['toolType'], mats: FactoryMaterials): void {
    if (type === 'weld') {
      const headGeo = new THREE.BoxGeometry(0.32, 0.2, 0.14);
      const torchGeo = new THREE.CylinderGeometry(0.03, 0.06, 0.36, 8);
      torchGeo.rotateZ(-Math.PI / 3);
      this.disposables.push(headGeo, torchGeo);
      const head = new THREE.Mesh(headGeo, mats.anodized);
      head.position.x = 0.16;
      this.j6.add(head);
      const torch = new THREE.Mesh(torchGeo, mats.copper);
      torch.position.set(0.36, -0.09, 0);
      this.j6.add(torch);
      this.toolTip.position.set(0.52, -0.18, 0);
    } else if (type === 'paint') {
      const nozzleGeo = new THREE.CylinderGeometry(0.05, 0.09, 0.34, 10);
      nozzleGeo.rotateZ(Math.PI / 2);
      const cupGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.18, 10);
      this.disposables.push(nozzleGeo, cupGeo);
      const nozzle = new THREE.Mesh(nozzleGeo, mats.aluminum);
      nozzle.position.x = 0.18;
      this.j6.add(nozzle);
      const cup = new THREE.Mesh(cupGeo, mats.anodized);
      cup.position.set(0.12, 0.14, 0);
      this.j6.add(cup);
      this.toolTip.position.set(0.38, 0, 0);
    } else if (type === 'vacuum') {
      const barGeo = new THREE.BoxGeometry(0.1, 0.1, 0.95);
      const padGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.08, 10);
      this.disposables.push(barGeo, padGeo);
      const bar = new THREE.Mesh(barGeo, mats.darkSteel);
      bar.position.x = 0.14;
      this.j6.add(bar);
      for (const pz of [-0.36, 0, 0.36]) {
        const pad = new THREE.Mesh(padGeo, mats.rubber);
        pad.position.set(0.2, 0, pz);
        pad.rotation.z = Math.PI / 2;
        this.j6.add(pad);
      }
      this.toolTip.position.set(0.25, 0, 0);
    } else if (type === 'wheel') {
      const chuckGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.16, 12);
      chuckGeo.rotateZ(Math.PI / 2);
      this.disposables.push(chuckGeo);
      const chuck = new THREE.Mesh(chuckGeo, mats.safetyYellow);
      chuck.position.x = 0.12;
      this.j6.add(chuck);
      this.toolTip.position.set(0.22, 0, 0);
    } else {
      // Gripper
      const jawGeo = new THREE.BoxGeometry(0.28, 0.07, 0.08);
      this.disposables.push(jawGeo);
      for (const sz of [-0.14, 0.14]) {
        const jaw = new THREE.Mesh(jawGeo, mats.safetyYellow);
        jaw.position.set(0.18, 0, sz);
        this.j6.add(jaw);
      }
      this.toolTip.position.set(0.32, 0, 0);
    }
  }

  protected applyPose(p: RobotPose): void {
    this.j1.rotation.y = p.yaw;
    this.j2.rotation.z = -p.shoulder;
    this.j3.rotation.z = -p.elbow;
    this.j4.rotation.x = p.roll;
    this.j5.rotation.z = -p.wristPitch;
    this.j6.rotation.x = p.toolSpin;
  }

  protected lerpPose(target: RobotPose, t: number): void {
    this.currentPose.yaw = THREE.MathUtils.lerp(this.currentPose.yaw, target.yaw, t);
    this.currentPose.shoulder = THREE.MathUtils.lerp(this.currentPose.shoulder, target.shoulder, t);
    this.currentPose.elbow = THREE.MathUtils.lerp(this.currentPose.elbow, target.elbow, t);
    this.currentPose.roll = THREE.MathUtils.lerp(this.currentPose.roll, target.roll, t);
    this.currentPose.wristPitch = THREE.MathUtils.lerp(this.currentPose.wristPitch, target.wristPitch, t);
    this.currentPose.toolSpin = THREE.MathUtils.lerp(this.currentPose.toolSpin, target.toolSpin, t);
    this.applyPose(this.currentPose);
  }

  public setStatusColor(running: boolean): void {
    if (running) {
      this.statusMat.color.setHex(0x22c55e);
      this.statusMat.emissive.setHex(0x16a34a);
      this.statusMat.emissiveIntensity = 1.0;
    } else {
      this.statusMat.color.setHex(0xfacc15);
      this.statusMat.emissive.setHex(0xeab308);
      this.statusMat.emissiveIntensity = 0.6;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
