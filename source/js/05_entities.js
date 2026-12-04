// 05_entities.js - Heroic Proportions, Zero-Gap Articulation, Tattered Wraith & Massive Colossus
'use strict';

function buildPleatedCapeMeshes(gl, col, darkCol, tattered) {
  const bCape = createMeshBuilder();
  const cols = 6, totalW = tattered ? 0.50 : 0.54, segH = 0.218, cw = totalW / cols;
  for (let i = 0; i < cols; i++) {
    const x0 = -totalW * 0.5 + i * cw, x1 = x0 + cw;
    const f0 = i / cols, f1 = (i + 1) / cols;
    const z0 = -Math.sin(f0 * PI * 3) * 0.028 - Math.sin(f0 * PI) * 0.030;
    const z1 = -Math.sin(f1 * PI * 3) * 0.028 - Math.sin(f1 * PI) * 0.030;
    const c = (i % 2 === 0) ? col : darkCol;
    const th = 0.012;
    const bx0 = x0 * 1.07, bx1 = x1 * 1.07;
    bCape.addQuad(x1, 0, z1, x0, 0, z0, bx0, -segH, z0 - 0.008, bx1, -segH, z1 - 0.008, c[0], c[1], c[2], MAT_FABRIC);
    bCape.addQuad(x0, 0, z0 + th, x1, 0, z1 + th, bx1, -segH, z1 + th - 0.008, bx0, -segH, z0 + th - 0.008, darkCol[0], darkCol[1], darkCol[2], MAT_FABRIC);
  }

  const bHem = createMeshBuilder();
  const hNodes = tattered ? [0.29, 0.10, 0.33, 0.12, 0.31, 0.09, 0.26] : [0.20, 0.23, 0.21, 0.24, 0.21, 0.23, 0.19];
  for (let i = 0; i < cols; i++) {
    const x0 = -totalW * 0.5 + i * cw, x1 = x0 + cw;
    const f0 = i / cols, f1 = (i + 1) / cols;
    const z0 = -Math.sin(f0 * PI * 3) * 0.028 - Math.sin(f0 * PI) * 0.030;
    const z1 = -Math.sin(f1 * PI * 3) * 0.028 - Math.sin(f1 * PI) * 0.030;
    const c = (i % 2 === 0) ? darkCol : [darkCol[0] * 0.85, darkCol[1] * 0.85, darkCol[2] * 0.85];
    const bx0 = x0 * (tattered ? 1.14 : 1.10), bx1 = x1 * (tattered ? 1.14 : 1.10);
    const h0 = hNodes[i], h1 = hNodes[i + 1];
    bHem.addQuad(x1, 0, z1, x0, 0, z0, bx0, -h0, z0 - 0.010, bx1, -h1, z1 - 0.010, c[0], c[1], c[2], MAT_FABRIC);
    bHem.addQuad(x0, 0, z0 + 0.012, x1, 0, z1 + 0.012, bx1, -h1, z1, bx0, -h0, z0, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, MAT_FABRIC);
  }
  return { cape: bCape.build(gl), capeHem: bHem.build(gl) };
}

function buildArmUpper(gl, side, plateCol, darkCol, trimCol, mailCol, bodyMat, heavy, style) {
  const b = createMeshBuilder();
  const s = side;
  const arcC = s > 0 ? 0 : PI;
  const sc = heavy ? 1.08 : (style === 'wraith' ? 0.88 : 1.0);

  // Solid sealed chainmail shoulder ball, continuous sleeve & elbow ball (ZERO hollow see-through gaps!)
  b.addSphere(0, 0.01, 0, 0.098 * sc, 0.098 * sc, 0.098 * sc, 8, 5, mailCol, MAT_CREATURE);
  b.addCylinder(0, -0.37, 0, 0.072 * sc, 0.084 * sc, 0.39, 10, mailCol, MAT_CREATURE);
  b.addSphere(0, -0.32, 0.004, 0.088 * sc, 0.088 * sc, 0.088 * sc, 8, 5, mailCol, MAT_CREATURE);

  if (style === 'wraith') {
    // Razor-edged angular Wraith shoulder fins seated snug onto torso shoulder
    b.addRotZBox(s * 0.005, 0.025, 0, 0.15, 0.04, 0.18, s * 0.34, darkCol, bodyMat);
    b.addRotZBox(s * 0.020, -0.045, 0, 0.13, 0.03, 0.15, s * 0.50, trimCol, MAT_METAL);
    b.addTaperBox(s * 0.020, 0.045, 0, 0.048, 0.048, 0.01, 0.01, 0.16, trimCol, MAT_METAL);
  } else if (style === 'golem') {
    // Massive layered bastion shoulder slabs welded directly to torso socket
    b.addSphere(s * 0.005, 0.02, 0, 0.115 * sc, 0.115 * sc, 0.115 * sc, 8, 5, plateCol, bodyMat);
    b.addRotZBox(s * 0.005, 0.035, 0, 0.21, 0.10, 0.26, s * 0.20, plateCol, bodyMat);
    b.addRotZBox(s * 0.015, -0.052, 0, 0.19, 0.08, 0.23, s * 0.30, darkCol, bodyMat);
    b.addBox(s * 0.015, 0.085, 0, 0.16, 0.035, 0.22, trimCol, MAT_METAL);
  } else {
    // Sleek flattened Gothic laminated pauldrons (no inflated round spheres!)
    b.addOpenLathe(s * 0.008, -0.025, 0, [
      [0.122, 0.0], [0.126, 0.048], [0.106, 0.102], [0.064, 0.135]
    ], 10, arcC - PI * 0.66, PI * 1.32, plateCol, bodyMat, 0.88, 0.94, 0.014);
    b.addOpenLathe(s * 0.006, -0.085, 0, [
      [0.108, 0.0], [0.114, 0.062]
    ], 10, arcC - PI * 0.60, PI * 1.20, darkCol, bodyMat, 0.88, 0.92, 0.012);
    b.addOpenLathe(s * 0.005, -0.135, 0, [
      [0.098, 0.0], [0.104, 0.052]
    ], 10, arcC - PI * 0.56, PI * 1.12, plateCol, bodyMat, 0.88, 0.90, 0.012);
    b.addOpenLathe(s * 0.005, -0.138, 0, [
      [0.101, 0.0], [0.103, 0.014]
    ], 8, arcC - PI * 0.56, PI * 1.12, trimCol, MAT_METAL, 0.88, 0.90, 0.008);
  }

  // Rerebrace upper-arm plate & sealed Gothic elbow couter
  b.addLathe(0, -0.32, 0, [[0.078 * sc, 0.0], [0.084 * sc, 0.11], [0.088 * sc, 0.19]], 10, plateCol, bodyMat, 0.96, 1.0);
  b.addOpenLathe(0, -0.355, -0.008, [
    [0.084 * sc, 0.0], [0.094 * sc, 0.038], [0.084 * sc, 0.076]
  ], 8, -PI * 1.08, PI * 1.16, darkCol, bodyMat, 1.0, 1.0, 0.014);
  b.addTaperBox(s * 0.078 * sc, -0.345, -0.006, 0.024, 0.084, 0.010, 0.044, 0.064, trimCol, MAT_METAL);
  return b.build(gl);
}

function buildArmFore(gl, side, plateCol, darkCol, trimCol, mailCol, bodyMat, heavy) {
  const b = createMeshBuilder();
  const s = side;
  const sc = heavy ? 1.08 : 1.0;

  // Extended arming sleeve top (+0.05) & closed Hourglass Vambrace (+0.02, ZERO elbow seam!)
  b.addCylinder(0, -0.30, 0, 0.060 * sc, 0.074 * sc, 0.350, 10, mailCol, MAT_CREATURE);
  b.addLathe(0, -0.285, 0, [
    [0.062 * sc, 0.0], [0.074 * sc, 0.09], [0.086 * sc, 0.21], [0.090 * sc, 0.305]
  ], 12, plateCol, bodyMat);
  b.addLathe(0, -0.282, 0, [[0.072 * sc, 0.0], [0.076 * sc, 0.024]], 10, trimCol, MAT_METAL);

  // Articulated Gothic Gauntlet wrapping leather grip cleanly without clipping crossguard
  b.addTaperBox(0, -0.295, 0.010, 0.088 * sc, 0.078 * sc, 0.074 * sc, 0.068 * sc, 0.055, darkCol, bodyMat);
  b.addBox(0, -0.318, 0.018, 0.080 * sc, 0.048, 0.078 * sc, mailCol, MAT_CREATURE);
  b.addTaperBox(0, -0.324, 0.042, 0.080 * sc, 0.028, 0.070 * sc, 0.024, 0.050, trimCol, MAT_METAL);
  for (let f = 0; f < 4; f++) {
    const fx = (-0.028 + f * 0.019) * sc;
    b.addBox(fx, -0.346, 0.044, 0.015 * sc, 0.026, 0.022, darkCol, bodyMat);
    b.addBox(fx, -0.360, 0.026, 0.014 * sc, 0.018, 0.028, mailCol, MAT_CREATURE);
  }
  b.addRotZBox(-s * 0.044 * sc, -0.336, 0.036, 0.020, 0.036, 0.020, s * 0.42, darkCol, bodyMat);
  return b.build(gl);
}

function buildLegUpper(gl, side, plateCol, darkCol, trimCol, mailCol, bodyMat, heavy) {
  const b = createMeshBuilder();
  const s = side;
  const sc = heavy ? 1.08 : 1.0;

  // Longer athletic cuisse (0.48m) with solid mail inner thigh & integrated knee poleyn (NO protruding strips!)
  b.addLathe(0, -0.48, 0, [
    [0.082 * sc, 0.0], [0.098 * sc, 0.16], [0.116 * sc, 0.34], [0.126 * sc, 0.48], [0.114 * sc, 0.53]
  ], 12, mailCol, MAT_CREATURE, 0.96, 1.02);
  b.addOpenLathe(0, -0.45, 0.006, [
    [0.088 * sc, 0.0], [0.104 * sc, 0.19], [0.114 * sc, 0.37]
  ], 10, 0.08, PI - 0.16, plateCol, bodyMat, 0.96, 0.96, 0.014);

  // Integrated sculpted knee poleyn + side fan wing
  b.addOpenLathe(0, -0.515, 0.012, [
    [0.088 * sc, 0.0], [0.102 * sc, 0.044], [0.088 * sc, 0.088]
  ], 8, 0.08, PI - 0.16, plateCol, bodyMat, 1.0, 1.02, 0.014);
  b.addTaperBox(0, -0.502, 0.096 * sc, 0.054 * sc, 0.022, 0.022 * sc, 0.016, 0.058 * sc, trimCol, MAT_METAL);
  b.addTaperBox(s * 0.090 * sc, -0.508, 0.014, 0.024, 0.092, 0.012, 0.052, 0.072, darkCol, bodyMat);
  return b.build(gl);
}

function buildLegLower(gl, plateCol, darkCol, trimCol, bodyMat, heavy) {
  const b = createMeshBuilder();
  const sc = heavy ? 1.08 : 1.0;

  // Longer anatomical greave (0.47m) + 4-lame articulated Gothic Sabaton
  b.addLathe(0, -0.46, 0, [
    [0.064 * sc, 0.0], [0.076 * sc, 0.14], [0.102 * sc, 0.31], [0.092 * sc, 0.46]
  ], 12, plateCol, bodyMat, 0.95, 1.08);
  b.addTaperBox(0, -0.42, 0.076 * sc, 0.026, 0.022, 0.020, 0.018, 0.38, trimCol, MAT_METAL);

  b.addBox(0, -0.512, 0.074, 0.118 * sc, 0.032, 0.295, [0.12, 0.09, 0.07], MAT_WOOD);
  b.addTaperBox(0, -0.510, 0.076, 0.108 * sc, 0.24, 0.096 * sc, 0.20, 0.044, darkCol, bodyMat);
  b.addCylinder(0, -0.502, -0.008, 0.064 * sc, 0.068 * sc, 0.058, 10, darkCol, bodyMat);
  const lames = [
    [0.058, -0.482, 0.112, 0.088, 0.054, plateCol],
    [0.108, -0.494, 0.104, 0.084, 0.044, darkCol],
    [0.156, -0.502, 0.092, 0.076, 0.036, plateCol],
    [0.198, -0.508, 0.072, 0.062, 0.028, trimCol]
  ];
  for (let i = 0; i < lames.length; i++) {
    const l = lames[i];
    b.addTaperBox(0, l[1], l[0], l[2] * sc, l[3], l[2] * 0.80 * sc, l[3] * 0.80, l[4], l[5], bodyMat);
  }
  b.addTaperBox(0, -0.512, 0.232, 0.058 * sc, 0.046, 0.020, 0.022, 0.022, darkCol, bodyMat);
  return b.build(gl);
}

