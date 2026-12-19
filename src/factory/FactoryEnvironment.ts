import * as THREE from 'three';
import {
  AGV_ROUTES,
  FINISHED_PARKING_SLOTS,
  FLOOR_DEPTH,
  FLOOR_WIDTH,
  ZONES,
} from './FactoryLayout';
import { createZoneDecalTexture, FactoryMaterials } from './materials';

export interface FactoryEnvironmentResult {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds the factory floor slab, extended studio horizon, zone floor decals,
 * AGV lane markings, safety fences (InstancedMesh), electrical cabinets,
 * raw material/battery/wheel storage racks, and back-edge steel columns.
 */
export function buildFactoryEnvironment(
  mats: FactoryMaterials,
  maxAnisotropy: number,
): FactoryEnvironmentResult {
  const group = new THREE.Group();
  group.name = 'factory-environment';
  const disposables: Array<{ dispose: () => void }> = [];

  // Extended studio ground so the factory rests inside an atmospheric horizon, never floating in a void
  const outerGeo = new THREE.PlaneGeometry(340, 340);
  const outerMesh = new THREE.Mesh(outerGeo, mats.outerGround);
  outerMesh.rotation.x = -Math.PI / 2;
  outerMesh.position.y = -0.36;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);
  disposables.push(outerGeo);

  // Main raised concrete floor slab with bevel skirt
  const slabGeo = new THREE.BoxGeometry(FLOOR_WIDTH, 0.35, FLOOR_DEPTH);
  const slab = new THREE.Mesh(slabGeo, mats.floor);
  slab.position.y = -0.175;
  slab.receiveShadow = true;
  group.add(slab);
  disposables.push(slabGeo);

  // Steel slab perimeter curb
  const curbGeo = new THREE.BoxGeometry(FLOOR_WIDTH + 0.5, 0.38, FLOOR_DEPTH + 0.5);
  const curb = new THREE.Mesh(curbGeo, mats.floorEdge);
  curb.position.y = -0.21;
  group.add(curb);
  disposables.push(curbGeo);

