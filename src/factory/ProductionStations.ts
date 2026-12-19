import * as THREE from 'three';
import {
  CONVEYOR_Y,
  LANE_BOTTOM_Z,
  LANE_TOP_Z,
  REWORK_BAY_POS,
} from './FactoryLayout';
import { FactoryMaterials } from './materials';

export interface StationHandle {
  id: string;
  code: string;
  title: string;
  type: string;
  location: string;
  zoneId: 1 | 2 | 3 | 4 | 5 | 6;
  focusPoint: [number, number, number];
  mesh: THREE.Object3D;
}

export interface ProductionStationsResult {
  group: THREE.Group;
  stations: StationHandle[];
  update: (simTime: number, opts: {
    pressActive: boolean;
    turntableActive: boolean;
    paintColorHex: number | null;
    cureActive: boolean;
    batteryLiftActive: boolean;
    scanActive: boolean;
    lastInspection: 'PASS' | 'REWORK' | null;
  }) => void;
  dispose: () => void;
}

function createSignTexture(title: string, subtitle: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 16, 128);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 44px Barlow, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 36, 52);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 24px IBM Plex Mono, monospace';
  ctx.fillText(subtitle, 36, 94);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAndonStack(
  mats: FactoryMaterials,
  disposables: Array<{ dispose: () => void }>,
  greenMat: THREE.MeshStandardMaterial,
  amberMat: THREE.MeshStandardMaterial,
  redMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const stack = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.95, 10);
  const capGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.06, 14);
  const lensGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.17, 14);
  const dividerGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.03, 14);
  disposables.push(poleGeo, capGeo, lensGeo, dividerGeo);

  const pole = new THREE.Mesh(poleGeo, mats.aluminum);
  pole.position.y = 0.475;
  stack.add(pole);

  const base = new THREE.Mesh(capGeo, mats.anodized);
  base.position.y = 0.95;
  stack.add(base);

  const g = new THREE.Mesh(lensGeo, greenMat);
  g.position.y = 1.07;
  stack.add(g);

  const d1 = new THREE.Mesh(dividerGeo, mats.anodized);
  d1.position.y = 1.17;
  stack.add(d1);

  const a = new THREE.Mesh(lensGeo, amberMat);
  a.position.y = 1.27;
  stack.add(a);

  const d2 = new THREE.Mesh(dividerGeo, mats.anodized);
  d2.position.y = 1.37;
  stack.add(d2);

  const r = new THREE.Mesh(lensGeo, redMat);
  r.position.y = 1.47;
  stack.add(r);

  const top = new THREE.Mesh(capGeo, mats.anodized);
  top.position.y = 1.58;
  stack.add(top);

  return stack;
}

/**
 * Constructs detailed industrial manufacturing stations across Zones 1–6:
 * - Zone 1: 2,500-Ton Servo Hydraulic Stamping Press with tie-rods, accumulators & HMI pedestal
 * - Zone 2: Rotary Body Framing Fixture with articulated servo clamps, extraction hood & busway
 * - Zone 3: Mullioned Glass Paint Booth with HEPA plenum, exhaust scrubbers, paint canisters & ribbed IR Oven
 * - Zone 4: Articulated X-pattern EV Battery Scissor Lift with pit base, nutrunner boom & inverter cabinet
 * - Zone 5: Mullioned Machine Vision Tunnel with metrology arch, vision pods, laser plane & equipped Rework Bay
 * - Zone 6: Dispatch Portal Arch with LED sign board, photocell bollards & wheel stops
 */