function buildClosedPelvisAndMantle(bTorso, plateCol, darkCol, trimCol, clothCol, darkCloth, mailCol, bodyMat, tattered) {
  // Closed armored pelvis & chainmail braconniere (ZERO open crotch gap!)
  bTorso.addLathe(0, -0.175, 0, [
    [0.112, 0.0], [0.154, 0.07], [0.176, 0.15], [0.178, 0.20]
  ], 14, mailCol, MAT_CREATURE, 1.04, 0.78);
  if (tattered) {
    // Tattered ragged war-skirt strips for Wraith
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.25;
      bTorso.addRotZBox(Math.cos(a) * 0.15, -0.17, Math.sin(a) * 0.12, 0.085, 0.30 + (k % 2) * 0.08, 0.020, Math.cos(a) * 0.16, k % 2 === 0 ? clothCol : darkCloth, MAT_FABRIC);
    }
  } else {
    for (let k = 0; k < 3; k++) {
      const ly = -0.055 + k * 0.048;
      const rad = 0.194 - k * 0.008;
      bTorso.addLathe(0, ly, 0, [[rad, 0], [rad * 0.96, 0.044]], 14, k % 2 === 0 ? darkCol : plateCol, bodyMat, 1.04, 0.76);
    }
    // Smooth continuous waist faulds & bordered cloth tabard (zero jagged hip teeth)
    bTorso.addLathe(0, -0.205, 0, [[0.208, 0.0], [0.194, 0.15]], 16, plateCol, bodyMat, 1.04, 0.78);
    bTorso.addTaperBox(0, -0.27, 0.126, 0.16, 0.022, 0.13, 0.022, 0.24, clothCol, MAT_FABRIC);
    bTorso.addBox(0, -0.25, 0.134, 0.16, 0.022, 0.014, trimCol, MAT_FABRIC);
    bTorso.addTaperBox(0, -0.25, -0.124, 0.19, 0.020, 0.14, 0.020, 0.22, darkCloth, MAT_FABRIC);
  }
  // Rear shoulder mantle strictly on back/nape (NEVER pokes out on upper chest!)
  bTorso.addOpenLathe(0, 0.48, -0.03, [
    [0.245, 0.0], [0.220, 0.065], [0.150, 0.115]
  ], 10, -PI * 0.88, PI * 0.76, darkCloth, MAT_FABRIC, 1.0, 0.78, 0.014);
}

const CLASSES = {
  warrior: { id: 'warrior', name: 'Guerreiro', starter: 'sword_1h', hp: 100, sp: 100, speed: 5.05, desc: 'Armadura pesada, espada e escudo ou armas colossais de duas mãos.' },
  mage:    { id: 'mage',    name: 'Mago',      starter: 'staff_fire', hp: 85,  sp: 120, speed: 4.85, desc: 'Cajados elementais à distância: Fogo, Gelo, Água e Raio.' },
  archer:  { id: 'archer',  name: 'Arqueiro',  starter: 'bow_common', hp: 90,  sp: 115, speed: 5.35, desc: 'Mobilidade superior com arcos velozes, pesados e encantados.' }
};

const WEAPONS = {
  // Guerreiro (5)
  sword_1h:      { id:'sword_1h',      cls:'warrior', kind:'melee', grip:'1h',    elem:'phys',      name:'Espada Longa',       desc:'Equilibrada com escudo completo',            canBlock:true,  canParry:true,  dmg:22, heavyDmg:42, post:18, dur:0.44, heavyDur:0.68, range:2.55, spCost:15, heavySp:28 },
  greatsword_2h: { id:'greatsword_2h', cls:'warrior', kind:'melee', grip:'2h',    elem:'phys',      name:'Espada Grande 2M',   desc:'Dano massivo, longo alcance, SEM defesa',    canBlock:false, canParry:false, dmg:38, heavyDmg:68, post:38, dur:0.66, heavyDur:0.92, range:3.25, spCost:22, heavySp:36 },
  dual_swords:   { id:'dual_swords',   cls:'warrior', kind:'melee', grip:'dual',  elem:'phys',      name:'Duas Espadas',       desc:'Cortes muito rápidos, aparo ágil',           canBlock:false, canParry:true,  dmg:16, heavyDmg:34, post:14, dur:0.28, heavyDur:0.46, range:2.35, spCost:10, heavySp:20 },
  mace_1h:       { id:'mace_1h',       cls:'warrior', kind:'melee', grip:'1h',    elem:'phys',      name:'Clava 1M',           desc:'Quebra postura rápida + uso de escudo',     canBlock:true,  canParry:true,  dmg:25, heavyDmg:48, post:34, dur:0.50, heavyDur:0.74, range:2.40, spCost:16, heavySp:28 },
  giant_mace_2h: { id:'giant_mace_2h', cls:'warrior', kind:'melee', grip:'2h',    elem:'phys',      name:'Maça Gigante 2M',    desc:'Onda sísmica esmagadora, SEM defesa',       canBlock:false, canParry:false, dmg:44, heavyDmg:78, post:52, dur:0.76, heavyDur:1.02, range:3.15, spCost:26, heavySp:40, shockwave:true },
  // Mago (4)
  staff_fire:      { id:'staff_fire',      cls:'mage', kind:'magic', grip:'staff', elem:'fire',      name:'Cajado de Fogo',    desc:'Esferas flamejantes de alto dano',           canBlock:false, canParry:false, dmg:34, heavyDmg:58, post:20, dur:0.46, heavyDur:0.72, projSpd:18.5, spCost:14, heavySp:24, col:[1.0, 0.42, 0.12] },
  staff_ice:       { id:'staff_ice',       cls:'mage', kind:'magic', grip:'staff', elem:'ice',       name:'Cajado de Gelo',    desc:'Congela o inimigo em cristal após 3 golpes', canBlock:false, canParry:false, dmg:22, heavyDmg:38, post:18, dur:0.46, heavyDur:0.70, projSpd:17.5, spCost:13, heavySp:22, freezeHits:3, col:[0.42, 0.88, 1.0] },
  staff_water:     { id:'staff_water',     cls:'mage', kind:'magic', grip:'staff', elem:'water',     name:'Cajado de Água',    desc:'Jatos arcanos que aplicam lentidão',         canBlock:false, canParry:false, dmg:23, heavyDmg:40, post:16, dur:0.42, heavyDur:0.66, projSpd:19.0, spCost:12, heavySp:21, slowDur:3.6, col:[0.28, 0.64, 1.0] },
  staff_lightning: { id:'staff_lightning', cls:'mage', kind:'magic', grip:'staff', elem:'lightning', name:'Cajado Elétrico',   desc:'Disparo veloz com brevíssimo stun elétrico', canBlock:false, canParry:false, dmg:20, heavyDmg:35, post:15, dur:0.36, heavyDur:0.58, projSpd:26.0, spCost:12, heavySp:20, microStun:0.28, col:[0.86, 0.72, 1.0] },
  // Arqueiro (6)
  bow_common:    { id:'bow_common',    cls:'archer', kind:'bow', grip:'bow', elem:'phys',      name:'Arco Comum',    desc:'Arco recurvo equilibrado',                   canBlock:false, canParry:false, dmg:21, heavyDmg:38, post:16, dur:0.52, heavyDur:0.78, projSpd:25.0, spCost:11, heavySp:20, col:[0.92, 0.82, 0.56] },
  bow_fast:      { id:'bow_fast',      cls:'archer', kind:'bow', grip:'bow', elem:'phys',      name:'Arco Veloz',    desc:'Disparos contínuos de cadência alta',        canBlock:false, canParry:false, dmg:19, heavyDmg:33, post:13, dur:0.34, heavyDur:0.54, projSpd:30.0, spCost:8,  heavySp:15, col:[0.96, 0.88, 0.62] },
  bow_great:     { id:'bow_great',     cls:'archer', kind:'bow', grip:'bow', elem:'phys',      name:'Arco Gigante',  desc:'Flechas pesadas de altíssimo impacto',       canBlock:false, canParry:false, dmg:40, heavyDmg:72, post:42, dur:0.80, heavyDur:1.05, projSpd:28.0, spCost:18, heavySp:30, col:[1.0, 0.72, 0.28] },
  bow_magic:     { id:'bow_magic',     cls:'archer', kind:'bow', grip:'bow', elem:'magic',     name:'Arco Mágico',   desc:'Flechas arcanas que causam lentidão',        canBlock:false, canParry:false, dmg:22, heavyDmg:38, post:17, dur:0.50, heavyDur:0.74, projSpd:26.0, spCost:12, heavySp:21, slowDur:3.4, col:[0.38, 0.78, 1.0] },
  bow_lightning: { id:'bow_lightning', cls:'archer', kind:'bow', grip:'bow', elem:'lightning', name:'Arco Elétrico', desc:'Menos dano, mais rápido que o comum + micro-stun', canBlock:false, canParry:false, dmg:14, heavyDmg:25, post:12, dur:0.27, heavyDur:0.44, projSpd:34.0, spCost:7, heavySp:14, microStun:0.16, col:[0.82, 0.74, 1.0] },
  bow_vine:      { id:'bow_vine',      cls:'archer', kind:'bow', grip:'bow', elem:'vine',      name:'Arco de Vinhas',desc:'Após alguns acertos, prende o inimigo em vinhas', canBlock:false, canParry:false, dmg:19, heavyDmg:34, post:18, dur:0.48, heavyDur:0.72, projSpd:24.5, spCost:11, heavySp:20, vineHits:3, col:[0.32, 0.88, 0.36] }
};

