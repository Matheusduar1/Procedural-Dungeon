// 04_dungeon.js - Procedural dark-fantasy dungeon rooms with authentic biomes, varied layouts, shadows & Souls Fog Gate
'use strict';

const BIOMES = [
  {
    name: 'Cripta das Cinzas',
    stone: [0.24, 0.24, 0.27],
    floor: [0.19, 0.19, 0.21],
    trim:  [0.34, 0.32, 0.31],
    banner:[0.48, 0.08, 0.08],
    metal: [0.36, 0.37, 0.41],
    torch: [1.00, 0.54, 0.16],
    sky:   [0.07, 0.11, 0.19],
    ground:[0.03, 0.025, 0.025],
    sun:   [0.38, 0.50, 0.72],
    fog:   [0.028, 0.032, 0.048],
    fogDens: 0.036,
    wetness: 0.25
  },
  {
    name: 'Catacumba Afogada',
    stone: [0.16, 0.21, 0.25],
    floor: [0.13, 0.17, 0.20],
    trim:  [0.24, 0.31, 0.34],
    banner:[0.08, 0.26, 0.30],
    metal: [0.28, 0.36, 0.38],
    torch: [1.00, 0.64, 0.24],
    sky:   [0.06, 0.14, 0.19],
    ground:[0.02, 0.04, 0.05],
    sun:   [0.30, 0.58, 0.68],
    fog:   [0.022, 0.040, 0.052],
    fogDens: 0.038,
    wetness: 0.85
  },
  {
    name: 'Salão de Obsidiana',
    stone: [0.065, 0.070, 0.095],
    floor: [0.055, 0.060, 0.082],
    trim:  [0.13, 0.14, 0.19],
    banner:[0.28, 0.05, 0.07],
    metal: [0.22, 0.24, 0.30],
    torch: [1.00, 0.46, 0.12],
    sky:   [0.055, 0.085, 0.16],
    ground:[0.016, 0.014, 0.024],
    sun:   [0.34, 0.45, 0.72],
    fog:   [0.018, 0.020, 0.032],
    fogDens: 0.036,
    wetness: 0.72
  },
  {
    name: 'Santuário de Bronze',
    stone: [0.20, 0.195, 0.19],
    floor: [0.155, 0.152, 0.150],
    trim:  [0.34, 0.31, 0.27],
    banner:[0.44, 0.10, 0.08],
    metal: [0.58, 0.42, 0.19],
    torch: [1.00, 0.55, 0.21],
    sky:   [0.055, 0.074, 0.115],
    ground:[0.022, 0.016, 0.011],
    sun:   [0.40, 0.45, 0.52],
    fog:   [0.020, 0.021, 0.024],
    fogDens: 0.038,
    wetness: 0.18
  },
  {
    name: 'Câmara do Abismo',
    stone: [0.135, 0.14, 0.175],
    floor: [0.11, 0.115, 0.145],
    trim:  [0.25, 0.245, 0.31],
    banner:[0.20, 0.09, 0.27],
    metal: [0.34, 0.34, 0.41],
    torch: [0.46, 0.80, 1.00],
    sky:   [0.08, 0.08, 0.20],
    ground:[0.025, 0.02, 0.05],
    sun:   [0.34, 0.42, 0.78],
    fog:   [0.024, 0.024, 0.054],
    fogDens: 0.037,
    wetness: 0.55
  }
];