export function buildProductionStations(mats: FactoryMaterials): ProductionStationsResult {
  const group = new THREE.Group();
  group.name = 'production-stations';
  const stations: StationHandle[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Shared sign material helper
  const makeSign = (title: string, subtitle: string, accent: string, w: number, h: number) => {
    const tex = createSignTexture(title, subtitle, accent);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.15 });
    const geo = new THREE.BoxGeometry(w, h, 0.1);
    disposables.push(tex, mat, geo);
    return new THREE.Mesh(geo, mat);
  };

  // ---------------------------------------------------------------------------
  // ZONE 1: Hydraulic Stamping Press (X = -17.5, Z = -8.5)
  // ---------------------------------------------------------------------------
  const press = new THREE.Group();
  press.position.set(-17.5, 0, LANE_TOP_Z);

  const pressFootGeo = new THREE.BoxGeometry(0.95, 0.24, 1.0);
  const pressColGeo = new THREE.BoxGeometry(0.58, 4.15, 0.68);
  const tieRodGeo = new THREE.CylinderGeometry(0.11, 0.11, 4.15, 12);
  const pressCrownGeo = new THREE.BoxGeometry(3.55, 0.85, 4.3);
  const crownCapGeo = new THREE.BoxGeometry(3.0, 0.48, 3.3);
  const accumGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.35, 16);
  const pressRamGeo = new THREE.BoxGeometry(2.55, 0.56, 2.75);
  const pistonGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.9, 16);
  const auxPistonGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.9, 12);
  const dieGeo = new THREE.BoxGeometry(2.15, 0.2, 2.25);
  const bolsterGeo = new THREE.BoxGeometry(3.2, 0.28, 2.9);
  const pipeGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.1, 8);
  disposables.push(
    pressFootGeo, pressColGeo, tieRodGeo, pressCrownGeo, crownCapGeo,
    accumGeo, pressRamGeo, pistonGeo, auxPistonGeo, dieGeo, bolsterGeo, pipeGeo,
  );

  // Heavy base bolster slab with hazard edge
  const bolster = new THREE.Mesh(bolsterGeo, mats.anodized);
  bolster.position.y = 0.14;
  bolster.receiveShadow = true;
  press.add(bolster);
  const bolsterTrim = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.1, 2.96), mats.hazard);
  bolsterTrim.position.y = 0.08;
  press.add(bolsterTrim);
  disposables.push(bolsterTrim.geometry);

  // Four main columns + chrome tie-rod guide shafts + bolted baseplates
  for (const sx of [-1.32, 1.32]) {
    for (const sz of [-1.72, 1.72]) {
      const foot = new THREE.Mesh(pressFootGeo, mats.anodized);
      foot.position.set(sx, 0.12, sz);
      press.add(foot);
      const col = new THREE.Mesh(pressColGeo, mats.steel);
      col.position.set(sx, 2.15, sz);
      col.castShadow = true;
      press.add(col);
      const rod = new THREE.Mesh(tieRodGeo, mats.aluminum);
      rod.position.set(sx * 0.72, 2.15, sz * 0.76);
      press.add(rod);
    }
  }

  // Stepped crown housing + safety stripe + top hydraulic accumulators
  const crown = new THREE.Mesh(pressCrownGeo, mats.darkSteel);
  crown.position.y = 4.45;
  crown.castShadow = true;
  press.add(crown);

  const crownCap = new THREE.Mesh(crownCapGeo, mats.steel);
  crownCap.position.y = 5.1;
  crownCap.castShadow = true;
  press.add(crownCap);

  const crownStripe = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 4.35), mats.safetyYellow);
  crownStripe.position.y = 4.08;
  press.add(crownStripe);
  disposables.push(crownStripe.geometry);

  // Dual hydraulic accumulator cylinders & pressure feed pipes
  for (const ax of [-0.95, 0.95]) {
    const acc = new THREE.Mesh(accumGeo, mats.safetyOrange);
    acc.position.set(ax, 5.75, -0.75);
    acc.castShadow = true;
    press.add(acc);
    const accCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), mats.anodized);
    accCap.scale.y = 0.5;
    accCap.position.set(ax, 6.42, -0.75);
    press.add(accCap);
    disposables.push(accCap.geometry);
    const pipe = new THREE.Mesh(pipeGeo, mats.aluminum);
    pipe.position.set(ax, 5.65, 0.55);
    pipe.rotation.x = Math.PI / 2;
    press.add(pipe);
  }

  // Rooftop maintenance handrail
  const railGeo = new THREE.BoxGeometry(3.4, 0.05, 0.05);
  const rPostGeo = new THREE.BoxGeometry(0.05, 0.72, 0.05);
  disposables.push(railGeo, rPostGeo);
  for (const rz of [-2.05, 2.05]) {
    const topRail = new THREE.Mesh(railGeo, mats.safetyYellow);
    topRail.position.set(0, 5.58, rz);
    press.add(topRail);
    for (const rx of [-1.55, 0, 1.55]) {
      const rp = new THREE.Mesh(rPostGeo, mats.safetyYellow);
      rp.position.set(rx, 5.22, rz);
      press.add(rp);
    }
  }

  // Animated main ram + primary & twin auxiliary hydraulic pistons + lower die
  const pressRam = new THREE.Group();
  pressRam.position.y = 2.68;
  const ramBlock = new THREE.Mesh(pressRamGeo, mats.safetyOrange);
  ramBlock.castShadow = true;
  pressRam.add(ramBlock);
  const ramTrim = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.14, 2.82), mats.anodized);
  ramTrim.position.y = -0.22;
  pressRam.add(ramTrim);
  disposables.push(ramTrim.geometry);
  const piston = new THREE.Mesh(pistonGeo, mats.aluminum);
  piston.position.y = 1.1;
  pressRam.add(piston);
  for (const px of [-0.75, 0.75]) {
    const aux = new THREE.Mesh(auxPistonGeo, mats.aluminum);
    aux.position.set(px, 1.08, 0);
    pressRam.add(aux);
  }
  const die = new THREE.Mesh(dieGeo, mats.darkSteel);
  die.position.y = -0.38;
  pressRam.add(die);
  press.add(pressRam);

  // Side operator HMI pedestal
  const hmi = new THREE.Group();
  hmi.position.set(2.35, 0, 2.05);
  const hmiStand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.18), mats.darkSteel);
  hmiStand.position.y = 0.625;
  hmi.add(hmiStand);
  const hmiBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.24), mats.cabinetBody);
  hmiBox.position.set(0, 1.38, 0);
  hmiBox.rotation.x = -0.35;
  hmi.add(hmiBox);
  const hmiScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.36), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
  hmiScreen.position.set(0, 1.43, 0.11);
  hmiScreen.rotation.x = -0.35;
  hmi.add(hmiScreen);
  disposables.push(hmiStand.geometry, hmiBox.geometry, hmiScreen.geometry, hmiScreen.material as THREE.Material);
  press.add(hmi);

  // Andon stack light
  const pressGreen = mats.statusGreen.clone();
  const pressAmber = mats.statusOff.clone();
  const pressRed = mats.statusOff.clone();
  disposables.push(pressGreen, pressAmber, pressRed);
  const pressStack = buildAndonStack(mats, disposables, pressGreen, pressAmber, pressRed);
  pressStack.position.set(1.52, 4.88, 1.88);
  press.add(pressStack);

  group.add(press);
  stations.push({
    id: 'machine-press-01',
    code: 'PRESS #01',
    title: 'Hydraulic Stamping Press',
    type: '2,500-Ton Servo Press',
    location: 'Zone 1: Raw Material Handling',
    zoneId: 1,
    focusPoint: [-17.5, 2.2, LANE_TOP_Z],
    mesh: crown,
  });

  // ---------------------------------------------------------------------------
  // ZONE 2: Rotary Body Framing Fixture & Extraction Hood (X = -3.0, Z = -8.5)
  // ---------------------------------------------------------------------------
  const weldBase = new THREE.Group();
  weldBase.position.set(-3.0, 0, LANE_TOP_Z);

  const turntable = new THREE.Group();
  turntable.position.set(0, CONVEYOR_Y + 0.04, 0);
  const plateGeo = new THREE.CylinderGeometry(1.75, 1.88, 0.16, 28);
  const ringGeo = new THREE.TorusGeometry(1.62, 0.06, 8, 28);
  ringGeo.rotateX(Math.PI / 2);
  const clampArmGeo = new THREE.BoxGeometry(0.18, 0.52, 0.18);
  const clampJawGeo = new THREE.BoxGeometry(0.32, 0.16, 0.24);
  disposables.push(plateGeo, ringGeo, clampArmGeo, clampJawGeo);

  const plate = new THREE.Mesh(plateGeo, mats.anodized);
  turntable.add(plate);
  const ring = new THREE.Mesh(ringGeo, mats.safetyYellow);
  ring.position.y = 0.08;
  turntable.add(ring);

  // Articulated servo body clamps pivoting inward around the chassis
  const clampPivots: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 1.48, 0.1, Math.sin(a) * 1.48);
    pivot.rotation.y = -a;
    const arm = new THREE.Mesh(clampArmGeo, mats.safetyYellow);
    arm.position.y = 0.26;
    pivot.add(arm);
    const jaw = new THREE.Mesh(clampJawGeo, mats.safetyOrange);
    jaw.position.set(-0.14, 0.48, 0);
    pivot.add(jaw);
    turntable.add(pivot);
    clampPivots.push(pivot);
  }
  weldBase.add(turntable);

  // Overhead weld framing gantry with cross-truss bracing & transformer packs
  const gColGeo = new THREE.BoxGeometry(0.32, 3.7, 0.32);
  const gBeamGeo = new THREE.BoxGeometry(0.42, 0.34, 4.5);
  const gFootGeo = new THREE.BoxGeometry(0.6, 0.12, 0.6);
  const curtainPostGeo = new THREE.BoxGeometry(0.1, 1.85, 0.1);
  disposables.push(gColGeo, gBeamGeo, gFootGeo, curtainPostGeo);

  for (const sx of [-2.85, 2.85]) {
    for (const sz of [-2.05, 2.05]) {
      const f = new THREE.Mesh(gFootGeo, mats.anodized);
      f.position.set(sx, 0.06, sz);
      weldBase.add(f);
      const c = new THREE.Mesh(gColGeo, mats.darkSteel);
      c.position.set(sx, 1.85, sz);
      c.castShadow = true;
      weldBase.add(c);
    }
    const b = new THREE.Mesh(gBeamGeo, mats.steel);
    b.position.set(sx, 3.7, 0);
    weldBase.add(b);
    // Optical safety light curtain bollards
    for (const sz of [-1.52, 1.52]) {
      const lp = new THREE.Mesh(curtainPostGeo, mats.safetyYellow);
      lp.position.set(sx + Math.sign(sx) * 0.55, 0.925, sz);
      weldBase.add(lp);
    }
  }

  // Twin longitudinal yellow girder beams & central fume extraction hood
  const bridgeGeo = new THREE.BoxGeometry(6.1, 0.28, 0.34);
  disposables.push(bridgeGeo);
  for (const sz of [-1.85, 1.85]) {
    const bridge = new THREE.Mesh(bridgeGeo, mats.safetyYellow);
    bridge.position.set(0, 3.85, sz);
    bridge.castShadow = true;
    weldBase.add(bridge);
  }
  const bridgeMain = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.26, 0.45), mats.darkSteel);
  bridgeMain.position.set(0, 3.85, 0);
  weldBase.add(bridgeMain);
  disposables.push(bridgeMain.geometry);

  // Welding fume extraction hood + vertical exhaust duct
  const hoodGeo = new THREE.CylinderGeometry(0.65, 1.45, 0.55, 4);
  hoodGeo.rotateY(Math.PI / 4);
  const ductGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.35, 12);
  const transGeo = new THREE.BoxGeometry(0.85, 0.55, 0.6);
  disposables.push(hoodGeo, ductGeo, transGeo);

  const hood = new THREE.Mesh(hoodGeo, mats.steel);
  hood.position.set(0, 3.45, 0);
  weldBase.add(hood);
  const duct = new THREE.Mesh(ductGeo, mats.aluminum);
  duct.position.set(0, 4.35, 0);
  weldBase.add(duct);

  for (const tx of [-1.8, 1.8]) {
    const tr = new THREE.Mesh(transGeo, mats.cabinetBody);
    tr.position.set(tx, 4.25, -1.65);
    weldBase.add(tr);
  }

  group.add(weldBase);
  stations.push({
    id: 'machine-weld-gantry',
    code: 'FIXTURE #02',
    title: 'Body Framing Fixture',
    type: 'Servo Clamp & Turntable',
    location: 'Zone 2: Body Assembly',
    zoneId: 2,
    focusPoint: [-3.0, 2.0, LANE_TOP_Z],
    mesh: bridgeMain,
  });

  // ---------------------------------------------------------------------------
  // ZONE 3: Mullioned Glass Paint Booth (X = 8.8) & Ribbed IR Oven (X = 14.3)
  // ---------------------------------------------------------------------------
  const booth = new THREE.Group();
  booth.position.set(8.8, 0, LANE_TOP_Z);

  const boothLen = 6.9;
  const boothDepth = 5.5;
  const boothH = 3.75;
  const frameGeo = new THREE.BoxGeometry(0.26, boothH, 0.26);
  const mullionGeo = new THREE.BoxGeometry(0.11, boothH - 0.3, 0.14);
  const midBarGeo = new THREE.BoxGeometry(boothLen, 0.14, 0.16);
  const roofGeo = new THREE.BoxGeometry(boothLen + 0.3, 0.36, boothDepth + 0.3);
  const wallGlassGeo = new THREE.PlaneGeometry(boothLen - 0.3, boothH - 0.4);
  const plenumGeo = new THREE.BoxGeometry(5.6, 0.55, 3.8);
  const scrubberGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.35, 16);
  const canisterGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.78, 14);
  disposables.push(
    frameGeo, mullionGeo, midBarGeo, roofGeo, wallGlassGeo, plenumGeo, scrubberGeo, canisterGeo,
  );

  // Corner structural columns + intermediate glass mullions
  for (const sx of [-boothLen / 2, boothLen / 2]) {
    for (const sz of [-boothDepth / 2, boothDepth / 2]) {
      const f = new THREE.Mesh(frameGeo, mats.assemblyWhite);
      f.position.set(sx, boothH / 2, sz);
      f.castShadow = true;
      booth.add(f);
    }
    // Entry / exit air-curtain portal header lintels
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, boothDepth - 0.2), mats.steel);
    lintel.position.set(sx, boothH - 0.45, 0);
    booth.add(lintel);
    disposables.push(lintel.geometry);
  }
  for (const sz of [-boothDepth / 2, boothDepth / 2]) {
    for (const mx of [-1.75, 0, 1.75]) {
      const m = new THREE.Mesh(mullionGeo, mats.darkSteel);
      m.position.set(mx, boothH / 2, sz);
      booth.add(m);
    }
    const baseKick = new THREE.Mesh(midBarGeo, mats.steel);
    baseKick.position.set(0, 0.22, sz);
    booth.add(baseKick);
    const wall = new THREE.Mesh(wallGlassGeo, mats.glass);
    wall.position.set(0, boothH / 2, sz);
    wall.renderOrder = 2;
    booth.add(wall);
  }

  // Roof deck + HEPA downdraft plenum + twin cylindrical exhaust scrubbers
  const roof = new THREE.Mesh(roofGeo, mats.steel);
  roof.position.y = boothH + 0.18;
  roof.castShadow = true;
  booth.add(roof);

  const plenum = new THREE.Mesh(plenumGeo, mats.assemblyWhite);
  plenum.position.y = boothH + 0.62;
  plenum.castShadow = true;
  booth.add(plenum);

  for (const dx of [-1.95, 1.95]) {
    const scr = new THREE.Mesh(scrubberGeo, mats.paintRobotTeal);
    scr.position.set(dx, boothH + 1.05, -0.8);
    scr.castShadow = true;
    booth.add(scr);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 16), mats.anodized);
    collar.position.set(dx, boothH + 1.65, -0.8);
    booth.add(collar);
    disposables.push(collar.geometry);
  }

  // Overhead interior LED inspection strip lamps
  const ledStripGeo = new THREE.BoxGeometry(boothLen - 0.9, 0.08, 0.22);
  const ledStripMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  disposables.push(ledStripGeo, ledStripMat);
  for (const lz of [-1.15, 1.15]) {
    const s = new THREE.Mesh(ledStripGeo, ledStripMat);
    s.position.set(0, boothH - 0.08, lz);
    booth.add(s);
  }

  // Exterior 4-color paint supply canisters (White, Red, Blue, Silver)
  const paintHexes = [0xf1f5f9, 0xd62828, 0x1d4ed8, 0x94a3b8];
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 0.65), mats.anodized);
  rackBase.position.set(-1.6, 0.07, boothDepth / 2 + 0.52);
  booth.add(rackBase);
  disposables.push(rackBase.geometry);
  paintHexes.forEach((hex, idx) => {
    const cMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25, metalness: 0.45 });
    disposables.push(cMat);
    const tank = new THREE.Mesh(canisterGeo, cMat);
    tank.position.set(-2.35 + idx * 0.5, 0.53, boothDepth / 2 + 0.52);
    tank.castShadow = true;
    booth.add(tank);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 12), mats.aluminum);
    cap.position.set(-2.35 + idx * 0.5, 0.96, boothDepth / 2 + 0.52);
    booth.add(cap);
    disposables.push(cap.geometry);
  });

  // Paint booth live active color indicator bar
  const paintGlowMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.75,
  });
  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(boothLen - 0.6, 0.14, 0.16), paintGlowMat);
  glowStrip.position.set(0, boothH + 0.02, boothDepth / 2 + 0.12);
  booth.add(glowStrip);
  disposables.push(paintGlowMat, glowStrip.geometry);

  const boothSign = makeSign('PAINT BOOTH', 'ELECTROSTATIC · 4-COLOR', '#0284c7', 2.4, 0.58);
  boothSign.position.set(0, boothH + 0.62, boothDepth / 2 + 0.14);
  booth.add(boothSign);

  group.add(booth);
  stations.push({
    id: 'machine-paint-booth',
    code: 'BOOTH #03',
    title: 'Automated Paint Booth',
    type: 'Electrostatic Spray Chamber',
    location: 'Zone 3: Painting',
    zoneId: 3,
    focusPoint: [8.8, 2.0, LANE_TOP_Z],
    mesh: roof,
  });

  // Ribbed Infrared Curing / Drying Tunnel (X = 14.3)
  const cure = new THREE.Group();
  cure.position.set(14.3, 0, LANE_TOP_Z);

  const cWallGeo = new THREE.BoxGeometry(3.35, 2.75, 0.36);
  const cRibGeo = new THREE.BoxGeometry(0.18, 3.05, 4.15);
  const cRoofGeo = new THREE.BoxGeometry(3.35, 0.38, 4.0);
  const cDuctGeo = new THREE.CylinderGeometry(0.32, 0.32, 2.5, 14);
  cDuctGeo.rotateZ(Math.PI / 2);
  const lampBarGeo = new THREE.BoxGeometry(2.65, 0.12, 0.18);
  const irGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  disposables.push(cWallGeo, cRibGeo, cRoofGeo, cDuctGeo, lampBarGeo, irGlowMat);

  for (const sz of [-1.78, 1.78]) {
    const w = new THREE.Mesh(cWallGeo, mats.steel);
    w.position.set(0, 1.38, sz);
    w.castShadow = true;
    cure.add(w);
    const bar = new THREE.Mesh(lampBarGeo, irGlowMat);
    bar.position.set(0, 1.82, sz * 0.85);
    cure.add(bar);
  }
  const cRoof = new THREE.Mesh(cRoofGeo, mats.darkSteel);
  cRoof.position.y = 2.95;
  cRoof.castShadow = true;
  cure.add(cRoof);

  // Structural steel exterior thermal ribs
  for (const rx of [-1.52, -0.5, 0.5, 1.52]) {
    const rib = new THREE.Mesh(cRibGeo, mats.anodized);
    rib.position.set(rx, 1.55, 0);
    cure.add(rib);
  }
  // Dual rooftop hot-air recirculation ducts
  for (const dz of [-0.95, 0.95]) {
    const d = new THREE.Mesh(cDuctGeo, mats.aluminum);
    d.position.set(0, 3.45, dz);
    d.castShadow = true;
    cure.add(d);
  }
  const topLamp = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 2.2), irGlowMat);
  topLamp.position.set(0, 2.72, 0);
  cure.add(topLamp);
  disposables.push(topLamp.geometry);

  const ovenSign = makeSign('IR CURING', '140 °C THERMAL BAKE', '#ea580c', 1.9, 0.46);
  ovenSign.position.set(0, 2.95, 2.08);
  cure.add(ovenSign);

  group.add(cure);
  stations.push({
    id: 'machine-cure-oven',
    code: 'OVEN #03',
    title: 'IR Curing Tunnel',
    type: 'Thermal Bake Chamber (140°C)',
    location: 'Zone 3: Painting',
    zoneId: 3,
    focusPoint: [14.3, 1.8, LANE_TOP_Z],
    mesh: cRoof,
  });

  // ---------------------------------------------------------------------------
  // ZONE 4: Articulated X-Pattern EV Battery Scissor Lift (X = 13.5, Z = +8.5)
  // ---------------------------------------------------------------------------
  const liftStation = new THREE.Group();
  liftStation.position.set(13.5, 0, LANE_BOTTOM_Z);

  // Pit baseplate with hazard surround
  const pitPlate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.9), mats.anodized);
  pitPlate.position.y = 0.04;
  liftStation.add(pitPlate);
  const pitBorder = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.06, 2.05), mats.hazard);
  pitBorder.position.y = 0.02;
  liftStation.add(pitBorder);
  disposables.push(pitPlate.geometry, pitBorder.geometry);

  // True crossing X-pattern scissor arms (updated dynamically in update())
  const armLen = 1.15;
  const scissorArmGeo = new THREE.BoxGeometry(armLen, 0.09, 0.09);
  disposables.push(scissorArmGeo);
  const scissorPairs: Array<{ a: THREE.Mesh; b: THREE.Mesh }> = [];
  for (const sz of [-0.48, 0.48]) {
    const armA = new THREE.Mesh(scissorArmGeo, mats.safetyOrange);
    armA.position.set(0, 0.25, sz);
    const armB = new THREE.Mesh(scissorArmGeo, mats.darkSteel);
    armB.position.set(0, 0.25, sz);
    liftStation.add(armA, armB);
    scissorPairs.push({ a: armA, b: armB });
  }

  const liftPadGeo = new THREE.BoxGeometry(1.95, 0.14, 1.45);
  const packGeo = new THREE.BoxGeometry(1.55, 0.18, 1.05);
  disposables.push(liftPadGeo, packGeo);

  const liftPlatform = new THREE.Group();
  liftPlatform.position.y = 0.25;
  const pad = new THREE.Mesh(liftPadGeo, mats.safetyYellow);
  liftPlatform.add(pad);
  const stagedPack = new THREE.Mesh(packGeo, mats.batteryPack);
  stagedPack.position.y = 0.16;
  liftPlatform.add(stagedPack);
  const busbar = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 0.22), mats.copper);
  busbar.position.y = 0.26;
  liftPlatform.add(busbar);
  const hvCable = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.88), mats.safetyOrange);
  hvCable.position.set(0.45, 0.26, 0);
  liftPlatform.add(hvCable);
  disposables.push(busbar.geometry, hvCable.geometry);
  liftStation.add(liftPlatform);

  // Powertrain marriage arch gantry + suspended torque nutrunner boom + inverter unit
  const archGeo = new THREE.BoxGeometry(0.28, 3.35, 0.28);
  disposables.push(archGeo);
  for (const sx of [-1.55, 1.55]) {
    const p = new THREE.Mesh(archGeo, mats.darkSteel);
    p.position.set(sx, 1.675, -1.95);
    p.castShadow = true;
    liftStation.add(p);
  }
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.34, 0.4), mats.paintRobotTeal);
  archTop.position.set(0, 3.32, -1.95);
  archTop.castShadow = true;
  liftStation.add(archTop);
  disposables.push(archTop.geometry);

  // Cantilevered torque fastener boom extending forward over the chassis
  const boomArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 2.1), mats.steel);
  boomArm.position.set(0, 3.22, -0.95);
  liftStation.add(boomArm);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.55, 10), mats.safetyYellow);
  spindle.position.set(0, 2.85, -0.05);
  liftStation.add(spindle);
  disposables.push(boomArm.geometry, spindle.geometry);

  // High-voltage inverter test cabinet beside arch
  const invCab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.45, 0.55), [
    mats.cabinetBody, mats.cabinetBody, mats.cabinetBody, mats.cabinetBody, mats.cabinetFace, mats.cabinetBody,
  ]);
  invCab.position.set(2.25, 0.725, -1.95);
  invCab.castShadow = true;
  liftStation.add(invCab);
  disposables.push(invCab.geometry);

  const liftSign = makeSign('EV MARRIAGE', 'BATTERY + DRIVETRAIN', '#0284c7', 2.25, 0.52);
  liftSign.position.set(0, 3.74, -1.72);
  liftStation.add(liftSign);

  group.add(liftStation);
  stations.push({
    id: 'machine-battery-lift',
    code: 'LIFT #04',
    title: 'EV Battery Scissor Lift',
    type: 'Automated Powertrain Marriage',
    location: 'Zone 4: Component Assembly',
    zoneId: 4,
    focusPoint: [13.5, 1.4, LANE_BOTTOM_Z],
    mesh: archTop,
  });

  // ---------------------------------------------------------------------------
  // ZONE 5: Machine Vision Tunnel (X = -1.2) & Equipped Rework Bay (X = -7.2)
  // ---------------------------------------------------------------------------
  const scanTunnel = new THREE.Group();
  scanTunnel.position.set(-1.2, 0, LANE_BOTTOM_Z);

  const stLen = 5.4;
  const stDepth = 4.15;
  const stH = 3.15;
  const stFrameGeo = new THREE.BoxGeometry(0.26, stH, 0.26);
  const stMullionGeo = new THREE.BoxGeometry(0.1, stH - 0.3, 0.14);
  const stRoofGeo = new THREE.BoxGeometry(stLen + 0.2, 0.34, stDepth + 0.2);
  const stWallGeo = new THREE.PlaneGeometry(stLen - 0.3, stH - 0.4);
  disposables.push(stFrameGeo, stMullionGeo, stRoofGeo, stWallGeo);

  for (const sx of [-stLen / 2, stLen / 2]) {
    for (const sz of [-stDepth / 2, stDepth / 2]) {
      const post = new THREE.Mesh(stFrameGeo, mats.assemblyWhite);
      post.position.set(sx, stH / 2, sz);
      post.castShadow = true;
      scanTunnel.add(post);
    }
  }
  const stRoof = new THREE.Mesh(stRoofGeo, mats.darkSteel);
  stRoof.position.y = stH + 0.1;
  stRoof.castShadow = true;
  scanTunnel.add(stRoof);

  // Clean glass sides with dark anodized mullions + lower kickboards
  for (const sz of [-stDepth / 2, stDepth / 2]) {
    for (const mx of [-1.35, 1.35]) {
      const m = new THREE.Mesh(stMullionGeo, mats.darkSteel);
      m.position.set(mx, stH / 2, sz);
      scanTunnel.add(m);
    }
    const kick = new THREE.Mesh(new THREE.BoxGeometry(stLen, 0.24, 0.16), mats.steel);
    kick.position.set(0, 0.12, sz);
    scanTunnel.add(kick);
    disposables.push(kick.geometry);
    const gw = new THREE.Mesh(stWallGeo, mats.glass);
    gw.position.set(0, stH / 2, sz);
    gw.renderOrder = 2;
    scanTunnel.add(gw);
  }

  // Metrology ring arch inside tunnel
  const archFrame = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.08, 8, 24, Math.PI), mats.aluminum);
  archFrame.rotation.y = Math.PI / 2;
  archFrame.position.set(0, 0.72, 0);
  scanTunnel.add(archFrame);
  disposables.push(archFrame.geometry);

  // Sweeping laser scan curtain + crisp bright edge bar
  const scanPlaneMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scanCurtain = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.35), scanPlaneMat);
  scanCurtain.rotation.y = Math.PI / 2;
  scanCurtain.position.set(0, 1.65, 0);
  scanTunnel.add(scanCurtain);
  const scanBar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  scanBar.position.set(0, 1.175, 0);
  scanCurtain.add(scanBar);
  disposables.push(scanPlaneMat, scanCurtain.geometry, scanBar.geometry, scanBar.material as THREE.Material);

  // Corner optical vision camera pods with glowing cyan lenses
  const camGeo = new THREE.BoxGeometry(0.3, 0.22, 0.44);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const camLensGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12);
  camLensGeo.rotateX(Math.PI / 2);
  disposables.push(camGeo, lensMat, camLensGeo);
  for (const sx of [-1.95, 1.95]) {
    for (const sz of [-1.65, 1.65]) {
      const cam = new THREE.Mesh(camGeo, mats.anodized);
      cam.position.set(sx, 2.74, sz);
      cam.lookAt(0, 1.1, 0);
      const lens = new THREE.Mesh(camLensGeo, lensMat);
      lens.position.z = 0.23;
      cam.add(lens);
      scanTunnel.add(cam);
    }
  }

  const qcSign = makeSign('QC INSPECTION', '3D LASER METROLOGY', '#10b981', 2.4, 0.54);
  qcSign.position.set(0, stH + 0.54, stDepth / 2 + 0.05);
  scanTunnel.add(qcSign);

  // 3-tier Andon status light tower (Green PASS / Amber CHECK / Red REWORK)
  const greenLampMat = mats.statusGreen.clone();
  const amberLampMat = mats.statusOff.clone();
  const redLampMat = mats.statusOff.clone();
  disposables.push(greenLampMat, amberLampMat, redLampMat);
  const qcStack = buildAndonStack(mats, disposables, greenLampMat, amberLampMat, redLampMat);
  qcStack.position.set(-2.38, stH + 0.27, 1.75);
  scanTunnel.add(qcStack);

  group.add(scanTunnel);
  stations.push({
    id: 'machine-scan-tunnel',
    code: 'SCANNER #05',
    title: 'Machine Vision Tunnel',
    type: '3D Laser Dimensional Scanner',
    location: 'Zone 5: Quality Inspection',
    zoneId: 5,
    focusPoint: [-1.2, 1.8, LANE_BOTTOM_Z],
    mesh: stRoof,
  });

  // Equipped Rework Bay canopy + workbench + diagnostic console
  const reworkBay = new THREE.Group();
  reworkBay.position.set(REWORK_BAY_POS.x, 0, REWORK_BAY_POS.z - 0.5);

  const rwPad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 2.6), mats.hazard);
  rwPad.position.y = 0.025;
  reworkBay.add(rwPad);
  const rwFrame = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 2.35), mats.safetyYellow);
  rwFrame.position.y = 2.65;
  rwFrame.castShadow = true;
  reworkBay.add(rwFrame);
  disposables.push(rwPad.geometry, rwFrame.geometry);

  for (const sx of [-1.28, 1.28]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, 0.18), mats.darkSteel);
    p.position.set(sx, 1.325, -0.95);
    p.castShadow = true;
    reworkBay.add(p);
    disposables.push(p.geometry);
  }
  // Overhead inspection work light bar
  const rwLight = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.18), ledStripMat);
  rwLight.position.set(0, 2.52, 0);
  reworkBay.add(rwLight);
  disposables.push(rwLight.geometry);

  // Rolling tool chest & diagnostic HMI cart beside rework bay
  const toolChest = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.85, 0.5), mats.safetyOrange);
  toolChest.position.set(-1.65, 0.425, -0.35);
  toolChest.castShadow = true;
  reworkBay.add(toolChest);
  const diagCart = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 0.45), mats.cabinetBody);
  diagCart.position.set(1.65, 0.525, -0.35);
  diagCart.castShadow = true;
  reworkBay.add(diagCart);
  disposables.push(toolChest.geometry, diagCart.geometry);

  const rwBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14), mats.statusYellow);
  rwBeacon.position.set(1.18, 2.88, 0.88);
  reworkBay.add(rwBeacon);
  disposables.push(rwBeacon.geometry);

  const rwSign = makeSign('REWORK BAY', 'MANUAL / AUTO REPAIR', '#eab308', 2.0, 0.46);
  rwSign.position.set(0, 2.98, 1.18);
  reworkBay.add(rwSign);
  group.add(reworkBay);

  // ---------------------------------------------------------------------------
  // ZONE 6: Finished Dispatch Portal Arch (X = -13.0, Z = +8.5)
  // ---------------------------------------------------------------------------
  const dispatchArch = new THREE.Group();
  dispatchArch.position.set(-13.0, 0, LANE_BOTTOM_Z);
  for (const sz of [-1.85, 1.85]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.65), mats.anodized);
    f.position.set(0, 0.07, sz);
    dispatchArch.add(f);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.3, 0.38), mats.darkSteel);
    p.position.set(0, 1.65, sz);
    p.castShadow = true;
    dispatchArch.add(p);
    // Photocell sensor bollards flanking the exit gate
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 10), mats.safetyYellow);
    bollard.position.set(-0.65, 0.55, sz * 0.82);
    dispatchArch.add(bollard);
    disposables.push(f.geometry, p.geometry, bollard.geometry);
  }
  const dBeam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 4.35), mats.statusGreen);
  dBeam.position.set(0, 3.3, 0);
  dBeam.castShadow = true;
  dispatchArch.add(dBeam);
  disposables.push(dBeam.geometry);

  const dispSign = makeSign('EV DISPATCH', 'READY FOR DELIVERY', '#10b981', 2.4, 0.56);
  dispSign.rotation.y = Math.PI / 2;
  dispSign.position.set(0.32, 3.3, 0);
  dispatchArch.add(dispSign);

  group.add(dispatchArch);

  stations.push({
    id: 'machine-dispatch-06',
    code: 'DISPATCH #06',
    title: 'Automated Dispatch Gate',
    type: 'Finished EV Staging & Release',
    location: 'Zone 6: Finished Vehicle Handling',
    zoneId: 6,
    focusPoint: [-15.5, 1.4, LANE_BOTTOM_Z],
    mesh: dBeam,
  });

  return {
    group,
    stations,
    update: (simTime, opts) => {
      // Hydraulic press stamping stroke
      if (opts.pressActive) {
        const stroke = Math.pow(Math.abs(Math.sin(simTime * 2.4)), 2.2);
        pressRam.position.y = THREE.MathUtils.lerp(1.74, 2.78, stroke);
        pressGreen.color.setHex(0x22c55e);
        pressGreen.emissive.setHex(0x16a34a);
        pressGreen.emissiveIntensity = 1.2;
        pressAmber.color.setHex(0x64748b);
        pressAmber.emissiveIntensity = 0;
      } else {
        pressRam.position.y = 2.7 + Math.sin(simTime * 1.1) * 0.06;
        pressGreen.color.setHex(0x64748b);
        pressGreen.emissiveIntensity = 0;
        pressAmber.color.setHex(0xfacc15);
        pressAmber.emissive.setHex(0xeab308);
        pressAmber.emissiveIntensity = 1.0;
      }

      // Rotating body fixture turntable + servo clamps closing inward when welding
      const clampTarget = opts.turntableActive ? 0.24 : -0.22;
      for (const p of clampPivots) {
        p.rotation.z = THREE.MathUtils.lerp(p.rotation.z, clampTarget, 0.12);
      }
      if (opts.turntableActive) {
        turntable.rotation.y = Math.sin(simTime * 1.1) * 0.22;
      } else {
        turntable.rotation.y *= 0.92;
      }

      // Paint booth color glow accent
      if (opts.paintColorHex !== null) {
        paintGlowMat.color.setHex(opts.paintColorHex);
        paintGlowMat.opacity = 0.9;
      } else {
        paintGlowMat.color.setHex(0x0ea5e9);
        paintGlowMat.opacity = 0.35;
      }

      // IR curing tunnel warm pulse
      irGlowMat.emissiveIntensity = opts.cureActive
        ? 1.9 + Math.sin(simTime * 6.0) * 0.35
        : 0.7;

      // EV battery scissor lift elevation + mathematically accurate X-arm folding
      const liftTarget = opts.batteryLiftActive
        ? 0.28 + (0.5 + 0.5 * Math.sin(simTime * 2.2)) * 0.42
        : 0.26;
      liftPlatform.position.y = THREE.MathUtils.lerp(liftPlatform.position.y, liftTarget, 0.14);
      const liftH = Math.max(0.14, liftPlatform.position.y - 0.06);
      const armAngle = Math.asin(THREE.MathUtils.clamp(liftH / armLen, 0.08, 0.95));
      for (const pair of scissorPairs) {
        pair.a.position.y = 0.06 + liftH / 2;
        pair.b.position.y = 0.06 + liftH / 2;
        pair.a.rotation.z = armAngle;
        pair.b.rotation.z = -armAngle;
      }

      // Scanning laser curtain sweep across vehicle length
      scanCurtain.visible = opts.scanActive;
      if (opts.scanActive) {
        scanCurtain.position.x = Math.sin(simTime * 3.0) * 2.1;
      }

      // Andon tower lights match last inspection outcome
      if (opts.lastInspection === 'REWORK') {
        redLampMat.color.setHex(0xef4444);
        redLampMat.emissive.setHex(0xdc2626);
        redLampMat.emissiveIntensity = 1.6;
        greenLampMat.color.setHex(0x64748b);
        greenLampMat.emissive.setHex(0x000000);
        greenLampMat.emissiveIntensity = 0;
        amberLampMat.color.setHex(0xfacc15);
        amberLampMat.emissive.setHex(0xeab308);
        amberLampMat.emissiveIntensity = 0.9;
      } else {
        greenLampMat.color.setHex(0x22c55e);
        greenLampMat.emissive.setHex(0x16a34a);
        greenLampMat.emissiveIntensity = 1.3;
        redLampMat.color.setHex(0x64748b);
        redLampMat.emissive.setHex(0x000000);
        redLampMat.emissiveIntensity = 0;
        amberLampMat.color.setHex(0x64748b);
        amberLampMat.emissive.setHex(0x000000);
        amberLampMat.emissiveIntensity = 0;
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