function createHeroMeshes(gl) {
  const steel = [0.54, 0.58, 0.65];
  const darkSteel = [0.22, 0.24, 0.29];
  const chainmail = [0.12, 0.13, 0.16];
  const gold = [0.76, 0.58, 0.24];
  const crimson = [0.46, 0.08, 0.09];
  const darkCrimson = [0.27, 0.045, 0.055];
  const leather = [0.22, 0.14, 0.10];
  const navy = [0.11, 0.18, 0.34];

  // --- 1. WARRIOR BODY ---
  const bTorso = createMeshBuilder();
  bTorso.addLathe(0, -0.02, 0, [
    [0.162, 0.00], [0.144, 0.09], [0.164, 0.19], [0.214, 0.33], [0.248, 0.46],
    [0.230, 0.54], [0.172, 0.60], [0.126, 0.64], [0.108, 0.69]
  ], 16, steel, MAT_METAL, 1.04, 0.68);
  bTorso.addLathe(0, 0.495, 0, [[0.204, 0.0], [0.174, 0.065], [0.132, 0.118]], 14, gold, MAT_METAL, 1.02, 0.72);
  bTorso.addLathe(0, 0.575, 0, [[0.138, 0.0], [0.122, 0.095]], 12, darkSteel, MAT_METAL, 0.96, 0.88);
  bTorso.addLathe(0, 0.04, 0, [[0.172, 0], [0.172, 0.056]], 14, leather, MAT_WOOD, 1.04, 0.74);
  bTorso.addBox(0, 0.068, 0.138, 0.068, 0.058, 0.024, gold, MAT_METAL);
  buildClosedPelvisAndMantle(bTorso, steel, darkSteel, gold, crimson, darkCrimson, chainmail, MAT_METAL, false);

  const bHead = createMeshBuilder();
  bHead.addLathe(0, 0.01, 0, [
    [0.100, 0.0], [0.130, 0.07], [0.140, 0.19], [0.124, 0.30], [0.076, 0.36], [0.0, 0.382]
  ], 16, steel, MAT_METAL, 0.88, 1.14);
  bHead.addBox(0, 0.365, -0.01, 0.026, 0.048, 0.25, steel, MAT_METAL);
  bHead.addOpenLathe(0, -0.025, -0.035, [
    [0.154, 0.0], [0.140, 0.055], [0.128, 0.105]
  ], 10, -PI * 0.94, PI * 0.88, darkSteel, MAT_METAL, 0.96, 1.12, 0.013);
  bHead.addOpenLathe(0, -0.068, -0.055, [
    [0.166, 0.0], [0.154, 0.048]
  ], 10, -PI * 0.90, PI * 0.80, steel, MAT_METAL, 0.96, 1.12, 0.012);
  bHead.addBox(0, 0.194, 0.124, 0.160, 0.018, 0.044, [0.010, 0.010, 0.015], MAT_METAL);
  bHead.addTaperBox(0, 0.205, 0.122, 0.180, 0.102, 0.134, 0.064, 0.046, steel, MAT_METAL);
  bHead.addTaperBox(0, 0.042, 0.122, 0.132, 0.090, 0.168, 0.124, 0.134, steel, MAT_METAL);
  bHead.addTaperBox(0, 0.080, 0.170, 0.030, 0.044, 0.012, 0.020, 0.100, darkSteel, MAT_METAL);
  const pPts = [
    [0.08, 0.378, 0.024], [0.00, 0.428, 0.062], [-0.11, 0.422, 0.072],
    [-0.21, 0.352, 0.068], [-0.28, 0.228, 0.055], [-0.31, 0.085, 0.032]
  ];
  for (let p = 0; p < pPts.length - 1; p++) {
    const a = pPts[p], b0 = pPts[p + 1];
    const col = p < 3 ? crimson : darkCrimson;
    const hwA = 0.032 * (1 - p * 0.06), hwB = 0.032 * (1 - (p + 1) * 0.06);
    const iya = a[1] - a[2], iyb = b0[1] - b0[2];
    bHead.addQuad(-hwA, iya, a[0], -hwB, iyb, b0[0], -hwB * 0.4, b0[1], b0[0], -hwA * 0.4, a[1], a[0], col[0], col[1], col[2], MAT_FABRIC);
    bHead.addQuad( hwB, iyb, b0[0], hwA, iya, a[0], hwA * 0.4, a[1], a[0], hwB * 0.4, b0[1], b0[0], col[0], col[1], col[2], MAT_FABRIC);
    bHead.addQuad(-hwA * 0.4, a[1], a[0], -hwB * 0.4, b0[1], b0[0], hwB * 0.4, b0[1], b0[0], hwA * 0.4, a[1], a[0], crimson[0], crimson[1], crimson[2], MAT_FABRIC);
  }
  const capeW = buildPleatedCapeMeshes(gl, crimson, darkCrimson, false);
  const warriorBody = {
    torso: bTorso.build(gl), head: bHead.build(gl),
    cape: capeW.cape, capeHem: capeW.capeHem,
    armUR: buildArmUpper(gl, -1, steel, darkSteel, gold, chainmail, MAT_METAL, false, 'knight'),
    armUL: buildArmUpper(gl,  1, steel, darkSteel, gold, chainmail, MAT_METAL, false, 'knight'),
    armFR: buildArmFore(gl, -1, steel, darkSteel, gold, chainmail, MAT_METAL, false),
    armFL: buildArmFore(gl,  1, steel, darkSteel, gold, chainmail, MAT_METAL, false),
    legUR: buildLegUpper(gl, -1, steel, darkSteel, gold, chainmail, MAT_METAL, false),
    legUL: buildLegUpper(gl,  1, steel, darkSteel, gold, chainmail, MAT_METAL, false),
    legL: buildLegLower(gl, steel, darkSteel, gold, MAT_METAL, false)
  };

  // --- 2. MAGE BODY (Indigo Arcane Robes, Gold Rune Collar & Mystic Hood) ---
  const indigo = [0.12, 0.16, 0.36], darkIndigo = [0.07, 0.09, 0.22], runeCyan = [0.35, 0.80, 1.0];
  const mTorso = createMeshBuilder();
  mTorso.addLathe(0, -0.02, 0, [
    [0.155, 0.0], [0.138, 0.10], [0.165, 0.24], [0.218, 0.46], [0.175, 0.59], [0.115, 0.67]
  ], 14, indigo, MAT_FABRIC, 1.02, 0.72);
  mTorso.addLathe(0, 0.49, 0, [[0.210, 0], [0.195, 0.07], [0.145, 0.13]], 14, gold, MAT_METAL, 1.02, 0.74);
  mTorso.addBox(0, 0.42, 0.162, 0.056, 0.056, 0.022, runeCyan, MAT_EMISSIVE);
  mTorso.addLathe(0, 0.03, 0, [[0.168, 0], [0.168, 0.054]], 14, leather, MAT_WOOD, 1.04, 0.74);
  mTorso.addLathe(0, -0.40, 0, [[0.255, 0], [0.215, 0.22], [0.176, 0.40]], 14, darkIndigo, MAT_FABRIC, 1.02, 0.78);
  mTorso.addTaperBox(0, -0.28, 0.165, 0.14, 0.022, 0.10, 0.022, 0.34, indigo, MAT_FABRIC);
  mTorso.addBox(0, -0.20, 0.175, 0.04, 0.24, 0.014, gold, MAT_METAL);
  const mHead = createMeshBuilder();
  mHead.addSphere(0, 0.17, 0.02, 0.105, 0.130, 0.105, 10, 6, [0.01, 0.01, 0.02], MAT_CREATURE);
  mHead.addOpenLathe(0, -0.02, -0.01, [
    [0.142, 0], [0.150, 0.16], [0.134, 0.31], [0.068, 0.40], [0.0, 0.47]
  ], 12, -PI * 1.18, PI * 1.36, indigo, MAT_FABRIC, 0.96, 1.15, 0.016);
  mHead.addTaperBox(0, 0.39, -0.03, 0.14, 0.14, 0.02, 0.02, 0.26, darkIndigo, MAT_FABRIC);
  mHead.addBox(-0.040, 0.185, 0.120, 0.028, 0.012, 0.014, runeCyan, MAT_EMISSIVE);
  mHead.addBox( 0.040, 0.185, 0.120, 0.028, 0.012, 0.014, runeCyan, MAT_EMISSIVE);
  const capeM = buildPleatedCapeMeshes(gl, indigo, darkIndigo, false);
  const mageBody = {
    torso: mTorso.build(gl), head: mHead.build(gl),
    cape: capeM.cape, capeHem: capeM.capeHem,
    armUR: buildArmUpper(gl, -1, indigo, darkIndigo, gold, darkIndigo, MAT_FABRIC, false, 'knight'),
    armUL: buildArmUpper(gl,  1, indigo, darkIndigo, gold, darkIndigo, MAT_FABRIC, false, 'knight'),
    armFR: buildArmFore(gl, -1, darkIndigo, leather, gold, chainmail, MAT_WOOD, false),
    armFL: buildArmFore(gl,  1, darkIndigo, leather, gold, chainmail, MAT_WOOD, false),
    legUR: buildLegUpper(gl, -1, darkIndigo, leather, gold, chainmail, MAT_WOOD, false),
    legUL: buildLegUpper(gl,  1, darkIndigo, leather, gold, chainmail, MAT_WOOD, false),
    legL: buildLegLower(gl, leather, darkSteel, gold, MAT_WOOD, false)
  };

  // --- 3. ARCHER BODY (Forest Ranger Leather, Hood & Back Quiver) ---
  const moss = [0.14, 0.26, 0.14], darkMoss = [0.08, 0.15, 0.09], tanLeather = [0.34, 0.22, 0.13];
  const aTorso = createMeshBuilder();
  aTorso.addLathe(0, -0.02, 0, [
    [0.150, 0.0], [0.134, 0.09], [0.154, 0.20], [0.200, 0.35], [0.226, 0.47], [0.165, 0.60], [0.112, 0.68]
  ], 14, moss, MAT_FABRIC, 1.02, 0.68);
  aTorso.addRotZBox(0, 0.30, 0.0, 0.06, 0.48, 0.29, -0.62, tanLeather, MAT_WOOD);
  aTorso.addLathe(0, 0.04, 0, [[0.162, 0], [0.162, 0.056]], 12, tanLeather, MAT_WOOD, 1.04, 0.74);
  aTorso.addBox(0, 0.068, 0.130, 0.054, 0.048, 0.020, gold, MAT_METAL);
  // Strapped Back Quiver filled with feathered arrows
  aTorso.addCylinder(-0.11, 0.14, -0.175, 0.052, 0.060, 0.44, 8, tanLeather, MAT_WOOD);
  for (let q = 0; q < 3; q++) {
    aTorso.addBox(-0.11 + (q - 1) * 0.022, 0.62, -0.175 + (q % 2) * 0.015, 0.014, 0.10, 0.026, [0.85, 0.78, 0.62], MAT_FABRIC);
  }
  buildClosedPelvisAndMantle(aTorso, tanLeather, darkMoss, gold, moss, darkMoss, chainmail, MAT_WOOD, false);
  const aHead = createMeshBuilder();
  aHead.addSphere(0, 0.17, 0.02, 0.10, 0.125, 0.10, 10, 6, [0.02, 0.015, 0.015], MAT_CREATURE);
  aHead.addOpenLathe(0, -0.02, -0.01, [
    [0.138, 0], [0.146, 0.16], [0.130, 0.30], [0.065, 0.39], [0.0, 0.44]
  ], 12, -PI * 1.15, PI * 1.30, darkMoss, MAT_FABRIC, 0.96, 1.14, 0.015);
  aHead.addTaperBox(0, 0.12, 0.102, 0.16, 0.08, 0.14, 0.06, 0.10, moss, MAT_FABRIC);
  aHead.addBox(-0.036, 0.185, 0.116, 0.024, 0.010, 0.014, [0.95, 0.85, 0.55], MAT_EMISSIVE);
  aHead.addBox( 0.036, 0.185, 0.116, 0.024, 0.010, 0.014, [0.95, 0.85, 0.55], MAT_EMISSIVE);
  const capeA = buildPleatedCapeMeshes(gl, moss, darkMoss, false);
  const archerBody = {
    torso: aTorso.build(gl), head: aHead.build(gl),
    cape: capeA.cape, capeHem: capeA.capeHem,
    armUR: buildArmUpper(gl, -1, moss, darkMoss, tanLeather, chainmail, MAT_WOOD, false, 'knight'),
    armUL: buildArmUpper(gl,  1, moss, darkMoss, tanLeather, chainmail, MAT_WOOD, false, 'knight'),
    armFR: buildArmFore(gl, -1, tanLeather, darkMoss, gold, chainmail, MAT_WOOD, false),
    armFL: buildArmFore(gl,  1, tanLeather, darkMoss, gold, chainmail, MAT_WOOD, false),
    legUR: buildLegUpper(gl, -1, tanLeather, darkMoss, gold, chainmail, MAT_WOOD, false),
    legUL: buildLegUpper(gl,  1, tanLeather, darkMoss, gold, chainmail, MAT_WOOD, false),
    legL: buildLegLower(gl, tanLeather, darkMoss, gold, MAT_WOOD, false)
  };

  // --- 4. ALL 15 WEAPONS, STAFFS, BOWS & STATUS MESHES ---
  const mkWep = (fn) => { const b = createMeshBuilder(); fn(b); return b.build(gl); };
  const weapons = {
    sword_1h:      mkWep((b) => b.addSword(1.14, 0.036, [0.78,0.82,0.88], gold, leather, null)),
    greatsword_2h: mkWep((b) => b.addSword(1.58, 0.054, [0.80,0.84,0.90], [0.46,0.48,0.55], leather, [0.92,0.42,0.14])),
    dual_swords:   mkWep((b) => b.addSword(0.94, 0.032, [0.82,0.86,0.92], gold, leather, [0.45,0.82,1.0])),
    mace_1h:       mkWep((b) => b.addMace(0.92, 0.92, steel, leather, gold, null)),
    giant_mace_2h: mkWep((b) => b.addMace(1.52, 1.48, darkSteel, leather, gold, [1.0,0.46,0.12])),
    staff_fire:      mkWep((b) => b.addStaff(1.62, [0.22,0.12,0.08], gold, [1.0,0.38,0.10])),
    staff_ice:       mkWep((b) => b.addStaff(1.62, [0.16,0.22,0.28], steel, [0.42,0.90,1.0])),
    staff_water:     mkWep((b) => b.addStaff(1.62, [0.12,0.20,0.24], [0.58,0.68,0.78], [0.26,0.66,1.0])),
    staff_lightning: mkWep((b) => b.addStaff(1.62, [0.18,0.14,0.24], gold, [0.86,0.72,1.0])),
    bow_common:    mkWep((b) => b.addBow(1.36, [0.38,0.24,0.13], gold, null)),
    bow_fast:      mkWep((b) => b.addBow(1.22, [0.46,0.30,0.17], steel, [1.0,0.85,0.42])),
    bow_great:     mkWep((b) => b.addBow(1.74, [0.26,0.17,0.12], gold, [1.0,0.48,0.14])),
    bow_magic:     mkWep((b) => b.addBow(1.40, [0.14,0.22,0.38], [0.68,0.78,0.92], [0.32,0.76,1.0])),
    bow_lightning: mkWep((b) => b.addBow(1.26, [0.24,0.18,0.32], gold, [0.84,0.72,1.0])),
    bow_vine:      mkWep((b) => b.addBow(1.46, [0.18,0.42,0.16], [0.46,0.74,0.26], [0.36,0.96,0.38]))
  };

  return {
    bodies: { warrior: warriorBody, mage: mageBody, archer: archerBody },
    weapons,
    shield: mkWep((b) => b.addHeaterShield(0.48, 0.64, navy, steel, gold)),
    dualOff: mkWep((b) => b.addSword(0.90, 0.030, [0.82,0.86,0.92], gold, leather, [0.45,0.82,1.0])),
    arrow: mkWep((b) => b.addArrow(0.76, [0.46,0.32,0.18], steel, [0.82,0.80,0.74], null)),
    vineCoil: mkWep((b) => b.addVineCoil(0.44, 1.48)),
    icePrison: mkWep((b) => b.addIcePrison(0.56, 1.40))
  };
}

