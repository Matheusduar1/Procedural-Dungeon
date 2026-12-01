// 05_entities.js - Heroic Anatomical Gothic Armor, Pleated Tattered Cloaks & Imposing Procedural Enemies
'use strict';

function buildPleatedCapeMeshes(gl, col, darkCol) {
  const bCape = createMeshBuilder();
  const cols = 6, totalW = 0.56, segH = 0.225, cw = totalW / cols;
  for (let i = 0; i < cols; i++) {
    const x0 = -totalW * 0.5 + i * cw, x1 = x0 + cw;
    const f0 = i / cols, f1 = (i + 1) / cols;
    const z0 = -Math.sin(f0 * PI * 3) * 0.028 - Math.sin(f0 * PI) * 0.030;
    const z1 = -Math.sin(f1 * PI * 3) * 0.028 - Math.sin(f1 * PI) * 0.030;
    const c = (i % 2 === 0) ? col : darkCol;
    const th = 0.014;
    const bx0 = x0 * 1.09, bx1 = x1 * 1.09;
    bCape.addQuad(x1, 0, z1, x0, 0, z0, bx0, -segH, z0 - 0.012, bx1, -segH, z1 - 0.012, c[0], c[1], c[2], MAT_FABRIC);
    bCape.addQuad(x0, 0, z0 + th, x1, 0, z1 + th, bx1, -segH, z1 + th - 0.012, bx0, -segH, z0 + th - 0.012, darkCol[0], darkCol[1], darkCol[2], MAT_FABRIC);
  }

  // Smooth gently scalloped worn cloth lower hem (continuous draped fabric — ZERO zig-zag cardboard teeth!)
  const bHem = createMeshBuilder();
  const hNodes = [0.19, 0.22, 0.20, 0.24, 0.21, 0.23, 0.18];
  for (let i = 0; i < cols; i++) {
    const x0 = -totalW * 0.5 + i * cw, x1 = x0 + cw;
    const f0 = i / cols, f1 = (i + 1) / cols;
    const z0 = -Math.sin(f0 * PI * 3) * 0.028 - Math.sin(f0 * PI) * 0.030;
    const z1 = -Math.sin(f1 * PI * 3) * 0.028 - Math.sin(f1 * PI) * 0.030;
    const c = (i % 2 === 0) ? darkCol : [darkCol[0] * 0.85, darkCol[1] * 0.85, darkCol[2] * 0.85];
    const bx0 = x0 * 1.12, bx1 = x1 * 1.12;
    const h0 = hNodes[i], h1 = hNodes[i + 1];
    bHem.addQuad(x1, 0, z1, x0, 0, z0, bx0, -h0, z0 - 0.014, bx1, -h1, z1 - 0.014, c[0], c[1], c[2], MAT_FABRIC);
    bHem.addQuad(x0, 0, z0 + 0.014, x1, 0, z1 + 0.014, bx1, -h1, z1, bx0, -h0, z0, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, MAT_FABRIC);
  }
  return { cape: bCape.build(gl), capeHem: bHem.build(gl) };
}