  // Safety yellow perimeter line along slab edge
  const edgeMat = new THREE.MeshBasicMaterial({
    color: 0xeab308,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(edgeMat);
  const borderThickness = 0.16;
  const hStripGeo = new THREE.PlaneGeometry(FLOOR_WIDTH - 1.2, borderThickness);
  const vStripGeo = new THREE.PlaneGeometry(borderThickness, FLOOR_DEPTH - 1.2);
  disposables.push(hStripGeo, vStripGeo);
  for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(hStripGeo, edgeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.015, sz * (FLOOR_DEPTH / 2 - 0.6));
    group.add(m);
  }
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(vStripGeo, edgeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(sx * (FLOOR_WIDTH / 2 - 0.6), 0.015, 0);
    group.add(m);
  }

  // ---- Color-Coded Seamless Epoxy Floor Zones ----
  // Base slab = Light Grey epoxy ("Main production")
  const addEpoxyRect = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    mat: THREE.Material,
    borderColor: number,
    borderWidth = 0.09,
    yLevel = 0.008,
  ) => {
    const w = Math.abs(x2 - x1);
    const d = Math.abs(z2 - z1);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const pg = new THREE.PlaneGeometry(w, d);
    const mesh = new THREE.Mesh(pg, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, yLevel, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(pg);

    // Crisp painted epoxy border line around each safety zone
    const bMat = new THREE.MeshBasicMaterial({
      color: borderColor,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const bh = new THREE.PlaneGeometry(w, borderWidth);
    const bv = new THREE.PlaneGeometry(borderWidth, d);
    disposables.push(bMat, bh, bv);
    for (const sz of [z1, z2]) {
      const m = new THREE.Mesh(bh, bMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, yLevel + 0.006, sz);
      group.add(m);
    }
    for (const sx of [x1, x2]) {
      const m = new THREE.Mesh(bv, bMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(sx, yLevel + 0.006, cz);
      group.add(m);
    }
  };

  // RED EPOXY — Restricted Areas (high-risk robotic press, welding, paint/IR oven, HV cabinets)
  addEpoxyRect(-20.0, -12.0, -10.8, -4.8, mats.epoxyRestricted, 0xfacc15, 0.11);  // Zone 1 Press & Material Robots
  addEpoxyRect(-9.8, -12.0, 3.6, -4.8, mats.epoxyRestricted, 0xfacc15, 0.11);     // Zone 2 Spot-Welding Cell
  addEpoxyRect(4.8, -12.0, 17.0, -4.8, mats.epoxyRestricted, 0xfacc15, 0.11);     // Zone 3 Paint Booth & IR Oven
  addEpoxyRect(-23.4, -15.4, 17.8, -14.2, mats.epoxyRestricted, 0xf8fafc, 0.07);  // Rear HV Control Cabinets strip

  // BLUE EPOXY — Workstations (collaborative assembly, inspection, rework & dispatch stations)
  addEpoxyRect(3.8, 4.6, 15.8, 12.2, mats.epoxyWorkstation, 0xf8fafc, 0.09);      // Zone 4 EV Component Workstations
  addEpoxyRect(-4.6, 5.2, 2.4, 11.8, mats.epoxyWorkstation, 0xf8fafc, 0.09);      // Zone 5 Inspection Tunnel
  addEpoxyRect(-9.4, 1.0, -5.0, 4.8, mats.epoxyWorkstation, 0xfacc15, 0.09);      // Zone 5 Rework Bay
  addEpoxyRect(-15.0, 6.0, -11.4, 11.0, mats.epoxyWorkstation, 0xf8fafc, 0.09);   // Zone 6 Dispatch Check

  // BLUE EPOXY — Material Storage (raw steel sheets, battery rack, wheel rack, finished EV bays)
  addEpoxyRect(-24.0, -10.0, -20.2, -4.2, mats.epoxyStorage, 0xfacc15, 0.09);     // Zone 1 Raw Steel Storage
  addEpoxyRect(12.8, -1.2, 17.2, 1.6, mats.epoxyStorage, 0xf8fafc, 0.08);         // EV Battery Pack Rack Storage
  addEpoxyRect(2.8, -1.4, 6.8, 1.0, mats.epoxyStorage, 0xf8fafc, 0.08);           // Wheel & Tire Rack Storage
  addEpoxyRect(-23.6, 2.6, -15.2, 7.1, mats.epoxyStorage, 0xf8fafc, 0.08);        // Finished EV Storage North
  addEpoxyRect(-23.6, 9.9, -15.2, 14.4, mats.epoxyStorage, 0xf8fafc, 0.08);       // Finished EV Storage South

  // GREEN EPOXY — Pedestrian Walkways (safe corridors around factory & central spine)
  addEpoxyRect(-25.8, 14.8, 25.8, 16.2, mats.epoxyWalkway, 0xf8fafc, 0.09);       // Front South Walkway
  addEpoxyRect(-25.4, -14.0, 24.6, -12.6, mats.epoxyWalkway, 0xf8fafc, 0.09);     // Rear North Walkway
  addEpoxyRect(-25.8, -12.6, -24.4, 14.8, mats.epoxyWalkway, 0xf8fafc, 0.09);     // West Side Walkway
  addEpoxyRect(-0.75, -4.2, 0.55, 3.6, mats.epoxyWalkway, 0xf8fafc, 0.08);        // Central Safe Crossing

  // Crisp zebra crosswalk stripes on central green pedestrian crossing ends
  const zebraMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const zebraGeo = new THREE.PlaneGeometry(0.16, 0.65);
  disposables.push(zebraMat, zebraGeo);
  for (const cz of [-3.75, 3.15]) {
    for (let i = 0; i < 4; i++) {
      const zBar = new THREE.Mesh(zebraGeo, zebraMat);
      zBar.rotation.x = -Math.PI / 2;
      zBar.position.set(-0.55 + i * 0.3, 0.018, cz);
      group.add(zBar);
    }
  }

  // Painted zone boundary labels placed cleanly on clear floor aprons
  const zoneLabelGeo = new THREE.PlaneGeometry(7.2, 1.8);
  disposables.push(zoneLabelGeo);
  const labelPositions: Record<number, [number, number]> = {
    1: [-15.8, -4.3],
    2: [-3.2, -4.3],
    3: [10.8, -4.3],
    4: [10.4, 13.4],
    5: [-2.0, 13.4],
    6: [-19.4, 15.5],
  };

  for (const z of ZONES) {
    const tex = createZoneDecalTexture(`0${z.id}`, z.shortName.toUpperCase(), z.accentHex, maxAnisotropy);
    disposables.push(tex);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    disposables.push(mat);
    const decal = new THREE.Mesh(zoneLabelGeo, mat);
    decal.rotation.x = -Math.PI / 2;
    const [lx, lz] = labelPositions[z.id];
    decal.position.set(lx, 0.028, lz);
    group.add(decal);
  }

  // AGV floor track loops (crisp painted guide lines)
  const agvTrackMat = new THREE.LineDashedMaterial({
    color: 0xd97706,
    dashSize: 0.45,
    gapSize: 0.25,
  });
  disposables.push(agvTrackMat);
  for (const route of AGV_ROUTES) {
    const pts = route.waypoints.map((w) => new THREE.Vector3(w.x, 0.025, w.z));
    pts.push(pts[0].clone());
    const lg = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(lg, agvTrackMat);
    line.computeLineDistances();
    group.add(line);
    disposables.push(lg);
  }

  // Zone 6 finished EV parking bay markings
  const parkMat = new THREE.MeshBasicMaterial({
    color: 0x0f766e,
    transparent: true,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const parkGeo = new THREE.PlaneGeometry(2.3, 4.4);
  const parkFillMat = new THREE.MeshBasicMaterial({
    color: 0xccfbf1,
    transparent: true,
    opacity: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const parkLineLong = new THREE.PlaneGeometry(0.1, 4.4);
  const parkLineShort = new THREE.PlaneGeometry(2.3, 0.1);
  disposables.push(parkMat, parkGeo, parkFillMat, parkLineLong, parkLineShort);

  for (const slot of FINISHED_PARKING_SLOTS) {
    const fill = new THREE.Mesh(parkGeo, parkFillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(slot.x, 0.014, slot.z);
    group.add(fill);

    for (const side of [-1.1, 1.1]) {
      const l = new THREE.Mesh(parkLineLong, parkMat);
      l.rotation.x = -Math.PI / 2;
      l.position.set(slot.x + side, 0.02, slot.z);
      group.add(l);
    }
    const endZ = slot.z + (slot.z > 8 ? 2.15 : -2.15);
    const cap = new THREE.Mesh(parkLineShort, parkMat);
    cap.rotation.x = -Math.PI / 2;
    cap.position.set(slot.x, 0.02, endZ);
    group.add(cap);
  }

  // Instanced safety fence posts around key robot work cells (back side + corners)
  const postPositions: Array<[number, number]> = [];
  const railSegments: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    // Zone 1 raw material back safety fence
    { x1: -23.5, z1: -12.2, x2: -11.5, z2: -12.2 },
    // Zone 2 welding cell back fence
    { x1: -9.8, z1: -12.2, x2: 3.4, z2: -12.2 },
    // Zone 4 component cell front fence
    { x1: 4.5, z1: 12.6, x2: 18.0, z2: 12.6 },
    // Zone 5 inspection cell outer rail
    { x1: -5.5, z1: 12.6, x2: 3.2, z2: 12.6 },
    // East curve perimeter barrier
    { x1: 25.4, z1: -8.0, x2: 25.4, z2: 8.0 },
  ];

  const railPostGeo = new THREE.BoxGeometry(0.11, 1.05, 0.11);
  const railBarGeo = new THREE.BoxGeometry(1, 0.06, 0.06);
  const meshPanelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.5,
    metalness: 0.6,
    transparent: true,
    opacity: 0.35,
  });
  disposables.push(railPostGeo, railBarGeo, meshPanelMat);

  for (const seg of railSegments) {
    const len = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1);
    const count = Math.max(2, Math.round(len / 2.6) + 1);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      postPositions.push([seg.x1 + (seg.x2 - seg.x1) * t, seg.z1 + (seg.z2 - seg.z1) * t]);
    }
    const cx = (seg.x1 + seg.x2) / 2;
    const cz = (seg.z1 + seg.z2) / 2;
    const angle = Math.atan2(seg.z2 - seg.z1, seg.x2 - seg.x1);
    for (const y of [0.5, 0.98]) {
      const bar = new THREE.Mesh(railBarGeo, mats.safetyYellow);
      bar.position.set(cx, y, cz);
      bar.scale.x = len;
      bar.rotation.y = -angle;
      group.add(bar);
    }
    const panelGeo = new THREE.PlaneGeometry(len, 0.72);
    disposables.push(panelGeo);
    const panel = new THREE.Mesh(panelGeo, meshPanelMat);
    panel.position.set(cx, 0.55, cz);
    panel.rotation.y = -angle;
    group.add(panel);
  }

  const postsInstanced = new THREE.InstancedMesh(railPostGeo, mats.safetyYellow, postPositions.length);
  postsInstanced.castShadow = true;
  const dummy = new THREE.Object3D();
  postPositions.forEach(([x, z], i) => {
    dummy.position.set(x, 0.525, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postsInstanced.setMatrixAt(i, dummy.matrix);
  });
  postsInstanced.instanceMatrix.needsUpdate = true;
  postsInstanced.computeBoundingSphere();
  group.add(postsInstanced);
  disposables.push(railPostGeo);

  // Electrical control cabinets placed neatly along the rear perimeter
  const cabGeo = new THREE.BoxGeometry(1.1, 2.0, 0.75);
  const cabMats = [
    mats.cabinetBody,
    mats.cabinetBody,
    mats.cabinetBody,
    mats.cabinetBody,
    mats.cabinetFace,
    mats.cabinetBody,
  ];
  disposables.push(cabGeo);
  const cabinetCoords: Array<[number, number]> = [
    [-22.2, -14.8],
    [-10.4, -14.8],
    [3.8, -14.8],
    [16.2, -14.8],
    [22.8, 12.2],
  ];
  for (const [x, z] of cabinetCoords) {
    const cab = new THREE.Mesh(cabGeo, cabMats);
    cab.position.set(x, 1.0, z);
    cab.castShadow = true;
    cab.receiveShadow = true;
    group.add(cab);
  }

  // Raw steel sheet pallets (Zone 1 feeder staging)
  const palletGeo = new THREE.BoxGeometry(2.1, 0.16, 1.45);
  const sheetGeo = new THREE.BoxGeometry(1.9, 0.05, 1.25);
  disposables.push(palletGeo, sheetGeo);
  const sheetStacks: Array<[number, number, number]> = [
    [-23.2, -8.5, 9],
    [-23.2, -6.2, 6],
    [-21.5, -4.7, 5],
  ];
  for (const [sx, sz, count] of sheetStacks) {
    const pallet = new THREE.Mesh(palletGeo, mats.palletWood);
    pallet.position.set(sx, 0.08, sz);
    pallet.castShadow = true;
    pallet.receiveShadow = true;
    group.add(pallet);
    for (let i = 0; i < count; i++) {
      const sheet = new THREE.Mesh(sheetGeo, mats.rawSteelSheet);
      sheet.position.set(sx, 0.19 + i * 0.06, sz);
      sheet.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.015;
      sheet.castShadow = true;
      group.add(sheet);
    }
  }

  // EV Battery Pack Staging Rack (Zone 4 supply near AGV #02 loop)
  const rackPostGeo = new THREE.BoxGeometry(0.12, 2.3, 0.12);
  const rackShelfGeo = new THREE.BoxGeometry(3.2, 0.08, 1.5);
  const packGeo = new THREE.BoxGeometry(1.25, 0.22, 0.9);
  const cellAccentGeo = new THREE.BoxGeometry(1.05, 0.05, 0.72);
  disposables.push(rackPostGeo, rackShelfGeo, packGeo, cellAccentGeo);

  const buildBatteryRack = (rx: number, rz: number) => {
    const rack = new THREE.Group();
    rack.position.set(rx, 0, rz);
    for (const px of [-1.52, 1.52]) {
      for (const pz of [-0.68, 0.68]) {
        const p = new THREE.Mesh(rackPostGeo, mats.darkSteel);
        p.position.set(px, 1.15, pz);
        p.castShadow = true;
        rack.add(p);
      }
    }
    for (const sy of [0.35, 1.15, 1.95]) {
      const shelf = new THREE.Mesh(rackShelfGeo, mats.safetyOrange);
      shelf.position.y = sy;
      shelf.receiveShadow = true;
      rack.add(shelf);
      for (const bx of [-0.75, 0.75]) {
        const pack = new THREE.Mesh(packGeo, mats.batteryPack);
        pack.position.set(bx, sy + 0.15, 0);
        pack.castShadow = true;
        rack.add(pack);
        const top = new THREE.Mesh(cellAccentGeo, mats.copper);
        top.position.set(bx, sy + 0.27, 0);
        rack.add(top);
      }
    }
    group.add(rack);
  };
  buildBatteryRack(15.0, 0.2);

  // Wheel staging rack near AGV #03 loop
  const tireGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.24, 10);
  rimGeo.rotateZ(Math.PI / 2);
  disposables.push(tireGeo, rimGeo);

  const wheelRack = new THREE.Group();
  wheelRack.position.set(4.8, 0, -0.2);
  for (const px of [-1.4, 1.4]) {
    for (const pz of [-0.55, 0.55]) {
      const p = new THREE.Mesh(rackPostGeo, mats.darkSteel);
      p.position.set(px, 1.0, pz);
      p.scale.y = 0.85;
      p.castShadow = true;
      wheelRack.add(p);
    }
  }
  for (const sy of [0.45, 1.3]) {
    const shelf = new THREE.Mesh(rackShelfGeo, mats.steel);
    shelf.scale.set(0.92, 1, 0.78);
    shelf.position.y = sy;
    wheelRack.add(shelf);
    for (let i = 0; i < 6; i++) {
      const wx = -1.0 + i * 0.4;
      const t = new THREE.Mesh(tireGeo, mats.tire);
      t.position.set(wx, sy + 0.36, 0);
      t.castShadow = true;
      wheelRack.add(t);
      const r = new THREE.Mesh(rimGeo, mats.alloy);
      r.position.set(wx, sy + 0.36, 0);
      wheelRack.add(r);
    }
  }
  group.add(wheelRack);

  // Subtle architectural back-edge I-beam columns (leaves front & top completely open!)
  const colGeo = new THREE.BoxGeometry(0.55, 7.6, 0.55);
  const footGeo = new THREE.BoxGeometry(0.95, 0.18, 0.95);
  const topBeamGeo = new THREE.BoxGeometry(FLOOR_WIDTH - 4, 0.45, 0.45);
  disposables.push(colGeo, footGeo, topBeamGeo);
  for (const cx of [-24.5, -12.2, 0, 12.2, 24.5]) {
    const col = new THREE.Mesh(colGeo, mats.darkSteel);
    col.position.set(cx, 3.8, -15.8);
    col.castShadow = true;
    group.add(col);
    const foot = new THREE.Mesh(footGeo, mats.safetyYellow);
    foot.position.set(cx, 0.09, -15.8);
    group.add(foot);
  }
  const beam = new THREE.Mesh(topBeamGeo, mats.steel);
  beam.position.set(0, 7.6, -15.8);
  group.add(beam);

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