function generateDungeonRoom(gl, roomIndex, runSeed) {
  const seed = ((runSeed ^ Math.imul(roomIndex + 1, 2654435761)) >>> 0) || 1;
  const rng = createRng(seed);
  const biome = BIOMES[(roomIndex + (runSeed % BIOMES.length)) % BIOMES.length];

  // Seeded permutation guarantees 6 distinct procedural layouts with no consecutive repeats
  const layoutPerm = [0, 1, 2, 3, 4, 5];
  const permRng = createRng((runSeed ^ 0x9e3779b9) >>> 0);
  for (let i = layoutPerm.length - 1; i > 0; i--) {
    const j = Math.floor(permRng.next() * (i + 1));
    const tmp = layoutPerm[i]; layoutPerm[i] = layoutPerm[j]; layoutPerm[j] = tmp;
  }
  const layoutType = layoutPerm[roomIndex % 6];
  const halfW = layoutType === 2 ? rng.range(11.2, 11.8)
    : (layoutType === 1 ? rng.range(8.3, 8.9) : rng.range(9.1, 10.3));
  const halfD = layoutType === 1 ? rng.range(11.6, 12.6) : rng.range(10.6, 11.8);
  const ceilH = layoutType === 1 ? rng.range(8.1, 8.6) : rng.range(7.0, 7.6);
  const doorW = 3.2;
  const doorH = 4.2;
  const CLEAR_LANE = 2.05; // Enforces >= 4.10m clear straight passage between South and North doors!
  const safeSideX = (x, r) => (Math.abs(x) - r < CLEAR_LANE) ? Math.sign(x || 1) * (CLEAR_LANE + r + 0.12) : x;

  const mb = createMeshBuilder();
  const cmb = createMeshBuilder(); // Separate ceiling roof (castShadow=false so skylight casts real shadows!)
  const colliders = [];
  const torches = [];
  const candles = [];

  const st = biome.stone;
  const fl = biome.floor;
  const tr = biome.trim;
  const mt = biome.metal;
  const bn = biome.banner;
  const waxCol = [0.76, 0.68, 0.52];
  const darkIron = [0.08, 0.08, 0.10];

  // Curved 3D extruded Gothic vault rib helper (correct outward CCW winding on all 4 faces)
  function addRibArc(b, x0, y0, z0, x1, y1, z1, rise, hw, hh, segs, col, mat) {
    const dx = x1 - x0, dz = z1 - z0;
    const hLen = Math.hypot(dx, dz) || 1;
    const rx = -dz / hLen * hw, rz = dx / hLen * hw;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const ax = lerp(x0, x1, t0), az = lerp(z0, z1, t0);
      const ay = lerp(y0, y1, t0) + Math.sin(t0 * PI) * rise;
      const bx = lerp(x0, x1, t1), bz = lerp(z0, z1, t1);
      const by = lerp(y0, y1, t1) + Math.sin(t1 * PI) * rise;
      const sh = (i % 2 === 0) ? 1.0 : 0.90;
      const cr = col[0] * sh, cg = col[1] * sh, cb = col[2] * sh;
      // Bottom (-Y), Right (+R), Left (-R), Top (+Y)
      b.addQuad(ax-rx, ay-hh, az-rz, bx-rx, by-hh, bz-rz, bx+rx, by-hh, bz+rz, ax+rx, ay-hh, az+rz, cr, cg, cb, mat);
      b.addQuad(ax+rx, ay-hh, az+rz, bx+rx, by-hh, bz+rz, bx+rx, by+hh, bz+rz, ax+rx, ay+hh, az+rz, cr, cg, cb, mat);
      b.addQuad(ax-rx, ay+hh, az-rz, bx-rx, by+hh, bz-rz, bx-rx, by-hh, bz-rz, ax-rx, ay-hh, az-rz, cr, cg, cb, mat);
      b.addQuad(ax+rx, ay+hh, az+rz, bx+rx, by+hh, bz+rz, bx-rx, by+hh, bz-rz, ax-rx, ay+hh, az-rz, cr, cg, cb, mat);
    }
  }

  // Grounded alcove melted-wax candle cluster with warm micro-flames
  function addCandleCluster(cx, cy, cz, count) {
    mb.addCylinder(cx, cy, cz, 0.22, 0.19, 0.035, 8, darkIron, MAT_CREATURE);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + 0.4;
      const rad = i === 0 ? 0.0 : 0.095;
      const ox = cx + Math.cos(a) * rad, oz = cz + Math.sin(a) * rad;
      const ch = 0.14 + ((i * 7) % 5) * 0.042;
      const cw = 0.026 + (i === 0 ? 0.008 : 0);
      mb.addCylinder(ox, cy + 0.03, oz, cw * 1.45, cw * 1.05, 0.035, 6, waxCol, MAT_WOOD);
      mb.addCylinder(ox, cy + 0.05, oz, cw, cw * 0.92, ch, 7, waxCol, MAT_WOOD);
      mb.addBox(ox, cy + 0.05 + ch + 0.012, oz, 0.008, 0.024, 0.008, darkIron, MAT_CREATURE);
      candles.push({ x: ox, y: cy + 0.05 + ch + 0.018, z: oz, col: biome.torch });
    }
  }

  // 1. Arena Flagstone Floor
  mb.addBox(0, -0.25, 0, halfW * 2 + 2, 0.5, halfD * 2 + 2, fl, MAT_STONE);

  // Layout-specific floor stonework & flush woven carpet (clearly differentiates consecutive rooms!)
  if (layoutType === 0 || layoutType === 3) {
    mb.addBox(0, 0.010, 0, Math.min(halfW * 1.15, 9.8), 0.020, Math.min(halfD * 1.12, 11.2), tr, MAT_TRIM);
    mb.addBox(0, 0.018, 0, Math.min(halfW * 1.02, 8.8), 0.020, Math.min(halfD * 1.00, 10.0), fl, MAT_STONE);
  } else if (layoutType === 2) {
    // Raised Octagonal Bronze Sanctuary Platform
    mb.addCylinder(0, 0.0, 0, 5.5, 5.3, 0.070, 8, tr, MAT_TRIM);
    mb.addCylinder(0, 0.070, 0, 5.15, 5.10, 0.020, 8, [0.44, 0.32, 0.15], MAT_METAL);
    mb.addCylinder(0, 0.088, 0, 4.72, 4.68, 0.022, 8, fl, MAT_STONE);
  } else if (layoutType === 4) {
    // Catacumba da Ponte Central: continuous clear stone causeway door-to-door with carved curbs
    mb.addBox(0, 0.028, 0, 4.45, 0.056, halfD * 1.94, fl, MAT_STONE);
    mb.addBox(-2.28, 0.044, 0, 0.24, 0.088, halfD * 1.92, tr, MAT_TRIM);
    mb.addBox( 2.28, 0.044, 0, 0.24, 0.088, halfD * 1.92, tr, MAT_TRIM);
  } else if (layoutType === 5) {
    // Arena das Pilastras Escalonadas: recessed hexagonal center ring & flanking stone strips
    mb.addCylinder(0, 0.0, 0, 4.15, 4.05, 0.036, 6, tr, MAT_TRIM);
    mb.addCylinder(0, 0.022, 0, 3.72, 3.68, 0.024, 6, fl, MAT_STONE);
  } else {
    mb.addBox(-halfW * 0.65, 0.02, 0, 2.2, 0.04, halfD * 1.75, tr, MAT_TRIM);
    mb.addBox( halfW * 0.65, 0.02, 0, 2.2, 0.04, halfD * 1.75, tr, MAT_TRIM);
  }

  // Thin Continuous Flush Woven Runner Carpet (single seamless strip — ZERO segmented brightness seams!)
  if (layoutType !== 1 && layoutType !== 4) {
    const carpetW = 2.26;
    const addRunner = (z0, z1, cy) => {
      const len = z1 - z0, cz = (z0 + z1) * 0.5;
      mb.addBox(0, cy, cz, carpetW, 0.006, len, [bn[0] * 0.90, bn[1] * 0.90, bn[2] * 0.90], MAT_FABRIC);
      mb.addBox(-carpetW * 0.45, cy + 0.002, cz, 0.09, 0.006, len, tr, MAT_FABRIC);
      mb.addBox( carpetW * 0.45, cy + 0.002, cz, 0.09, 0.006, len, tr, MAT_FABRIC);
      mb.addBox(0, cy + 0.002, z0 + 0.04, carpetW, 0.006, 0.08, tr, MAT_FABRIC);
      mb.addBox(0, cy + 0.002, z1 - 0.04, carpetW, 0.006, 0.08, tr, MAT_FABRIC);
    };
    if (layoutType === 2) {
      addRunner(-4.25, 4.25, 0.112);
    } else if (layoutType === 5) {
      addRunner(-halfD + 1.4, halfD - 1.4, 0.048);
    } else {
      addRunner(-halfD + 1.4, halfD - 1.4, 0.032);
    }
  }

  // 2. Perimeter Stone Walls, Baseboards, Upper Cornice & Side-Aisle Drainage Curbs
  const wt = 1.2;
  mb.addBox(-halfW - wt * 0.5, ceilH * 0.5, 0, wt, ceilH + 1.0, halfD * 2 + wt * 2, st, MAT_STONE);
  mb.addBox( halfW + wt * 0.5, ceilH * 0.5, 0, wt, ceilH + 1.0, halfD * 2 + wt * 2, st, MAT_STONE);
  mb.addBox(-halfW + 0.22, 0.32, 0, 0.44, 0.64, halfD * 2, tr, MAT_TRIM);
  mb.addBox( halfW - 0.22, 0.32, 0, 0.44, 0.64, halfD * 2, tr, MAT_TRIM);
  // Upper stone cornice molding along East/West walls
  mb.addBox(-halfW + 0.16, ceilH - 0.18, 0, 0.32, 0.24, halfD * 2, tr, MAT_TRIM);
  mb.addBox( halfW - 0.16, ceilH - 0.18, 0, 0.32, 0.24, halfD * 2, tr, MAT_TRIM);
  // Grounded carved side-aisle drainage curbs & iron grates strictly along outer perimeter
  for (const side of [-1, 1]) {
    const cx = side * (halfW - 0.58);
    mb.addBox(cx, 0.036, 0, 0.26, 0.072, halfD * 1.88, [fl[0] * 0.62, fl[1] * 0.62, fl[2] * 0.66], MAT_STONE);
    mb.addBox(side * (halfW - 0.76), 0.052, 0, 0.14, 0.104, halfD * 1.88, tr, MAT_TRIM);
    for (let g = -2; g <= 2; g++) {
      const gz = g * (halfD * 0.36);
      mb.addBox(cx, 0.074, gz, 0.24, 0.018, 0.56, darkIron, MAT_CREATURE);
      for (let sl = -2; sl <= 2; sl++) {
        mb.addBox(cx, 0.084, gz + sl * 0.10, 0.22, 0.014, 0.028, mt, MAT_METAL);
      }
    }
  }

  // South Entry Wall: Deep recessed planked oak double-door with framed panels, iron straps, rivets & pull-rings!
  mb.addBox(0, ceilH * 0.5, halfD + wt * 0.5, halfW * 2 + wt * 2, ceilH + 1.0, wt, st, MAT_STONE);
  mb.addTaperBox(-doorW * 0.5 - 0.35, 0, halfD - 0.18, 0.78, 0.65, 0.68, 0.58, doorH + 0.15, tr, MAT_TRIM);
  mb.addTaperBox( doorW * 0.5 + 0.35, 0, halfD - 0.18, 0.78, 0.65, 0.68, 0.58, doorH + 0.15, tr, MAT_TRIM);
  mb.addGothicArch(0, halfD - 0.18, doorW + 0.15, doorH - 0.15, doorH + 1.15, 0.65, 0.42, tr, MAT_TRIM);
  const plankN = 8, pW = (doorW - 0.08) / plankN;
  for (let p = 0; p < plankN; p++) {
    const px = -doorW * 0.5 + 0.04 + (p + 0.5) * pW;
    const sh = (p % 2 === 0) ? 1.0 : 0.80;
    mb.addBox(px, doorH * 0.5, halfD - 0.06 - (p % 2) * 0.025, pW - 0.03, doorH, 0.16, [0.16 * sh, 0.11 * sh, 0.08 * sh], MAT_WOOD);
  }
  mb.addBox(0, doorH * 0.5, halfD - 0.18, 0.13, doorH * 0.98, 0.10, mt, MAT_METAL);
  for (let by = 0.85; by < doorH - 0.4; by += 1.15) {
    mb.addBox(0, by, halfD - 0.18, doorW - 0.10, 0.15, 0.08, mt, MAT_METAL);
    for (let rx = -1.2; rx <= 1.21; rx += 0.6) {
      mb.addSphere(rx, by, halfD - 0.23, 0.038, 0.038, 0.032, 6, 4, [mt[0]*1.25, mt[1]*1.25, mt[2]*1.25], MAT_METAL);
    }
  }
  mb.addCylinder(-0.34, 1.55, halfD - 0.23, 0.11, 0.11, 0.04, 8, mt, MAT_METAL);
  mb.addCylinder( 0.34, 1.55, halfD - 0.23, 0.11, 0.11, 0.04, 8, mt, MAT_METAL);

  // North Wall with Monumental Pointed Gothic Exit Portal, Flush Upper Masonry, Stepped Buttresses & Blind Side Arcades
  const sideWallW = halfW - doorW * 0.5;
  mb.addBox(-(doorW * 0.5 + sideWallW * 0.5 + wt * 0.5), ceilH * 0.5, -halfD - wt * 0.5, sideWallW + wt, ceilH + 1.0, wt, st, MAT_STONE);
  mb.addBox( (doorW * 0.5 + sideWallW * 0.5 + wt * 0.5), ceilH * 0.5, -halfD - wt * 0.5, sideWallW + wt, ceilH + 1.0, wt, st, MAT_STONE);
  // Completely flush upper north masonry spanning exact portal width with zero depth offset or step seam!
  const lintelH = ceilH + 0.5 - doorH;
  mb.addBox(0, doorH + lintelH * 0.5, -halfD - wt * 0.5, doorW, lintelH, wt, st, MAT_STONE);
  mb.addBox(0, ceilH - 0.18, -halfD + 0.14, halfW * 2 - 0.4, 0.24, 0.28, tr, MAT_TRIM);
  for (const side of [-1, 1]) {
    const bx = side * (doorW * 0.5 + 1.05);
    mb.addTaperBox(bx, 0, -halfD + 0.18, 0.72, 0.76, 0.54, 0.56, ceilH - 0.6, tr, MAT_TRIM);
    if (layoutType === 1) {
      // Jagged volcanic obsidian crystal spires & heavy stepped buttresses (distinct from Sanctuary!)
      const cx = side * (halfW - 1.35), cz = -halfD + 1.45;
      mb.addRotZBox(cx, 1.35, cz, 0.62, 2.8, 0.62, side * 0.22, [0.045, 0.05, 0.075], MAT_CREATURE);
      mb.addRotZBox(cx - side * 0.45, 0.90, cz + 0.45, 0.42, 1.85, 0.42, side * 0.42, [0.06, 0.07, 0.10], MAT_CREATURE);
    } else {
      const ax = side * (doorW * 0.5 + sideWallW * (layoutType === 2 ? 0.36 : 0.55));
      // Deepened shadowed blind-arch niche recessed cleanly behind the Gothic archivolt
      mb.addBox(ax, 1.85, -halfD + 0.02, 2.02, 3.35, 0.06, [st[0]*0.38, st[1]*0.38, st[2]*0.42], MAT_STONE);
      mb.addTaperBox(ax - 1.15, 0, -halfD + 0.16, 0.48, 0.54, 0.38, 0.44, 3.22, tr, MAT_TRIM);
      mb.addTaperBox(ax + 1.15, 0, -halfD + 0.16, 0.48, 0.54, 0.38, 0.44, 3.22, tr, MAT_TRIM);
      mb.addGothicArch(ax, -halfD + 0.18, 2.35, 3.15, 4.55, 0.52, 0.32, layoutType === 2 ? mt : tr, layoutType === 2 ? MAT_METAL : MAT_TRIM);
      // Grounded stone ledge & melted candle cluster nestled inside each north blind arcade
      mb.addBox(ax, 0.22, -halfD + 0.26, 1.48, 0.44, 0.52, tr, MAT_TRIM);
      addCandleCluster(ax, 0.44, -halfD + 0.28, 4);
    }
  }

  // Carved Stone Jambs, Sculpted Stone Frieze & Forged Iron Portcullis Winch Mechanism tucked neatly over Arch!
  mb.addTaperBox(-doorW * 0.5 - 0.42, 0, -halfD + 0.16, 0.96, 1.05, 0.86, 0.95, doorH - 0.06, tr, MAT_TRIM);
  mb.addTaperBox( doorW * 0.5 + 0.42, 0, -halfD + 0.16, 0.96, 1.05, 0.86, 0.95, doorH - 0.06, tr, MAT_TRIM);
  mb.addBox(-doorW * 0.5 - 0.42, doorH - 0.02, -halfD + 0.16, 1.06, 0.28, 1.08, tr, MAT_TRIM);
  mb.addBox( doorW * 0.5 + 0.42, doorH - 0.02, -halfD + 0.16, 1.06, 0.28, 1.08, tr, MAT_TRIM);
  mb.addGothicArch(0, -halfD + 0.20, doorW + 0.44, doorH + 0.04, doorH + 1.76, 0.86, 0.52, tr, MAT_TRIM);
  // Solid carved stone frieze + cornice + dentil corbels cleanly capping the lintel
  mb.addBox(0, doorH + 0.14, -halfD + 0.18, doorW + 0.76, 0.30, 0.88, tr, MAT_TRIM);
  mb.addBox(0, doorH + 0.33, -halfD + 0.22, doorW + 0.88, 0.12, 0.96, [tr[0]*1.08, tr[1]*1.08, tr[2]*1.08], MAT_TRIM);
  for (let d = -3; d <= 3; d++) {
    mb.addTaperBox(d * 0.44, doorH - 0.04, -halfD + 0.58, 0.14, 0.14, 0.18, 0.20, 0.18, tr, MAT_TRIM);
  }
  // Recessed dark stone portcullis soffit & sculpted tympanum crest
  mb.addBox(0, doorH + 0.04, -halfD - 0.12, doorW + 0.36, 0.24, 0.68, [0.05, 0.05, 0.07], MAT_TRIM);
  mb.addTaperBox(0, doorH + 0.72, -halfD + 0.08, 0.46, 0.16, 0.56, 0.16, 0.56, tr, MAT_TRIM);
  mb.addBox(0, doorH + 1.00, -halfD + 0.16, 0.12, 0.34, 0.06, mt, MAT_METAL);
  mb.addBox(0, doorH + 1.04, -halfD + 0.16, 0.28, 0.10, 0.06, mt, MAT_METAL);
  // Forged iron portcullis winch beam, ratchet drums & taut hoist chains tucked inside arch frieze
  mb.addBox(0, doorH + 0.50, -halfD + 0.24, 2.28, 0.12, 0.12, darkIron, MAT_METAL);
  for (const s of [-1, 1]) {
    mb.addTaperBox(s * 1.12, doorH + 0.38, -halfD + 0.24, 0.18, 0.34, 0.14, 0.26, 0.28, mt, MAT_METAL);
    mb.addBox(s * 0.84, doorH + 0.50, -halfD + 0.24, 0.24, 0.26, 0.26, mt, MAT_METAL);
    mb.addBox(s * 0.84, doorH + 0.50, -halfD + 0.24, 0.30, 0.18, 0.30, darkIron, MAT_CREATURE);
    for (let lk = 0; lk < 3; lk++) {
      mb.addBox(s * 0.84, doorH + 0.22 + lk * 0.09, -halfD + 0.16, 0.055, 0.075, 0.045, lk % 2 === 0 ? mt : darkIron, MAT_METAL);
    }
  }

  // Hermetic Exit Corridor (strictly behind -halfD so ZERO roof seam pokes through North wall!) + Grounded Stone Steps + Fog Gate
  const corrD = 6.2;
  mb.addBox(0, -0.25, -halfD - corrD * 0.5, doorW + 2.0, 0.5, corrD + 2.0, fl, MAT_STONE);
  for (let s = 0; s < 4; s++) {
    const stepTop = 0.14 + s * 0.16;
    const stepH = stepTop + 0.10;
    mb.addBox(0, stepH * 0.5 - 0.10, -halfD - 1.05 - s * 1.08, doorW + 0.5, stepH, 1.20, tr, MAT_TRIM);
  }
  const corrWallLen = corrD + 1.0;
  const corrWallZ = -halfD - 0.04 - corrWallLen * 0.5;
  mb.addBox(-doorW * 0.5 - 0.44, doorH * 0.55, corrWallZ, 1.02, doorH + 1.2, corrWallLen, tr, MAT_TRIM);
  mb.addBox( doorW * 0.5 + 0.44, doorH * 0.55, corrWallZ, 1.02, doorH + 1.2, corrWallLen, tr, MAT_TRIM);
  mb.addBox(0, doorH + 0.52, corrWallZ, doorW + 1.6, 0.80, corrWallLen, st, MAT_STONE);
  // Wide dark forged iron portcullis guide channels sealing inner doorway jamb seams hermetically
  mb.addBox(-doorW * 0.5 + 0.04, doorH * 0.5, -halfD + 0.04, 0.32, doorH + 0.22, 0.52, darkIron, MAT_CREATURE);
  mb.addBox( doorW * 0.5 - 0.04, doorH * 0.5, -halfD + 0.04, 0.32, doorH + 0.22, 0.52, darkIron, MAT_CREATURE);
  mb.addBox(0, doorH * 0.48, -halfD - 1.65, doorW + 0.3, doorH + 0.9, 0.14, [1, 1, 1], MAT_FOGWALL);

  // 3. Ribbed Vaulted Ceiling with Open Skylight Oculus & Diagonal Gothic Cross-Ribs (casts real shadows — ZERO grid bar shadow!)
  const skyR = 2.85;
  cmb.addBox(0, ceilH, -halfD - 4, 9, 0.3, 7.6, st, MAT_STONE);
  cmb.addBox(-(halfW + skyR) * 0.5, ceilH + 0.35, 0, halfW - skyR + 1.2, 0.7, halfD * 2 + 2.4, st, MAT_STONE);
  cmb.addBox( (halfW + skyR) * 0.5, ceilH + 0.35, 0, halfW - skyR + 1.2, 0.7, halfD * 2 + 2.4, st, MAT_STONE);
  cmb.addBox(0, ceilH + 0.35, -(halfD + skyR) * 0.5, skyR * 2, 0.7, halfD - skyR + 1.2, st, MAT_STONE);
  cmb.addBox(0, ceilH + 0.35,  (halfD + skyR) * 0.5, skyR * 2, 0.7, halfD - skyR + 1.2, st, MAT_STONE);
  // Molded Gothic skylight oculus curb + chamfered octagonal corner gussets, vaulted lantern mullions & iron rosettes
  mb.addBox(0, ceilH - 0.05, -skyR, skyR * 2 + 0.56, 0.30, 0.38, tr, MAT_TRIM);
  mb.addBox(0, ceilH - 0.05,  skyR, skyR * 2 + 0.56, 0.30, 0.38, tr, MAT_TRIM);
  mb.addBox(-skyR, ceilH - 0.05, 0, 0.38, 0.30, skyR * 2 + 0.18, tr, MAT_TRIM);
  mb.addBox( skyR, ceilH - 0.05, 0, 0.38, 0.30, skyR * 2 + 0.18, tr, MAT_TRIM);
  // Recessed Gothic lantern cross-mullions & central pendant boss inside skylight coffer
  cmb.addBox(0, ceilH + 0.16, 0, skyR * 2, 0.16, 0.22, tr, MAT_TRIM);
  cmb.addBox(0, ceilH + 0.16, 0, 0.22, 0.16, skyR * 2, tr, MAT_TRIM);
  cmb.addSphere(0, ceilH + 0.08, 0, 0.32, 0.18, 0.32, 8, 5, mt, MAT_METAL);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mb.addSphere(sx * skyR, ceilH - 0.14, sz * skyR, 0.24, 0.16, 0.24, 8, 5, mt, MAT_METAL);
      cmb.addBox(sx * (skyR + 0.32), ceilH - 0.02, sz * (skyR + 0.32), 0.75, 0.22, 0.75, tr, MAT_TRIM);
      cmb.addBox(sx * (skyR - 0.42), ceilH + 0.10, sz * (skyR - 0.42), 0.92, 0.20, 0.92, tr, MAT_TRIM);
    }
  }
  const archCount = 4;
  const archZs = [];
  for (let i = 0; i < archCount; i++) {
    const az = lerp(-halfD + 2.2, halfD - 2.2, i / (archCount - 1));
    archZs.push(az);
    mb.addTaperBox(-halfW + 0.36, 0, az, 0.96, 1.10, 0.74, 0.90, ceilH - 2.2, tr, MAT_TRIM);
    mb.addTaperBox( halfW - 0.36, 0, az, 0.96, 1.10, 0.74, 0.90, ceilH - 2.2, tr, MAT_TRIM);
    cmb.addGothicArch(0, az, halfW * 2 - 0.8, ceilH - 2.35, ceilH + 0.08, 0.74, 0.50, tr, MAT_TRIM);

    if (i < archCount - 1) {
      const bz = az + (halfD * 2 - 4.4) / (archCount - 1) * 0.5;
      for (const side of [-1, 1]) {
        const bx = side * (halfW - 0.14);
        const topY = ceilH - 1.75;
        mb.addBox(bx, topY, bz, 0.10, 0.10, 1.58, mt, MAT_METAL);
        mb.addSphere(bx, topY, bz - 0.82, 0.09, 0.09, 0.09, 6, 4, tr, MAT_METAL);
        mb.addSphere(bx, topY, bz + 0.82, 0.09, 0.09, 0.09, 6, 4, tr, MAT_METAL);
        const folds = 5, fw = 1.24 / folds;
        for (let f = 0; f < folds; f++) {
          const fz = bz - 0.62 + (f + 0.5) * fw;
          const depthOff = (f % 2 === 0) ? 0.055 : 0.095;
          const shade = (f % 2 === 0) ? 1.0 : 0.74;
          const fcol = (f === 2) ? tr : [bn[0]*shade, bn[1]*shade, bn[2]*shade];
          mb.addBox(bx - side * depthOff, topY - 1.02, fz, 0.032, 1.98, fw + 0.02, fcol, MAT_FABRIC);
        }
        mb.addTaperBox(bx - side * 0.075, topY - 2.75, bz - 0.30, 0.04, 0.04, 0.04, 0.54, 0.76, bn, MAT_FABRIC);
        mb.addTaperBox(bx - side * 0.075, topY - 2.75, bz + 0.30, 0.04, 0.04, 0.04, 0.54, 0.76, bn, MAT_FABRIC);
      }
      // Side-wall alcove stone candle shrine strictly outside walk lane
      if (i === 0 || i === 2) {
        for (const side of [-1, 1]) {
          const sx = side * (halfW - 0.42);
          mb.addBox(sx, 0.38, bz, 0.48, 0.76, 0.78, tr, MAT_TRIM);
          addCandleCluster(sx - side * 0.04, 0.76, bz, 3);
        }
      }
    }
  }
  // Ribbed Gothic ceiling cross-ribs & bosses spanning every bay and framing the skylight oculus!
  for (let i = 0; i < archCount - 1; i++) {
    const z0 = archZs[i], z1 = archZs[i + 1], zm = (z0 + z1) * 0.5;
    if (i === 1) {
      // Central skylight bay: diagonal ribs rise from outer wall springings right into the 4 skylight oculus corners!
      addRibArc(cmb, -halfW + 0.65, ceilH - 1.95, z0, -skyR, ceilH - 0.05, -skyR, 0.48, 0.16, 0.16, 5, tr, MAT_TRIM);
      addRibArc(cmb,  halfW - 0.65, ceilH - 1.95, z0,  skyR, ceilH - 0.05, -skyR, 0.48, 0.16, 0.16, 5, tr, MAT_TRIM);
      addRibArc(cmb, -halfW + 0.65, ceilH - 1.95, z1, -skyR, ceilH - 0.05,  skyR, 0.48, 0.16, 0.16, 5, tr, MAT_TRIM);
      addRibArc(cmb,  halfW - 0.65, ceilH - 1.95, z1,  skyR, ceilH - 0.05,  skyR, 0.48, 0.16, 0.16, 5, tr, MAT_TRIM);
      // Side-aisle transverse ribs flanking the oculus
      addRibArc(cmb, -halfW + 0.65, ceilH - 1.65, zm, -skyR, ceilH - 0.05, 0, 0.36, 0.14, 0.14, 4, tr, MAT_TRIM);
      addRibArc(cmb,  halfW - 0.65, ceilH - 1.65, zm,  skyR, ceilH - 0.05, 0, 0.36, 0.14, 0.14, 4, tr, MAT_TRIM);
    } else {
      // North & South vaulted bays: full X-groin cross-ribs converging on a carved central keystone boss!
      addRibArc(cmb, -halfW + 0.65, ceilH - 1.95, z0, 0, ceilH - 0.06, zm, 0.54, 0.16, 0.16, 6, tr, MAT_TRIM);
      addRibArc(cmb,  halfW - 0.65, ceilH - 1.95, z0, 0, ceilH - 0.06, zm, 0.54, 0.16, 0.16, 6, tr, MAT_TRIM);
      addRibArc(cmb, -halfW + 0.65, ceilH - 1.95, z1, 0, ceilH - 0.06, zm, 0.54, 0.16, 0.16, 6, tr, MAT_TRIM);
      addRibArc(cmb,  halfW - 0.65, ceilH - 1.95, z1, 0, ceilH - 0.06, zm, 0.54, 0.16, 0.16, 6, tr, MAT_TRIM);
      cmb.addBox(0, ceilH - 0.08, zm, 0.28, 0.24, Math.abs(z1 - z0) - 0.3, tr, MAT_TRIM);
      cmb.addSphere(0, ceilH - 0.18, zm, 0.34, 0.20, 0.34, 8, 5, mt, MAT_METAL);
    }
  }

  // Gothic Compound Pier (fluted central core + 4 attached slim colonnettes, Attic molded plinth, foliate capital ring)
  function addPillar(px, pz, broken, style) {
    px = safeSideX(px, 0.92);
    const r = 0.56;
    const segs = style === 1 ? 8 : 20;
    const accentMat = style === 2 ? MAT_METAL : MAT_TRIM;
    const accentC = style === 2 ? mt : tr;
    // Stepped Attic molded plinth
    mb.addBox(px, 0.13, pz, 1.76, 0.26, 1.76, tr, MAT_TRIM);
    mb.addTaperBox(px, 0.26, pz, 1.62, 1.62, 1.36, 1.36, 0.24, tr, MAT_TRIM);
    mb.addLathe(px, 0.50, pz, [
      [0.72, 0.00], [0.74, 0.07], [0.64, 0.14], [0.68, 0.21], [0.59, 0.28]
    ], 20, accentC, accentMat);
    const colOffsets = [[0.50, 0], [-0.50, 0], [0, 0.50], [0, -0.50]];
    if (broken) {
      const bh = rng.range(1.6, 2.8);
      mb.addCylinder(px, 0.76, pz, r, r * 0.94, bh, segs, st, MAT_TRIM);
      for (let c = 0; c < 4; c++) {
        const cx = px + colOffsets[c][0], cz = pz + colOffsets[c][1];
        const ch = bh * (0.74 + ((c * 3) % 4) * 0.09);
        mb.addCylinder(cx, 0.50, cz, 0.185, 0.155, 0.28, 8, accentC, accentMat);
        mb.addCylinder(cx, 0.76, cz, 0.150, 0.142, ch, 8, c % 2 === 0 ? tr : st, MAT_TRIM);
      }
      mb.addTaperBox(px - 0.16, 0.74 + bh, pz + 0.12, 0.58, 0.54, 0.22, 0.20, 0.62, st, MAT_TRIM);
      mb.addTaperBox(px + 0.20, 0.74 + bh, pz - 0.15, 0.50, 0.46, 0.18, 0.16, 0.44, tr, MAT_TRIM);
      mb.addTaperBox(px + 0.04, 0.74 + bh, pz + 0.24, 0.42, 0.36, 0.14, 0.12, 0.32, st, MAT_TRIM);
      // Spill rubble outward toward side walls so straight center corridor stays clear
      const sDir = px > 0 ? 1 : -1;
      mb.addCylinder(px + sDir * 0.92, 0.0, pz + 0.62, 0.42, 0.36, 0.38, segs, st, MAT_TRIM);
      mb.addTaperBox(px + sDir * 1.18, 0.0, pz + 0.15, 0.50, 0.44, 0.22, 0.20, 0.28, tr, MAT_TRIM);
      mb.addTaperBox(px + sDir * 0.68, 0.0, pz + 1.05, 0.42, 0.36, 0.16, 0.14, 0.22, st, MAT_TRIM);
    } else {
      const shaftH = ceilH - 1.94;
      mb.addCylinder(px, 0.76, pz, r, r * 0.93, shaftH, segs, st, MAT_TRIM);
      // 4 attached Gothic colonnettes with miniature bases & necking collars
      for (let c = 0; c < 4; c++) {
        const cx = px + colOffsets[c][0], cz = pz + colOffsets[c][1];
        mb.addCylinder(cx, 0.50, cz, 0.185, 0.155, 0.28, 8, accentC, accentMat);
        mb.addCylinder(cx, 0.76, cz, 0.150, 0.140, shaftH + 0.06, 12, tr, MAT_TRIM);
        mb.addCylinder(cx, ceilH - 1.24, cz, 0.145, 0.185, 0.18, 8, accentC, accentMat);
      }
      // Mid-shaft Gothic annulet binding rings
      mb.addCylinder(px, 2.45, pz, 0.69, 0.69, 0.14, 20, accentC, accentMat);
      mb.addCylinder(px, 4.35, pz, 0.68, 0.68, 0.14, 20, accentC, accentMat);
      // Flared bell Gothic capital + 8 carved foliate crocket leaf bosses + stepped abacus
      mb.addLathe(px, ceilH - 1.18, pz, [
        [0.58, 0.00], [0.65, 0.07], [0.60, 0.14], [0.74, 0.32], [0.85, 0.46]
      ], 20, accentC, accentMat);
      for (let f = 0; f < 8; f++) {
        const a = (f / 8) * TAU;
        mb.addTaperBox(px + Math.cos(a) * 0.70, ceilH - 1.04, pz + Math.sin(a) * 0.70, 0.14, 0.14, 0.22, 0.22, 0.28, tr, MAT_TRIM);
      }
      mb.addTaperBox(px, ceilH - 0.72, pz, 1.34, 1.34, 1.78, 1.78, 0.36, tr, MAT_TRIM);
      mb.addBox(px, ceilH - 0.24, pz, 1.84, 0.24, 1.84, tr, MAT_TRIM);
    }
    colliders.push({ x: px, z: pz, r: 0.92 });
  }

  // Forged Ribbed Cast-Iron Brazier OR Fluted Bronze Sanctuary Candelabra (with vertical straps, rivets & cracked coal dome)
  function addBrazier(bx, bz, withCollider, ornateBronze) {
    bx = safeSideX(bx, 0.62);
    const bodyCol = ornateBronze ? [0.42, 0.31, 0.15] : [0.075, 0.072, 0.084];
    const rimCol = ornateBronze ? [0.60, 0.45, 0.21] : [0.14, 0.13, 0.15];
    const bodyMat = ornateBronze ? MAT_METAL : MAT_CREATURE;
    if (ornateBronze) {
      mb.addCylinder(bx, 0, bz, 0.56, 0.46, 0.14, 8, bodyCol, MAT_CREATURE);
      for (let f = 0; f < 3; f++) {
        const a = (f / 3) * TAU + 0.5;
        mb.addTaperBox(bx + Math.cos(a) * 0.34, 0.12, bz + Math.sin(a) * 0.34, 0.14, 0.14, 0.09, 0.09, 0.90, rimCol, MAT_METAL);
      }
      mb.addLathe(bx, 0.08, bz, [
        [0.24, 0.0], [0.15, 0.18], [0.20, 0.50], [0.13, 0.84],
        [0.32, 1.02], [0.50, 1.18], [0.54, 1.32], [0.46, 1.36]
      ], 16, bodyCol, bodyMat);
      mb.addLathe(bx, 1.18, bz, [[0.52, 0], [0.56, 0.06], [0.51, 0.12]], 16, rimCol, MAT_METAL);
    } else {
      mb.addLathe(bx, 0, bz, [
        [0.52, 0.0], [0.46, 0.14], [0.24, 0.26], [0.16, 0.42], [0.15, 0.82],
        [0.25, 0.94], [0.44, 1.06], [0.55, 1.20], [0.57, 1.32], [0.49, 1.35]
      ], 14, bodyCol, bodyMat);
      mb.addLathe(bx, 1.22, bz, [[0.56, 0], [0.59, 0.05], [0.55, 0.09]], 14, rimCol, MAT_METAL);
    }
    // 6 Forged vertical bowl ribs & rivets breaking up smooth lathe silhouette
    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * TAU;
      const rx = bx + Math.cos(a) * 0.50, rz = bz + Math.sin(a) * 0.50;
      mb.addTaperBox(rx, 0.96, rz, 0.075, 0.075, 0.09, 0.09, 0.34, rimCol, MAT_METAL);
      mb.addBox(bx + Math.cos(a) * 0.57, 1.27, bz + Math.sin(a) * 0.57, 0.045, 0.045, 0.045, rimCol, MAT_METAL);
    }
    // Recessed glowing ember bed nestled cleanly inside coal dome (zero orange cubes poking above rim!)
    mb.addCylinder(bx, 1.12, bz, 0.44, 0.46, 0.14, 14, [0.03, 0.025, 0.025], MAT_CREATURE);
    mb.addSphere(bx, 1.22, bz, 0.40, 0.10, 0.40, 10, 4, [0.035, 0.03, 0.03], MAT_CREATURE);
    const deepEmber = [biome.torch[0] * 0.90, biome.torch[1] * 0.22, biome.torch[2] * 0.05];
    mb.addCylinder(bx, 1.24, bz, 0.26, 0.16, 0.045, 10, deepEmber, MAT_EMISSIVE);
    torches.push({
      x: bx, y: 1.54, z: bz,
      col: biome.torch, intensity: 6.8, radius: 14.8, ly: 1.90, isBrazier: true
    });
    if (withCollider) colliders.push({ x: bx, z: bz, r: 0.62 });
  }

  function addWallTorch(tx, ty, tz, dirX, dirZ) {
    mb.addBox(tx - dirX * 0.16, ty - 0.18, tz - dirZ * 0.16, 0.14, 0.46, 0.14, mt, MAT_METAL);
    mb.addBox(tx - dirX * 0.06, ty - 0.05, tz - dirZ * 0.06, 0.22, 0.08, 0.16, mt, MAT_METAL);
    mb.addCylinder(tx, ty - 0.34, tz, 0.036, 0.078, 0.52, 8, [0.20, 0.13, 0.09], MAT_WOOD);
    mb.addCylinder(tx, ty + 0.16, tz, 0.082, 0.092, 0.07, 8, [0.10, 0.09, 0.10], MAT_CREATURE);
    mb.addSphere(tx, ty + 0.22, tz, 0.055, 0.045, 0.055, 8, 4, [biome.torch[0], biome.torch[1] * 0.45, biome.torch[2] * 0.18], MAT_EMISSIVE);
    torches.push({
      x: tx + dirX * 0.06, y: ty + 0.24, z: tz + dirZ * 0.06,
      col: biome.torch, intensity: 6.2, radius: 15.6, ly: ty + 0.46, isBrazier: false
    });
  }

  // 4. Distinct Procedural Arena Architectures (all obstacles strictly clear of central straight passage!)
  const useBronzeBraziers = (layoutType === 2 || roomIndex % 2 === 1);
  if (layoutType === 0) {
    const px = halfW * 0.56, pz = halfD * 0.36;
    addPillar(-px, -pz, false, 0); addPillar( px, -pz, false, 0);
    addPillar(-px,  pz, false, 0); addPillar( px,  pz, false, 0);
    mb.addChain(-halfW * 0.38, ceilH - 0.2, -halfD * 0.52, 2.4, mt);
    mb.addChain( halfW * 0.38, ceilH - 0.2, -halfD * 0.52, 2.4, mt);
  } else if (layoutType === 1) {
    // Asymmetric Ruined Obsidian Crypt: jagged broken front-left pillar, intact opposite, obelisks & sarcophagi
    addPillar(-halfW * 0.56, -halfD * 0.36, true, 1);
    addPillar( halfW * 0.56, -halfD * 0.42, false, 1);
    addPillar(-halfW * 0.58,  halfD * 0.38, false, 1);
    addPillar( halfW * 0.58,  halfD * 0.32, true, 1);
    for (const side of [-1, 1]) {
      const sx = safeSideX(side * (halfW - 1.75), 1.25);
      mb.addBox(sx, 0.08, -0.5, 1.62, 0.16, 2.94, st, MAT_TRIM);
      mb.addTaperBox(sx, 0.16, -0.5, 1.38, 2.66, 1.22, 2.46, 0.68, tr, MAT_TRIM);
      // Sculpted Gothic blind-arcade reliefs & bronze corner rosettes on sarcophagus flanks
      for (const rz of [-1.48, -0.98, -0.5, -0.02, 0.48]) {
        mb.addBox(sx, 0.50, rz, 1.44, 0.66, 0.12, st, MAT_TRIM);
      }
      mb.addBox(sx - side * 0.68, 0.50, -0.5, 0.08, 0.44, 2.26, [st[0]*0.78, st[1]*0.78, st[2]*0.82], MAT_TRIM);
      mb.addBox(sx, 0.88, -0.5, 1.48, 0.12, 2.74, tr, MAT_TRIM);
      mb.addTaperBox(sx, 0.94, -0.5, 1.24, 2.46, 0.72, 1.96, 0.24, st, MAT_TRIM);
      // Carved knightly relief sword & funerary cross crest on sarcophagus lid
      mb.addBox(sx, 1.20, -0.45, 0.14, 0.07, 1.46, mt, MAT_METAL);
      mb.addBox(sx, 1.20, -0.82, 0.58, 0.07, 0.14, mt, MAT_METAL);
      mb.addSphere(sx, 1.22, -1.16, 0.11, 0.05, 0.11, 6, 4, mt, MAT_METAL);
      addCandleCluster(sx - side * 0.44, 0.94, 0.62, 3);
      colliders.push({ x: sx, z: -0.5, r: 1.25 });
      const ox = safeSideX(side * (halfW - 1.9), 0.75), oz = halfD * 0.54;
      mb.addTaperBox(ox, 0, oz, 1.15, 1.15, 0.86, 0.86, 0.42, tr, MAT_TRIM);
      mb.addTaperBox(ox, 0.42, oz, 0.72, 0.72, 0.36, 0.36, 2.65, [0.06, 0.065, 0.09], MAT_CREATURE);
      mb.addTaperBox(ox, 3.07, oz, 0.36, 0.36, 0.04, 0.04, 0.42, tr, MAT_TRIM);
    }
    mb.addChain(-halfW * 0.32, ceilH - 0.2, 1.6, 2.6, mt);
    mb.addChain( halfW * 0.32, ceilH - 0.2, -2.6, 2.1, mt);
  } else if (layoutType === 2) {
    // True Octagonal Bronze Sanctuary: diagonal corner chamfer walls + 6 ringed columns around the central dais!
    const cut = 4.2;
    const addCorner = (x0, z0, x1, z1) => {
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const dx = x1 - x0, dz = z1 - z0;
      const flip = (-dz * -mx + dx * -mz) < 0;
      const ax = flip ? x1 : x0, az = flip ? z1 : z0;
      const bx = flip ? x0 : x1, bz = flip ? z0 : z1;
      mb.addQuad(ax, 0, az, bx, 0, bz, bx, ceilH + 0.5, bz, ax, ceilH + 0.5, az, st[0], st[1], st[2], MAT_STONE);
      mb.addQuad(ax, 0.02, az, bx, 0.02, bz, bx, 0.65, bz, ax, 0.65, az, tr[0], tr[1], tr[2], MAT_TRIM);
    };
    addCorner(-halfW, -halfD + cut, -halfW + cut, -halfD);
    addCorner( halfW, -halfD + cut,  halfW - cut, -halfD);
    addCorner(-halfW,  halfD - cut, -halfW + cut,  halfD);
    addCorner( halfW,  halfD - cut,  halfW - cut,  halfD);
    const ringPts = [[-6.5, -3.8], [6.5, -3.8], [-8.0, 0.2], [8.0, 0.2], [-6.5, 4.1], [6.5, 4.1]];
    for (let i = 0; i < ringPts.length; i++) {
      addPillar(ringPts[i][0], ringPts[i][1], false, 2);
    }
    addBrazier(-5.0, -0.4, true, true);
    addBrazier( 5.0, -0.4, true, true);
    for (const side of [-1, 1]) {
      const rx = safeSideX(side * (halfW - 1.35), 0.95);
      const rz0 = -halfD * 0.22;
      mb.addBox(rx, 0.09, rz0, 1.36, 0.18, 1.82, st, MAT_TRIM);
      mb.addTaperBox(rx, 0.18, rz0, 1.20, 1.65, 0.96, 1.35, 1.07, tr, MAT_TRIM);
      // Sculpted bronze relief triptych panels on reliquary face
      for (const dz of [-0.42, 0.0, 0.42]) {
        mb.addBox(rx - side * 0.56, 0.68, rz0 + dz, 0.08, 0.62, 0.28, mt, MAT_METAL);
      }
      mb.addBox(rx - side * 0.35, 1.25, rz0 - 0.55, 0.14, 1.45, 0.14, mt, MAT_METAL);
      mb.addBox(rx - side * 0.35, 1.25, rz0 + 0.55, 0.14, 1.45, 0.14, mt, MAT_METAL);
      mb.addLathe(rx, 1.25, rz0, [[0.30,0],[0.36,0.24],[0.18,0.52],[0.28,0.72],[0.0,0.98]], 10, mt, MAT_METAL);
      addCandleCluster(rx - side * 0.12, 1.25, rz0 + 0.48, 3);
      colliders.push({ x: rx, z: rz0, r: 0.95 });
    }
  } else if (layoutType === 4) {
    // Catacumba da Ponte Central: outer flanking colonnade along trenches + 4 mid-hall bridge braziers
    const px = halfW * 0.62;
    addPillar(-px, -halfD * 0.45, false, 2);
    addPillar( px, -halfD * 0.45, false, 2);
    addPillar(-px,  halfD * 0.45, false, 2);
    addPillar( px,  halfD * 0.45, false, 2);
    addBrazier(-3.35, -halfD * 0.08, true, true);
    addBrazier( 3.35, -halfD * 0.08, true, true);
    mb.addChain(-3.6, ceilH - 0.2, 2.2, 2.8, mt);
    mb.addChain( 3.6, ceilH - 0.2, -2.2, 2.8, mt);
  } else if (layoutType === 5) {
    // Arena das Pilastras Escalonadas: staggered diagonal perimeter keeping center corridor open
    const px = halfW * 0.54;
    addPillar(-px, -halfD * 0.52, false, 0);
    addPillar( px * 1.10, -halfD * 0.18, true, 1);
    addPillar(-px * 1.10,  halfD * 0.16, true, 1);
    addPillar( px,  halfD * 0.50, false, 0);
    addBrazier(-halfW * 0.52, -halfD * 0.08, true, useBronzeBraziers);
    addBrazier( halfW * 0.52,  halfD * 0.12, true, useBronzeBraziers);
  } else {
    addPillar(-halfW * 0.50, -halfD * 0.40, false, 0);
    addPillar( halfW * 0.50, -halfD * 0.40, false, 0);
    addBrazier(-halfW * 0.52,  halfD * 0.30, true, useBronzeBraziers);
    addBrazier( halfW * 0.52,  halfD * 0.30, true, useBronzeBraziers);
    for (const side of [-1, 1]) {
      const ax = safeSideX(side * (halfW - 1.35), 1.05);
      const az0 = -halfD * 0.10;
      mb.addBox(ax, 0.08, az0, 1.48, 0.16, 2.12, st, MAT_TRIM);
      mb.addTaperBox(ax, 0.16, az0, 1.25, 1.85, 1.05, 1.65, 0.89, tr, MAT_TRIM);
      // Sculpted Gothic triptych stone reliefs & draped altar cloth on side altars
      for (const dz of [-0.52, 0.0, 0.52]) {
        mb.addBox(ax - side * 0.58, 0.58, az0 + dz, 0.10, 0.62, 0.34, st, MAT_TRIM);
        mb.addBox(ax - side * 0.62, 0.58, az0 + dz, 0.05, 0.44, 0.22, mt, MAT_METAL);
      }
      mb.addBox(ax, 1.08, az0, 1.36, 0.16, 1.98, st, MAT_TRIM);
      mb.addBox(ax - side * 0.38, 1.17, az0, 0.68, 0.02, 0.72, bn, MAT_FABRIC);
      mb.addBox(ax - side * 0.69, 0.86, az0, 0.03, 0.60, 0.68, bn, MAT_FABRIC);
      mb.addLathe(ax, 1.16, az0, [[0.14,0],[0.06,0.14],[0.15,0.30],[0.12,0.34]], 10, mt, MAT_METAL);
      addCandleCluster(ax - side * 0.15, 1.16, az0 - 0.58, 3);
      addCandleCluster(ax - side * 0.15, 1.16, az0 + 0.58, 3);
      colliders.push({ x: ax, z: az0, r: 1.05 });
    }
    mb.addChain(-halfW * 0.36, ceilH - 0.2, -halfD * 0.15, 2.5, mt);
    mb.addChain( halfW * 0.36, ceilH - 0.2, -halfD * 0.15, 2.5, mt);
  }

  // Always flank the North Exit Gate with 2 ornate braziers
  addBrazier(-doorW * 0.5 - 1.55, -halfD + 1.55, true, useBronzeBraziers);
  addBrazier( doorW * 0.5 + 1.55, -halfD + 1.55, true, useBronzeBraziers);

  // Wall sconces casting warm firelight along side walls & providing warm rim light near south entrance!
  const tz1 = -halfD * 0.12, tz2 = halfD * 0.62;
  addWallTorch(-halfW + 0.36, 3.0, tz1,  1, 0);
  addWallTorch( halfW - 0.36, 3.0, tz1, -1, 0);
  addWallTorch(-halfW + 0.36, 2.8, tz2,  1, 0);
  addWallTorch( halfW - 0.36, 2.8, tz2, -1, 0);

  // Centuries of neglect: fallen chips hug walls and column feet, never the walking lane
  const rubble = (x, z, spread, n) => {
    for (let i = 0; i < n; i++) {
      const rx = x + rng.range(-spread, spread), rz = z + rng.range(-spread, spread), s = 0.03 + Math.pow(rng.next(), 3) * 0.17;
      if (Math.abs(rx) < CLEAR_LANE + 0.2 || Math.abs(rx) > halfW - 0.3 || Math.abs(rz) > halfD - 0.3) continue;
      mb.addRock(rx, s * 0.25, rz, s, rng.next() * 9, rng.next() < 0.5 ? st : tr, MAT_TRIM);
    }
  };
  for (let i = 0; i < 10; i++) rubble((i & 1 ? 1 : -1) * (halfW - 1.1), rng.range(-halfD + 1, halfD - 1), 0.75, 9);
  for (const c of colliders) if (c.r > 0.9) rubble(c.x, c.z, 1.35, 7);

  const staticMesh = mb.build(gl);
  const ceilingMesh = cmb.build(gl);

  // 5. Heavy Forged Iron Portcullis Gate with square pyramidal spear tips & riveted crossbars!
  const dmb = createMeshBuilder();
  const portIron = [0.14, 0.14, 0.17];
  const spikeSteel = [0.54, 0.58, 0.66];
  const barCount = 7;
  for (let i = 0; i < barCount; i++) {
    const bx = lerp(-doorW * 0.42, doorW * 0.42, i / (barCount - 1));
    dmb.addCylinder(bx, 0.28, 0, 0.064, 0.064, doorH - 0.26, 8, portIron, MAT_METAL);
    dmb.addTaperBox(bx, 0.0, 0, 0.012, 0.012, 0.115, 0.115, 0.30, spikeSteel, MAT_METAL);
  }
  for (let ry = 0.70; ry < doorH; ry += 1.05) {
    dmb.addBox(0, ry, 0, doorW - 0.12, 0.15, 0.16, portIron, MAT_METAL);
    for (let i = 0; i < barCount; i++) {
      const bx = lerp(-doorW * 0.42, doorW * 0.42, i / (barCount - 1));
      dmb.addBox(bx, ry, 0.088, 0.055, 0.055, 0.025, spikeSteel, MAT_METAL);
    }
  }
  const doorMesh = dmb.build(gl);

  // 6. Diegetic Crossed Iron Binding Chains & Heavy Cast-Iron Padlock Escutcheon with Recessed Crimson Runic Slit
  const smb = createMeshBuilder();
  const darkLock = [0.11, 0.11, 0.14];
  const ironLink = [0.22, 0.23, 0.27];
  const crimsonRune = [0.78, 0.11, 0.05];
  const sy = 2.62;
  for (let s of [-1, 1]) {
    // Interlocked oval links, each turned a quarter against its neighbours
    for (let i = -10; i <= 10; i++) {
      const c = 0.915, n = s * 0.404;
      smb.addShell((u, v) => {
        const a = u * TAU, t = v * TAU, k = Math.cos(t) * 0.017, L = i * 0.152 + Math.cos(a) * (0.092 + k), W = Math.sin(a) * (0.050 + k), q = Math.sin(t) * 0.017, e = i & 1 ? q : W;
        return [L * c - e * n, sy + L * n + e * c, 0.135 + (i & 1 ? -W : q)];
      }, 16, 6, ironLink, MAT_METAL);
    }
  }
  smb.addTaperBox(0, sy - 0.34, 0.16, 0.48, 0.12, 0.60, 0.12, 0.66, darkLock, MAT_METAL);
  smb.addBox(0, sy, 0.20, 0.40, 0.46, 0.04, [0.28, 0.20, 0.12], MAT_METAL);
  smb.addBox(0, sy, 0.215, 0.34, 0.40, 0.025, darkLock, MAT_METAL);
  smb.addBox(0, sy, 0.232, 0.046, 0.32, 0.024, crimsonRune, MAT_EMISSIVE);
  smb.addBox(0, sy + 0.06, 0.232, 0.18, 0.042, 0.024, crimsonRune, MAT_EMISSIVE);
  const sealMesh = smb.build(gl);

  function resolveCollision(ent, rad) {
    const minX = -halfW + rad + 0.42;
    const maxX =  halfW - rad - 0.42;
    const maxZ =  halfD - rad - 0.45;
    const inDoorLane = Math.abs(ent.x) < (doorW * 0.5 - rad * 0.7);
    const minZ = (room.doorOpen > 0.65 && inDoorLane) ? (-halfD - 3.6) : (-halfD + rad + 0.48);

    if (ent.x < minX) ent.x = minX;
    if (ent.x > maxX) ent.x = maxX;
    if (ent.z > maxZ) ent.z = maxZ;
    if (ent.z < minZ) ent.z = minZ;

    if (ent.z < -halfD + rad + 0.35) {
      const cw = doorW * 0.5 - rad * 0.75;
      ent.x = clamp(ent.x, -cw, cw);
    }

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const dx = ent.x - c.x, dz = ent.z - c.z;
      const minD = rad + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = (minD - d) / d;
        ent.x += dx * push;
        ent.z += dz * push;
      }
    }
  }

  // Real Spring-Arm Camera Collision: clamps to walls AND sweeps sightline against every pillar so pillars NEVER occlude the view!
  function clampCamera(cam, targetX, targetZ) {
    const pad = 0.75;
    cam[0] = clamp(cam[0], -halfW + pad, halfW - pad);
    cam[1] = clamp(cam[1], 0.65, ceilH - 0.65);
    cam[2] = clamp(cam[2], -halfD + pad, halfD - pad);

    if (targetX !== undefined) {
      const rx = cam[0] - targetX, rz = cam[2] - targetZ;
      const rLen2 = rx * rx + rz * rz;
      if (rLen2 > 0.04) {
        let bestT = 1.0;
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          const rad = c.r + 0.42;
          const fx = targetX - c.x, fz = targetZ - c.z;
          const b = 2 * (fx * rx + fz * rz);
          const cc = fx * fx + fz * fz - rad * rad;
          const disc = b * b - 4 * rLen2 * cc;
          if (disc > 0) {
            const tHit = (-b - Math.sqrt(disc)) / (2 * rLen2);
            if (tHit > 0.08 && tHit < bestT) bestT = tHit;
          }
        }
        if (bestT < 1.0) {
          const safeT = Math.max(0.18, bestT - 0.04);
          cam[0] = targetX + rx * safeT;
          cam[2] = targetZ + rz * safeT;
        }
      }
    }

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const dx = cam[0] - c.x, dz = cam[2] - c.z;
      const mr = c.r + 0.56;
      const d2 = dx * dx + dz * dz;
      if (d2 < mr * mr && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        cam[0] = c.x + (dx / d) * mr;
        cam[2] = c.z + (dz / d) * mr;
      }
    }
  }

  const room = {
    index: roomIndex, seed, biome, layoutType, halfW, halfD, ceilH, doorW, doorH,
    staticMesh, ceilingMesh, doorMesh, sealMesh, colliders, torches, candles,
    doorUnlocked: false, doorOpen: 0, sealAlpha: 1,
    resolveCollision, clampCamera,
    dispose() {
      disposeMesh(gl, staticMesh);
      disposeMesh(gl, ceilingMesh);
      disposeMesh(gl, doorMesh);
      disposeMesh(gl, sealMesh);
    }
  };
  return room;
}