function createWarriorMeshes(gl) {
  const steel = [0.54, 0.58, 0.65];
  const darkSteel = [0.22, 0.24, 0.29];
  const chainmail = [0.15, 0.16, 0.19];
  const gold = [0.76, 0.58, 0.24];
  const crimson = [0.46, 0.08, 0.09];
  const darkCrimson = [0.27, 0.045, 0.055];
  const leather = [0.22, 0.14, 0.10];
  const navy = [0.11, 0.18, 0.34];

  // Heroic V-Tapered Gothic Cuirass with recessed gilded mantle collar clasp
  const bTorso = createMeshBuilder();
  bTorso.addLathe(0, -0.02, 0, [
    [0.175, 0.00], [0.185, 0.07], [0.168, 0.16], [0.222, 0.30], [0.275, 0.46],
    [0.258, 0.55], [0.190, 0.60], [0.130, 0.63], [0.108, 0.68]
  ], 16, steel, MAT_METAL, 1.04, 0.68);
  bTorso.addTaperBox(0, 0.24, 0.185, 0.042, 0.040, 0.018, 0.022, 0.28, steel, MAT_METAL);
  bTorso.addLathe(0, 0.51, 0, [[0.210, 0.0], [0.188, 0.055], [0.138, 0.095]], 14, gold, MAT_METAL, 1.02, 0.72);
  for (let k = 0; k < 3; k++) {
    const ly = 0.01 + k * 0.052;
    const rad = 0.188 - k * 0.008;
    bTorso.addLathe(0, ly, 0, [[rad, 0], [rad * 0.96, 0.048]], 14, darkSteel, MAT_METAL, 1.04, 0.72);
  }
  bTorso.addLathe(0, -0.01, 0, [[0.198, 0], [0.198, 0.068]], 14, leather, MAT_WOOD, 1.04, 0.74);
  bTorso.addBox(0, 0.024, 0.155, 0.080, 0.068, 0.030, gold, MAT_METAL);
  bTorso.addRotZBox(-0.176, -0.11, 0.02, 0.122, 0.24, 0.19, -0.22, steel, MAT_METAL);
  bTorso.addRotZBox( 0.176, -0.11, 0.02, 0.122, 0.24, 0.19,  0.22, steel, MAT_METAL);
  bTorso.addTaperBox(0, -0.32, 0.128, 0.21, 0.026, 0.15, 0.026, 0.30, crimson, MAT_FABRIC);
  bTorso.addBox(0, -0.30, 0.136, 0.21, 0.024, 0.018, gold, MAT_FABRIC);
  bTorso.addTaperBox(0, -0.29, -0.126, 0.23, 0.026, 0.17, 0.026, 0.28, darkCrimson, MAT_FABRIC);

  // Sculpted Gothic Armet Knight Helm with sleek arched visor & continuous crimson crest
  const bHead = createMeshBuilder();
  bHead.addLathe(0, 0.0, 0, [
    [0.102, 0.0], [0.134, 0.07], [0.144, 0.19], [0.130, 0.30], [0.078, 0.36], [0.0, 0.382]
  ], 16, steel, MAT_METAL, 0.90, 1.14);
  bHead.addBox(0, 0.194, 0.126, 0.168, 0.018, 0.044, [0.010, 0.010, 0.015], MAT_METAL);
  bHead.addTaperBox(0, 0.205, 0.124, 0.188, 0.105, 0.142, 0.065, 0.048, steel, MAT_METAL);
  bHead.addTaperBox(0, 0.045, 0.122, 0.136, 0.092, 0.176, 0.128, 0.136, steel, MAT_METAL);
  bHead.addTaperBox(0, 0.082, 0.174, 0.036, 0.048, 0.014, 0.020, 0.102, darkSteel, MAT_METAL);
  const pPts = [
    [0.08, 0.36, 0.03], [0.00, 0.43, 0.075], [-0.11, 0.44, 0.095],
    [-0.22, 0.38, 0.088], [-0.30, 0.25, 0.068], [-0.34, 0.09, 0.025]
  ];
  for (let p = 0; p < pPts.length - 1; p++) {
    const a = pPts[p], b0 = pPts[p + 1];
    const col = p < 3 ? crimson : darkCrimson;
    const hwA = 0.028 * (1 - p * 0.08), hwB = 0.028 * (1 - (p + 1) * 0.08);
    const iya = a[1] - a[2], iyb = b0[1] - b0[2];
    bHead.addQuad(-hwA, iya, a[0], -hwB, iyb, b0[0], -hwB * 0.4, b0[1], b0[0], -hwA * 0.4, a[1], a[0], col[0], col[1], col[2], MAT_FABRIC);
    bHead.addQuad( hwB, iyb, b0[0], hwA, iya, a[0], hwA * 0.4, a[1], a[0], hwB * 0.4, b0[1], b0[0], col[0], col[1], col[2], MAT_FABRIC);
    bHead.addQuad(-hwA * 0.4, a[1], a[0], -hwB * 0.4, b0[1], b0[0], hwB * 0.4, b0[1], b0[0], hwA * 0.4, a[1], a[0], crimson[0], crimson[1], crimson[2], MAT_FABRIC);
  }
  bHead.addBox(0, 0.362, 0.01, 0.030, 0.048, 0.22, gold, MAT_METAL);

  const capeMeshes = buildPleatedCapeMeshes(gl, crimson, darkCrimson);

  // Sleek Laminated Gothic Shoulder Pauldron (3 stepped overlapping plates — ZERO inflated round balls!)
  const bArmU = createMeshBuilder();
  bArmU.addLathe(0, -0.02, 0, [
    [0.128, 0.0], [0.136, 0.055], [0.124, 0.115], [0.080, 0.155], [0.0, 0.175]
  ], 14, steel, MAT_METAL, 1.02, 0.96);
  bArmU.addLathe(0, -0.085, 0, [[0.116, 0.0], [0.124, 0.068]], 14, darkSteel, MAT_METAL, 1.0, 0.96);
  bArmU.addLathe(0, -0.140, 0, [[0.104, 0.0], [0.112, 0.058]], 14, steel, MAT_METAL, 0.98, 0.96);
  bArmU.addLathe(0, -0.145, 0, [[0.106, 0.0], [0.108, 0.018]], 14, gold, MAT_METAL, 0.98, 0.96);
  bArmU.addLathe(0, -0.32, 0, [
    [0.076, 0.0], [0.086, 0.10], [0.094, 0.19]
  ], 12, steel, MAT_METAL, 0.96, 1.02);
  bArmU.addLathe(0, -0.22, 0, [[0.080, 0], [0.084, 0.055]], 10, chainmail, MAT_METAL);
  bArmU.addSphere(0, -0.32, -0.015, 0.090, 0.080, 0.094, 10, 6, darkSteel, MAT_METAL);

  const bArmF = createMeshBuilder();
  bArmF.addLathe(0, -0.29, 0, [
    [0.064, 0.0], [0.076, 0.10], [0.088, 0.22], [0.092, 0.28]
  ], 12, steel, MAT_METAL);
  bArmF.addLathe(0, -0.285, 0, [[0.074, 0], [0.078, 0.026]], 10, gold, MAT_METAL);
  bArmF.addBox(0, -0.315, 0.022, 0.092, 0.092, 0.112, darkSteel, MAT_METAL);
  bArmF.addBox(0, -0.310, 0.066, 0.088, 0.070, 0.034, steel, MAT_METAL);

  const bLegU = createMeshBuilder();
  bLegU.addLathe(0, -0.45, 0, [
    [0.088, 0.0], [0.102, 0.15], [0.122, 0.32], [0.134, 0.45], [0.120, 0.50]
  ], 12, darkSteel, MAT_METAL, 0.96, 1.05);
  bLegU.addLathe(0, -0.41, 0.016, [
    [0.090, 0.0], [0.106, 0.17], [0.116, 0.34]
  ], 12, steel, MAT_METAL, 0.92, 0.96);
  bLegU.addSphere(0, -0.45, 0.034, 0.096, 0.094, 0.094, 10, 6, steel, MAT_METAL);
  bLegU.addBox(0, -0.45, 0.086, 0.052, 0.072, 0.026, gold, MAT_METAL);

  const bLegL = createMeshBuilder();
  bLegL.addLathe(0, -0.44, 0, [
    [0.066, 0.0], [0.076, 0.12], [0.102, 0.30], [0.094, 0.44]
  ], 12, steel, MAT_METAL, 0.96, 1.06);
  bLegL.addBox(0, -0.475, 0.065, 0.132, 0.048, 0.31, darkSteel, MAT_METAL);
  bLegL.addTaperBox(0, -0.455, 0.095, 0.128, 0.26, 0.080, 0.15, 0.085, steel, MAT_METAL);
  bLegL.addTaperBox(0, -0.465, 0.215, 0.086, 0.11, 0.030, 0.04, 0.050, darkSteel, MAT_METAL);

  const bSword = createMeshBuilder();
  bSword.addSword(1.22, 0.078, [0.78, 0.82, 0.88], gold, leather, null);

  // Sleek Heater Shield proportioned cleanly to forearm (ZERO pauldron clipping!)
  const bShield = createMeshBuilder();
  bShield.addHeaterShield(0.54, 0.72, navy, steel, gold);

  return {
    torso: bTorso.build(gl), head: bHead.build(gl),
    cape: capeMeshes.cape, capeHem: capeMeshes.capeHem,
    armU: bArmU.build(gl), armF: bArmF.build(gl), legU: bLegU.build(gl), legL: bLegL.build(gl),
    sword: bSword.build(gl), shield: bShield.build(gl)
  };
}

