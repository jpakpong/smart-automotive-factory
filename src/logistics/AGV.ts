import * as THREE from 'three';
import { AgvRouteDef } from '../factory/FactoryLayout';
import { FactoryMaterials } from '../factory/materials';

/**
 * Autonomous Guided Vehicle (AGV) that smoothly navigates predefined closed waypoint
 * routes, decelerates/stops at loading and unloading points, rotates smoothly at turns,
 * and shows live operational status lighting.
 */
export class AGVUnit {
  public readonly route: AgvRouteDef;
  public readonly group: THREE.Group;
  public readonly clickProxy: THREE.Mesh;

  private readonly statusMat: THREE.MeshStandardMaterial;
  private readonly cargoMesh: THREE.Group;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private wpIndex = 0;
  private waitTimer = 0;
  private currentSpeed = 0;
  public isMoving = true;
  public batteryLevel = 92;
  public currentTask: string;

  private readonly _pos = new THREE.Vector3();
  private readonly _target = new THREE.Vector3();
  private readonly _dir = new THREE.Vector3();

  constructor(route: AgvRouteDef, mats: FactoryMaterials, initialProgress = 0) {
    this.route = route;
    this.currentTask = route.task;
    this.batteryLevel = 82 + Math.floor(Math.random() * 16);

    this.group = new THREE.Group();
    this.group.name = route.id;

    // Composite low-poly industrial AGV body (6+ distinct parts)
    const bumperGeo = new THREE.BoxGeometry(1.56, 0.12, 1.02);
    const bodyGeo = new THREE.BoxGeometry(1.42, 0.24, 0.92);
    const deckGeo = new THREE.BoxGeometry(1.26, 0.06, 0.8);
    const accentGeo = new THREE.BoxGeometry(1.44, 0.07, 0.94);
    const wheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10);
    wheelGeo.rotateX(Math.PI / 2);
    const lidarGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.11, 12);
    const accentMat = new THREE.MeshStandardMaterial({
      color: route.accentColor,
      roughness: 0.35,
      metalness: 0.25,
    });
    this.statusMat = mats.statusGreen.clone();
    this.disposables.push(bumperGeo, bodyGeo, deckGeo, accentGeo, wheelGeo, lidarGeo, accentMat, this.statusMat);

    const bumper = new THREE.Mesh(bumperGeo, mats.rubber);
    bumper.position.y = 0.09;
    bumper.castShadow = true;
    this.group.add(bumper);

    const body = new THREE.Mesh(bodyGeo, mats.assemblyWhite);
    body.position.y = 0.24;
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    const accent = new THREE.Mesh(accentGeo, accentMat);
    accent.position.y = 0.2;
    this.group.add(accent);

    const deck = new THREE.Mesh(deckGeo, mats.anodized);
    deck.position.y = 0.39;
    this.group.add(deck);

    // 4 wheels seated at y = 0.11 (flush with ground y = 0)
    for (const wx of [-0.46, 0.46]) {
      for (const wz of [-0.44, 0.44]) {
        const w = new THREE.Mesh(wheelGeo, mats.tire);
        w.position.set(wx, 0.11, wz);
        this.group.add(w);
      }
    }

    // Front LiDAR dome & status LED strip
    const lidar = new THREE.Mesh(lidarGeo, this.statusMat);
    lidar.position.set(0.6, 0.42, 0);
    this.group.add(lidar);

    // Cargo load carried on top deck
    this.cargoMesh = new THREE.Group();
    this.cargoMesh.position.y = 0.42;
    this.buildCargo(route.cargo, mats);
    this.group.add(this.cargoMesh);

    // Click proxy for snappy raycasting
    const proxyGeo = new THREE.BoxGeometry(1.7, 1.0, 1.2);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.clickProxy = new THREE.Mesh(proxyGeo, proxyMat);
    this.clickProxy.position.y = 0.48;
    this.group.add(this.clickProxy);
    this.disposables.push(proxyGeo, proxyMat);

    // Initialize along loop so AGVs start spread out
    const startIdx = Math.floor(initialProgress * route.waypoints.length) % route.waypoints.length;
    this.wpIndex = (startIdx + 1) % route.waypoints.length;
    const p = route.waypoints[startIdx];
    this._pos.set(p.x, 0, p.z);
    this.group.position.copy(this._pos);
    const next = route.waypoints[this.wpIndex];
    this.group.rotation.y = -Math.atan2(next.z - p.z, next.x - p.x);
    this.cargoMesh.visible = this.isOnLoadedLeg(startIdx);
  }

  private buildCargo(type: AgvRouteDef['cargo'], mats: FactoryMaterials): void {
    if (type === 'steel') {
      const sheetGeo = new THREE.BoxGeometry(0.95, 0.06, 0.62);
      this.disposables.push(sheetGeo);
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(sheetGeo, mats.rawSteelSheet);
        s.position.y = 0.04 + i * 0.065;
        s.castShadow = true;
        this.cargoMesh.add(s);
      }
    } else if (type === 'battery') {
      const packGeo = new THREE.BoxGeometry(0.98, 0.16, 0.66);
      const busGeo = new THREE.BoxGeometry(0.76, 0.04, 0.18);
      this.disposables.push(packGeo, busGeo);
      const p = new THREE.Mesh(packGeo, mats.batteryPack);
      p.position.y = 0.09;
      p.castShadow = true;
      this.cargoMesh.add(p);
      const b = new THREE.Mesh(busGeo, mats.copper);
      b.position.y = 0.19;
      this.cargoMesh.add(b);
    } else if (type === 'wheels') {
      const tGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12);
      const rGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8);
      this.disposables.push(tGeo, rGeo);
      for (const sx of [-0.26, 0.26]) {
        const t = new THREE.Mesh(tGeo, mats.tire);
        t.position.set(sx, 0.09, 0);
        t.castShadow = true;
        this.cargoMesh.add(t);
        const r = new THREE.Mesh(rGeo, mats.alloy);
        r.position.set(sx, 0.09, 0);
        this.cargoMesh.add(r);
      }
    } else {
      const crateGeo = new THREE.BoxGeometry(0.72, 0.34, 0.56);
      this.disposables.push(crateGeo);
      const c = new THREE.Mesh(crateGeo, mats.safetyYellow);
      c.position.y = 0.18;
      c.castShadow = true;
      this.cargoMesh.add(c);
    }
  }

  public update(delta: number, isSimRunning: boolean): void {
    if (!isSimRunning) {
      this.isMoving = false;
      return;
    }

    if (this.waitTimer > 0) {
      this.waitTimer -= delta;
      this.isMoving = false;
      this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, 0, delta * 8);
      if (this.wpIndex === this.route.dropoffIndex) {
        this.currentTask = 'Unloading at Station';
      } else if (this.wpIndex === this.route.pickupIndex) {
        this.currentTask = 'Loading Cargo';
      } else {
        this.currentTask = 'Staging';
      }
      this.statusMat.color.setHex(0xfacc15);
      this.statusMat.emissive.setHex(0xeab308);
      if (this.waitTimer <= 0) {
        if (this.wpIndex === this.route.pickupIndex) {
          this.cargoMesh.visible = true;
        } else if (this.wpIndex === this.route.dropoffIndex) {
          this.cargoMesh.visible = false;
        }
        this.wpIndex = (this.wpIndex + 1) % this.route.waypoints.length;
      }
      return;
    }

    const wp = this.route.waypoints[this.wpIndex];
    this._target.set(wp.x, 0, wp.z);
    this._dir.subVectors(this._target, this._pos);
    const dist = this._dir.length();

    if (dist < 0.12) {
      this._pos.copy(this._target);
      this.group.position.copy(this._pos);
      this.waitTimer = wp.wait ?? 0;
      if (this.waitTimer <= 0) {
        if (this.wpIndex === this.route.pickupIndex) {
          this.cargoMesh.visible = true;
        } else if (this.wpIndex === this.route.dropoffIndex) {
          this.cargoMesh.visible = false;
        }
        this.wpIndex = (this.wpIndex + 1) % this.route.waypoints.length;
      }
      return;
    }

    this._dir.normalize();
    const desiredYaw = -Math.atan2(this._dir.z, this._dir.x);
    let diff = desiredYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, delta * 7.5);

    // Smooth deceleration when approaching a stop waypoint
    const targetSpeed = dist < 1.3 && (wp.wait ?? 0) > 0.3
      ? Math.max(0.7, this.route.speed * (dist / 1.3))
      : this.route.speed;
    this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, targetSpeed, Math.min(1, delta * 6));

    const step = Math.min(dist, this.currentSpeed * delta);
    this._pos.addScaledVector(this._dir, step);
    this.group.position.copy(this._pos);
    this.isMoving = true;
    this.currentTask = this.cargoMesh.visible ? this.route.task : 'Returning Empty';
    this.statusMat.color.setHex(0x22c55e);
    this.statusMat.emissive.setHex(0x16a34a);

    // Gentle battery drain & auto-recharge at depot stop
    this.batteryLevel = Math.max(38, this.batteryLevel - delta * 0.08);
    if (this.wpIndex === 0 && this.batteryLevel < 95) {
      this.batteryLevel = Math.min(100, this.batteryLevel + delta * 0.5);
    }
  }

  private isOnLoadedLeg(startIdx: number): boolean {
    const p = this.route.pickupIndex;
    const d = this.route.dropoffIndex;
    if (p < d) {
      return startIdx >= p && startIdx < d;
    }
    return startIdx >= p || startIdx < d;
  }

  public reset(initialProgress = 0): void {
    const startIdx = Math.floor(initialProgress * this.route.waypoints.length) % this.route.waypoints.length;
    this.wpIndex = (startIdx + 1) % this.route.waypoints.length;
    this.waitTimer = 0;
    this.currentSpeed = 0;
    const p = this.route.waypoints[startIdx];
    this._pos.set(p.x, 0, p.z);
    this.group.position.copy(this._pos);
    const next = this.route.waypoints[this.wpIndex];
    this.group.rotation.y = -Math.atan2(next.z - p.z, next.x - p.x);
    this.cargoMesh.visible = this.isOnLoadedLeg(startIdx);
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