const ENEMY_ARCHETYPES = [
  {
    id: 'knight', title: 'Cavaleiro Decaído', scale: [1.14, 1.18, 1.12],
    hp: 130, speed: 3.1, reach: 2.35, hasShield: true, weapon: 'greatsword',
    attacks: [
      { name: 'slash',      wind: 0.48, act: 0.20, rec: 0.50, dmg: 20, range: 2.50, arc: 1.9, lunge: 2.8, heavy: false, combo: 'cross' },
      { name: 'cross',      wind: 0.34, act: 0.20, rec: 0.50, dmg: 22, range: 2.55, arc: 2.0, lunge: 3.4, heavy: false },
      { name: 'shieldbash', wind: 0.42, act: 0.18, rec: 0.48, dmg: 16, range: 2.15, arc: 1.5, lunge: 4.5, heavy: false },
      { name: 'thrust',     wind: 0.56, act: 0.20, rec: 0.58, dmg: 24, range: 3.10, arc: 0.9, lunge: 5.8, heavy: false },
      { name: 'slam',       wind: 0.72, act: 0.22, rec: 0.74, dmg: 32, range: 2.75, arc: 1.4, lunge: 3.6, heavy: true, shockwave: true }
    ]
  },
  {
    id: 'executioner', title: 'Carrasco das Cinzas', scale: [1.26, 1.30, 1.24],
    hp: 165, speed: 2.65, reach: 2.65, hasShield: false, weapon: 'axe',
    attacks: [
      { name: 'cleave',   wind: 0.60, act: 0.24, rec: 0.58, dmg: 27, range: 2.85, arc: 2.4, lunge: 2.4, heavy: false, combo: 'uppercut' },
      { name: 'uppercut', wind: 0.46, act: 0.22, rec: 0.64, dmg: 29, range: 2.75, arc: 1.8, lunge: 3.2, heavy: false },
      { name: 'spin',     wind: 0.68, act: 0.34, rec: 0.78, dmg: 30, range: 2.95, arc: 3.15, lunge: 2.8, heavy: true },
      { name: 'charge',   wind: 0.62, act: 0.28, rec: 0.72, dmg: 32, range: 3.60, arc: 1.4, lunge: 7.4, heavy: true },
      { name: 'slam',     wind: 0.84, act: 0.24, rec: 0.86, dmg: 38, range: 2.90, arc: 1.6, lunge: 3.8, heavy: true, shockwave: true }
    ]
  },
  {
    id: 'halberdier', title: 'Lanceiro da Cripta', scale: [1.06, 1.22, 1.06],
    hp: 120, speed: 3.45, reach: 3.15, hasShield: false, weapon: 'halberd',
    attacks: [
      { name: 'thrust',       wind: 0.42, act: 0.20, rec: 0.46, dmg: 20, range: 3.45, arc: 0.85, lunge: 6.4, heavy: false, combo: 'sweep' },
      { name: 'sweep',        wind: 0.46, act: 0.24, rec: 0.58, dmg: 24, range: 3.20, arc: 2.5,  lunge: 2.2, heavy: false },
      { name: 'doublethrust', wind: 0.52, act: 0.32, rec: 0.60, dmg: 26, range: 3.60, arc: 1.0,  lunge: 6.8, heavy: false },
      { name: 'leap',         wind: 0.64, act: 0.28, rec: 0.74, dmg: 30, range: 3.90, arc: 1.6,  lunge: 7.8, heavy: true },
      { name: 'cleave',       wind: 0.58, act: 0.22, rec: 0.62, dmg: 25, range: 3.15, arc: 2.3,  lunge: 2.2, heavy: false }
    ]
  },
  {
    id: 'golem', title: 'Colosso de Obsidiana', scale: [1.56, 1.56, 1.50],
    hp: 210, speed: 2.25, reach: 3.05, hasShield: false, weapon: 'hammer',
    attacks: [
      { name: 'cleave', wind: 0.68, act: 0.24, rec: 0.72, dmg: 30, range: 3.00, arc: 2.1,  lunge: 2.2, heavy: false },
      { name: 'quake',  wind: 0.90, act: 0.28, rec: 0.96, dmg: 38, range: 3.70, arc: 3.15, lunge: 1.8, heavy: true, shockwave: true },
      { name: 'charge', wind: 0.76, act: 0.30, rec: 0.84, dmg: 34, range: 3.80, arc: 1.6,  lunge: 6.5, heavy: true },
      { name: 'delay',  wind: 1.05, act: 0.24, rec: 0.88, dmg: 42, range: 3.25, arc: 1.9,  lunge: 3.6, heavy: true, shockwave: true },
      { name: 'slam',   wind: 0.84, act: 0.26, rec: 0.90, dmg: 38, range: 3.35, arc: 2.4,  lunge: 2.8, heavy: true, shockwave: true }
    ]
  },
  {
    id: 'wraith', title: 'Espectro Lâmina-Dupla', scale: [0.86, 1.30, 0.86],
    hp: 110, speed: 3.95, reach: 2.30, hasShield: false, weapon: 'twinblades',
    attacks: [
      { name: 'slash',   wind: 0.34, act: 0.18, rec: 0.38, dmg: 16, range: 2.45, arc: 2.0,  lunge: 4.8, heavy: false, combo: 'offhand' },
      { name: 'offhand', wind: 0.28, act: 0.18, rec: 0.42, dmg: 18, range: 2.50, arc: 2.1,  lunge: 5.2, heavy: false, combo: 'cross' },
      { name: 'cross',   wind: 0.40, act: 0.22, rec: 0.54, dmg: 24, range: 2.65, arc: 2.2,  lunge: 5.8, heavy: false },
      { name: 'spin',    wind: 0.48, act: 0.30, rec: 0.62, dmg: 26, range: 2.80, arc: 3.15, lunge: 5.4, heavy: true },
      { name: 'leap',    wind: 0.52, act: 0.26, rec: 0.60, dmg: 27, range: 3.55, arc: 1.7,  lunge: 8.2, heavy: true }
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
  [0.22, 0.23, 0.28],
  [0.36, 0.27, 0.19],
  [0.28, 0.17, 0.18],
  [0.21, 0.28, 0.32],
  [0.18, 0.17, 0.25]
];
const ENEMY_GLOWS = [
  [0.92, 0.28, 0.06],
  [0.90, 0.14, 0.12],
  [0.22, 0.72, 0.92],
  [0.28, 0.84, 0.42],
  [0.70, 0.26, 0.94]
];
const ENEMY_CLOTHS = [
  [0.14, 0.11, 0.14],
  [0.28, 0.07, 0.08],
  [0.09, 0.18, 0.24],
  [0.20, 0.14, 0.09],
  [0.18, 0.09, 0.24]
];

function createProceduralEnemy(gl, roomIndex, runSeed, room) {
  const seed = ((runSeed ^ Math.imul(roomIndex + 17, 1597334677)) >>> 0) || 7;
  const rng = createRng(seed);
  const arch = ENEMY_ARCHETYPES[(roomIndex + Math.floor(rng.next() * ENEMY_ARCHETYPES.length)) % ENEMY_ARCHETYPES.length];
  const isBoss = (roomIndex + 1) % 5 === 0;
  const isGolem = arch.id === 'golem';
  const isWraith = arch.id === 'wraith';
  const bName = room.biome.name;

  let archTitle = arch.title;
  let metalCol = isWraith ? [0.19, 0.20, 0.26] : rng.pick(ENEMY_METALS);
  let glowCol = rng.pick(ENEMY_GLOWS);
  let clothCol = isWraith ? [0.12, 0.08, 0.14] : rng.pick(ENEMY_CLOTHS);
  if (isGolem) {
    if (bName.indexOf('Bronze') >= 0) {
      archTitle = 'Colosso de Bronze';
      metalCol = [0.24, 0.17, 0.10];
      glowCol = [0.96, 0.56, 0.12];
      clothCol = [0.26, 0.08, 0.06];
    } else if (bName.indexOf('Afogada') >= 0) {
      archTitle = 'Colosso Abissal';
      metalCol = [0.13, 0.18, 0.22];
      glowCol = [0.24, 0.80, 0.92];
      clothCol = [0.08, 0.16, 0.22];
    } else {
      archTitle = 'Colosso de Obsidiana';
      metalCol = [0.11, 0.11, 0.15];
      glowCol = [0.82, 0.24, 0.05];
      clothCol = [0.16, 0.10, 0.12];
    }
  }
  const darkMetal = [metalCol[0] * 0.52, metalCol[1] * 0.52, metalCol[2] * 0.58];
  const accentCol = isGolem
    ? [0.82, 0.62, 0.25]
    : [metalCol[0] * 1.55, metalCol[1] * 1.48, metalCol[2] * 1.40];
  const darkCloth = [clothCol[0] * 0.62, clothCol[1] * 0.62, clothCol[2] * 0.68];
  const mailCol = [0.09, 0.09, 0.12];
  const helmStyle = isGolem ? 0 : (isWraith ? 1 : rng.int(0, 2));

  const scaleMul = isBoss ? 1.18 : rng.range(0.98, 1.06);
  const sx = arch.scale[0] * scaleMul;
  const sy = arch.scale[1] * scaleMul;
  const sz = arch.scale[2] * scaleMul;
  const bodyMat = isGolem ? MAT_CREATURE : MAT_METAL;
  const style = isWraith ? 'wraith' : (isGolem ? 'golem' : 'knight');

  // Distinct Archetype Torso Silhouette: gaunt skeletal Wraith vs massive bastion Golem vs Knight!
  const bTorso = createMeshBuilder();
  if (isWraith) {
    bTorso.addLathe(0, -0.02, 0, [
      [0.135, 0.00], [0.120, 0.12], [0.155, 0.26], [0.215, 0.46],
      [0.175, 0.58], [0.112, 0.66], [0.096, 0.70]
    ], 12, metalCol, MAT_METAL, 1.02, 0.66);
    for (let ry = 0.22; ry <= 0.44; ry += 0.08) {
      bTorso.addLathe(0, ry, 0, [[0.195, 0], [0.198, 0.022]], 10, accentCol, MAT_METAL, 1.02, 0.68);
    }
    bTorso.addTaperBox(0, 0.05, 0.115, 0.12, 0.024, 0.08, 0.024, 0.34, clothCol, MAT_FABRIC);
  } else if (isGolem) {
    bTorso.addLathe(0, -0.02, 0, [
      [0.215, 0.00], [0.205, 0.10], [0.245, 0.24], [0.335, 0.45],
      [0.310, 0.56], [0.215, 0.63], [0.142, 0.69]
    ], 14, metalCol, bodyMat, 1.08, 0.78);
    bTorso.addTaperBox(-0.12, 0.25, 0.225, 0.15, 0.07, 0.17, 0.08, 0.28, accentCol, MAT_METAL);
    bTorso.addTaperBox( 0.12, 0.25, 0.225, 0.15, 0.07, 0.17, 0.08, 0.28, accentCol, MAT_METAL);
    bTorso.addBox(0, 0.38, 0.238, 0.024, 0.22, 0.026, glowCol, MAT_EMISSIVE);
  } else {
    bTorso.addLathe(0, -0.02, 0, [
      [0.178, 0.00], [0.162, 0.09], [0.184, 0.19], [0.238, 0.33], [0.282, 0.47],
      [0.260, 0.55], [0.192, 0.61], [0.134, 0.65], [0.114, 0.70]
    ], 16, metalCol, bodyMat, 1.04, 0.70);
    bTorso.addTaperBox(0, 0.22, 0.184, 0.044, 0.040, 0.016, 0.020, 0.28, accentCol, MAT_METAL);
  }
  bTorso.addLathe(0, 0.58, 0, [[0.145, 0.0], [0.126, 0.09]], 12, darkMetal, MAT_METAL, 0.96, 0.88);
  bTorso.addLathe(0, 0.04, 0, [[0.186, 0], [0.186, 0.060]], 14, darkMetal, MAT_METAL, 1.04, 0.75);
  buildClosedPelvisAndMantle(bTorso, metalCol, darkMetal, accentCol, clothCol, darkCloth, mailCol, bodyMat, isWraith);

  // Distinct Enemy Helms: Spectral Hood + Glowing Eyes (Wraith) vs Cathedral Greathelm (Knight/Golem)
  const bHead = createMeshBuilder();
  if (isWraith) {
    // Hollow dark spectral hood + two piercing glowing eyes + forged crown integrated onto brow!
    bHead.addSphere(0, 0.18, 0.02, 0.105, 0.135, 0.11, 10, 6, [0.006, 0.006, 0.010], MAT_CREATURE);
    bHead.addOpenLathe(0, 0.0, -0.01, [
      [0.138, 0.0], [0.148, 0.16], [0.132, 0.31], [0.065, 0.40], [0.0, 0.45]
    ], 12, -PI * 1.18, PI * 1.36, darkCloth, MAT_FABRIC, 0.96, 1.15, 0.015);
    // Twin piercing spectral eyes + sculpted iron brow & nasal mask framing shadow void
    bHead.addBox(-0.042, 0.192, 0.118, 0.032, 0.012, 0.014, glowCol, MAT_EMISSIVE);
    bHead.addBox( 0.042, 0.192, 0.118, 0.032, 0.012, 0.014, glowCol, MAT_EMISSIVE);
    bHead.addTaperBox(0, 0.218, 0.122, 0.140, 0.024, 0.112, 0.018, 0.034, darkMetal, MAT_METAL);
    bHead.addTaperBox(0, 0.118, 0.120, 0.024, 0.018, 0.014, 0.016, 0.088, darkMetal, MAT_METAL);
    // Iron crown seamlessly encircling hood brow
    bHead.addLathe(0, 0.275, 0, [[0.136, 0], [0.150, 0.052]], 12, accentCol, MAT_METAL);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      bHead.addTaperBox(Math.cos(a) * 0.136, 0.325, Math.sin(a) * 0.136, 0.056, 0.038, 0.012, 0.012, isBoss ? 0.24 : 0.18, accentCol, MAT_METAL);
    }
  } else {
    bHead.addSphere(0, 0.18, 0.02, 0.10, 0.13, 0.10, 10, 6, [0.008, 0.008, 0.012], MAT_METAL);
    bHead.addLathe(0, 0.01, 0, [
      [0.108, 0], [0.144, 0.08], [0.152, 0.20], [0.134, 0.33], [0.085, 0.38], [0.0, 0.40]
    ], 14, metalCol, bodyMat, 0.96, 1.08);
    bHead.addOpenLathe(0, -0.03, -0.035, [
      [0.168, 0], [0.150, 0.06], [0.136, 0.11]
    ], 10, -PI * 0.94, PI * 0.88, darkMetal, bodyMat, 0.96, 1.12, 0.014);
    bHead.addTaperBox(0, 0.225, 0.118, 0.21, 0.115, 0.16, 0.085, 0.056, accentCol, MAT_METAL);
    bHead.addTaperBox(0, 0.035, 0.116, 0.14, 0.098, 0.185, 0.118, 0.138, metalCol, bodyMat);
    bHead.addBox(0, 0.125, 0.170, 0.028, 0.145, 0.040, accentCol, MAT_METAL);
    bHead.addBox(0, 0.194, 0.130, 0.172, 0.028, 0.042, [0.006, 0.006, 0.010], MAT_METAL);
    bHead.addBox(0, 0.194, 0.140, 0.118, 0.010, 0.014, glowCol, MAT_EMISSIVE);
    if (isGolem || isBoss) {
      for (const bx of [-0.048, 0.0, 0.048]) {
        bHead.addBox(bx, 0.165, 0.168, 0.014, 0.11, 0.018, accentCol, MAT_METAL);
      }
    }
    if (helmStyle === 0 || isBoss || isGolem) {
      for (const s of [-1, 1]) {
        bHead.addRotZBox(s * 0.14, 0.27, 0.0, 0.082, 0.14, 0.082, -s * 0.95, accentCol, MAT_METAL);
        bHead.addRotZBox(s * 0.24, 0.36, 0.01, 0.056, 0.17, 0.056, -s * 0.45, accentCol, MAT_METAL);
        bHead.addRotZBox(s * 0.28, 0.50, 0.02, 0.028, 0.16, 0.028, -s * 0.08, accentCol, MAT_METAL);
      }
    } else if (helmStyle === 2) {
      bHead.addBox(0, 0.37, -0.02, 0.040, 0.095, 0.26, accentCol, MAT_METAL);
    }
  }

  const capeMeshes = buildPleatedCapeMeshes(gl, clothCol, darkCloth, isWraith);

  const bWep = createMeshBuilder();
  const gripCol = [0.18, 0.12, 0.09];
  if (arch.weapon === 'greatsword') {
    bWep.addSword(1.52, 0.052, [0.74, 0.78, 0.84], accentCol, gripCol, glowCol);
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
    // Monumental 6-Flanged War Mace with bright contrasting forged flanges
    bWep.addCylinder(0, -0.42, 0, 0.036, 0.042, 1.50, 10, gripCol, MAT_WOOD);
    bWep.addLathe(0, -0.46, 0, [[0,0],[0.058,0.032],[0.036,0.070]], 8, accentCol, MAT_METAL);
    bWep.addLathe(0, 0.92, 0, [
      [0.052, 0.0], [0.090, 0.10], [0.098, 0.26], [0.072, 0.40], [0.040, 0.48]
    ], 8, darkMetal, bodyMat);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      bWep.addTaperBox(ca * 0.155, 0.96, sa * 0.155, 0.105, 0.034, 0.038, 0.018, 0.36, accentCol, MAT_METAL);
      bWep.addTaperBox(ca * 0.155, 0.90, sa * 0.155, 0.034, 0.105, 0.022, 0.042, 0.07, accentCol, MAT_METAL);
    }
    bWep.addTaperBox(0, 1.38, 0, 0.102, 0.102, 0.010, 0.010, 0.28, accentCol, MAT_METAL);
    bWep.addLathe(0, 1.08, 0, [[0.100, 0], [0.108, 0.044], [0.100, 0.086]], 8, glowCol, MAT_EMISSIVE);
  } else {
    bWep.addSword(1.12, 0.038, [0.78, 0.82, 0.90], accentCol, gripCol, glowCol);
  }

  let offhandMesh = null;
  if (arch.hasShield) {
    const bSh = createMeshBuilder();
    bSh.addHeaterShield(0.56, 0.74, darkMetal, accentCol, glowCol);
    offhandMesh = bSh.build(gl);
  } else if (arch.weapon === 'twinblades') {
    const bW2 = createMeshBuilder();
    bW2.addSword(1.08, 0.038, [0.80, 0.84, 0.92], accentCol, gripCol, glowCol);
    offhandMesh = bW2.build(gl);
  }

  const heavy = isGolem || arch.id === 'executioner';
  const armW = isWraith ? 0.205 : (isGolem ? 0.305 : 0.268);
  const meshes = {
    torso: bTorso.build(gl), head: bHead.build(gl),
    cape: capeMeshes.cape, capeHem: capeMeshes.capeHem,
    armUR: buildArmUpper(gl, -1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy, style),
    armUL: buildArmUpper(gl,  1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy, style),
    armFR: buildArmFore(gl, -1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy),
    armFL: buildArmFore(gl,  1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy),
    legUR: buildLegUpper(gl, -1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy),
    legUL: buildLegUpper(gl,  1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy),
    legL: buildLegLower(gl, metalCol, darkMetal, accentCol, bodyMat, heavy),
    weapon: bWep.build(gl), offhand: offhandMesh, armW
  };

  const depthScale = 1 + roomIndex * 0.16;
  const maxHp = Math.round(arch.hp * depthScale * (isBoss ? 1.55 : 1.0));
  const fullName = `${rng.pick(ENEMY_NAMES)}, ${isBoss ? 'Guardião ' : ''}${archTitle} ${rng.pick(ENEMY_EPITHETS)}`;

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
    walkPhase: 0, hitFlash: 0, deadTimer: 0, jumpY: 0, lastAtk: '', attackCount: 0,
    freezeTimer: 0, frostStacks: 0, slowTimer: 0, shockTimer: 0, vineTimer: 0, vineStacks: 0,
    pose: new Float32Array(21), poseInit: false, snapPose: false, meshes,
    wepTipWorld: new Float32Array(3), wepBaseWorld: new Float32Array(3),
    dispose() {
      disposeMesh(gl, meshes.torso); disposeMesh(gl, meshes.head);
      disposeMesh(gl, meshes.cape); disposeMesh(gl, meshes.capeHem);
      disposeMesh(gl, meshes.armUR); disposeMesh(gl, meshes.armUL);
      disposeMesh(gl, meshes.armFR); disposeMesh(gl, meshes.armFL);
      disposeMesh(gl, meshes.legUR); disposeMesh(gl, meshes.legUL);
      disposeMesh(gl, meshes.legL);
      disposeMesh(gl, meshes.weapon);
      if (meshes.offhand) disposeMesh(gl, meshes.offhand);
    }
  };
}