const ENEMY_ARCHETYPES = [
  {
    id: 'knight', title: 'Cavaleiro Decaído', scale: [1.14, 1.18, 1.12],
    hp: 130, speed: 3.1, reach: 2.35, hasShield: true, weapon: 'greatsword',
    attacks: [
      { name: 'slash',  wind: 0.48, act: 0.20, rec: 0.56, dmg: 20, range: 2.45, arc: 1.9, lunge: 2.6, heavy: false },
      { name: 'thrust', wind: 0.56, act: 0.20, rec: 0.62, dmg: 24, range: 2.95, arc: 0.9, lunge: 5.5, heavy: false },
      { name: 'slam',   wind: 0.72, act: 0.22, rec: 0.78, dmg: 32, range: 2.60, arc: 1.2, lunge: 3.2, heavy: true }
    ]
  },
  {
    id: 'executioner', title: 'Carrasco das Cinzas', scale: [1.26, 1.30, 1.24],
    hp: 165, speed: 2.65, reach: 2.65, hasShield: false, weapon: 'axe',
    attacks: [
      { name: 'cleave', wind: 0.62, act: 0.24, rec: 0.68, dmg: 27, range: 2.85, arc: 2.4, lunge: 2.2, heavy: false },
      { name: 'slam',   wind: 0.82, act: 0.24, rec: 0.88, dmg: 38, range: 2.75, arc: 1.3, lunge: 3.6, heavy: true }
    ]
  },
  {
    id: 'halberdier', title: 'Lanceiro da Cripta', scale: [1.06, 1.22, 1.06],
    hp: 120, speed: 3.45, reach: 3.15, hasShield: false, weapon: 'halberd',
    attacks: [
      { name: 'thrust', wind: 0.44, act: 0.20, rec: 0.52, dmg: 21, range: 3.45, arc: 0.85, lunge: 6.4, heavy: false },
      { name: 'cleave', wind: 0.58, act: 0.22, rec: 0.65, dmg: 25, range: 3.15, arc: 2.3, lunge: 2.0, heavy: false }
    ]
  },
  {
    id: 'golem', title: 'Colosso de Obsidiana', scale: [1.54, 1.52, 1.48],
    hp: 210, speed: 2.25, reach: 3.05, hasShield: false, weapon: 'hammer',
    attacks: [
      { name: 'slam',   wind: 0.86, act: 0.26, rec: 0.96, dmg: 40, range: 3.35, arc: 2.6, lunge: 2.8, heavy: true },
      { name: 'cleave', wind: 0.70, act: 0.24, rec: 0.78, dmg: 30, range: 2.95, arc: 2.1, lunge: 2.2, heavy: false }
    ]
  },
  {
    id: 'wraith', title: 'Espectro Lâmina-Dupla', scale: [0.96, 1.22, 0.94],
    hp: 110, speed: 3.95, reach: 2.30, hasShield: false, weapon: 'twinblades',
    attacks: [
      { name: 'slash',  wind: 0.36, act: 0.18, rec: 0.44, dmg: 17, range: 2.45, arc: 2.0, lunge: 4.8, heavy: false },
      { name: 'cleave', wind: 0.50, act: 0.22, rec: 0.58, dmg: 23, range: 2.60, arc: 2.5, lunge: 5.6, heavy: false }
    ]
  }
];

const ENEMY_NAMES = [
  'Malakor', 'Valkor', 'Draven', 'Morgath', 'Seraphis', 'Kaelen',
  'Vorath', 'Oryn', 'Thalor', 'Nyxar', 'Balthar', 'Veyra', 'Cinder', 'Aurelius'
];
const ENEMY_EPITHETS = [
  'das Cinzas', 'de Ferro', 'da Cripta', 'do Abismo', 'Profano',
  'Quebrado', 'Espectral', 'Rúnico', 'do Sepulcro', 'Sombrio'
];
const ENEMY_METALS = [
  [0.20, 0.21, 0.26],
  [0.34, 0.25, 0.18],
  [0.26, 0.15, 0.16],
  [0.19, 0.26, 0.30],
  [0.15, 0.14, 0.22]
];
const ENEMY_GLOWS = [
  [0.92, 0.28, 0.06],
  [0.90, 0.14, 0.12],
  [0.22, 0.72, 0.92],
  [0.28, 0.84, 0.42],
  [0.70, 0.26, 0.94]
];
const ENEMY_CLOTHS = [
  [0.12, 0.10, 0.13],
  [0.26, 0.06, 0.07],
  [0.08, 0.16, 0.22],
  [0.18, 0.13, 0.08],
  [0.16, 0.08, 0.22]
];

