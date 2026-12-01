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
    stone: [0.12, 0.12, 0.15],
    floor: [0.10, 0.10, 0.13],
    trim:  [0.22, 0.18, 0.20],
    banner:[0.44, 0.08, 0.06],
    metal: [0.30, 0.26, 0.28],
    torch: [1.00, 0.40, 0.10],
    sky:   [0.09, 0.06, 0.10],
    ground:[0.04, 0.018, 0.015],
    sun:   [0.52, 0.32, 0.24],
    fog:   [0.032, 0.020, 0.028],
    fogDens: 0.037,
    wetness: 0.20
  },
  {
    name: 'Santuário de Bronze',
    stone: [0.27, 0.22, 0.16],
    floor: [0.21, 0.17, 0.13],
    trim:  [0.48, 0.36, 0.18],
    banner:[0.42, 0.11, 0.08],
    metal: [0.54, 0.40, 0.19],
    torch: [1.00, 0.60, 0.18],
    sky:   [0.052, 0.066, 0.095],
    ground:[0.022, 0.016, 0.011],
    sun:   [0.44, 0.38, 0.26],
    fog:   [0.024, 0.020, 0.016],
    fogDens: 0.038,
    wetness: 0.18
  },
  {
    name: 'Câmara do Abismo',
    stone: [0.14, 0.14, 0.22],
    floor: [0.11, 0.11, 0.18],
    trim:  [0.28, 0.24, 0.40],
    banner:[0.28, 0.10, 0.40],
    metal: [0.36, 0.34, 0.48],
    torch: [0.32, 0.78, 1.00],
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

  // Guarantee distinct layout architecture between consecutive rooms!
  const layoutType = (roomIndex + (runSeed % 4)) % 4;
  const halfW = layoutType === 2 ? rng.range(9.8, 10.8) : rng.range(8.6, 9.8);
  const halfD = layoutType === 1 ? rng.range(11.4, 12.6) : rng.range(10.5, 11.8);
  const ceilH = rng.range(7.2, 8.2);
  const doorW = 3.2;
  const doorH = 4.2;

  const mb = createMeshBuilder();
  const cmb = createMeshBuilder(); // Separate ceiling roof (castShadow=false so skylight casts real shadows!)
  const colliders = [];
  const torches = [];
  const lightShafts = [];

  const st = biome.stone;
  const fl = biome.floor;
  const tr = biome.trim;
  const mt = biome.metal;
  const bn = biome.banner;

  // 1. Arena Flagstone Floor
  mb.addBox(0, -0.25, 0, halfW * 2 + 2, 0.5, halfD * 2 + 2, fl, MAT_STONE);

  // Layout-specific floor stonework (clearly differentiates consecutive rooms!)
  if (layoutType === 0 || layoutType === 3) {
    mb.addBox(0, 0.012, 0, Math.min(halfW * 1.15, 9.8), 0.024, Math.min(halfD * 1.12, 11.2), tr, MAT_STONE);
    mb.addBox(0, 0.024, 0, Math.min(halfW * 1.02, 8.8), 0.024, Math.min(halfD * 1.00, 10.0), fl, MAT_STONE);
  } else if (layoutType === 2) {
    // Raised Octagonal Sanctuary Combat Platform with controlled matte burnished bronze inlay (zero specular blowout!)
    mb.addCylinder(0, 0.0, 0, 5.5, 5.3, 0.075, 8, tr, MAT_STONE);
    mb.addCylinder(0, 0.075, 0, 5.15, 5.10, 0.024, 8, [0.38, 0.28, 0.14], MAT_CREATURE);
    mb.addCylinder(0, 0.095, 0, 4.72, 4.68, 0.026, 8, fl, MAT_STONE);
  } else {
    mb.addBox(-halfW * 0.65, 0.02, 0, 2.2, 0.04, halfD * 1.75, tr, MAT_STONE);
    mb.addBox( halfW * 0.65, 0.02, 0, 2.2, 0.04, halfD * 1.75, tr, MAT_STONE);
  }

  // Subdivided Woven Runner Carpet (6 clean segments with subtle weathered hem thickness & metallic braid!)
  if (layoutType !== 1) {
    const carpetW = 2.38;
    const zStart = -halfD + 1.4, zEnd = halfD - 1.4;
    const segs = 6;
    const segLen = (zEnd - zStart) / segs;
    const cy = layoutType === 2 ? 0.130 : 0.052;
    for (let i = 0; i < segs; i++) {
      const cz = zStart + (i + 0.5) * segLen;
      const shade = 0.86 + (i % 2) * 0.10;
      mb.addBox(0, cy, cz, carpetW, 0.018, segLen + 0.02, [bn[0]*shade, bn[1]*shade, bn[2]*shade], MAT_FABRIC);
      mb.addBox(-carpetW * 0.44, cy + 0.005, cz, 0.11, 0.014, segLen + 0.02, tr, MAT_FABRIC);
      mb.addBox( carpetW * 0.44, cy + 0.005, cz, 0.11, 0.014, segLen + 0.02, tr, MAT_FABRIC);
    }
  }

  // 2. Perimeter Stone Walls + Baseboards
  const wt = 1.2;
  mb.addBox(-halfW - wt * 0.5, ceilH * 0.5, 0, wt, ceilH + 1.0, halfD * 2 + wt * 2, st, MAT_STONE);
  mb.addBox( halfW + wt * 0.5, ceilH * 0.5, 0, wt, ceilH + 1.0, halfD * 2 + wt * 2, st, MAT_STONE);
  mb.addBox(-halfW + 0.22, 0.32, 0, 0.44, 0.64, halfD * 2, tr, MAT_STONE);
  mb.addBox( halfW - 0.22, 0.32, 0, 0.44, 0.64, halfD * 2, tr, MAT_STONE);

  // South Entry Wall: Deep recessed planked oak double-door with framed panels, iron straps, rivets & pull-rings!
  mb.addBox(0, ceilH * 0.5, halfD + wt * 0.5, halfW * 2 + wt * 2, ceilH + 1.0, wt, st, MAT_STONE);
  mb.addTaperBox(-doorW * 0.5 - 0.35, 0, halfD - 0.18, 0.78, 0.65, 0.68, 0.58, doorH + 0.15, tr, MAT_STONE);
  mb.addTaperBox( doorW * 0.5 + 0.35, 0, halfD - 0.18, 0.78, 0.65, 0.68, 0.58, doorH + 0.15, tr, MAT_STONE);
  mb.addGothicArch(0, halfD - 0.18, doorW + 0.15, doorH - 0.15, doorH + 1.15, 0.65, 0.42, tr, MAT_STONE);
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

  // North Wall with Hermetic Monumental Gothic Exit Portal (ZERO vertical seams or stray threshold strips!)
  const sideWallW = halfW - doorW * 0.5;
  mb.addBox(-(doorW * 0.5 + sideWallW * 0.5), ceilH * 0.5, -halfD - wt * 0.5, sideWallW + wt, ceilH + 1.0, wt, st, MAT_STONE);
  mb.addBox( (doorW * 0.5 + sideWallW * 0.5), ceilH * 0.5, -halfD - wt * 0.5, sideWallW + wt, ceilH + 1.0, wt, st, MAT_STONE);
  const lintelH = ceilH - doorH + 0.6;
  mb.addBox(0, doorH + lintelH * 0.5, -halfD - wt * 0.5, doorW + 0.8, lintelH, wt, st, MAT_STONE);

  // Carved Stone Jambs overlapping flush into North Wall & Corridor (hermetically sealed!)
  mb.addTaperBox(-doorW * 0.5 - 0.42, 0, -halfD + 0.16, 0.96, 1.05, 0.86, 0.95, doorH - 0.06, tr, MAT_STONE);
  mb.addTaperBox( doorW * 0.5 + 0.42, 0, -halfD + 0.16, 0.96, 1.05, 0.86, 0.95, doorH - 0.06, tr, MAT_STONE);
  mb.addBox(-doorW * 0.5 - 0.42, doorH - 0.02, -halfD + 0.16, 1.06, 0.28, 1.08, tr, MAT_STONE);
  mb.addBox( doorW * 0.5 + 0.42, doorH - 0.02, -halfD + 0.16, 1.06, 0.28, 1.08, tr, MAT_STONE);
  mb.addGothicArch(0, -halfD + 0.20, doorW + 0.36, doorH + 0.02, doorH + 1.42, 0.84, 0.50, tr, MAT_STONE);
  mb.addBox(0, doorH + 0.14, -halfD + 0.18, doorW + 0.90, 0.30, 0.86, tr, MAT_STONE);
  mb.addBox(0, doorH + 0.06, -halfD - 0.10, doorW + 0.25, 0.24, 0.65, [0.05, 0.05, 0.07], MAT_STONE);

  // Hermetic Exit Corridor + Solid Grounded Stone Steps + Full-Arch Fog Gate
  const corrD = 6.2;
  mb.addBox(0, -0.25, -halfD - corrD * 0.5, doorW + 2.0, 0.5, corrD + 2.0, fl, MAT_STONE);
  for (let s = 0; s < 4; s++) {
    const stepTop = 0.14 + s * 0.16;
    const stepH = stepTop + 0.10;
    mb.addBox(0, stepH * 0.5 - 0.10, -halfD - 1.05 - s * 1.08, doorW + 0.5, stepH, 1.20, tr, MAT_STONE);
  }
  const corrWallLen = corrD + 1.35;
  const corrWallZ = -halfD + 0.40 - corrWallLen * 0.5;
  mb.addBox(-doorW * 0.5 - 0.46, doorH * 0.55, corrWallZ, 0.98, doorH + 1.6, corrWallLen, tr, MAT_STONE);
  mb.addBox( doorW * 0.5 + 0.46, doorH * 0.55, corrWallZ, 0.98, doorH + 1.6, corrWallLen, tr, MAT_STONE);
  mb.addBox(0, doorH + 0.88, corrWallZ, doorW + 2.0, 0.85, corrWallLen, st, MAT_STONE);
  // Wide dark forged iron portcullis guide channels sealing inner doorway jamb seams hermetically
  mb.addBox(-doorW * 0.5 + 0.04, doorH * 0.5, -halfD + 0.04, 0.18, doorH + 0.15, 0.34, [0.09, 0.09, 0.11], MAT_CREATURE);
  mb.addBox( doorW * 0.5 - 0.04, doorH * 0.5, -halfD + 0.04, 0.18, doorH + 0.15, 0.34, [0.09, 0.09, 0.11], MAT_CREATURE);
  mb.addBox(0, doorH * 0.48, -halfD - corrD + 0.45, doorW + 0.4, doorH + 1.0, 0.15, [1, 1, 1], MAT_FOGWALL);

  // 3. Vaulted Ceiling (non-shadow-casting so skylight casts real shadows inside!)
  const skyR = 1.9;
  cmb.addBox(-(halfW + skyR) * 0.5, ceilH + 0.35, 0, halfW - skyR + 1.2, 0.7, halfD * 2 + 2.4, st, MAT_STONE);
  cmb.addBox( (halfW + skyR) * 0.5, ceilH + 0.35, 0, halfW - skyR + 1.2, 0.7, halfD * 2 + 2.4, st, MAT_STONE);
  cmb.addBox(0, ceilH + 0.35, -(halfD + skyR) * 0.5, skyR * 2, 0.7, halfD - skyR + 1.2, st, MAT_STONE);
  cmb.addBox(0, ceilH + 0.35,  (halfD + skyR) * 0.5, skyR * 2, 0.7, halfD - skyR + 1.2, st, MAT_STONE);
  cmb.addBox(0, ceilH + 1.4, 0, skyR * 2.1, 0.2, skyR * 2.1, biome.sun, MAT_EMISSIVE);
  mb.addBox(0, ceilH - 0.04, -skyR, skyR * 2 + 0.4, 0.28, 0.32, tr, MAT_STONE);
  mb.addBox(0, ceilH - 0.04,  skyR, skyR * 2 + 0.4, 0.28, 0.32, tr, MAT_STONE);
  mb.addBox(-skyR, ceilH - 0.04, 0, 0.32, 0.28, skyR * 2, tr, MAT_STONE);
  mb.addBox( skyR, ceilH - 0.04, 0, 0.32, 0.28, skyR * 2, tr, MAT_STONE);
  for (let g = -1.2; g <= 1.21; g += 0.6) {
    mb.addBox(g, ceilH - 0.02, 0, 0.08, 0.14, skyR * 2, mt, MAT_METAL);
    mb.addBox(0, ceilH - 0.02, g, skyR * 2, 0.14, 0.08, mt, MAT_METAL);
  }
  lightShafts.push({
    x: 0, y: 0, z: 0, rTop: 1.55, rBot: 3.1, h: ceilH - 0.05,
    col: [biome.sun[0] * 0.65, biome.sun[1] * 0.75, biome.sun[2] * 0.90]
  });

  const archCount = 4;
  for (let i = 0; i < archCount; i++) {
    const az = lerp(-halfD + 2.2, halfD - 2.2, i / (archCount - 1));
    mb.addTaperBox(-halfW + 0.36, 0, az, 0.96, 1.10, 0.74, 0.90, ceilH - 2.2, tr, MAT_STONE);
    mb.addTaperBox( halfW - 0.36, 0, az, 0.96, 1.10, 0.74, 0.90, ceilH - 2.2, tr, MAT_STONE);
    cmb.addGothicArch(0, az, halfW * 2 - 0.8, ceilH - 2.35, ceilH + 0.08, 0.74, 0.50, tr, MAT_STONE);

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
    }
  }

  function addPillar(px, pz, broken) {
    const r = 0.60;
    mb.addTaperBox(px, 0, pz, 1.72, 1.72, 1.36, 1.36, 0.52, tr, MAT_STONE);
    mb.addCylinder(px, 0.52, pz, r * 1.14, r * 1.02, 0.22, 10, tr, MAT_STONE);
    if (broken) {
      const bh = rng.range(1.6, 2.8);
      mb.addCylinder(px, 0.74, pz, r, r * 0.94, bh, 10, st, MAT_STONE);
      mb.addTaperBox(px - 0.16, 0.72 + bh, pz + 0.12, 0.58, 0.54, 0.22, 0.20, 0.62, st, MAT_STONE);
      mb.addTaperBox(px + 0.20, 0.72 + bh, pz - 0.15, 0.50, 0.46, 0.18, 0.16, 0.44, tr, MAT_STONE);
      mb.addTaperBox(px + 0.04, 0.72 + bh, pz + 0.24, 0.42, 0.36, 0.14, 0.12, 0.32, st, MAT_STONE);
      const sDir = px > 0 ? -1 : 1;
      mb.addCylinder(px + sDir * 1.05, 0.0, pz + 0.62, 0.44, 0.38, 0.42, 8, st, MAT_STONE);
      mb.addTaperBox(px + sDir * 1.42, 0.0, pz + 0.15, 0.56, 0.48, 0.24, 0.22, 0.30, tr, MAT_STONE);
      mb.addTaperBox(px + sDir * 0.72, 0.0, pz + 1.12, 0.46, 0.40, 0.18, 0.16, 0.24, st, MAT_STONE);
      mb.addTaperBox(px + sDir * 1.25, 0.0, pz + 0.98, 0.32, 0.30, 0.12, 0.10, 0.18, tr, MAT_STONE);
    } else {
      mb.addCylinder(px, 0.74, pz, r, r * 0.92, ceilH - 1.62, 10, st, MAT_STONE);
      mb.addCylinder(px, ceilH - 0.95, pz, r * 0.95, r * 1.18, 0.22, 10, tr, MAT_STONE);
      mb.addTaperBox(px, ceilH - 0.74, pz, 1.24, 1.24, 1.78, 1.78, 0.60, tr, MAT_STONE);
    }
    colliders.push({ x: px, z: pz, r: 0.92 });
  }

  // Rough Sooty Forged Cast-Iron Fire Brazier OR Fluted Bronze Sanctuary Candelabra (MAT_CREATURE matte roughness — NO glossy plastic chalice!)
  function addBrazier(bx, bz, withCollider, ornateBronze) {
    const bodyCol = ornateBronze ? [0.42, 0.31, 0.15] : [0.075, 0.072, 0.084];
    const rimCol = ornateBronze ? [0.60, 0.45, 0.21] : [0.11, 0.10, 0.12];
    const bodyMat = ornateBronze ? MAT_METAL : MAT_CREATURE;
    if (ornateBronze) {
      mb.addCylinder(bx, 0, bz, 0.52, 0.44, 0.14, 8, bodyCol, MAT_CREATURE);
      for (let f = 0; f < 3; f++) {
        const a = (f / 3) * TAU + 0.5;
        mb.addTaperBox(bx + Math.cos(a) * 0.32, 0.12, bz + Math.sin(a) * 0.32, 0.14, 0.14, 0.09, 0.09, 0.88, rimCol, MAT_METAL);
      }
      mb.addLathe(bx, 0.08, bz, [
        [0.24, 0.0], [0.15, 0.18], [0.20, 0.50], [0.13, 0.84],
        [0.32, 1.02], [0.50, 1.18], [0.54, 1.32], [0.46, 1.36]
      ], 22, bodyCol, bodyMat);
      mb.addLathe(bx, 1.18, bz, [[0.52, 0], [0.56, 0.06], [0.51, 0.12]], 22, rimCol, MAT_METAL);
    } else {
      mb.addLathe(bx, 0, bz, [
        [0.50, 0.0], [0.45, 0.14], [0.24, 0.26], [0.16, 0.42], [0.15, 0.82],
        [0.25, 0.94], [0.44, 1.06], [0.55, 1.20], [0.57, 1.32], [0.49, 1.35]
      ], 22, bodyCol, bodyMat);
      mb.addLathe(bx, 1.22, bz, [[0.56, 0], [0.585, 0.05], [0.55, 0.09]], 22, rimCol, bodyMat);
    }
    // Rugged charred black charcoal chunks nestled around deep crimson-orange ember fissures (ZERO flat yellow ovals!)
    mb.addCylinder(bx, 1.12, bz, 0.42, 0.46, 0.14, 22, [0.03, 0.025, 0.025], MAT_CREATURE);
    mb.addSphere(bx, 1.24, bz, 0.38, 0.10, 0.38, 12, 4, [0.045, 0.038, 0.038], MAT_CREATURE);
    const deepEmber = [biome.torch[0] * 0.95, biome.torch[1] * 0.28, biome.torch[2] * 0.08];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU + (k % 3) * 0.22;
      const rr = (k % 2 === 0) ? 0.12 : 0.26;
      const isCoal = (k % 3 !== 0);
      mb.addTaperBox(bx + Math.cos(a) * rr, 1.25, bz + Math.sin(a) * rr, 0.13, 0.11, 0.07, 0.06, isCoal ? 0.11 : 0.065, isCoal ? [0.05, 0.04, 0.038] : deepEmber, isCoal ? MAT_CREATURE : MAT_EMISSIVE);
    }
    torches.push({
      x: bx, y: 1.54, z: bz,
      col: biome.torch, intensity: 6.8, radius: 14.8, isBrazier: true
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
      col: biome.torch, intensity: 6.2, radius: 15.6, isBrazier: false
    });
  }

  // 4. Distinct Procedural Arena Architectures
  const useBronzeBraziers = (layoutType === 2 || roomIndex % 2 === 1);
  if (layoutType === 0) {
    const px = halfW * 0.56, pz = halfD * 0.36;
    addPillar(-px, -pz, false); addPillar( px, -pz, false);
    addPillar(-px,  pz, false); addPillar( px,  pz, false);
    mb.addChain(-halfW * 0.38, ceilH - 0.2, -halfD * 0.52, 2.4, mt);
    mb.addChain( halfW * 0.38, ceilH - 0.2, -halfD * 0.52, 2.4, mt);
  } else if (layoutType === 1) {
    addPillar(-halfW * 0.56, -halfD * 0.42, true);
    addPillar( halfW * 0.56, -halfD * 0.42, false);
    addPillar(-halfW * 0.58,  halfD * 0.34, false);
    addPillar( halfW * 0.58,  halfD * 0.34, true);
    for (const side of [-1, 1]) {
      const sx = side * (halfW - 1.85);
      mb.addBox(sx, 0.08, -0.5, 1.56, 0.16, 2.86, st, MAT_STONE);
      mb.addTaperBox(sx, 0.16, -0.5, 1.38, 2.66, 1.22, 2.46, 0.68, tr, MAT_STONE);
      for (const rz of [-1.45, -0.5, 0.45]) {
        mb.addBox(sx, 0.50, rz, 1.42, 0.66, 0.16, st, MAT_STONE);
      }
      mb.addBox(sx, 0.88, -0.5, 1.44, 0.12, 2.68, tr, MAT_STONE);
      mb.addTaperBox(sx, 0.94, -0.5, 1.24, 2.46, 0.72, 1.96, 0.24, st, MAT_STONE);
      mb.addBox(sx, 1.20, -0.45, 0.14, 0.07, 1.42, mt, MAT_METAL);
      mb.addBox(sx, 1.20, -0.82, 0.56, 0.07, 0.14, mt, MAT_METAL);
      colliders.push({ x: sx, z: -0.5, r: 1.25 });
    }
    mb.addChain(-halfW * 0.32, ceilH - 0.2, 1.6, 2.8, mt);
    mb.addChain( halfW * 0.32, ceilH - 0.2, -2.6, 2.2, mt);
  } else if (layoutType === 2) {
    const px = halfW * 0.68;
    for (const sz of [-halfD * 0.52, 0, halfD * 0.52]) {
      addPillar(-px, sz, false);
      addPillar( px, sz, false);
    }
    addBrazier(-halfW * 0.46, -0.6, true, true);
    addBrazier( halfW * 0.46, -0.6, true, true);
    for (const side of [-1, 1]) {
      const rx = side * (halfW - 1.25);
      mb.addTaperBox(rx, 0, -halfD * 0.30, 1.10, 1.45, 0.86, 1.20, 1.35, tr, MAT_STONE);
      mb.addLathe(rx, 1.35, -halfD * 0.30, [[0.28,0],[0.34,0.22],[0.18,0.48],[0.26,0.68],[0.0,0.92]], 10, mt, MAT_METAL);
    }
  } else {
    addPillar(-halfW * 0.50, -halfD * 0.40, false);
    addPillar( halfW * 0.50, -halfD * 0.40, false);
    addBrazier(-halfW * 0.52,  halfD * 0.30, true, useBronzeBraziers);
    addBrazier( halfW * 0.52,  halfD * 0.30, true, useBronzeBraziers);
    for (const side of [-1, 1]) {
      const ax = side * (halfW - 1.35);
      mb.addTaperBox(ax, 0, -halfD * 0.10, 1.25, 1.85, 1.05, 1.65, 1.05, tr, MAT_STONE);
      mb.addBox(ax, 1.08, -halfD * 0.10, 1.35, 0.16, 1.95, st, MAT_STONE);
      colliders.push({ x: ax, z: -halfD * 0.10, r: 1.05 });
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

  const staticMesh = mb.build(gl);
  const ceilingMesh = cmb.build(gl);

  // 5. Heavy Forged Iron Portcullis Gate with burnished steel spear tips!
  const dmb = createMeshBuilder();
  const portIron = [0.14, 0.14, 0.17];
  const spikeSteel = [0.54, 0.58, 0.66];
  const barCount = 7;
  for (let i = 0; i < barCount; i++) {
    const bx = lerp(-doorW * 0.42, doorW * 0.42, i / (barCount - 1));
    dmb.addCylinder(bx, 0.28, 0, 0.064, 0.064, doorH - 0.26, 8, portIron, MAT_METAL);
    dmb.addCylinder(bx, 0.0, 0, 0.006, 0.076, 0.28, 8, spikeSteel, MAT_METAL);
  }
  for (let ry = 0.70; ry < doorH; ry += 1.05) {
    dmb.addBox(0, ry, 0, doorW - 0.12, 0.15, 0.16, portIron, MAT_METAL);
  }
  const doorMesh = dmb.build(gl);

  // 6. Gothic Iron Binding Chains & Elevated Circular Runic Seal Medallion (y=2.62 -> visible ABOVE massive bosses too!)
  const smb = createMeshBuilder();
  const darkLock = [0.13, 0.12, 0.15];
  const bronzeRim = [0.46, 0.34, 0.18];
  const crimsonRune = [0.95, 0.16, 0.08];
  const sy = 2.62;
  smb.addRotZBox(0, sy, 0.14, doorW * 0.94, 0.10, 0.07,  0.42, darkLock, MAT_METAL);
  smb.addRotZBox(0, sy, 0.14, doorW * 0.94, 0.10, 0.07, -0.42, darkLock, MAT_METAL);
  smb.addBox(0, sy, 0.16, 0.74, 0.74, 0.10, darkLock, MAT_METAL);
  smb.addRotZBox(0, sy, 0.165, 0.74, 0.74, 0.10, 0.785, bronzeRim, MAT_METAL);
  const rRad = 0.33;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    smb.addRotZBox(Math.cos(a) * rRad, sy + Math.sin(a) * rRad, 0.225, 0.044, 0.26, 0.032, a, crimsonRune, MAT_EMISSIVE);
  }
  smb.addBox(0, sy, 0.228, 0.044, 0.44, 0.034, crimsonRune, MAT_EMISSIVE);
  smb.addRotZBox(0, sy, 0.230, 0.14, 0.14, 0.036, 0.785, crimsonRune, MAT_EMISSIVE);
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
    staticMesh, ceilingMesh, doorMesh, sealMesh, colliders, torches, lightShafts,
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
