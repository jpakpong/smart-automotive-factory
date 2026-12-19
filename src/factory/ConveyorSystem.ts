import * as THREE from 'three';
import {
  BELT_WIDTH,
  CONVEYOR_Y,
  CURVE_RADIUS,
  LANE_BOTTOM_Z,
  LANE_END_X,
  LANE_START_X,
  LANE_TOP_Z,
  LANE_TURN_X,
  REWORK_BAY_POS,
} from './FactoryLayout';
import { FactoryMaterials } from './materials';

export interface ConveyorSegmentMeta {
  id: string;
  code: string;
  title: string;
  zoneId: 1 | 2 | 3 | 4 | 5 | 6;
  location: string;
  speedMs: number;
  focusPoint: [number, number, number];
}

export interface ConveyorSystemResult {
  group: THREE.Group;
  clickTargets: Array<{ mesh: THREE.Object3D; meta: ConveyorSegmentMeta }>;
  updateBeltScroll: (delta: number, speedMultiplier: number) => void;
  dispose: () => void;
}

export function buildConveyorSystem(mats: FactoryMaterials): ConveyorSystemResult {
  const group = new THREE.Group();
  group.name = 'conveyor-system';
  const disposables: Array<{ dispose: () => void }> = [];
  const clickTargets: Array<{ mesh: THREE.Object3D; meta: ConveyorSegmentMeta }> = [];

  const legGeo = new THREE.BoxGeometry(0.18, CONVEYOR_Y - 0.14, 0.18);
  const footGeo = new THREE.BoxGeometry(0.32, 0.06, 0.32);
  const rollerGeo = new THREE.CylinderGeometry(0.08, 0.08, BELT_WIDTH + 0.1, 8);
  rollerGeo.rotateX(Math.PI / 2);
  disposables.push(legGeo, footGeo, rollerGeo);

  const buildStraight = (
    id: string,
    code: string,
    title: string,
    zoneId: 1 | 2 | 3 | 4 | 5 | 6,
    location: string,
    xStart: number,
    xEnd: number,
    z: number,
    reverseUV = false,
  ) => {
    const length = Math.abs(xEnd - xStart);
    const cx = (xStart + xEnd) / 2;
    const segGroup = new THREE.Group();

    // Belt top surface
    const beltGeo = new THREE.BoxGeometry(length, 0.12, BELT_WIDTH);
    const beltMat = mats.belt.clone();
    beltMat.map = mats.beltTexture;
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.set(cx, CONVEYOR_Y - 0.06, z);
    belt.receiveShadow = true;
    belt.castShadow = true;
    if (reverseUV) belt.rotation.y = Math.PI;
    segGroup.add(belt);
    disposables.push(beltGeo, beltMat);

    // Side rails (steel frame + yellow bumper stripe)
    const railGeo = new THREE.BoxGeometry(length, 0.24, 0.16);
    const stripeGeo = new THREE.BoxGeometry(length, 0.07, 0.18);
    disposables.push(railGeo, stripeGeo);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, mats.steel);
      rail.position.set(cx, CONVEYOR_Y - 0.04, z + side * (BELT_WIDTH / 2 + 0.08));
      rail.castShadow = true;
      segGroup.add(rail);

      const stripe = new THREE.Mesh(stripeGeo, mats.safetyYellow);
      stripe.position.set(cx, CONVEYOR_Y + 0.06, z + side * (BELT_WIDTH / 2 + 0.08));
      segGroup.add(stripe);
    }

    // Support legs every ~3.2m
    const legCount = Math.max(2, Math.floor(length / 3.2) + 1);
    for (let i = 0; i < legCount; i++) {
      const lx = Math.min(xStart, xEnd) + (length * i) / (legCount - 1);
      for (const side of [-1, 1]) {
        const lz = z + side * (BELT_WIDTH / 2 - 0.05);
        const leg = new THREE.Mesh(legGeo, mats.darkSteel);
        leg.position.set(lx, (CONVEYOR_Y - 0.14) / 2, lz);
        leg.castShadow = true;
        segGroup.add(leg);

        const foot = new THREE.Mesh(footGeo, mats.anodized);
        foot.position.set(lx, 0.03, lz);
        segGroup.add(foot);
      }
    }

    group.add(segGroup);
    clickTargets.push({
      mesh: belt,
      meta: {
        id,
        code,
        title,
        zoneId,
        location,
        speedMs: 0.82,
        focusPoint: [cx, CONVEYOR_Y + 0.4, z],
      },
    });
  };

  // Back lane segments (Zone 1 → Zone 2 → Zone 3)
  buildStraight('conv-01', 'CONVEYOR #01', 'Input Material Conveyor', 1, 'Zone 1: Raw Material Handling', LANE_START_X, -10.5, LANE_TOP_Z);
  buildStraight('conv-02', 'CONVEYOR #02', 'Body Welding Transfer Line', 2, 'Zone 2: Body Assembly', -10.5, 3.5, LANE_TOP_Z);
  buildStraight('conv-03', 'CONVEYOR #03', 'Paint & Cure Conveyor', 3, 'Zone 3: Painting', 3.5, LANE_TURN_X, LANE_TOP_Z);

  // Smooth semicircular curved conveyor connecting Zone 3 → Zone 4
  const curveInner = CURVE_RADIUS - BELT_WIDTH / 2;
  const curveOuter = CURVE_RADIUS + BELT_WIDTH / 2;
  const curveShape = new THREE.Shape();
  curveShape.absarc(0, 0, curveOuter, -Math.PI / 2, Math.PI / 2, false);
  curveShape.absarc(0, 0, curveInner, Math.PI / 2, -Math.PI / 2, true);
  curveShape.closePath();

  const curveGeo = new THREE.ExtrudeGeometry(curveShape, {
    depth: 0.14,
    bevelEnabled: false,
    curveSegments: 32,
  });
  curveGeo.rotateX(Math.PI / 2);
  const curveMesh = new THREE.Mesh(curveGeo, mats.darkSteel);
  curveMesh.position.set(LANE_TURN_X, CONVEYOR_Y, 0);
  curveMesh.castShadow = true;
  curveMesh.receiveShadow = true;
  group.add(curveMesh);
  disposables.push(curveGeo);

  // Curved steel rollers arrayed around the turn (InstancedMesh)
  const curveRollersCount = 24;
  const curveRollerGeo = new THREE.CylinderGeometry(0.07, 0.07, BELT_WIDTH - 0.12, 8);
  const curveRollers = new THREE.InstancedMesh(curveRollerGeo, mats.aluminum, curveRollersCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < curveRollersCount; i++) {
    const t = i / (curveRollersCount - 1);
    const a = -Math.PI / 2 + t * Math.PI;
    dummy.position.set(
      LANE_TURN_X + Math.cos(a) * CURVE_RADIUS,
      CONVEYOR_Y + 0.02,
      Math.sin(a) * CURVE_RADIUS,
    );
    dummy.rotation.set(0, -a, Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    curveRollers.setMatrixAt(i, dummy.matrix);
  }
  curveRollers.instanceMatrix.needsUpdate = true;
  curveRollers.computeBoundingSphere();
  group.add(curveRollers);
  disposables.push(curveRollerGeo);

  // Curved outer & inner guide rails + legs
  const buildArcRail = (r: number, height: number, mat: THREE.Material, y: number) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r + 0.09, -Math.PI / 2, Math.PI / 2, false);
    s.absarc(0, 0, r - 0.09, Math.PI / 2, -Math.PI / 2, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 32 });
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(LANE_TURN_X, y, 0);
    m.castShadow = true;
    group.add(m);
    disposables.push(g);
  };
  buildArcRail(curveOuter + 0.08, 0.24, mats.steel, CONVEYOR_Y + 0.1);
  buildArcRail(curveInner - 0.08, 0.24, mats.steel, CONVEYOR_Y + 0.1);
  buildArcRail(curveOuter + 0.08, 0.06, mats.safetyYellow, CONVEYOR_Y + 0.13);

  for (let i = 0; i <= 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI;
    for (const r of [curveInner + 0.12, curveOuter - 0.12]) {
      const lx = LANE_TURN_X + Math.cos(a) * r;
      const lz = Math.sin(a) * r;
      const leg = new THREE.Mesh(legGeo, mats.darkSteel);
      leg.position.set(lx, (CONVEYOR_Y - 0.14) / 2, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  clickTargets.push({
    mesh: curveMesh,
    meta: {
      id: 'conv-curve',
      code: 'CONVEYOR #03B',
      title: 'Curved Transfer Roller Bed',
      zoneId: 3,
      location: 'Zone 3 → Zone 4 Transfer',
      speedMs: 0.78,
      focusPoint: [LANE_TURN_X + CURVE_RADIUS, CONVEYOR_Y + 0.5, 0],
    },
  });

  // Front lane segments (Zone 4 → Zone 5 → Zone 6)
  buildStraight('conv-04', 'CONVEYOR #04', 'Component Assembly Line', 4, 'Zone 4: Component Assembly', 3.5, LANE_TURN_X, LANE_BOTTOM_Z, true);
  buildStraight('conv-05', 'CONVEYOR #05', 'Quality Inspection Conveyor', 5, 'Zone 5: Quality Inspection', -9.2, 3.5, LANE_BOTTOM_Z, true);
  buildStraight('conv-06', 'CONVEYOR #06', 'Finished Vehicle Exit Line', 6, 'Zone 6: Finished Vehicle Handling', LANE_END_X, -9.2, LANE_BOTTOM_Z, true);

  // Rework spur conveyor leading north from Zone 5 diverter (-7.2, 8.5) → (-7.2, 3.0)
  const spurLen = LANE_BOTTOM_Z - REWORK_BAY_POS.z;
  const spurGeo = new THREE.BoxGeometry(2.1, 0.12, spurLen);
  const spur = new THREE.Mesh(spurGeo, mats.darkSteel);
  spur.position.set(REWORK_BAY_POS.x, CONVEYOR_Y - 0.08, (LANE_BOTTOM_Z + REWORK_BAY_POS.z) / 2);
  spur.receiveShadow = true;
  spur.castShadow = true;
  group.add(spur);
  disposables.push(spurGeo);

  const spurRailGeo = new THREE.BoxGeometry(0.14, 0.2, spurLen);
  disposables.push(spurRailGeo);
  for (const sx of [-1.1, 1.1]) {
    const r = new THREE.Mesh(spurRailGeo, mats.safetyYellow);
    r.position.set(REWORK_BAY_POS.x + sx, CONVEYOR_Y - 0.01, (LANE_BOTTOM_Z + REWORK_BAY_POS.z) / 2);
    group.add(r);
  }
  for (const sz of [3.4, 5.8]) {
    for (const sx of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(legGeo, mats.darkSteel);
      leg.position.set(REWORK_BAY_POS.x + sx, (CONVEYOR_Y - 0.14) / 2, sz);
      group.add(leg);
    }
  }

  return {
    group,
    clickTargets,
    updateBeltScroll: (delta: number, speedMultiplier: number) => {
      // Smooth continuous scroll in travel direction
      mats.beltTexture.offset.x -= delta * 0.65 * speedMultiplier;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