function createProceduralEnemy(gl, roomIndex, runSeed, room) {
  const seed = ((runSeed ^ Math.imul(roomIndex + 17, 1597334677)) >>> 0) || 7;
  const rng = createRng(seed);
  const arch = ENEMY_ARCHETYPES[(roomIndex + Math.floor(rng.next() * ENEMY_ARCHETYPES.length)) % ENEMY_ARCHETYPES.length];
  const isBoss = (roomIndex + 1) % 5 === 0;
  const isGolem = arch.id === 'golem';
  const isWraith = arch.id === 'wraith';

  const metalCol = isGolem ? [0.10, 0.10, 0.13] : (isWraith ? [0.18, 0.19, 0.24] : rng.pick(ENEMY_METALS));
  const darkMetal = [metalCol[0] * 0.50, metalCol[1] * 0.50, metalCol[2] * 0.56];
  const accentCol = isGolem ? [0.24, 0.22, 0.28] : [metalCol[0] * 1.55, metalCol[1] * 1.48, metalCol[2] * 1.40];
  // Deep molten volcanic ember glow for Colosso (subtle engraved fissure, NEVER neon sticker!)
  const glowCol = isGolem ? [0.78, 0.22, 0.04] : rng.pick(ENEMY_GLOWS);
  const clothCol = isGolem ? [0.14, 0.10, 0.12] : (isWraith ? [0.10, 0.09, 0.14] : rng.pick(ENEMY_CLOTHS));
  const darkCloth = [clothCol[0] * 0.62, clothCol[1] * 0.62, clothCol[2] * 0.68];
  // Golem ALWAYS wears heavy horned obsidian cathedral greathelm (NEVER a red cone hood!)
  const helmStyle = isGolem ? 0 : (isWraith ? 1 : rng.int(0, 2));

  const scaleMul = isBoss ? 1.18 : rng.range(0.98, 1.06);
  const sx = arch.scale[0] * scaleMul;
  const sy = arch.scale[1] * scaleMul;
  const sz = arch.scale[2] * scaleMul;
  const bodyMat = isGolem ? MAT_CREATURE : MAT_METAL;

  // Sculpted Gothic Enemy Cuirass
  const bTorso = createMeshBuilder();
  bTorso.addLathe(0, -0.02, 0, [
    [0.19, 0.00], [0.20, 0.07], [0.18, 0.16], [0.245, 0.30], [0.30, 0.47],
    [0.28, 0.56], [0.205, 0.61], [0.138, 0.64], [0.112, 0.69]
  ], 16, metalCol, bodyMat, 1.05, 0.70);
  if (isGolem) {
    // Deeply recessed forged obsidian chest plates framing a subtle molten volcanic fissure
    bTorso.addTaperBox(-0.11, 0.26, 0.195, 0.13, 0.06, 0.15, 0.07, 0.26, accentCol, bodyMat);
    bTorso.addTaperBox( 0.11, 0.26, 0.195, 0.13, 0.06, 0.15, 0.07, 0.26, accentCol, bodyMat);
    bTorso.addBox(0, 0.38, 0.205, 0.020, 0.22, 0.025, glowCol, MAT_EMISSIVE);
  } else {
    bTorso.addLathe(0, 0.28, 0.07, [[0.036, 0.0], [0.044, 0.10], [0.034, 0.20]], 8, glowCol, MAT_EMISSIVE, 1.0, 1.45);
  }
  for (let ry = 0.24; ry <= 0.44; ry += 0.09) {
    bTorso.addLathe(0, ry, 0, [[0.268, 0], [0.270, 0.022]], 14, darkMetal, MAT_METAL, 1.04, 0.74);
  }
  bTorso.addLathe(0, -0.02, 0, [[0.212, 0], [0.212, 0.08]], 14, darkMetal, MAT_METAL, 1.04, 0.75);
  // Sculpted armored hip tassets + draped dark war-cloth (NO stiff red board!)
  bTorso.addRotZBox(-0.195, -0.14, 0.02, 0.14, 0.28, 0.21, -0.22, accentCol, bodyMat);
  bTorso.addRotZBox( 0.195, -0.14, 0.02, 0.14, 0.28, 0.21,  0.22, accentCol, bodyMat);
  bTorso.addLathe(0, -0.30, 0, [[0.26, 0.0], [0.23, 0.15], [0.20, 0.30]], 14, clothCol, MAT_FABRIC, 1.02, 0.76);
  // Sloped Gothic shoulder gorget wings
  bTorso.addRotZBox(-0.22, 0.60, -0.04, 0.085, 0.22, 0.14,  0.42, accentCol, MAT_METAL);
  bTorso.addRotZBox( 0.22, 0.60, -0.04, 0.085, 0.22, 0.14, -0.42, accentCol, MAT_METAL);

  // Intimidating Gothic Iron Greathelms & Crowned Cathedral Masks (ZERO smooth dunce cones or tiny triangle eyes!)
  const bHead = createMeshBuilder();
  bHead.addSphere(0, 0.18, 0.02, 0.10, 0.13, 0.10, 10, 6, [0.008, 0.008, 0.012], MAT_METAL);
  bHead.addLathe(0, 0.0, 0, [
    [0.108, 0], [0.146, 0.08], [0.154, 0.20], [0.134, 0.33], [0.085, 0.38], [0.0, 0.40]
  ], 14, metalCol, bodyMat, 0.96, 1.08);
  // Heavy angled Gothic brow plate + forged faceplate nasal ridge
  bHead.addTaperBox(0, 0.225, 0.118, 0.21, 0.115, 0.16, 0.085, 0.056, accentCol, MAT_METAL);
  bHead.addTaperBox(0, 0.035, 0.116, 0.14, 0.098, 0.185, 0.118, 0.138, metalCol, bodyMat);
  bHead.addBox(0, 0.125, 0.170, 0.028, 0.145, 0.040, accentCol, MAT_METAL);
  // Deep shadowed horizontal visor slit with subtle menacing continuous ember glow inside cavity!
  bHead.addBox(0, 0.194, 0.130, 0.172, 0.026, 0.042, [0.006, 0.006, 0.010], MAT_METAL);
  bHead.addBox(0, 0.194, 0.142, 0.118, 0.009, 0.014, glowCol, MAT_EMISSIVE);

  if (helmStyle === 0 || isBoss || isGolem) {
    // Sweeping forged curved war-horns crowning the Obsidian Greathelm
    for (const s of [-1, 1]) {
      bHead.addRotZBox(s * 0.17, 0.29, 0.0, 0.056, 0.20, 0.056, -s * 0.72, accentCol, MAT_METAL);
      bHead.addRotZBox(s * 0.26, 0.45, 0.02, 0.036, 0.23, 0.036, -s * 0.20, accentCol, MAT_METAL);
    }
  }
  if (helmStyle === 1 || isBoss) {
    // Tall forged Gothic Spire Crown (sinister Nazgul/Ringwraith cathedral crown for Espectro!)
    bHead.addLathe(0, 0.29, 0, [[0.146, 0], [0.160, 0.052]], 14, accentCol, MAT_METAL);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      bHead.addTaperBox(Math.cos(a) * 0.144, 0.34, Math.sin(a) * 0.144, 0.028, 0.028, 0.006, 0.006, isBoss ? 0.24 : 0.18, accentCol, MAT_METAL);
    }
  } else if (helmStyle === 2) {
    bHead.addBox(0, 0.37, -0.02, 0.038, 0.095, 0.26, accentCol, MAT_METAL);
  }

  const capeMeshes = buildPleatedCapeMeshes(gl, clothCol, darkCloth);

  // Laminated Heavy Gothic Enemy Pauldrons (stepped overlapping plates — NO inflated balls!) + Armored Gauntlets
  const bArmU = createMeshBuilder();
  bArmU.addLathe(0, -0.02, 0, [
    [0.140, 0.0], [0.148, 0.06], [0.132, 0.12], [0.082, 0.165], [0.0, 0.185]
  ], 14, metalCol, bodyMat, 1.04, 0.98);
  bArmU.addLathe(0, -0.09, 0, [[0.128, 0.0], [0.136, 0.072]], 14, darkMetal, bodyMat, 1.02, 0.98);
  bArmU.addLathe(0, -0.15, 0, [[0.114, 0.0], [0.122, 0.062]], 14, accentCol, bodyMat, 1.0, 0.98);
  bArmU.addTaperBox(0, 0.16, 0, 0.056, 0.056, 0.010, 0.010, 0.12, accentCol, MAT_METAL);
  bArmU.addLathe(0, -0.34, 0, [[0.080, 0.0], [0.090, 0.11], [0.098, 0.20]], 12, darkMetal, bodyMat);
  bArmU.addSphere(0, -0.33, -0.015, 0.094, 0.086, 0.096, 10, 6, accentCol, MAT_METAL);

  const bArmF = createMeshBuilder();
  bArmF.addLathe(0, -0.29, 0, [[0.070, 0.0], [0.082, 0.12], [0.094, 0.28]], 12, metalCol, bodyMat);
  bArmF.addLathe(0, -0.285, 0, [[0.082, 0], [0.086, 0.030]], 10, accentCol, MAT_METAL);
  bArmF.addBox(0, -0.320, 0.025, 0.102, 0.098, 0.122, darkMetal, bodyMat);
  bArmF.addBox(0, -0.315, 0.074, 0.094, 0.074, 0.038, accentCol, MAT_METAL);

  const bLegU = createMeshBuilder();
  bLegU.addLathe(0, -0.45, 0, [
    [0.096, 0.0], [0.112, 0.15], [0.132, 0.32], [0.142, 0.47]
  ], 12, darkMetal, bodyMat, 0.98, 1.05);
  bLegU.addSphere(0, -0.45, 0.038, 0.102, 0.100, 0.098, 10, 6, accentCol, MAT_METAL);

  const bLegL = createMeshBuilder();
  bLegL.addLathe(0, -0.44, 0, [
    [0.074, 0.0], [0.088, 0.14], [0.108, 0.30], [0.102, 0.44]
  ], 12, metalCol, bodyMat, 0.98, 1.06);
  bLegL.addBox(0, -0.475, 0.065, 0.152, 0.052, 0.32, darkMetal, bodyMat);
  bLegL.addTaperBox(0, -0.455, 0.10, 0.145, 0.25, 0.086, 0.14, 0.090, metalCol, bodyMat);

  // Unmistakable Forged Weapons
  const bWep = createMeshBuilder();
  const gripCol = [0.18, 0.12, 0.09];
  if (arch.weapon === 'greatsword') {
    bWep.addSword(1.58, 0.094, [0.74, 0.78, 0.84], accentCol, gripCol, glowCol);
  } else if (arch.weapon === 'axe') {
    bWep.addCylinder(0, -0.25, 0, 0.036, 0.040, 1.64, 8, gripCol, MAT_WOOD);
    bWep.addTaperBox(0, 0.98, 0, 0.14, 0.12, 0.66, 0.05, 0.38, accentCol, MAT_METAL);
    bWep.addTaperBox(0, 0.68, 0, 0.58, 0.04, 0.14, 0.12, 0.30, accentCol, MAT_METAL);
    bWep.addBox(0, 1.00, 0, 0.56, 0.038, 0.06, glowCol, MAT_EMISSIVE);
  } else if (arch.weapon === 'halberd') {
    bWep.addCylinder(0, -0.35, 0, 0.032, 0.034, 2.22, 8, gripCol, MAT_WOOD);
    bWep.addCylinder(0, 1.82, 0, 0.085, 0.008, 0.48, 6, accentCol, MAT_METAL);
    bWep.addTaperBox(0.18, 1.50, 0, 0.04, 0.05, 0.38, 0.04, 0.34, accentCol, MAT_METAL);
    bWep.addBox(0.16, 1.66, 0, 0.22, 0.04, 0.055, glowCol, MAT_EMISSIVE);
  } else if (arch.weapon === 'hammer') {
    // Balanced Obsidian Flanged War-Mace gripped near mid-haft (ZERO extreme-end grip or torso clipping!)
    bWep.addCylinder(0, -0.52, 0, 0.036, 0.042, 1.68, 10, gripCol, MAT_WOOD);
    bWep.addLathe(0, -0.56, 0, [[0,0],[0.058,0.035],[0.036,0.075]], 8, accentCol, MAT_METAL);
    bWep.addLathe(0, 0.92, 0, [
      [0.056, 0.0], [0.15, 0.10], [0.21, 0.22], [0.16, 0.38], [0.08, 0.48], [0.0, 0.66]
    ], 10, darkMetal, MAT_CREATURE);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * TAU;
      bWep.addBox(Math.cos(a) * 0.19, 1.16, Math.sin(a) * 0.19, 0.066, 0.30, 0.066, accentCol, MAT_METAL);
    }
    bWep.addLathe(0, 1.08, 0, [[0.188, 0], [0.205, 0.055], [0.188, 0.11]], 10, glowCol, MAT_EMISSIVE);
  } else {
    bWep.addSword(1.16, 0.080, [0.76, 0.80, 0.88], accentCol, gripCol, glowCol);
  }

  let offhandMesh = null;
  if (arch.hasShield) {
    const bSh = createMeshBuilder();
    bSh.addHeaterShield(0.60, 0.80, darkMetal, accentCol, glowCol);
    offhandMesh = bSh.build(gl);
  } else if (arch.weapon === 'twinblades') {
    const bW2 = createMeshBuilder();
    bW2.addSword(1.10, 0.078, [0.76, 0.80, 0.88], accentCol, gripCol, glowCol);
    offhandMesh = bW2.build(gl);
  }

  const meshes = {
    torso: bTorso.build(gl), head: bHead.build(gl),
    cape: capeMeshes.cape, capeHem: capeMeshes.capeHem,
    armU: bArmU.build(gl), armF: bArmF.build(gl), legU: bLegU.build(gl), legL: bLegL.build(gl),
    weapon: bWep.build(gl), offhand: offhandMesh
  };

  const depthScale = 1 + roomIndex * 0.16;
  const maxHp = Math.round(arch.hp * depthScale * (isBoss ? 1.55 : 1.0));
  const fullName = `${rng.pick(ENEMY_NAMES)}, ${isBoss ? 'Guardião ' : ''}${arch.title} ${rng.pick(ENEMY_EPITHETS)}`;

  return {
    name: fullName, archetype: arch, isBoss,
    x: 0, z: -room.halfD * 0.14, vx: 0, vz: 0, yaw: 0,
    sx, sy, sz, radius: 0.62 * sx,
    hp: maxHp, maxHp, displayHp: maxHp,
    posture: 100, maxPosture: isBoss ? 130 : 90,
    glowCol,
    speed: arch.speed * (1 + Math.min(roomIndex * 0.025, 0.25)),
    dmgScale: (1 + roomIndex * 0.11) * (isBoss ? 1.2 : 1.0),
    state: 'idle', stateTimer: 0.55, atk: null, atkHitDone: false,
    strafeDir: rng.next() < 0.5 ? -1 : 1, strafeTimer: 1.5,
    walkPhase: 0, hitFlash: 0, deadTimer: 0, meshes,
    wepTipWorld: new Float32Array(3),
    dispose() {
      disposeMesh(gl, meshes.torso); disposeMesh(gl, meshes.head);
      disposeMesh(gl, meshes.cape); disposeMesh(gl, meshes.capeHem);
      disposeMesh(gl, meshes.armU); disposeMesh(gl, meshes.armF);
      disposeMesh(gl, meshes.legU); disposeMesh(gl, meshes.legL);
      disposeMesh(gl, meshes.weapon);
      if (meshes.offhand) disposeMesh(gl, meshes.offhand);
    }
  };
}

