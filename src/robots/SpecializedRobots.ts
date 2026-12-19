import * as THREE from 'three';
import { FactoryMaterials } from '../factory/materials';
import { RoboticArm, RobotArmConfig, RobotPose } from './RoboticArm';

const IDLE_POSE: RobotPose = {
  yaw: 0,
  shoulder: 0.15,
  elbow: -0.95,
  roll: 0,
  wristPitch: -0.45,
  toolSpin: 0,
};

/**
 * Welding Robot with animated blue-white arc flash and spark burst particles.
 */
export class WeldingRobot extends RoboticArm {
  private readonly arcMesh: THREE.Mesh;
  private readonly arcMat: THREE.MeshBasicMaterial;
  private readonly sparks: THREE.InstancedMesh;
  private readonly sparkSeeds: Array<{ vx: number; vy: number; vz: number; phase: number }> = [];
  private readonly dummy = new THREE.Object3D();
  private readonly phaseOffset: number;

  constructor(config: RobotArmConfig, mats: FactoryMaterials, phaseOffset = 0) {
    super(config, mats);
    this.phaseOffset = phaseOffset;

    const arcGeo = new THREE.SphereGeometry(0.16, 10, 10);
    this.arcMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.arcMesh = new THREE.Mesh(arcGeo, this.arcMat);
    this.arcMesh.position.copy(this.toolTip.position);
    this.j6.add(this.arcMesh);

    // 10 crisp welding spark streaks grouped in InstancedMesh
    const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.18);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    this.sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, 10);
    this.sparks.frustumCulled = false;
    this.sparks.visible = false;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.sparkSeeds.push({
        vx: Math.cos(a) * (0.6 + Math.random() * 0.6),
        vy: 0.4 + Math.random() * 0.7,
        vz: Math.sin(a) * (0.6 + Math.random() * 0.6),
        phase: Math.random(),
      });
    }
    this.toolTip.add(this.sparks);
  }

  public update(simTime: number, delta: number, isActive: boolean): void {
    this.active = isActive;
    this.setStatusColor(isActive);
    const t = simTime + this.phaseOffset;

    if (isActive) {
      const cyc = (t * 0.48) % 1;
      this.cycleProgress = cyc;
      const weldPulse = Math.sin(t * 14.0) > 0.1;

      // Coordinated spot-weld reach cycle
      const target: RobotPose = {
        yaw: Math.sin(cyc * Math.PI * 2) * 0.48,
        shoulder: 0.62 + Math.sin(cyc * Math.PI * 4) * 0.14,
        elbow: -0.25 - Math.cos(cyc * Math.PI * 4) * 0.16,
        roll: Math.sin(cyc * Math.PI * 2) * 0.25,
        wristPitch: -0.45,
        toolSpin: 0,
      };
      this.lerpPose(target, Math.min(1, delta * 8));

      this.arcMat.opacity = weldPulse ? 0.92 : 0.15;
      this.arcMesh.scale.setScalar(weldPulse ? 0.9 + Math.random() * 0.5 : 0.4);
      this.sparks.visible = true;

      for (let i = 0; i < 10; i++) {
        const s = this.sparkSeeds[i];
        const age = (t * 2.8 + s.phase) % 1;
        this.dummy.position.set(
          s.vx * age * 0.55,
          s.vy * age * 0.4 - age * age * 0.45,
          s.vz * age * 0.55,
        );
        this.dummy.scale.setScalar(1 - age * 0.8);
        this.dummy.rotation.set(age * 4, i, age * 2);
        this.dummy.updateMatrix();
        this.sparks.setMatrixAt(i, this.dummy.matrix);
      }
      this.sparks.instanceMatrix.needsUpdate = true;
      this.temperatureC = THREE.MathUtils.lerp(this.temperatureC, 46 + Math.sin(t) * 2.5, delta);
    } else {
      this.cycleProgress = 0;
      this.lerpPose(IDLE_POSE, Math.min(1, delta * 3.5));
      this.arcMat.opacity = 0;
      this.sparks.visible = false;
      this.temperatureC = THREE.MathUtils.lerp(this.temperatureC, 31, delta * 0.5);
    }
  }
}

/**
 * Painting Robot with translucent fan spray mist cone tinted to the car's paint color.
 */
export class PaintingRobot extends RoboticArm {
  private readonly sprayCone: THREE.Mesh;
  private readonly sprayMat: THREE.MeshBasicMaterial;
  private readonly phaseOffset: number;