function drawCharacter(renderer, ent, isPlayer, time, dt, heroMeshes) {
  const m = isPlayer ? ent.bodyMeshes : ent.meshes;
  const flash = ent.hitFlash || 0;
  const speed = Math.hypot(ent.vx || 0, ent.vz || 0);
  const wp = ent.walkPhase || 0;
  const moveAmp = clamp(speed / 4.2, 0, 1);
  const w = isPlayer ? ent.weapon : null;
  const grip = w ? w.grip : '';
  const frozen = !isPlayer && ent.freezeTimer > 0;
  const vined = !isPlayer && ent.vineTimer > 0;

  let hipY = 1.00;
  let bodyPitch = 0.06 + moveAmp * 0.10;
  let bodyYawOff = isPlayer ? 0.16 : 0.10;
  let bodyRoll = moveAmp > 0.08 ? Math.sin(wp) * 0.045 * moveAmp : 0;
  let headPitch = 0;
  let rArmPitch = -0.14, rArmRoll = -0.56, rForePitch = -0.24, wepPitch = 1.62, wepRoll = -0.42;
  let lArmPitch = -0.32, lArmRoll = 0.22, lForePitch = -0.44;
  let offWepPitch = 1.38, offWepRoll = 0.20;
  let lLegPitch = (moveAmp > 0.08 ? Math.sin(wp) * 0.56 * moveAmp : -0.18);
  let rLegPitch = (moveAmp > 0.08 ? -Math.sin(wp) * 0.56 * moveAmp : 0.14);
  let lKnee = (moveAmp > 0.08 ? Math.max(0.08, -Math.cos(wp) * 0.62 + 0.16) * moveAmp : 0.22);
  let rKnee = (moveAmp > 0.08 ? Math.max(0.08,  Math.cos(wp) * 0.62 + 0.16) * moveAmp : 0.16);
  let lLegRoll = 0.085, rLegRoll = -0.085;
  let bob = (moveAmp > 0.08 ? -Math.abs(Math.cos(wp)) * 0.036 * moveAmp : 0) + Math.sin(time * 2.3) * 0.012;
  let bowDrawing = false;

  if (isPlayer) {
    if (moveAmp > 0.08) bodyYawOff += Math.sin(wp) * 0.11 * moveAmp;
    if (ent.state === 'dead') {
      const k = clamp(ent.stateTimer / 0.7, 0, 1);
      hipY = lerp(1.00, 0.22, k); bodyPitch = lerp(0, -1.48, k);
      rArmPitch = -0.5; lArmPitch = -0.5;
    } else if (ent.state === 'roll') {
      const t = clamp(1 - ent.stateTimer / ent.rollDur, 0, 1);
      hipY = 0.56 + Math.sin(t * PI) * 0.22; bodyPitch = t * TAU;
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
      hipY = 0.88;
      lLegPitch = -0.60; lKnee = 0.70; lLegRoll = 0.14;
      rLegPitch =  0.48; rKnee = 0.24; rLegRoll = -0.12;
      if (grip === 'staff') {
        if (t < 0.32) {
          const k = smoothstep(0, 0.32, t);
          bodyYawOff = lerp(0.16, -0.42, k); bodyPitch = lerp(0.06, -0.14, k);
          rArmPitch = lerp(-0.52, -1.75, k); rArmRoll = -0.35; rForePitch = lerp(-0.4, -0.8, k); wepPitch = 0.82;
          lArmPitch = lerp(-0.32, -1.10, k); lArmRoll = 0.40;
        } else if (t < 0.65) {
          const k = smoothstep(0.32, 0.65, t);
          bodyYawOff = lerp(-0.42, 0.28, k); bodyPitch = 0.20;
          rArmPitch = lerp(-1.75, -1.25, k); rArmRoll = -0.18; rForePitch = -0.15; wepPitch = lerp(0.82, 1.38, k);
          lArmPitch = -1.20; lArmRoll = 0.15;
        } else {
          const k = (t - 0.65) / 0.35;
          bodyYawOff = lerp(0.28, 0.16, k); bodyPitch = lerp(0.20, 0.06, k);
          rArmPitch = lerp(-1.25, -0.52, k); wepPitch = lerp(1.38, 0.48, k);
        }
      } else if (grip === 'bow') {
        bowDrawing = t < 0.44;
        lArmPitch = -1.28; lArmRoll = 0.24; lForePitch = -0.14;
        if (t < 0.42) {
          const k = smoothstep(0, 0.42, t);
          bodyYawOff = lerp(0.28, 0.66, k); headPitch = -0.06;
          rArmPitch = lerp(-0.48, -1.24, k); rArmRoll = lerp(-0.24, 0.44, k); rForePitch = lerp(-0.42, -1.32, k);
        } else {
          const k = smoothstep(0.42, 1.0, t);
          bodyYawOff = lerp(0.66, 0.22, k);
          rArmPitch = lerp(-1.24, -0.68, k); rArmRoll = lerp(0.44, -0.26, k); rForePitch = lerp(-1.32, -0.50, k);
        }
      } else if (grip === 'dual') {
        if (combo === 0) {
          const k = smoothstep(0.18, 0.72, t);
          bodyYawOff = lerp(-0.75, 0.72, k); bodyPitch = 0.32;
          rArmPitch = -1.42; rArmRoll = lerp(-1.25, 0.25, k); rForePitch = -0.12; wepPitch = 2.86; wepRoll = 1.35;
          lArmPitch = -0.55; lArmRoll = 0.45; offWepPitch = 1.42;
        } else if (combo === 1) {
          const k = smoothstep(0.18, 0.72, t);
          bodyYawOff = lerp(0.75, -0.72, k); bodyPitch = 0.32;
          lArmPitch = -1.42; lArmRoll = lerp(1.25, -0.25, k); lForePitch = -0.12; offWepPitch = 2.86; offWepRoll = -1.35;
          rArmPitch = -0.55; rArmRoll = -0.45; wepPitch = 1.42;
        } else {
          const k = smoothstep(0.22, 0.76, t);
          bodyPitch = lerp(-0.14, 0.40, k); bodyYawOff = lerp(0.42, -0.22, k);
          rArmPitch = -1.44; rArmRoll = lerp(0.45, -1.15, k); wepPitch = 2.86; wepRoll = -1.30;
          lArmPitch = -1.44; lArmRoll = lerp(-0.45, 1.15, k); offWepPitch = 2.86; offWepRoll = 1.30;
        }
      } else if (grip === '2h') {
        lArmPitch = -0.82; lArmRoll = -0.48; lForePitch = -0.58;
        if (combo === 2 || ent.atkHeavy) {
          if (t < 0.42) {
            const k = smoothstep(0, 0.42, t);
            bodyPitch = lerp(0.08, -0.34, k); bodyYawOff = lerp(0.16, -0.35, k);
            rArmPitch = lerp(-0.44, -2.55, k); rArmRoll = -0.20; lArmPitch = lerp(-0.82, -2.15, k); lArmRoll = -0.32; wepPitch = lerp(1.42, 0.65, k);
          } else if (t < 0.72) {
            const k = smoothstep(0.42, 0.72, t);
            bodyPitch = lerp(-0.34, 0.46, k); bodyYawOff = lerp(-0.35, 0.25, k);
            rArmPitch = lerp(-2.55, -0.52, k); lArmPitch = lerp(-2.15, -0.68, k); wepPitch = lerp(0.65, 2.05, k);
          } else {
            const k = (t - 0.72) / 0.28;
            bodyPitch = lerp(0.46, 0.10, k); rArmPitch = lerp(-0.52, -0.44, k); wepPitch = lerp(2.05, 1.42, k);
          }
        } else {
          const k = smoothstep(0.28, 0.70, t);
          const d = combo === 1 ? -1 : 1;
          bodyYawOff = lerp(-0.88 * d, 0.72 * d, k); bodyPitch = 0.30;
          rArmPitch = -1.36; rArmRoll = lerp(-1.20 * d, 0.26 * d, k); wepPitch = 2.86; wepRoll = 1.36 * d;
          lArmPitch = -1.24; lArmRoll = lerp(-0.95 * d, 0.05 * d, k);
        }
      } else {
        lArmPitch = 0.16; lArmRoll = 0.56; lForePitch = -0.36;
        if (combo === 0) {
          if (t < 0.28) {
            const k = smoothstep(0, 0.28, t);
            bodyYawOff = lerp(0.16, -0.84, k); bodyPitch = lerp(0.08, -0.06, k);
            rArmPitch = lerp(-0.14, -1.38, k); rArmRoll = lerp(-0.56, -1.26, k); wepPitch = lerp(1.62, 2.86, k); wepRoll = lerp(-0.42, 1.38, k);
          } else if (t < 0.64) {
            const k = smoothstep(0.28, 0.64, t);
            bodyYawOff = lerp(-0.84, 0.58, k); bodyPitch = 0.34; bodyRoll = -0.20; headPitch = -0.14;
            rArmPitch = -1.46; rArmRoll = lerp(-1.26, 0.18, k); rForePitch = -0.10; wepPitch = 2.90; wepRoll = 1.38;
          } else {
            const k = (t - 0.64) / 0.36;
            bodyYawOff = lerp(0.58, 0.16, k); bodyPitch = lerp(0.34, 0.08, k); bodyRoll = lerp(-0.20, 0, k);
            rArmPitch = lerp(-1.46, -0.14, k); rArmRoll = lerp(0.18, -0.56, k); rForePitch = lerp(-0.10, -0.24, k); wepPitch = lerp(2.90, 1.62, k); wepRoll = lerp(1.38, -0.42, k);
          }
        } else if (combo === 1) {
          if (t < 0.26) {
            const k = smoothstep(0, 0.26, t);
            bodyYawOff = lerp(0.25, 0.66, k); rArmPitch = -1.40; rArmRoll = lerp(0.10, 0.48, k); wepPitch = 2.88; wepRoll = -1.38;
          } else if (t < 0.64) {
            const k = smoothstep(0.26, 0.64, t);
            bodyYawOff = lerp(0.66, -0.80, k); bodyPitch = 0.34; bodyRoll = 0.20; headPitch = -0.14;
            rArmPitch = -1.44; rArmRoll = lerp(0.48, -1.22, k); rForePitch = -0.10; wepPitch = 2.90; wepRoll = -1.38;
          } else {
            const k = (t - 0.64) / 0.36;
            bodyYawOff = lerp(-0.80, 0.16, k); bodyPitch = lerp(0.34, 0.08, k); bodyRoll = lerp(0.20, 0, k);
            rArmPitch = lerp(-1.44, -0.14, k); rArmRoll = lerp(-1.22, -0.56, k); rForePitch = lerp(-0.10, -0.24, k); wepPitch = lerp(2.90, 1.62, k); wepRoll = lerp(-1.38, -0.42, k);
          }
        } else {
          if (t < 0.34) {
            const k = smoothstep(0, 0.34, t);
            bodyPitch = lerp(0.08, -0.16, k); bodyYawOff = lerp(0.16, -0.94, k); bodyRoll = lerp(0, 0.14, k);
            rArmPitch = lerp(-0.14, -1.46, k); rArmRoll = lerp(-0.56, -1.34, k); rForePitch = lerp(-0.24, -0.12, k); wepPitch = lerp(1.62, 2.88, k); wepRoll = lerp(-0.42, 1.38, k);
          } else if (t < 0.68) {
            const k = smoothstep(0.34, 0.68, t);
            bodyPitch = lerp(-0.16, 0.38, k); bodyYawOff = lerp(-0.94, 0.56, k); bodyRoll = lerp(0.14, -0.24, k); headPitch = -0.18;
            rArmPitch = -1.48; rArmRoll = lerp(-1.34, 0.16, k); rForePitch = -0.08; wepPitch = 2.92; wepRoll = 1.38;
          } else {
            const k = (t - 0.68) / 0.32;
            bodyPitch = lerp(0.38, 0.08, k); bodyYawOff = lerp(0.56, 0.16, k); bodyRoll = lerp(-0.24, 0, k);
            rArmPitch = lerp(-1.48, -0.14, k); rArmRoll = lerp(0.16, -0.56, k); rForePitch = lerp(-0.08, -0.24, k); wepPitch = lerp(2.92, 1.62, k); wepRoll = lerp(1.38, -0.42, k);
          }
        }
      }
    } else if (ent.state === 'stagger') {
      bodyPitch = -0.35; rArmPitch = -0.1; lArmPitch = -0.1; lArmRoll = 0.62;
    } else if (ent.blocking) {
      hipY = 0.88; bodyYawOff = 0.38; bodyPitch = 0.24;
      lLegPitch = -0.52; lKnee = 0.64; rLegPitch = 0.46; rKnee = 0.30;
      lArmPitch = -0.96; lArmRoll = -0.10; lForePitch = -0.72;
      rArmPitch = -0.18; rArmRoll = -0.54; rForePitch = -0.28; wepPitch = 1.56; wepRoll = -0.40;
    } else if (grip === '2h') {
      rArmPitch = -0.44 - Math.sin(wp) * 0.14 * moveAmp; rArmRoll = -0.20; rForePitch = -0.56; wepPitch = 1.42; wepRoll = 0.28;
      lArmPitch = -0.68 + Math.sin(wp) * 0.10 * moveAmp; lArmRoll = -0.48; lForePitch = -0.62;
    } else if (grip === 'dual') {
      rArmPitch = -0.38 - Math.sin(wp) * 0.24 * moveAmp; rArmRoll = -0.44; rForePitch = -0.38; wepPitch = 1.48; wepRoll = -0.28;
      lArmPitch = -0.38 + Math.sin(wp) * 0.24 * moveAmp; lArmRoll =  0.44; lForePitch = -0.38; offWepPitch = 1.48; offWepRoll = 0.28;
    } else if (grip === 'staff') {
      rArmPitch = -0.58 - Math.sin(wp) * 0.14 * moveAmp; rArmRoll = -0.36; rForePitch = -0.50; wepPitch = 0.36; wepRoll = -0.22;
      lArmPitch = -0.36 + Math.sin(wp) * 0.18 * moveAmp; lArmRoll = 0.28; lForePitch = -0.44;
    } else if (grip === 'bow') {
      lArmPitch = -0.72 + Math.sin(wp) * 0.14 * moveAmp; lArmRoll = 0.34; lForePitch = -0.32;
      rArmPitch = -0.28 - Math.sin(wp) * 0.20 * moveAmp; rArmRoll = -0.28; rForePitch = -0.42;
    } else {
      rArmPitch = -0.16 - Math.sin(wp) * 0.20 * moveAmp; rArmRoll = -0.70; rForePitch = -0.20; wepPitch = 1.38; wepRoll = -0.64;
      lArmPitch = -0.32 + Math.sin(wp) * 0.18 * moveAmp;
    }
  } else {
    const isTwin = ent.archetype.weapon === 'twinblades';
    const isHalb = ent.archetype.weapon === 'halberd';
    const isHam = ent.archetype.weapon === 'hammer';
    if (isHam) { lLegRoll = 0.11; rLegRoll = -0.11; }
    if (ent.state === 'dead') {
      const k = clamp(ent.deadTimer / 0.85, 0, 1);
      hipY = lerp(1.00, 0.18, k); bodyPitch = lerp(0, 1.50, k);
      rArmPitch = -0.4; lArmPitch = -0.4;
    } else if (ent.state === 'stagger') {
      hipY = 0.78; bodyPitch = 0.38; headPitch = 0.35;
      rArmPitch = 0.22; rArmRoll = -0.55; lArmPitch = 0.15; lArmRoll = 0.55;
      lLegPitch = -0.55; lKnee = 1.05; bob = 0;
    } else if (ent.state === 'backstep') {
      const t = clamp(1 - ent.stateTimer / 0.36, 0, 1);
      hipY = 0.88 + Math.sin(t * PI) * 0.08;
      bodyPitch = -0.22 * Math.sin(t * PI);
      lLegPitch = -0.45; lKnee = 0.55; rLegPitch = 0.40;
      rArmPitch = -0.42; rArmRoll = -0.36; wepPitch = 1.38;
      lArmPitch = ent.archetype.hasShield ? -0.96 : -0.52; lArmRoll = ent.archetype.hasShield ? -0.34 : 0.34;
    } else if (ent.state === 'windup' && ent.atk) {
      const t = clamp(1 - ent.stateTimer / ent.atk.wind, 0, 1);
      const n = ent.atk.name;
      hipY = 0.92; lLegPitch = -0.36; lKnee = 0.44; rLegPitch = 0.32;
      if (n === 'slam' || n === 'quake' || n === 'delay') {
        const k = n === 'delay' ? Math.pow(t, 0.45) : smoothstep(0, 1, t);
        bodyPitch = lerp(0.06, -0.36, k);
        rArmPitch = lerp(-0.3, -2.72, k); lArmPitch = lerp(-0.3, -2.25, k); wepPitch = lerp(1.2, 0.55, k);
      } else if (n === 'leap') {
        const k = smoothstep(0, 1, t);
        hipY = lerp(0.92, 0.74, k); bodyPitch = lerp(0.06, 0.34, k);
        rArmPitch = lerp(-0.3, -2.55, k); lArmPitch = lerp(-0.3, -1.95, k); wepPitch = lerp(1.2, 0.62, k);
        lLegPitch = -0.68; lKnee = 0.92; rLegPitch = 0.46;
      } else if (n === 'thrust' || n === 'doublethrust' || n === 'charge') {
        const k = smoothstep(0, 1, t);
        bodyYawOff = lerp(0, -0.68, k); bodyPitch = lerp(0.06, 0.22, k);
        rArmPitch = lerp(-0.3, -0.92, k); rArmRoll = -0.42; wepPitch = 1.72;
        if (n === 'charge') { lArmPitch = -0.82; lArmRoll = 0.36; }
      } else if (n === 'shieldbash') {
        const k = smoothstep(0, 1, t);
        bodyYawOff = lerp(0, 0.56, k); bodyPitch = 0.22;
        lArmPitch = lerp(-0.6, -1.18, k); lArmRoll = lerp(0.1, 0.32, k); lForePitch = -0.65;
        rArmPitch = -0.12; rArmRoll = -0.48;
      } else if (n === 'cross' || n === 'uppercut') {
        const k = smoothstep(0, 1, t);
        bodyYawOff = lerp(0, 0.88, k); bodyPitch = 0.14;
        rArmPitch = lerp(-0.3, -1.05, k); rArmRoll = lerp(-0.2, 0.62, k); wepPitch = 2.55; wepRoll = -1.25;
        offWepPitch = 2.55; offWepRoll = 1.25;
        lArmPitch = -1.05; lArmRoll = -0.55;
      } else if (n === 'offhand') {
        const k = smoothstep(0, 1, t);
        bodyYawOff = lerp(0, 0.92, k);
        lArmPitch = lerp(-0.4, -1.35, k); lArmRoll = lerp(0.2, 1.08, k); offWepPitch = 2.65; offWepRoll = -1.30;
      } else if (n === 'spin') {
        bodyYawOff = lerp(0, -1.25, t);
        rArmPitch = -1.32; rArmRoll = -1.18; wepPitch = 2.75; wepRoll = 1.32;
        lArmPitch = -1.10; lArmRoll = 0.95; offWepPitch = 2.65; offWepRoll = -1.32;
      } else {
        const k = smoothstep(0, 1, t);
        bodyYawOff = lerp(0, -1.05, k);
        rArmPitch = lerp(-0.3, -1.38, k); rArmRoll = lerp(-0.25, -1.18, k); wepPitch = 2.68; wepRoll = 1.25;
      }
    } else if (ent.state === 'active' && ent.atk) {
      const t = clamp(1 - ent.stateTimer / ent.atk.act, 0, 1);
      const n = ent.atk.name;
      hipY = 0.90; lLegPitch = -0.50; lKnee = 0.58; rLegPitch = 0.44;
      if (n === 'slam' || n === 'quake' || n === 'delay' || n === 'leap') {
        const k = smoothstep(0.0, 0.85, t);
        bodyPitch = lerp(-0.36, 0.52, k);
        rArmPitch = lerp(-2.72, -0.32, k); lArmPitch = lerp(-2.25, -0.38, k); wepPitch = lerp(0.55, 2.05, k);
      } else if (n === 'doublethrust') {
        const jab = Math.sin(t * TAU) * 0.5 + 0.5;
        bodyYawOff = lerp(-0.55, 0.42, t); bodyPitch = 0.34;
        rArmPitch = lerp(-0.78, -1.55, jab); rArmRoll = 0.12; wepPitch = 1.88;
      } else if (n === 'thrust' || n === 'charge') {
        bodyYawOff = lerp(-0.68, 0.45, t); bodyPitch = 0.36;
        rArmPitch = -1.48; rArmRoll = 0.15; wepPitch = 1.85;
      } else if (n === 'shieldbash') {
        bodyYawOff = lerp(0.56, -0.45, t); bodyPitch = 0.34;
        lArmPitch = -1.35; lArmRoll = lerp(0.32, -0.58, t); lForePitch = -0.48;
      } else if (n === 'cross') {
        const k = smoothstep(0.0, 0.9, t);
        bodyYawOff = lerp(0.88, -0.78, k); bodyPitch = 0.34;
        rArmPitch = -1.42; rArmRoll = lerp(0.62, -1.24, k); wepPitch = 2.84; wepRoll = -1.34;
        lArmPitch = -1.38; lArmRoll = lerp(-0.55, 1.18, k); offWepPitch = 2.75; offWepRoll = 1.34;
      } else if (n === 'uppercut') {
        const k = smoothstep(0.0, 0.9, t);
        bodyYawOff = lerp(0.75, -0.82, k); bodyPitch = lerp(0.32, -0.14, k);
        rArmPitch = lerp(-0.65, -2.10, k); rArmRoll = lerp(0.45, -1.05, k); wepPitch = lerp(2.2, 1.35, k);
      } else if (n === 'offhand') {
        bodyYawOff = lerp(0.92, -0.95, t); bodyPitch = 0.28;
        lArmPitch = -1.38; lArmRoll = lerp(1.08, -0.95, t); offWepPitch = 2.82; offWepRoll = -1.34;
      } else if (n === 'spin') {
        bodyYawOff = -1.25 + t * TAU; bodyPitch = 0.24;
        rArmPitch = -1.40; rArmRoll = -1.22; wepPitch = 2.86; wepRoll = 1.36;
        lArmPitch = -1.25; lArmRoll = 1.05; offWepPitch = 2.75; offWepRoll = -1.36;
      } else {
        bodyYawOff = lerp(-1.05, 1.18, t); bodyPitch = 0.24;
        rArmPitch = -1.38; rArmRoll = lerp(-1.12, 1.15, t); wepPitch = 2.78; wepRoll = 1.30;
      }
    } else if (ent.state === 'recover' && ent.atk) {
      const t = clamp(1 - ent.stateTimer / ent.atk.rec, 0, 1);
      bodyPitch = lerp(0.32, 0.06, t);
      rArmPitch = lerp(-0.65, -0.28, t); rArmRoll = lerp(0.55, -0.28, t); wepPitch = lerp(2.2, 1.38, t);
    } else {
      rArmPitch = (isHalb ? -0.52 : (isHam ? -0.44 : (isTwin ? -0.46 : -0.28))) - Math.sin(wp) * 0.18 * moveAmp;
      rArmRoll = isTwin ? -0.34 : (isHam ? -0.22 : -0.28);
      rForePitch = isHam ? -0.58 : (isTwin ? -0.36 : -0.30);
      wepPitch = isHalb ? 1.05 : (isHam ? 1.52 : (isTwin ? 1.38 : 1.35));
      wepRoll = isHam ? 0.28 : (isTwin ? -0.20 : -0.16);
      lArmPitch = ent.archetype.hasShield ? -0.44 : (isHam ? -0.46 : (isTwin ? -0.42 : -0.28 + Math.sin(wp) * 0.18 * moveAmp));
      lArmRoll = ent.archetype.hasShield ? 0.18 : (isHam ? 0.16 : (isTwin ? 0.34 : 0.24));
      lForePitch = isHam ? -0.58 : (isTwin ? -0.38 : -0.44);
      offWepPitch = isTwin ? 1.38 : 1.44; offWepRoll = isTwin ? 0.20 : 0.14;
    }
  }

  // Exponential damping filter for smooth fluid motion (snap on pose resets or freeze!)
  const p = ent.pose;
  const targets = [
    hipY, bodyPitch, bodyYawOff, bodyRoll, headPitch,
    rArmPitch, rArmRoll, rForePitch, wepPitch, wepRoll,
    lArmPitch, lArmRoll, lForePitch, offWepPitch, offWepRoll,
    lLegPitch, rLegPitch, lKnee, rKnee, lLegRoll, rLegRoll
  ];
  if (!ent.poseInit || ent.snapPose || !dt) {
    if (!frozen || !ent.poseInit) for (let i = 0; i < 21; i++) p[i] = targets[i];
    ent.poseInit = true; ent.snapPose = false;
  } else if (!frozen) {
    const rate = (ent.state === 'attack' || ent.state === 'active' || ent.state === 'roll' || ent.state === 'parry') ? 22.0 : 11.5;
    const blend = 1.0 - Math.exp(-rate * dt);
    for (let i = 0; i < 21; i++) p[i] = lerp(p[i], targets[i], blend);
  }
  hipY = p[0]; bodyPitch = p[1]; bodyYawOff = p[2]; bodyRoll = p[3]; headPitch = p[4];
  rArmPitch = p[5]; rArmRoll = p[6]; rForePitch = p[7]; wepPitch = p[8]; wepRoll = p[9];
  lArmPitch = p[10]; lArmRoll = p[11]; lForePitch = p[12]; offWepPitch = p[13]; offWepRoll = p[14];
  lLegPitch = p[15]; rLegPitch = p[16]; lKnee = p[17]; rKnee = p[18]; lLegRoll = p[19]; rLegRoll = p[20];
  if (frozen) bob = 0;
  if (!isPlayer && ent.shockTimer > 0) bodyRoll += Math.sin(time * 95) * 0.05;

  const tr = frozen ? 0.65 : (!isPlayer && ent.slowTimer > 0 ? 0.78 : 1.0);
  const tg = frozen ? 0.92 : (!isPlayer && ent.slowTimer > 0 ? 0.88 : 1.0);
  const tb = frozen ? 1.28 : (!isPlayer && ent.slowTimer > 0 ? 1.15 : 1.0);

  const sx = isPlayer ? 1.0 : ent.sx;
  const sy = isPlayer ? 1.0 : ent.sy;
  const sz = isPlayer ? 1.0 : ent.sz;
  const armW = isPlayer ? 0.265 : (m.armW || 0.29);

  const root = msReset();
  m4Translate(root, root, ent.x, (hipY + bob) * sy + (ent.jumpY || 0), ent.z);
  m4RotY(root, root, ent.yaw + bodyYawOff);
  m4Scale(root, root, sx, sy, sz);

  const tMat = msPush();
  m4RotX(tMat, tMat, bodyPitch);
  m4RotZ(tMat, tMat, bodyRoll);
  renderer.submitMesh(m.torso, tMat, flash, tr, tg, tb);

  const hMat = msPush();
  m4Translate(hMat, hMat, 0, 0.65, 0);
  m4RotX(hMat, hMat, headPitch);
  renderer.submitMesh(m.head, hMat, flash, tr, tg, tb);
  msPop();

  const capeBase = msPush();
  m4Translate(capeBase, capeBase, 0, 0.56, isPlayer ? -0.214 : -0.224);
  const swingLag = (isPlayer && ent.state === 'attack') ? -bodyYawOff * 0.52 : 0;
  const swingLift = (isPlayer && ent.state === 'attack') ? 0.26 : 0;
  for (let s = 0; s < 6; s++) {
    const wave = frozen ? 0 : Math.sin(time * (4.0 + moveAmp * 4.5) - s * 1.05) * (0.042 + moveAmp * 0.065);
    const windRoll = frozen ? 0 : Math.cos(time * 2.6 - s * 0.9) * 0.022;
    const segPitch = (s === 0 ? (0.07 + moveAmp * 0.20 + swingLift) : (s < 3 ? 0.02 : -0.025)) + wave;
    m4RotX(capeBase, capeBase, segPitch);
    if (Math.abs(swingLag) > 0.01) m4RotY(capeBase, capeBase, swingLag * (0.14 + s * 0.04));
    m4RotZ(capeBase, capeBase, swingLag * (0.07 + s * 0.03) + windRoll);
    const segMat = msPush();
    const flare = 0.86 + s * 0.060;
    m4Scale(segMat, segMat, flare, 1.0, 1.0);
    renderer.submitMesh(s === 5 ? m.capeHem : m.cape, segMat, flash, tr, tg, tb);
    msPop();
    m4Translate(capeBase, capeBase, 0, -0.190, 0);
  }
  msPop();

  // Right Arm + Articulated Gauntlet + Weapon
  const raMat = msPush();
  m4Translate(raMat, raMat, -armW, 0.535, 0);
  m4RotX(raMat, raMat, rArmPitch);
  m4RotZ(raMat, raMat, rArmRoll);
  renderer.submitMesh(m.armUR, raMat, flash, tr, tg, tb);

  m4Translate(raMat, raMat, 0, -0.32, 0);
  m4RotX(raMat, raMat, rForePitch);
  renderer.submitMesh(m.armFR, raMat, flash, tr, tg, tb);

  if (!isPlayer || grip !== 'bow') {
    m4Translate(raMat, raMat, 0, -0.352, 0.046);
    m4RotX(raMat, raMat, wepPitch);
    m4RotZ(raMat, raMat, wepRoll);
    const wm = isPlayer ? ent.wepMesh : m.weapon;
    renderer.submitMesh(wm, raMat, flash, tr, tg, tb);
  }
  if (ent.wepTipWorld) m4TransformPoint(ent.wepTipWorld, raMat, 0, isPlayer ? (grip === 'staff' ? 1.65 : 1.35) : 1.52, 0);
  if (ent.wepBaseWorld) m4TransformPoint(ent.wepBaseWorld, raMat, 0, 0.18, 0);
  msPop();

  // Left Arm + Shield / Offhand Twinblade / Bow
  const laMat = msPush();
  m4Translate(laMat, laMat, armW, 0.535, 0);
  m4RotX(laMat, laMat, lArmPitch);
  m4RotZ(laMat, laMat, lArmRoll);
  renderer.submitMesh(m.armUL, laMat, flash, tr, tg, tb);

  m4Translate(laMat, laMat, 0, -0.32, 0);
  m4RotX(laMat, laMat, lForePitch);
  renderer.submitMesh(m.armFL, laMat, flash, tr, tg, tb);

  if (isPlayer) {
    if (grip === 'bow') {
      m4Translate(laMat, laMat, 0.04, -0.35, 0.06);
      m4RotX(laMat, laMat, -(lArmPitch + lForePitch) + 0.06);
      m4RotZ(laMat, laMat, -0.36);
      renderer.submitMesh(ent.wepMesh, laMat, flash, tr, tg, tb);
      if (bowDrawing && heroMeshes && heroMeshes.arrow) {
        m4Translate(laMat, laMat, 0, 0.02, 0.18);
        renderer.submitMesh(heroMeshes.arrow, laMat, flash);
      }
    } else if (grip === 'dual' && heroMeshes) {
      m4Translate(laMat, laMat, 0, -0.352, 0.046);
      m4RotX(laMat, laMat, offWepPitch);
      m4RotZ(laMat, laMat, offWepRoll);
      renderer.submitMesh(heroMeshes.dualOff, laMat, flash, tr, tg, tb);
    } else if (w && w.canBlock && heroMeshes) {
      m4Translate(laMat, laMat, ent.blocking ? 0.056 : 0.072, -0.21, ent.blocking ? 0.068 : 0.032);
      m4RotX(laMat, laMat, -(lArmPitch + lForePitch) * 0.72 + (ent.blocking ? 0.10 : 0.04));
      m4RotY(laMat, laMat, ent.blocking ? 0.12 : 0.86);
      m4RotZ(laMat, laMat, ent.blocking ? 0.02 : -0.06);
      renderer.submitMesh(heroMeshes.shield, laMat, flash, tr, tg, tb);
    }
  } else if (m.offhand) {
    if (ent.archetype.hasShield) {
      m4Translate(laMat, laMat, 0.072, -0.22, 0.036);
      m4RotX(laMat, laMat, -(lArmPitch + lForePitch) * 0.72 + 0.04);
      m4RotY(laMat, laMat, ent.state === 'active' && ent.atk && ent.atk.name === 'shieldbash' ? -0.08 : 0.78);
      renderer.submitMesh(m.offhand, laMat, flash, tr, tg, tb);
    } else {
      m4Translate(laMat, laMat, 0, -0.352, 0.046);
      m4RotX(laMat, laMat, offWepPitch);
      m4RotZ(laMat, laMat, offWepRoll);
      renderer.submitMesh(m.offhand, laMat, flash, tr, tg, tb);
    }
  }
  msPop();

  msPop();

  const llMat = msPush();
  m4Translate(llMat, llMat, 0.142, 0.0, 0);
  m4RotX(llMat, llMat, lLegPitch);
  m4RotZ(llMat, llMat, lLegRoll);
  renderer.submitMesh(m.legUL, llMat, flash, tr, tg, tb);
  m4Translate(llMat, llMat, 0, -0.47, 0);
  m4RotX(llMat, llMat, lKnee);
  renderer.submitMesh(m.legL, llMat, flash, tr, tg, tb);
  msPop();

  const rlMat = msPush();
  m4Translate(rlMat, rlMat, -0.142, 0.0, 0);
  m4RotX(rlMat, rlMat, rLegPitch);
  m4RotZ(rlMat, rlMat, rLegRoll);
  renderer.submitMesh(m.legUR, rlMat, flash, tr, tg, tb);
  m4Translate(rlMat, rlMat, 0, -0.47, 0);
  m4RotX(rlMat, rlMat, rKnee);
  renderer.submitMesh(m.legL, rlMat, flash, tr, tg, tb);
  msPop();

  // Status effect overlays wrapped physically around enemy
  if (!isPlayer && heroMeshes) {
    if (frozen) {
      const iMat = msReset();
      m4Translate(iMat, iMat, ent.x, 0, ent.z);
      m4Scale(iMat, iMat, sx * 1.15, sy, sz * 1.15);
      renderer.submitMesh(heroMeshes.icePrison, iMat, 0);
    }
    if (vined) {
      const vMat = msReset();
      m4Translate(vMat, vMat, ent.x, 0, ent.z);
      m4Scale(vMat, vMat, sx * 1.12, sy * 0.98, sz * 1.12);
      renderer.submitMesh(heroMeshes.vineCoil, vMat, 0);
    }
  }
}