function drawCharacter(renderer, ent, isPlayer, time) {
  const m = ent.meshes;
  const flash = ent.hitFlash || 0;
  const speed = Math.hypot(ent.vx || 0, ent.vz || 0);
  const wp = ent.walkPhase || 0;
  const moveAmp = clamp(speed / 4.2, 0, 1);

  let hipY = 0.94;
  let bodyPitch = 0.08 + moveAmp * 0.08;
  let bodyYawOff = isPlayer ? 0.18 : 0.08;
  let bodyRoll = 0;
  let headPitch = 0;
  let rArmPitch = -0.18, rArmRoll = -0.34, rForePitch = -0.26, wepPitch = 1.85, wepRoll = -0.22;
  let lArmPitch = -0.40, lArmRoll = 0.24, lForePitch = -0.52;
  let lLegPitch = (moveAmp > 0.08 ? Math.sin(wp) * 0.52 * moveAmp : -0.22);
  let rLegPitch = (moveAmp > 0.08 ? -Math.sin(wp) * 0.52 * moveAmp : 0.18);
  let lKnee = (moveAmp > 0.08 ? Math.max(0, -Math.cos(wp)) * 0.52 * moveAmp : 0.28);
  let rKnee = (moveAmp > 0.08 ? Math.max(0, Math.cos(wp)) * 0.52 * moveAmp : 0.20);
  let bob = Math.abs(Math.sin(wp)) * 0.05 * moveAmp + Math.sin(time * 2.4) * 0.012;

  if (isPlayer) {
    if (ent.state === 'dead') {
      const dt = clamp(ent.stateTimer / 0.7, 0, 1);
      hipY = lerp(0.94, 0.22, dt); bodyPitch = lerp(0, -1.48, dt);
      rArmPitch = -0.5; lArmPitch = -0.5;
    } else if (ent.state === 'roll') {
      const t = clamp(1 - ent.stateTimer / ent.rollDur, 0, 1);
      hipY = 0.54 + Math.sin(t * PI) * 0.22; bodyPitch = t * TAU;
      lLegPitch = -0.9; rLegPitch = -0.9; lKnee = 1.2; rKnee = 1.2;
      rArmPitch = -1.1; lArmPitch = -1.1;
    } else if (ent.state === 'heal') {
      const t = clamp(1 - ent.stateTimer / 0.72, 0, 1);
      const lift = Math.sin(t * PI);
      lArmPitch = -0.45 - lift * 1.1; lArmRoll = -0.22 * lift; headPitch = -0.25 * lift;
    } else if (ent.state === 'parry') {
      const t = clamp(1 - ent.stateTimer / 0.34, 0, 1);
      const snap = Math.sin(t * PI);
      bodyYawOff = 0.45 * snap;
      lArmPitch = -1.15 - 0.35 * snap; lArmRoll = -0.48 + 1.05 * snap; lForePitch = -0.75;
    } else if (ent.state === 'attack') {
      const t = clamp(1 - ent.stateTimer / ent.atkDur, 0, 1);
      const combo = ent.comboStep;
      hipY = 0.87;
      lLegPitch = -0.50; lKnee = 0.58;
      rLegPitch =  0.42; rKnee = 0.24;
      lArmPitch = -0.24; lArmRoll = 0.56; lForePitch = -0.42;
      if (combo === 0) {
        if (t < 0.28) {
          const k = t / 0.28;
          bodyYawOff = lerp(0.18, -0.78, k);
          rArmPitch = lerp(-0.18, -1.36, k); rArmRoll = lerp(-0.34, -1.24, k); wepPitch = lerp(1.85, 2.86, k); wepRoll = 0.0;
        } else if (t < 0.64) {
          const k = smoothstep(0.28, 0.64, t);
          bodyYawOff = lerp(-0.78, 0.52, k); bodyPitch = 0.22; bodyRoll = -0.08;
          rArmPitch = -1.46; rArmRoll = lerp(-1.24, 0.16, k); rForePitch = -0.10; wepPitch = 2.92; wepRoll = 0.0;
        } else {
          const k = (t - 0.64) / 0.36;
          bodyYawOff = lerp(0.52, 0.18, k);
          rArmPitch = lerp(-1.46, -0.18, k); rArmRoll = lerp(0.16, -0.34, k); wepPitch = lerp(2.92, 1.85, k);
        }
      } else if (combo === 1) {
        if (t < 0.26) {
          const k = t / 0.26;
          bodyYawOff = lerp(0.25, 0.62, k); rArmPitch = -1.40; rArmRoll = lerp(0.10, 0.45, k); wepPitch = 2.88; wepRoll = 0.0;
        } else if (t < 0.64) {
          const k = smoothstep(0.26, 0.64, t);
          bodyYawOff = lerp(0.62, -0.76, k); bodyPitch = 0.22; bodyRoll = 0.08;
          rArmPitch = -1.44; rArmRoll = lerp(0.45, -1.20, k); rForePitch = -0.10; wepPitch = 2.92; wepRoll = 0.0;
        } else {
          const k = (t - 0.64) / 0.36;
          bodyYawOff = lerp(-0.76, 0.18, k); rArmRoll = lerp(-1.20, -0.34, k); wepPitch = lerp(2.92, 1.85, k);
        }
      } else {
        if (t < 0.34) {
          const k = t / 0.34;
          bodyPitch = lerp(0.08, -0.14, k); bodyYawOff = lerp(0.18, -0.88, k);
          rArmPitch = lerp(-0.18, -1.44, k); rArmRoll = lerp(-0.34, -1.32, k); rForePitch = -0.12; wepPitch = lerp(1.85, 2.88, k); wepRoll = 0.0;
        } else if (t < 0.68) {
          const k = smoothstep(0.34, 0.68, t);
          bodyPitch = lerp(-0.14, 0.24, k); bodyYawOff = lerp(-0.88, 0.46, k); bodyRoll = -0.08;
          rArmPitch = -1.48; rArmRoll = lerp(-1.32, 0.14, k); rForePitch = -0.08;
          wepPitch = 2.92; wepRoll = 0.0;
        } else {
          const k = (t - 0.68) / 0.32;
          bodyPitch = lerp(0.24, 0.08, k); bodyYawOff = lerp(0.46, 0.18, k);
          rArmPitch = lerp(-1.48, -0.18, k); rArmRoll = lerp(0.14, -0.34, k); wepPitch = lerp(2.92, 1.85, k);
        }
      }
    } else if (ent.state === 'stagger') {
      bodyPitch = -0.35; rArmPitch = -0.1; lArmPitch = -0.1; lArmRoll = 0.62;
    } else if (ent.blocking) {
      hipY = 0.86;
      bodyYawOff = 0.34; bodyPitch = 0.18;
      lLegPitch = -0.44; lKnee = 0.54; rLegPitch = 0.38; rKnee = 0.28;
      lArmPitch = -1.04; lArmRoll = -0.26; lForePitch = -0.74;
      rArmPitch = -0.30; rArmRoll = -0.46; wepPitch = 2.05; wepRoll = -0.22;
    } else {
      rArmPitch = -0.18 - Math.sin(wp) * 0.24 * moveAmp;
      lArmPitch = -0.40 + Math.sin(wp) * 0.20 * moveAmp;
    }
  } else {
    const isTwin = ent.archetype.weapon === 'twinblades';
    const isHalb = ent.archetype.weapon === 'halberd';
    const isHam = ent.archetype.weapon === 'hammer';
    if (ent.state === 'dead') {
      const dt = clamp(ent.deadTimer / 0.85, 0, 1);
      hipY = lerp(0.94, 0.18, dt); bodyPitch = lerp(0, 1.50, dt);
      rArmPitch = -0.4; lArmPitch = -0.4;
    } else if (ent.state === 'stagger') {
      hipY = 0.72; bodyPitch = 0.36; headPitch = 0.35;
      rArmPitch = 0.22; rArmRoll = -0.55; lArmPitch = 0.15; lArmRoll = 0.55;
      lLegPitch = -0.55; lKnee = 1.05; bob = 0;
    } else if (ent.state === 'windup' && ent.atk) {
      const t = clamp(1 - ent.stateTimer / ent.atk.wind, 0, 1);
      hipY = 0.88; lLegPitch = -0.36; lKnee = 0.44; rLegPitch = 0.32;
      if (ent.atk.name === 'slam') {
        bodyPitch = lerp(0.06, -0.32, t);
        rArmPitch = lerp(-0.3, -2.65, t); lArmPitch = lerp(-0.3, -2.0, t); wepPitch = lerp(1.2, 0.5, t);
      } else if (ent.atk.name === 'thrust') {
        bodyYawOff = lerp(0, -0.68, t); bodyPitch = lerp(0.06, 0.18, t);
        rArmPitch = lerp(-0.3, -0.92, t); rArmRoll = -0.42; wepPitch = 1.72;
      } else {
        bodyYawOff = lerp(0, -1.05, t);
        rArmPitch = lerp(-0.3, -1.35, t); rArmRoll = lerp(-0.25, -1.10, t); wepPitch = 1.48;
      }
    } else if (ent.state === 'active' && ent.atk) {
      const t = clamp(1 - ent.stateTimer / ent.atk.act, 0, 1);
      hipY = 0.86; lLegPitch = -0.50; lKnee = 0.58; rLegPitch = 0.44;
      if (ent.atk.name === 'slam') {
        bodyPitch = lerp(-0.32, 0.48, t);
        rArmPitch = lerp(-2.65, -0.30, t); lArmPitch = lerp(-2.0, -0.35, t); wepPitch = lerp(0.5, 2.0, t);
      } else if (ent.atk.name === 'thrust') {
        bodyYawOff = lerp(-0.68, 0.45, t); bodyPitch = 0.34;
        rArmPitch = -1.45; rArmRoll = 0.15; wepPitch = 1.82;
      } else {
        bodyYawOff = lerp(-1.05, 1.18, t); bodyPitch = 0.24;
        rArmPitch = -1.10; rArmRoll = lerp(-1.05, 1.15, t); wepPitch = 1.62;
      }
    } else if (ent.state === 'recover' && ent.atk) {
      const t = clamp(1 - ent.stateTimer / ent.atk.rec, 0, 1);
      bodyPitch = lerp(0.32, 0.06, t);
      rArmPitch = lerp(-0.65, -0.26, t); rArmRoll = lerp(0.65, -0.28, t);
    } else {
      // Clean non-clipping combat stances: Warhammer angled boldly OUTWARD right + active left combat guard; Twinblades forward-downward!
      rArmPitch = (isHalb ? -0.52 : (isHam ? -0.20 : (isTwin ? -0.42 : -0.22))) - Math.sin(wp) * 0.18 * moveAmp;
      rArmRoll = isTwin ? -0.28 : (isHam ? -0.36 : -0.34);
      rForePitch = isTwin ? -0.34 : -0.22;
      wepPitch = isHalb ? 1.05 : (isHam ? 1.88 : (isTwin ? 1.60 : 1.15));
      wepRoll = isHam ? -0.28 : (isTwin ? -0.14 : -0.18);
      lArmPitch = ent.archetype.hasShield ? -0.92 : (isHam ? -0.56 : (isTwin ? -0.42 : -0.26 + Math.sin(wp) * 0.18 * moveAmp));
      lArmRoll = ent.archetype.hasShield ? -0.28 : (isHam ? 0.26 : (isTwin ? 0.28 : 0.26));
      lForePitch = isTwin ? -0.34 : (isHam ? -0.54 : -0.42);
    }
  }

  const sx = isPlayer ? 1.0 : ent.sx;
  const sy = isPlayer ? 1.0 : ent.sy;
  const sz = isPlayer ? 1.0 : ent.sz;

  const root = msReset();
  m4Translate(root, root, ent.x, (hipY + bob) * sy, ent.z);
  m4RotY(root, root, ent.yaw + bodyYawOff);
  m4Scale(root, root, sx, sy, sz);

  const tMat = msPush();
  m4RotX(tMat, tMat, bodyPitch);
  m4RotZ(tMat, tMat, bodyRoll);
  renderer.submitMesh(m.torso, tMat, flash);

  const hMat = msPush();
  m4Translate(hMat, hMat, 0, 0.65, 0);
  m4RotX(hMat, hMat, headPitch);
  renderer.submitMesh(m.head, hMat, flash);
  msPop();

  // Flowing Pleated 6-Segment Cloak cleanly seated BEHIND cuirass (z = -0.228 -> ZERO metal backplate clipping!)
  const capeBase = msPush();
  m4Translate(capeBase, capeBase, 0, 0.56, isPlayer ? -0.228 : -0.238);
  const swingLag = (isPlayer && ent.state === 'attack') ? -bodyYawOff * 0.56 : 0;
  const swingLift = (isPlayer && ent.state === 'attack') ? 0.30 : 0;
  for (let s = 0; s < 6; s++) {
    const wave = Math.sin(time * (4.0 + moveAmp * 4.5) - s * 1.05) * (0.055 + moveAmp * 0.08);
    const windRoll = Math.cos(time * 2.6 - s * 0.9) * 0.028;
    const segPitch = (s === 0 ? (0.16 + moveAmp * 0.26 + swingLift) : (s < 3 ? 0.05 : -0.06)) + wave;
    m4RotX(capeBase, capeBase, segPitch);
    if (Math.abs(swingLag) > 0.01) m4RotY(capeBase, capeBase, swingLag * (0.14 + s * 0.04));
    m4RotZ(capeBase, capeBase, swingLag * (0.07 + s * 0.03) + windRoll);
    const segMat = msPush();
    const flare = 0.88 + s * 0.065;
    m4Scale(segMat, segMat, flare, 1.0, 1.0);
    renderer.submitMesh(s === 5 ? m.capeHem : m.cape, segMat, flash);
    msPop();
    m4Translate(capeBase, capeBase, 0, -0.192, 0);
  }
  msPop();

  // Right Arm + Gauntlet + Weapon
  const raMat = msPush();
  m4Translate(raMat, raMat, -0.31, 0.54, 0);
  m4RotX(raMat, raMat, rArmPitch);
  m4RotZ(raMat, raMat, rArmRoll);
  renderer.submitMesh(m.armU, raMat, flash);

  m4Translate(raMat, raMat, 0, -0.32, 0);
  m4RotX(raMat, raMat, rForePitch);
  renderer.submitMesh(m.armF, raMat, flash);

  m4Translate(raMat, raMat, 0, -0.315, 0.038);
  m4RotX(raMat, raMat, wepPitch);
  m4RotZ(raMat, raMat, wepRoll);
  renderer.submitMesh(isPlayer ? m.sword : m.weapon, raMat, flash);

  if (ent.wepTipWorld) m4TransformPoint(ent.wepTipWorld, raMat, 0, isPlayer ? 1.35 : 1.52, 0);
  if (ent.wepBaseWorld) m4TransformPoint(ent.wepBaseWorld, raMat, 0, 0.18, 0);
  msPop();

  // Left Arm + Gauntlet + Cleanly Offset Forearm Heater Shield (ZERO pauldron intersection!)
  const laMat = msPush();
  m4Translate(laMat, laMat, 0.31, 0.54, 0);
  m4RotX(laMat, laMat, lArmPitch);
  m4RotZ(laMat, laMat, lArmRoll);
  renderer.submitMesh(m.armU, laMat, flash);

  m4Translate(laMat, laMat, 0, -0.32, 0);
  m4RotX(laMat, laMat, lForePitch);
  renderer.submitMesh(m.armF, laMat, flash);

  if (isPlayer) {
    m4Translate(laMat, laMat, 0.095, -0.230, 0.068);
    m4RotY(laMat, laMat, ent.blocking ? -0.18 : 0.72);
    m4RotX(laMat, laMat, ent.blocking ? 0.26 : 0.06);
    m4RotZ(laMat, laMat, ent.blocking ? 0.0 : 0.14);
    renderer.submitMesh(m.shield, laMat, flash);
  } else if (m.offhand) {
    if (ent.archetype.hasShield) {
      m4Translate(laMat, laMat, 0.09, -0.22, 0.065);
      m4RotY(laMat, laMat, 0.32);
      renderer.submitMesh(m.offhand, laMat, flash);
    } else {
      m4Translate(laMat, laMat, 0, -0.315, 0.038);
      m4RotX(laMat, laMat, wepPitch);
      m4RotZ(laMat, laMat, 0.14);
      renderer.submitMesh(m.offhand, laMat, flash);
    }
  }
  msPop();

  msPop();

  // Heroic Lengthened Anatomical Legs
  const llMat = msPush();
  m4Translate(llMat, llMat, 0.145, 0.0, 0);
  m4RotX(llMat, llMat, lLegPitch);
  m4RotZ(llMat, llMat, 0.06);
  renderer.submitMesh(m.legU, llMat, flash);
  m4Translate(llMat, llMat, 0, -0.44, 0);
  m4RotX(llMat, llMat, lKnee);
  renderer.submitMesh(m.legL, llMat, flash);
  msPop();

  const rlMat = msPush();
  m4Translate(rlMat, rlMat, -0.145, 0.0, 0);
  m4RotX(rlMat, rlMat, rLegPitch);
  m4RotZ(rlMat, rlMat, -0.06);
  renderer.submitMesh(m.legU, rlMat, flash);
  m4Translate(rlMat, rlMat, 0, -0.44, 0);
  m4RotX(rlMat, rlMat, rKnee);
  renderer.submitMesh(m.legL, rlMat, flash);
  msPop();
}