  constructor(config: RobotArmConfig, mats: FactoryMaterials, phaseOffset = 0) {
    super(config, mats);
    this.phaseOffset = phaseOffset;

    const coneGeo = new THREE.ConeGeometry(0.48, 1.15, 16, 1, true);
    coneGeo.rotateZ(Math.PI / 2);
    coneGeo.translate(0.58, 0, 0);
    this.sprayMat = new THREE.MeshBasicMaterial({
      color: 0xd62828,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.sprayCone = new THREE.Mesh(coneGeo, this.sprayMat);
    this.toolTip.add(this.sprayCone);
  }

  public update(simTime: number, delta: number, isActive: boolean, colorHex: number | null): void {
    this.active = isActive;
    this.setStatusColor(isActive);
    const t = simTime + this.phaseOffset;

    if (isActive && colorHex !== null) {
      const cyc = (t * 0.55) % 1;
      this.cycleProgress = cyc;
      const target: RobotPose = {
        yaw: Math.sin(t * 2.2) * 0.65,
        shoulder: 0.42 + Math.sin(t * 1.4) * 0.16,
        elbow: -0.45 + Math.cos(t * 1.4) * 0.12,
        roll: Math.sin(t * 2.2) * 0.18,
        wristPitch: -0.25 + Math.sin(t * 3.1) * 0.2,
        toolSpin: t * 2,
      };
      this.lerpPose(target, Math.min(1, delta * 7));
      this.sprayMat.color.setHex(colorHex);
      this.sprayMat.opacity = 0.28 + Math.sin(t * 12) * 0.08;
      this.temperatureC = THREE.MathUtils.lerp(this.temperatureC, 28, delta);
    } else {
      this.cycleProgress = 0;
      this.lerpPose(IDLE_POSE, Math.min(1, delta * 3));
      this.sprayMat.opacity = 0;
      this.temperatureC = THREE.MathUtils.lerp(this.temperatureC, 24, delta * 0.5);
    }
  }
}

/**
 * Material Handling & Component Assembly Robot with coordinated pick/place cycles.
 */
export class AssemblyRobot extends RoboticArm {
  private readonly phaseOffset: number;
  private readonly mode: 'material' | 'wheel' | 'interior';

  constructor(
    config: RobotArmConfig,
    mats: FactoryMaterials,
    mode: 'material' | 'wheel' | 'interior',
    phaseOffset = 0,
  ) {
    super(config, mats);
    this.mode = mode;
    this.phaseOffset = phaseOffset;
  }

  public update(simTime: number, delta: number, isActive: boolean): void {
    this.active = isActive;
    this.setStatusColor(isActive);
    const t = simTime + this.phaseOffset;

    if (isActive) {
      const cyc = (t * 0.4) % 1;
      this.cycleProgress = cyc;

      let target: RobotPose;
      if (this.mode === 'material') {
        // Swing from steel sheet stack (-yaw) to input conveyor (0 yaw)
        const swing = Math.sin(cyc * Math.PI * 2);
        target = {
          yaw: swing * 0.95,
          shoulder: 0.38 + (swing > 0 ? 0.24 : 0.14),
          elbow: -0.42 - Math.abs(Math.cos(cyc * Math.PI * 2)) * 0.32,
          roll: 0,
          wristPitch: -0.52,
          toolSpin: swing * 0.4,
        };
      } else if (this.mode === 'wheel') {
        // Align and spin-tighten wheel hubs onto vehicle side
        target = {
          yaw: Math.sin(cyc * Math.PI * 2) * 0.38,
          shoulder: 0.65 + Math.sin(cyc * Math.PI * 4) * 0.08,
          elbow: -0.35 + Math.cos(cyc * Math.PI * 4) * 0.08,
          roll: 0,
          wristPitch: -0.3,
          toolSpin: t * 8,
        };
      } else {
        // Interior drop-in manipulation
        target = {
          yaw: Math.sin(cyc * Math.PI * 2) * 0.3,
          shoulder: 0.25 + (0.5 + 0.5 * Math.sin(cyc * Math.PI * 2)) * 0.45,
          elbow: -0.55 + Math.cos(cyc * Math.PI * 2) * 0.22,
          roll: 0,
          wristPitch: -0.75,
          toolSpin: 0,
        };
      }
      this.lerpPose(target, Math.min(1, delta * 6.5));
      this.temperatureC = THREE.MathUtils.lerp(this.temperatureC, 39 + Math.sin(t) * 1.5, delta);
    } else {
      this.cycleProgress = 0;
      this.lerpPose(IDLE_POSE, Math.min(1, delta * 3));
      this.temperatureC = THREE.MathUtils.lerp(this.temperatureC, 29, delta * 0.5);
    }
  }
}
