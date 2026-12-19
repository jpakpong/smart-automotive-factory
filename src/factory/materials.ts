import * as THREE from 'three';

export interface FactoryMaterials {
  floor: THREE.MeshPhysicalMaterial;
  epoxyWalkway: THREE.MeshPhysicalMaterial;
  epoxyWorkstation: THREE.MeshPhysicalMaterial;
  epoxyStorage: THREE.MeshPhysicalMaterial;
  epoxyRestricted: THREE.MeshPhysicalMaterial;
  floorEdge: THREE.MeshStandardMaterial;
  outerGround: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  anodized: THREE.MeshStandardMaterial;
  aluminum: THREE.MeshStandardMaterial;
  safetyYellow: THREE.MeshStandardMaterial;
  safetyOrange: THREE.MeshStandardMaterial;
  paintRobotTeal: THREE.MeshStandardMaterial;
  assemblyWhite: THREE.MeshStandardMaterial;
  robotJoint: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  beltTexture: THREE.CanvasTexture;
  rubber: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  cabinetBody: THREE.MeshStandardMaterial;
  cabinetFace: THREE.MeshStandardMaterial;
  rawSteelSheet: THREE.MeshStandardMaterial;
  palletWood: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  batteryPack: THREE.MeshStandardMaterial;
  primer: THREE.MeshStandardMaterial;
  evGlass: THREE.MeshPhysicalMaterial;
  interiorDark: THREE.MeshStandardMaterial;
  tire: THREE.MeshStandardMaterial;
  alloy: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  statusGreen: THREE.MeshStandardMaterial;
  statusYellow: THREE.MeshStandardMaterial;
  statusRed: THREE.MeshStandardMaterial;
  statusOff: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function createEpoxyFlakeTexture(
  baseHex: string,
  flakeLight: string,
  flakeDark: string,
  maxAnisotropy: number,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle seamless self-leveling poured epoxy tonal swirl
  for (let i = 0; i < 42; i++) {
    const cx = Math.random() * 512;
    const cy = Math.random() * 512;
    const rad = 36 + Math.random() * 88;
    const bright = Math.random() > 0.5;
    const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, rad);
    grad.addColorStop(0, bright ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.05)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // Fine industrial anti-slip vinyl epoxy micro-flakes
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = Math.random() > 0.8 ? 2 : 1;
    ctx.fillStyle = Math.random() > 0.45 ? flakeLight : flakeDark;
    ctx.fillRect(x, y, s, s);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createFloorRoughnessTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Seamless poured epoxy satin-gloss base (~0.32–0.44 roughness)
  ctx.fillStyle = 'rgb(98, 98, 98)';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle realistic traffic wear sheen variation
  for (let i = 0; i < 48; i++) {
    const cx = Math.random() * 512;
    const cy = Math.random() * 512;
    const rad = 28 + Math.random() * 76;
    const val = Math.random() > 0.5 ? 78 : 132;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    grad.addColorStop(0, `rgba(${val},${val},${val},0.35)`);
    grad.addColorStop(1, 'rgba(98,98,98,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBeltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#2c333b';
  ctx.fillRect(0, 0, 256, 256);

  // Transverse metallic slats / grip ribs
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = '#38414c';
    ctx.fillRect(x, 0, 24, 256);
    ctx.fillStyle = '#1f252b';
    ctx.fillRect(x + 24, 0, 8, 256);
  }

  // Subtle center chevron guide indicating flow direction (+X)
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
  ctx.lineWidth = 4;
  for (let x = 16; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 104);
    ctx.lineTo(x + 18, 128);
    ctx.lineTo(x, 152);
    ctx.stroke();
  }

  // Subtle side wear rails
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 244, 256, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHazardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1e293b';
  for (let i = -64; i < 320; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 64);
    ctx.lineTo(i + 24, 64);
    ctx.lineTo(i + 56, 0);
    ctx.lineTo(i + 32, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCabinetFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 112, 240);

  // Vent louvers
  ctx.fillStyle = '#64748b';
  for (let y = 180; y < 228; y += 8) {
    ctx.fillRect(24, y, 80, 4);
  }
  // HMI screen
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(24, 34, 80, 46);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(28, 38, 72, 16);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(28, 60, 44, 6);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(28, 70, 58, 5);
  // Indicator buttons
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(38, 112, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(64, 112, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(90, 112, 7, 0, Math.PI * 2);
  ctx.fill();
  // Door handle
  ctx.fillStyle = '#334155';
  ctx.fillRect(102, 128, 6, 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createZoneDecalTexture(
  zoneNumber: string,
  title: string,
  accentColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);

  // Crisp light stencil band for high readability over medium-grey concrete
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.fillRect(8, 16, 496, 96);

  ctx.fillStyle = accentColor;
  ctx.fillRect(8, 16, 18, 96);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.font = '700 32px Barlow, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(zoneNumber, 44, 46);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
  ctx.font = '600 40px Barlow, system-ui, sans-serif';
  ctx.fillText(title, 44, 84);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createFactoryMaterials(maxAnisotropy: number, isSoftwareGl: boolean): FactoryMaterials {
  // Seamless poured industrial epoxy textures (light grey, green, blue, red)
  const floorTex = createEpoxyFlakeTexture('#9ca6b2', 'rgba(241,245,249,0.16)', 'rgba(51,65,85,0.14)', maxAnisotropy, 9, 5.7);
  const walkwayTex = createEpoxyFlakeTexture('#2b7a51', 'rgba(187,247,208,0.12)', 'rgba(20,83,45,0.18)', maxAnisotropy, 4, 1);
  const workBlueTex = createEpoxyFlakeTexture('#2563a1', 'rgba(191,219,254,0.12)', 'rgba(23,37,84,0.18)', maxAnisotropy, 3, 2);
  const storageBlueTex = createEpoxyFlakeTexture('#1f5a96', 'rgba(191,219,254,0.13)', 'rgba(23,37,84,0.18)', maxAnisotropy, 3, 2);
  const restrictedRedTex = createEpoxyFlakeTexture('#9e2b2b', 'rgba(254,202,202,0.11)', 'rgba(69,10,10,0.2)', maxAnisotropy, 4, 2);

  const floorRoughTex = createFloorRoughnessTexture(maxAnisotropy);
  const beltTex = createBeltTexture(maxAnisotropy);
  const hazardTex = createHazardTexture(maxAnisotropy);
  const cabinetFaceTex = createCabinetFaceTexture(maxAnisotropy);

  const textures: THREE.Texture[] = [
    floorTex, walkwayTex, workBlueTex, storageBlueTex, restrictedRedTex,
    floorRoughTex, beltTex, hazardTex, cabinetFaceTex,
  ];

  const makeEpoxyMat = (map: THREE.CanvasTexture, offset = -1) =>
    new THREE.MeshPhysicalMaterial({
      map,
      roughnessMap: floorRoughTex,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: isSoftwareGl ? 0.25 : 0.46,
      clearcoatRoughness: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: offset,
      polygonOffsetUnits: offset,
    });

  const materials: FactoryMaterials = {
    floor: new THREE.MeshPhysicalMaterial({
      map: floorTex,
      roughnessMap: floorRoughTex,
      roughness: 0.44,
      metalness: 0.04,
      clearcoat: isSoftwareGl ? 0.25 : 0.45,
      clearcoatRoughness: 0.28,
    }),
    epoxyWalkway: makeEpoxyMat(walkwayTex, -1),
    epoxyWorkstation: makeEpoxyMat(workBlueTex, -1),
    epoxyStorage: makeEpoxyMat(storageBlueTex, -1),
    epoxyRestricted: makeEpoxyMat(restrictedRedTex, -1),
    floorEdge: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.78,
      metalness: 0.2,
    }),
    outerGround: new THREE.MeshStandardMaterial({
      color: 0x9aa4b0,
      roughness: 0.96,
      metalness: 0.0,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.38,
      metalness: 0.72,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.65,
    }),
    anodized: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.52,
      metalness: 0.55,
    }),
    aluminum: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.85,
    }),
    safetyYellow: new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.42,
      metalness: 0.15,
    }),
    safetyOrange: new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.32,
      metalness: 0.25,
    }),
    paintRobotTeal: new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.28,
      metalness: 0.3,
    }),
    assemblyWhite: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.34,
      metalness: 0.2,
    }),
    robotJoint: new THREE.MeshStandardMaterial({
      color: 0x26303d,
      roughness: 0.4,
      metalness: 0.75,
    }),
    hazard: new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.65,
      metalness: 0.05,
    }),
    belt: new THREE.MeshStandardMaterial({
      map: beltTex,
      roughness: 0.62,
      metalness: 0.32,
    }),
    beltTexture: beltTex,
    rubber: new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.9,
      metalness: 0.02,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    cabinetBody: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.45,
      metalness: 0.45,
    }),
    cabinetFace: new THREE.MeshStandardMaterial({
      map: cabinetFaceTex,
      roughness: 0.42,
      metalness: 0.25,
    }),
    rawSteelSheet: new THREE.MeshStandardMaterial({
      color: 0xa1acb9,
      roughness: 0.3,
      metalness: 0.88,
    }),
    palletWood: new THREE.MeshStandardMaterial({
      color: 0xb08968,
      roughness: 0.88,
      metalness: 0.0,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xc87533,
      roughness: 0.32,
      metalness: 0.88,
    }),
    batteryPack: new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.42,
      metalness: 0.55,
    }),
    primer: new THREE.MeshStandardMaterial({
      color: 0x8f9aa6,
      roughness: 0.62,
      metalness: 0.25,
    }),
    evGlass: new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
    interiorDark: new THREE.MeshStandardMaterial({
      color: 0x2a313b,
      roughness: 0.85,
      metalness: 0.05,
    }),
    tire: new THREE.MeshStandardMaterial({
      color: 0x17191d,
      roughness: 0.92,
      metalness: 0.05,
    }),
    alloy: new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.22,
      metalness: 0.92,
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.2,
      roughness: 0.15,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    }),
    statusGreen: new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
    statusYellow: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
    statusRed: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.0,
      roughness: 0.3,
    }),
    statusOff: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.5,
      metalness: 0.2,
    }),
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      Object.values(materials).forEach((v) => {
        if (v instanceof THREE.Material) v.dispose();
      });
    },
  };

  return materials;
}
