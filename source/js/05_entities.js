// 05_entities.js - Heroic Proportions, Zero-Gap Articulation, Tattered Wraith & Massive Colossus
'use strict';

const bell = (x, w) => Math.exp(-(x * x) / (w * w));

// One continuous woollen cape hanging from y = 0: gathered at the shoulders, folds opening and drifting towards a worn hem.
// The vertex shader bends it along the simulated chain (0.19 m per link).
function buildCape(gl, col, hemCol, tattered) {
  const b = createMeshBuilder(), W = tattered ? 0.46 : 0.52, L = 1.14;
  // Gathered over both shoulders, falling in deep organ-pipe folds that open and die out towards an uneven hem
  const cloth = (v0, off) => (u, v) => {
    const t = lerp(1, v0, v), x = 2 * u - 1, k = smoothstep(0, 0.5, t), up = smoothstep(0.30, 0, t), c = Math.pow(Math.abs(x), 2.6);
    const edge = t * t * (0.022 * Math.sin(u * 23) + 0.016 * Math.sin(u * 9 + 2) + (tattered ? 0.085 * Math.abs(Math.sin(u * 19 + 1)) : 0));
    const w = u * 27 + Math.sin(u * 7) * 1.6 + Math.sin(t * 4 + u * 5) * 0.45, f = Math.sin(w) * 0.7 + Math.sin(w * 1.63 + 1.9 - t) * 0.3;
    return [x * W * lerp(0.40, 0.62 + 0.05 * Math.sin(t * 5), smoothstep(0, 0.8, t)) + 0.012 * Math.cos(w) * k, -t * L - edge + up * (c * 0.075 - (1 - c) * 0.035),
      -(1 - x * x) * lerp(0.050, 0.085, t) + up * c * 0.150 + (f - 1) * lerp(0.012, 0.040, k) + off];
  };
  b.addShell(cloth(0, 0), 64, 26, col, MAT_FABRIC, 0.007);
  // Folded border sewn along the hem
  b.addShell(cloth(0.945, 0.004), 64, 3, hemCol, MAT_FABRIC, 0.015);
  const m = b.build(gl);
  m.sk = new Float32Array(42); m.pk = new Float32Array(42);
  return m;
}

// Draped hood with a pointed face opening, rolled lip, soft peak falling back and a mantle over the shoulders
function buildHood(b, col, dark, eye, peak) {
  b.addSphere(0, 0.17, 0.012, 0.098, 0.125, 0.100, 14, 8, [0.006, 0.006, 0.008], MAT_LEATHER);
  const f0 = (a) => Math.abs(wrapAngle(a - PI * 0.5)), fold = (a, v) => 1 + 0.050 * Math.sin(a * 9 + v * 6) * Math.pow(1 - v, 3) + 0.012 * Math.sin(a * 4 - v * 11);
  const P = [[0.186, -0.075], [0.158, -0.01], [0.147, 0.06], [0.147, 0.15], [0.134, 0.23], [0.104, 0.295], [0.058, 0.338], [0.002, 0.355]];
  b.addSculpt(0, 0, -0.018, P, 44, 22, col, MAT_FABRIC, 0.92, 1.20, (a, v) => fold(a, v) * (1 + 0.06 * bell(f0(a) - 0.62, 0.34) * smoothstep(1, 0.5, v) + 0.18 * bell(f0(a), 0.5) * smoothstep(0.5, 0.8, v)), 0.013, PI * 0.5 + 0.66, TAU - 1.32);
  // Brow closing the opening above the eyes
  b.addSculpt(0, 0, -0.018, [[0.140, 0.222], [0.128, 0.262], [0.099, 0.306], [0.052, 0.344]], 20, 8, col, MAT_FABRIC, 0.92, 1.20, (a, v) => 1 + 0.17 * bell(f0(a), 0.42) * (1 - v * 0.6), 0.013, PI * 0.5 - 0.72, 1.44);
  // Soft peak drooping behind
  b.addShell((u, v) => {
    const a = u * TAU, r = 0.070 * Math.pow(1 - v, 0.8) * (1 + 0.06 * Math.sin(a * 5 + v * 9)) + 0.002, t = v * peak * 6;
    return [Math.cos(a) * r, 0.225 + v * 0.04 - v * v * (0.02 + peak) + Math.sin(a) * r * Math.cos(t * 0.5), -0.075 - v * (0.10 + peak * 0.6) - Math.sin(a) * r * Math.sin(t * 0.5)];
  }, 22, 12, col, MAT_FABRIC);
  b.addSculpt(0, 0, -0.018, [[0.262, -0.170], [0.250, -0.125], [0.200, -0.070], [0.158, -0.020], [0.140, 0.030]], 44, 12, col, MAT_FABRIC, 1.06, 0.92, (a, v) => 1 + 0.035 * Math.sin(a * 11 + v * 3) * (1 - v), 0.010);
  for (const s of [-1, 1]) b.addSphere(s * 0.036, 0.186, 0.106, 0.012, 0.005, 0.006, 8, 4, eye, MAT_EMISSIVE);
}

// Forged bascinet: ridged skull, two-part visor with a real sight gap over a black void, breaths, mail aventail
function buildHelm(b, col, trim, snout, glow) {
  b.addSphere(0, 0.165, 0.014, 0.100, 0.118, 0.112, 16, 10, [0.004, 0.004, 0.005], MAT_LEATHER);
  const front = (a) => wrapAngle(a - PI * 0.5);
  b.addSculpt(0, 0, -0.008, [[0.106, 0.03], [0.119, 0.09], [0.123, 0.17], [0.114, 0.235], [0.088, 0.285], [0.048, 0.320], [0, 0.334]], 36, 16, col, MAT_METAL, 0.93, 1.13,
    (a, v) => 1 + 0.07 * bell(Math.cos(a), 0.13) * smoothstep(0.45, 0.8, v) - 0.34 * smoothstep(0.74, 0.56, Math.abs(front(a))) * smoothstep(0.66, 0.52, v));
  // Both visor plates taper towards the pivots so no edge floats off the skull
  const plate = (y0, y1, r, sn, w, c, th) => b.addShell((u, v) => {
    const t = (u - 0.5) * 2.7, e = smoothstep(0.62, 1.35, Math.abs(t)), y = lerp(lerp(y0, 0.170, e), lerp(y1, 0.196, e), v);
    const k = sn(v) * bell(t, w), q = r + k - Math.max(0, y - 0.19) * 0.30 - e * 0.004;
    return [-Math.sin(t) * q * 0.93, y - k * 0.22, Math.cos(t) * q * 1.13 - 0.008];
  }, 32, 10, c, MAT_METAL, th);
  plate(0.026, 0.177, 0.129, (v) => snout * Math.sin(PI * (0.12 + v * 0.74)), 0.40, col, 0.006);
  plate(0.166, 0.178, 0.132, () => snout * 0.42, 0.40, trim, 0.006);
  plate(0.188, 0.262, 0.130, (v) => 0.020 * (1 - v), 0.26, col, 0.006);
  for (const s of [-1, 1]) {
    b.addTubeSeg(s * 0.108, 0.188, 0.022, s * 0.130, 0.188, 0.024, 0.022, 0.017, 12, trim, MAT_METAL);
    b.addSphere(s * 0.130, 0.188, 0.024, 0.008, 0.016, 0.016, 10, 6, trim, MAT_METAL);
    for (let k = 0; k < 9; k++) {
      const t = 0.30 + (k % 3) * 0.13, v = 0.36 + Math.floor(k / 3) * 0.17, q = 0.131 + snout * Math.sin(PI * (0.12 + v * 0.74)) * bell(t, 0.40);
      b.addSphere(s * Math.sin(t) * q * 0.93, lerp(0.030, 0.174, v) - (q - 0.131) * 0.22, Math.cos(t) * q * 1.13 - 0.008, 0.0048, 0.0062, 0.0048, 6, 4, [0.004, 0.004, 0.004], MAT_LEATHER);
    }
    if (glow) b.addBox(s * 0.040, 0.182, 0.118, 0.026, 0.007, 0.012, glow, MAT_EMISSIVE);
  }
  b.addSculpt(0, 0, -0.012, [[0.121, -0.055], [0.120, -0.015], [0.119, 0.020], [0.116, 0.060]], 28, 6, [0.46, 0.47, 0.50], MAT_MAIL, 1.0, 1.02, (a, v) => 1 + 0.02 * Math.sin(a * 9) * (1 - v), 0.006);
}

const front = (a) => wrapAngle(a - PI * 0.5), rear = (a) => wrapAngle(a + PI * 0.5);
// Limb plate: raised medial ridge, muscle swell at the back, hewn facets for the colossus, rolled lower and upper edges
function limb(b, prof, col, mat, sx, sz, ridge, swell, sv, edge) {
  const g = mat === MAT_CREATURE;
  b.addSculpt(0, 0, 0, prof, g ? 28 : 26, 12, col, mat, sx, sz, (a, v) => 1 + ridge * bell(front(a), 0.22) + swell * bell(rear(a), 0.95) * bell(v - sv, 0.30)
    + (g ? 0.10 * Math.abs(Math.sin(a * 3.5 + v * 2.0)) + 0.05 * Math.sin(v * 17 + a * 2) : 0));
  if (edge) for (const p of [prof[0], prof[prof.length - 1]]) b.addSculpt(0, p[1], 0, [[p[0] * 1.01, -0.006], [p[0] * 1.075, 0], [p[0] * 1.01, 0.006]], 24, 4, edge, MAT_METAL, sx, sz, (a) => 1 + ridge * bell(front(a), 0.22));
}

// Gothic cuirass: peascod keel, fluted breast, hollow spine, roped neck and arm edges
function buildCuirass(b, prof, col, trim, mat, sx, sz) {
  b.addSculpt(0, 0, 0, prof, 48, 22, col, mat, sx, sz, (a, v) => {
    const f = wrapAngle(a - PI * 0.5), k = wrapAngle(a + PI * 0.5);
    return 1 + 0.10 * bell(f, 0.17) * smoothstep(0.02, 0.35, v) * smoothstep(0.95, 0.55, v)
      + 0.014 * Math.cos(f * 21) * smoothstep(1.05, 0.7, Math.abs(f)) * smoothstep(0.38, 0.5, v) * smoothstep(0.86, 0.72, v)
      - 0.06 * bell(k, 0.20) * smoothstep(0.9, 0.5, v);
  });
  const wst = prof[1][0];
  // Overlapping plackart with a pointed upper edge
  b.addShell((u, v) => {
    const t = (u - 0.5) * 3.0, a = PI * 0.5 - t, top = 0.20 + 0.11 * bell(t, 0.5), y = lerp(0.045, top, v);
    const r = wst * (1.055 + 0.9 * y * y * 3) * (1 + 0.10 * bell(t, 0.17) * smoothstep(0.0, 0.2, y));
    return [Math.cos(a) * r * sx, y, Math.sin(a) * r * sz];
  }, 30, 8, col, mat, 0.006);
  // Gorget: three lames seated on the chest, rolled rim around the throat
  for (const q of [[0.212, 0.478, 0.170, 0.550], [0.180, 0.530, 0.146, 0.590], [0.153, 0.575, 0.137, 0.642]]) b.addSculpt(0, 0, 0, [[q[0] + 0.004, q[1] - 0.004], [q[0], q[1] + 0.006], [(q[0] + q[2]) * 0.485, (q[1] + q[3]) / 2], [q[2], q[3]]], 36, 6, col, mat, 1.02, 0.90, (a, v) => 1 + 0.05 * bell(wrapAngle(a - PI * 0.5), 0.2) * (1 - v), 0.005);
  b.addSculpt(0, 0, 0, [[0.137, 0.636], [0.145, 0.645], [0.137, 0.654]], 32, 4, trim, MAT_METAL, 1.02, 0.90);
}

function buildArmUpper(gl, side, plateCol, darkCol, trimCol, mailCol, bodyMat, heavy, style) {
  const b = createMeshBuilder();
  const s = side;
  const arcC = s > 0 ? 0 : PI;
  const sc = heavy ? 1.08 : (style === 'wraith' ? 0.92 : 1.0), ac = sc * (heavy ? 0.92 : 0.80);
  const jointCol = style === 'archer' ? darkCol : mailCol;
  const jointMat = style === 'archer' ? MAT_FABRIC : MAT_MAIL;

  // Recessed sealed shoulder ball (tucked cleanly inside pauldron), continuous arming sleeve & sealed elbow ball
  b.addSphere(-s * 0.016, 0.012, 0, 0.088 * ac, 0.088 * ac, 0.088 * ac, 10, 6, jointCol, jointMat);
  b.addCylinder(0, -0.385, 0, 0.066 * ac, 0.080 * ac, 0.405, 12, jointCol, jointMat);
  b.addSphere(0, -0.32, 0.004, 0.080 * ac, 0.080 * ac, 0.080 * ac, 10, 6, jointCol, jointMat);

  if (style === 'mage') {
    // Full gathered sleeve instead of plate
    b.addSculpt(0, 0, 0, [[0.080, -0.345], [0.092, -0.27], [0.092, -0.14], [0.104, -0.03], [0.096, 0.050], [0.050, 0.095], [0.004, 0.106]], 34, 16, plateCol, MAT_FABRIC, 0.94, 0.98,
      (a, v) => 1 + 0.045 * Math.sin(a * 6 + v * 7) * bell(v - 0.2, 0.4) + 0.03 * Math.sin(v * 31 + a) * bell(v - 0.25, 0.2));
    b.addLathe(0, -0.115, 0, [[0.096, 0], [0.100, 0.008], [0.096, 0.016]], 26, trimCol, MAT_METAL, 0.95, 0.99);
    return b.build(gl);
  }
  if (style === 'wraith') {
    // Enlarged 3-lame curved Gothic dread-pauldrons sealing shoulder completely in all combat angles
    b.addSphere(-s * 0.010, 0.018, 0, 0.114 * sc, 0.106 * sc, 0.106 * sc, 12, 6, darkCol, bodyMat);
    b.addOpenLathe(s * 0.004, -0.020, 0, [
      [0.132 * sc, 0.0], [0.138 * sc, 0.052], [0.114 * sc, 0.110], [0.062 * sc, 0.145], [0.016, 0.157]
    ], 22, arcC - PI, TAU, plateCol, bodyMat, 0.94, 0.98, 0.014);
    b.addOpenLathe(s * 0.005, -0.082, 0, [
      [0.118 * sc, 0.0], [0.124 * sc, 0.062]
    ], 14, arcC - PI * 0.74, PI * 1.48, darkCol, bodyMat, 0.94, 0.96, 0.012);
    b.addTaperBox(s * 0.022, 0.078, 0, 0.044, 0.056, 0.010, 0.012, 0.14, trimCol, MAT_METAL);
  } else if (style === 'golem') {
    // Massive curved 3-lame layered bastion dome pauldrons (ZERO boxy slabs!)
    b.addSphere(-s * 0.008, 0.020, 0, 0.132 * sc, 0.126 * sc, 0.126 * sc, 12, 6, darkCol, bodyMat);
    b.addOpenLathe(s * 0.006, -0.025, 0, [
      [0.162 * sc, 0.0], [0.170 * sc, 0.064], [0.146 * sc, 0.132], [0.088 * sc, 0.176], [0.018, 0.196]
    ], 22, arcC - PI, TAU, plateCol, bodyMat, 0.96, 1.02, 0.018);
    b.addOpenLathe(s * 0.006, -0.098, 0, [
      [0.146 * sc, 0.0], [0.154 * sc, 0.072]
    ], 14, arcC - PI * 0.72, PI * 1.44, darkCol, bodyMat, 0.96, 1.00, 0.016);
    b.addOpenLathe(s * 0.006, -0.158, 0, [
      [0.130 * sc, 0.0], [0.136 * sc, 0.062]
    ], 14, arcC - PI * 0.68, PI * 1.36, plateCol, bodyMat, 0.96, 0.98, 0.014);
    b.addOpenLathe(s * 0.006, -0.028, 0, [
      [0.166 * sc, 0.0], [0.168 * sc, 0.020]
    ], 14, arcC - PI * 0.74, PI * 1.48, trimCol, MAT_METAL, 0.96, 1.02, 0.010);
  } else {
    // Pauldron of five close lames stepping down the arm, each with a turned lower edge
    for (let k = 4; k >= 0; k--) {
      const y = 0.040 - k * 0.046, r = [0.108, 0.114, 0.110, 0.101, 0.092][k];
      b.addSculpt(-s * 0.016, 0, 0, k ? [[r + 0.006, y - 0.034], [r + 0.009, y - 0.028], [r + 0.001, y - 0.018], [r - 0.012, y + 0.028]] : [[r + 0.007, y - 0.034], [r + 0.009, y - 0.028], [r, y - 0.016], [r - 0.006, y + 0.024], [r * 0.66, y + 0.062], [0.002, y + 0.076]],
        32, k ? 5 : 10, k & 1 ? darkCol : plateCol, bodyMat, 0.92, 0.98, (a, v) => 1 + 0.07 * bell(wrapAngle(a - arcC), 0.22) * (k ? 1 : 1 - v), 0.005);
    }
    b.addSculpt(-s * 0.016, 0, 0, [[0.110, 0.004], [0.121, 0.010], [0.112, 0.016]], 32, 4, trimCol, MAT_METAL, 0.92, 0.98, (a) => 1 + 0.07 * bell(wrapAngle(a - arcC), 0.22));
  }

  limb(b, [[0.080 * ac, -0.262], [0.092 * ac, -0.20], [0.098 * ac, -0.13]], plateCol, bodyMat, 0.96, 1.0, 0.05, 0.06, 0.6, trimCol);
  // Domed couter with a small side disc guarding the inside of the elbow
  b.addSculpt(0, 0, -0.004, [[0.070 * ac, -0.374], [0.096 * ac, -0.345], [0.104 * ac, -0.318], [0.094 * ac, -0.290], [0.070 * ac, -0.264]], 22, 10, plateCol, bodyMat, 1, 1.02, (a) => 1 + 0.16 * bell(rear(a), 0.35));
  b.addSphere(s * 0.090 * ac, -0.318, 0, 0.016, 0.050, 0.050, 14, 8, plateCol, bodyMat);
  b.addSphere(s * 0.106 * ac, -0.318, 0, 0.008, 0.016, 0.016, 8, 6, trimCol, MAT_METAL);
  return b.build(gl);
}

function buildArmFore(gl, side, plateCol, darkCol, trimCol, mailCol, bodyMat, heavy, style) {
  const b = createMeshBuilder();
  const s = side;
  const sc = heavy ? 1.08 : (style === 'wraith' ? 0.92 : 1.0), ac = sc * (heavy ? 0.92 : 0.80);

  // Extended arming sleeve top (+0.075) & closed 16-seg Hourglass Vambrace (+0.042, ZERO elbow or wrist seams!)
  b.addCylinder(0, -0.315, 0, 0.058 * ac, 0.074 * ac, 0.390, 12, mailCol, MAT_MAIL);
  limb(b, [[0.066 * ac, -0.290], [0.070 * ac, -0.235], [0.086 * ac, -0.130], [0.090 * ac, -0.060], [0.084 * ac, 0.005]], plateCol, bodyMat, 1.0, 0.96, 0.06, 0.05, 0.7, trimCol);
  for (const y of [-0.21, -0.09]) b.addLathe(0, y, 0, [[0.080 * ac + (y > -0.1 ? 0.012 : 0), 0], [0.082 * ac + (y > -0.1 ? 0.012 : 0), 0.020]], 18, [0.14, 0.09, 0.06], MAT_LEATHER, 1.03, 1.0);

  if (style === 'mage') {
    // Tapered sleeve turned back above the wrist, so the gloved hand stays in sight
    b.addSculpt(0, 0, -0.006, [[0.106, -0.235], [0.098, -0.18], [0.088, -0.09], [0.090, 0.03]], 34, 12, plateCol, MAT_FABRIC, 0.94, 1.06, (a, v) => 1 + 0.07 * Math.sin(a * 5 + v * 5) * (1 - v) + 0.03 * Math.sin(v * 24 + a), 0.008);
    b.addSculpt(0, 0, -0.006, [[0.110, -0.240], [0.108, -0.205]], 34, 2, trimCol, MAT_FABRIC, 0.95, 1.07, (a) => 1 + 0.07 * Math.sin(a * 5), 0.010);
  }
  if (style === 'archer' && s > 0) {
    // Reinforced strapped leather archery shooting bracer along left bow-arm forearm
    b.addLathe(0, -0.255, 0, [[0.064, 0], [0.078, 0.11], [0.082, 0.21]], 22, [0.28, 0.17, 0.10], MAT_LEATHER);
    b.addLathe(0, -0.225, 0, [[0.070, 0], [0.071, 0.016]], 22, darkCol, MAT_LEATHER);
    b.addLathe(0, -0.115, 0, [[0.083, 0], [0.084, 0.016]], 22, darkCol, MAT_LEATHER);
    b.addBox(0.070, -0.217, 0.01, 0.010, 0.020, 0.020, trimCol, MAT_METAL);
    b.addBox(0.083, -0.107, 0.01, 0.010, 0.020, 0.020, trimCol, MAT_METAL);
  }

  // Articulated Plated Gothic Gauntlet Fist (flared wrist cuff, metacarpal plate, knuckle ridge & armored fingers)
  b.addLathe(0, -0.312, 0.004, [[0.074 * sc, 0.0], [0.084 * sc, 0.044]], 12, darkCol, bodyMat, 1.06, 0.94);
  b.addTaperBox(0, -0.312, 0.014, 0.092 * sc, 0.084 * sc, 0.078 * sc, 0.072 * sc, 0.056, plateCol, bodyMat);
  b.addBox(0, -0.332, 0.022, 0.086 * sc, 0.044, 0.078 * sc, darkCol, bodyMat);
  b.addTaperBox(0, -0.336, 0.048, 0.086 * sc, 0.030, 0.074 * sc, 0.026, 0.048, trimCol, MAT_METAL);
  for (let f = 0; f < 4; f++) {
    const fx = (-0.030 + f * 0.020) * sc;
    b.addBox(fx, -0.356, 0.048, 0.016 * sc, 0.028, 0.024, plateCol, bodyMat);
    b.addBox(fx, -0.370, 0.028, 0.015 * sc, 0.020, 0.030, darkCol, bodyMat);
  }
  b.addRotZBox(-s * 0.046 * sc, -0.344, 0.038, 0.022 * sc, 0.040, 0.022 * sc, s * 0.42, plateCol, bodyMat);
  return b.build(gl);
}

function buildLegUpper(gl, side, plateCol, darkCol, trimCol, mailCol, bodyMat, heavy) {
  const b = createMeshBuilder();
  const s = side;
  const sc = heavy ? 1.02 : 0.88;

  // Smooth 16-seg athletic cuisse with sealed inner thigh & rounded overlapping knee poleyn
  b.addLathe(0, -0.495, 0, [
    [0.076 * sc, 0.0], [0.086 * sc, 0.17], [0.102 * sc, 0.35], [0.112 * sc, 0.49], [0.106 * sc, 0.55]
  ], 16, mailCol, MAT_MAIL, 0.94, 0.98);
  b.addSphere(0, -0.02, 0, 0.122 * sc, 0.120 * sc, 0.122 * sc, 16, 10, mailCol, bodyMat === MAT_LEATHER ? MAT_FABRIC : MAT_MAIL);
  limb(b, [[0.086 * sc, -0.425], [0.098 * sc, -0.32], [0.112 * sc, -0.18], [0.116 * sc, -0.09]], plateCol, bodyMat, 0.96, 0.98, 0.07, 0.03, 0.6, trimCol);
  // Poleyn: keeled dome over the knee with an articulated lame above and below, and a side disc
  b.addSculpt(0, 0, 0.004, [[0.080 * sc, -0.545], [0.094 * sc, -0.515], [0.108 * sc, -0.475], [0.100 * sc, -0.430], [0.088 * sc, -0.398]], 26, 12, plateCol, bodyMat, 0.98, 1.04, (a, v) => 1 + 0.13 * bell(front(a), 0.45) * bell(v - 0.5, 0.35) + 0.05 * bell(front(a), 0.12));
  for (const y of [-0.535, -0.412]) b.addLathe(0, y - 0.012, 0.004, [[0.098 * sc, 0], [0.101 * sc, 0.024]], 22, darkCol, bodyMat, 0.98, 1.10);
  b.addSphere(s * 0.104 * sc, -0.472, -0.006, 0.016, 0.052, 0.052, 14, 8, plateCol, bodyMat);
  b.addSphere(s * 0.120 * sc, -0.472, -0.006, 0.008, 0.016, 0.016, 8, 6, trimCol, MAT_METAL);
  return b.build(gl);
}

function buildLegLower(gl, plateCol, darkCol, trimCol, bodyMat, heavy) {
  const b = createMeshBuilder();
  const sc = heavy ? 1.02 : 0.88;

  // Greave: sharp shin ridge in front, calf swelling behind, narrow ankle
  b.addSphere(0, 0, 0, 0.084 * sc, 0.084 * sc, 0.084 * sc, 14, 8, darkCol, MAT_LEATHER);
  limb(b, [[0.074 * sc, -0.452], [0.064 * sc, -0.395], [0.072 * sc, -0.29], [0.084 * sc, -0.17], [0.086 * sc, -0.05], [0.070 * sc, 0.03]], plateCol, bodyMat, 0.98, 1.06, 0.10, 0.24, 0.72, trimCol);
  for (const y of [-0.34, -0.11]) b.addLathe(0, y, -0.004, [[(y > -0.2 ? 0.094 : 0.074) * sc, 0], [(y > -0.2 ? 0.095 : 0.076) * sc, 0.018]], 18, [0.14, 0.09, 0.06], MAT_LEATHER, 1.02, 1.12);
  return b.build(gl);
}

// Sabaton with its origin at the ankle joint, so the foot can roll and stay flat on the flagstones
function buildFoot(gl, plateCol, darkCol, bodyMat, heavy) {
  const b = createMeshBuilder();
  const sc = heavy ? 1.45 : 0.98;
  // Sleek tapered dark leather sole & curved articulated Gothic sabaton shell
  b.addTaperBox(0, -0.086, 0.068, 0.116 * sc, 0.292, 0.112 * sc, 0.280, 0.022, [0.10, 0.08, 0.07], MAT_LEATHER);
  // One closed boot with a flat tread: articulated lames over the instep, blunt toe, heel cup rising to the ankle
  b.addShell((u, v) => {
    const a = u * TAU, z = lerp(0.236, -0.074, v), f = (z + 0.074) / 0.31, s = Math.sin(a), lame = f > 0.35 ? 0.05 * ((v * 9) % 1) : 0;
    const w = (0.050 + 0.016 * bell(f - 0.62, 0.25) - 0.004 * f) * sc * Math.pow(Math.max(1 - Math.pow(Math.abs(f * 2 - 1), 7), 0), 0.5), h = (heavy ? 1.25 : 1) * lerp(0.118, 0.040, smoothstep(0.12, 0.85, f)) * Math.pow(Math.max(1 - Math.pow(Math.abs(f * 2 - 1), 9), 0), 0.5);
    return [Math.cos(a) * w * (1 + lame), -0.088 + (s > 0 ? Math.pow(s, 0.75) * h * (1 + lame) : 0), z];
  }, 24, 36, plateCol, bodyMat);
  return b.build(gl);
}

function buildClosedPelvisAndMantle(bTorso, plateCol, darkCol, trimCol, clothCol, darkCloth, mailCol, bodyMat, tattered) {
  // Recessed inner chainmail pelvis/groin core (strictly narrower than faulds so ZERO z-fighting zigzag!)
  bTorso.addLathe(0, -0.175, 0, [
    [0.108, 0.0], [0.144, 0.075], [0.154, 0.165], [0.150, 0.215]
  ], 18, mailCol, MAT_MAIL, 1.02, 0.74);
  bTorso.addSphere(0, -0.105, 0, 0.212, 0.112, 0.156, 18, 8, mailCol, MAT_MAIL);
  if (tattered) {
    // Full armored Gothic waist-to-pelvis faulds + smooth curved dark-iron hip tassets for Valkor (ZERO gap, ZERO floating plank!)
    bTorso.addLathe(0, -0.035, 0, [[0.184, 0.0], [0.174, 0.075]], 18, darkCol, bodyMat, 1.04, 0.76);
    bTorso.addLathe(0, -0.108, 0, [[0.204, 0.0], [0.188, 0.076]], 18, plateCol, bodyMat, 1.05, 0.78);
    bTorso.addLathe(0, -0.175, 0, [[0.220, 0.0], [0.206, 0.070]], 18, darkCol, bodyMat, 1.06, 0.80);
    // Short subtle dark velvet under-tabard cleanly offset on front & rear
    bTorso.addTaperBox(0, -0.255, 0.162, 0.135, 0.016, 0.105, 0.016, 0.20, clothCol, MAT_FABRIC);
    bTorso.addTaperBox(0, -0.255, -0.158, 0.155, 0.016, 0.120, 0.016, 0.20, darkCloth, MAT_FABRIC);
  } else {
    // Cleanly radially-stepped 3-lame Gothic fauld skirt (zero radial overlap with belt or thighs!)
    bTorso.addLathe(0, -0.005, 0, [[0.186, 0.0], [0.178, 0.052]], 18, plateCol, bodyMat, 1.04, 0.76);
    bTorso.addLathe(0, -0.058, 0, [[0.202, 0.0], [0.190, 0.056]], 18, darkCol, bodyMat, 1.05, 0.78);
    bTorso.addLathe(0, -0.112, 0, [[0.218, 0.0], [0.206, 0.058]], 18, plateCol, bodyMat, 1.06, 0.80);
    // Flared side hip tasset plates curving cleanly outside upper thighs (ZERO side-thigh clipping!)
    for (const s of [-1, 1]) {
      const a0 = s > 0 ? -0.58 : PI - 0.58;
      bTorso.addOpenLathe(0, -0.180, 0, [
        [0.234, 0.0], [0.230, 0.04], [0.222, 0.075]
      ], 8, a0, 1.16, plateCol, bodyMat, 1.08, 0.82, 0.010);
    }
    // Smooth bordered front & rear cloth tabard cleanly forward of faulds
    bTorso.addTaperBox(0, -0.225, 0.168, 0.145, 0.016, 0.118, 0.016, 0.18, clothCol, MAT_FABRIC);
    bTorso.addBox(0, -0.208, 0.176, 0.145, 0.020, 0.010, trimCol, MAT_METAL);
    bTorso.addTaperBox(0, -0.205, -0.162, 0.175, 0.016, 0.135, 0.016, 0.16, darkCloth, MAT_FABRIC);
  }
  // Rear nape cape collar strictly behind torso (z = -0.055, NEVER pokes through chest!)
  bTorso.addOpenLathe(0, 0.50, -0.055, [
    [0.215, 0.0], [0.195, 0.055], [0.140, 0.100]
  ], 12, -PI * 0.78, PI * 0.56, darkCloth, MAT_FABRIC, 0.98, 0.72, 0.010);
}

const CLASSES = {
  warrior: { id: 'warrior', name: 'Guerreiro', starter: 'sword_1h', hp: 100, sp: 100, speed: 5.05, desc: 'Armadura pesada, espada e escudo ou armas colossais de duas mãos.' },
  mage:    { id: 'mage',    name: 'Mago',      starter: 'staff_fire', hp: 85,  sp: 120, speed: 4.85, desc: 'Cajados elementais à distância: Fogo, Gelo, Água e Raio.' },
  archer:  { id: 'archer',  name: 'Arqueiro',  starter: 'bow_common', hp: 90,  sp: 115, speed: 5.35, desc: 'Mobilidade superior com arcos velozes, pesados e encantados.' }
};

const WEAPONS = {
  // Guerreiro (5)
  sword_1h:      { id:'sword_1h',      cls:'warrior', kind:'melee', grip:'1h',    elem:'phys',      name:'Espada Longa',       desc:'Equilibrada com escudo completo',            canBlock:true,  canParry:true,  dmg:22, heavyDmg:42, post:18, dur:0.44, heavyDur:0.68, range:2.55, spCost:15, heavySp:28 },
  greatsword_2h: { id:'greatsword_2h', cls:'warrior', kind:'melee', grip:'2h',    elem:'phys',      name:'Espada Grande',   desc:'Dano enorme e longo alcance, sem defesa',    canBlock:false, canParry:false, dmg:38, heavyDmg:68, post:38, dur:0.66, heavyDur:0.92, range:3.25, spCost:22, heavySp:36 },
  dual_swords:   { id:'dual_swords',   cls:'warrior', kind:'melee', grip:'dual',  elem:'phys',      name:'Duas Espadas',       desc:'Cortes muito rápidos, aparo ágil',           canBlock:false, canParry:true,  dmg:16, heavyDmg:34, post:14, dur:0.28, heavyDur:0.46, range:2.35, spCost:10, heavySp:20 },
  mace_1h:       { id:'mace_1h',       cls:'warrior', kind:'melee', grip:'1h',    elem:'phys',      name:'Clava de Ferro',           desc:'Quebra a postura sem abrir mão do escudo',     canBlock:true,  canParry:true,  dmg:25, heavyDmg:48, post:34, dur:0.50, heavyDur:0.74, range:2.40, spCost:16, heavySp:28 },
  giant_mace_2h: { id:'giant_mace_2h', cls:'warrior', kind:'melee', grip:'2h',    elem:'phys',      name:'Maça Gigante',    desc:'Cada golpe abala o chão, sem defesa',       canBlock:false, canParry:false, dmg:44, heavyDmg:78, post:52, dur:0.76, heavyDur:1.02, range:3.15, spCost:26, heavySp:40, shockwave:true },
  // Mago (4)
  staff_fire:      { id:'staff_fire',      cls:'mage', kind:'magic', grip:'staff', elem:'fire',      name:'Cajado de Fogo',    desc:'Esferas flamejantes de alto dano',           canBlock:false, canParry:false, dmg:34, heavyDmg:58, post:20, dur:0.46, heavyDur:0.72, projSpd:18.5, spCost:14, heavySp:24, col:[1.0, 0.42, 0.12] },
  staff_ice:       { id:'staff_ice',       cls:'mage', kind:'magic', grip:'staff', elem:'ice',       name:'Cajado de Gelo',    desc:'Congela o inimigo em cristal após 3 golpes', canBlock:false, canParry:false, dmg:22, heavyDmg:38, post:18, dur:0.46, heavyDur:0.70, projSpd:17.5, spCost:13, heavySp:22, freezeHits:3, col:[0.42, 0.88, 1.0] },
  staff_water:     { id:'staff_water',     cls:'mage', kind:'magic', grip:'staff', elem:'water',     name:'Cajado de Água',    desc:'Jatos arcanos que aplicam lentidão',         canBlock:false, canParry:false, dmg:23, heavyDmg:40, post:16, dur:0.42, heavyDur:0.66, projSpd:19.0, spCost:12, heavySp:21, slowDur:3.6, col:[0.28, 0.64, 1.0] },
  staff_lightning: { id:'staff_lightning', cls:'mage', kind:'magic', grip:'staff', elem:'lightning', name:'Cajado Elétrico',   desc:'Disparo veloz com brevíssimo stun elétrico', canBlock:false, canParry:false, dmg:20, heavyDmg:35, post:15, dur:0.36, heavyDur:0.58, projSpd:26.0, spCost:12, heavySp:20, microStun:0.28, col:[0.86, 0.72, 1.0] },
  // Arqueiro (6)
  bow_common:    { id:'bow_common',    cls:'archer', kind:'bow', grip:'bow', elem:'phys',      name:'Arco Comum',    desc:'Arco recurvo equilibrado',                   canBlock:false, canParry:false, dmg:21, heavyDmg:38, post:16, dur:0.52, heavyDur:0.78, projSpd:25.0, spCost:11, heavySp:20, span:1.36, col:[0.92, 0.82, 0.56] },
  bow_fast:      { id:'bow_fast',      cls:'archer', kind:'bow', grip:'bow', elem:'phys',      name:'Arco Veloz',    desc:'Disparos contínuos de cadência alta',        canBlock:false, canParry:false, dmg:19, heavyDmg:33, post:13, dur:0.34, heavyDur:0.54, projSpd:30.0, spCost:8,  heavySp:15, span:1.22, col:[0.96, 0.88, 0.62] },
  bow_great:     { id:'bow_great',     cls:'archer', kind:'bow', grip:'bow', elem:'phys',      name:'Arco Gigante',  desc:'Flechas pesadas de altíssimo impacto',       canBlock:false, canParry:false, dmg:40, heavyDmg:72, post:42, dur:0.80, heavyDur:1.05, projSpd:28.0, spCost:18, heavySp:30, span:1.74, col:[1.0, 0.72, 0.28] },
  bow_magic:     { id:'bow_magic',     cls:'archer', kind:'bow', grip:'bow', elem:'magic',     name:'Arco Mágico',   desc:'Flechas arcanas que causam lentidão',        canBlock:false, canParry:false, dmg:22, heavyDmg:38, post:17, dur:0.50, heavyDur:0.74, projSpd:26.0, spCost:12, heavySp:21, span:1.40, slowDur:3.4, col:[0.38, 0.78, 1.0] },
  bow_lightning: { id:'bow_lightning', cls:'archer', kind:'bow', grip:'bow', elem:'lightning', name:'Arco Elétrico', desc:'Fraco e muito rápido; cada flecha atordoa', canBlock:false, canParry:false, dmg:14, heavyDmg:25, post:12, dur:0.27, heavyDur:0.44, projSpd:34.0, spCost:7, heavySp:14, span:1.26, microStun:0.16, col:[0.82, 0.74, 1.0] },
  bow_vine:      { id:'bow_vine',      cls:'archer', kind:'bow', grip:'bow', elem:'vine',      name:'Arco de Vinhas',desc:'Após alguns acertos, prende o inimigo em vinhas', canBlock:false, canParry:false, dmg:19, heavyDmg:34, post:18, dur:0.48, heavyDur:0.72, projSpd:24.5, spCost:11, heavySp:20, span:1.46, vineHits:3, col:[0.32, 0.88, 0.36] }
};

function createHeroMeshes(gl) {
  const steel = [0.54, 0.58, 0.65];
  const darkSteel = [0.22, 0.24, 0.29];
  const chainmail = [0.46, 0.47, 0.50];
  const gold = [0.76, 0.58, 0.24];
  const crimson = [0.46, 0.08, 0.09];
  const darkCrimson = [0.27, 0.045, 0.055];
  const leather = [0.22, 0.14, 0.10];
  const navy = [0.11, 0.18, 0.34];

  // --- 1. WARRIOR BODY ---
  const bTorso = createMeshBuilder();
  buildCuirass(bTorso, [[0.146, -0.01], [0.138, 0.08], [0.158, 0.18], [0.196, 0.29], [0.214, 0.39], [0.206, 0.48], [0.164, 0.555], [0.106, 0.61]], steel, gold, MAT_METAL, 1.08, 0.76);
  bTorso.addLathe(0, 0.048, 0, [[0.184, 0], [0.184, 0.052]], 18, leather, MAT_LEATHER, 1.04, 0.76);
  bTorso.addBox(0, 0.074, 0.146, 0.064, 0.054, 0.022, gold, MAT_METAL);
  buildClosedPelvisAndMantle(bTorso, steel, darkSteel, gold, crimson, darkCrimson, chainmail, MAT_METAL, false);

  const bHead = createMeshBuilder();
  buildHelm(bHead, steel, gold, 0.070, null);
  // Horsehair crest sweeping back from the comb
  bHead.addShell((u, v) => {
    const a = u * TAU, t = lerp(-0.25, 2.05, v), r = 0.040 * Math.pow(Math.sin(PI * clamp(v, 0.02, 0.98)), 0.5) * (1 + 0.16 * Math.sin(a * 7 + v * 14)), R = Math.sin(a) * r + 0.014 * Math.sin(v * PI);
    return [Math.cos(a) * r * 0.55, 0.200 + Math.cos(t) * (0.150 + R), -0.008 - Math.sin(t) * (0.150 + R)];
  }, 18, 20, crimson, MAT_FABRIC);
  const warriorBody = {
    torso: bTorso.build(gl), head: bHead.build(gl),
    cape: buildCape(gl, crimson, darkCrimson, false),
    armUR: buildArmUpper(gl, -1, steel, darkSteel, gold, chainmail, MAT_METAL, false, 'knight'),
    armUL: buildArmUpper(gl,  1, steel, darkSteel, gold, chainmail, MAT_METAL, false, 'knight'),
    armFR: buildArmFore(gl, -1, steel, darkSteel, gold, chainmail, MAT_METAL, false),
    armFL: buildArmFore(gl,  1, steel, darkSteel, gold, chainmail, MAT_METAL, false),
    legUR: buildLegUpper(gl, -1, steel, darkSteel, gold, chainmail, MAT_METAL, false),
    legUL: buildLegUpper(gl,  1, steel, darkSteel, gold, chainmail, MAT_METAL, false),
    legL: buildLegLower(gl, steel, darkSteel, gold, MAT_METAL, false),
    foot: buildFoot(gl, steel, darkSteel, MAT_METAL, false)
  };

  // --- 2. MAGE BODY (Layered Arcane Shoulder Mantle, Waist Grimoire & Scroll, Rune Trim & Mystic Hood) ---
  const indigo = [0.105, 0.125, 0.235], darkIndigo = [0.062, 0.072, 0.140], runeCyan = [0.35, 0.80, 1.0];
  const parchment = [0.76, 0.68, 0.50];
  const mTorso = createMeshBuilder();
  mTorso.addLathe(0, -0.02, 0, [
    [0.156, 0.0], [0.140, 0.10], [0.168, 0.24], [0.222, 0.46], [0.178, 0.59], [0.116, 0.67]
  ], 18, indigo, MAT_FABRIC, 1.02, 0.72);
  // Two-tiered layered arcane shoulder mantle + gold-trimmed mystic collar + luminous chest sigil
  mTorso.addLathe(0, 0.41, 0, [[0.270, 0], [0.246, 0.06], [0.205, 0.125]], 18, darkIndigo, MAT_FABRIC, 1.08, 0.78);
  mTorso.addLathe(0, 0.40, 0, [[0.273, 0], [0.270, 0.018]], 18, gold, MAT_METAL, 1.08, 0.78);
  mTorso.addLathe(0, 0.49, 0, [[0.214, 0], [0.198, 0.072], [0.146, 0.132]], 18, gold, MAT_METAL, 1.02, 0.74);
  mTorso.addSphere(0, 0.42, 0.205, 0.016, 0.016, 0.010, 12, 6, runeCyan, MAT_EMISSIVE);
  mTorso.addSphere(0, 0.42, 0.198, 0.027, 0.027, 0.010, 14, 6, gold, MAT_METAL);
  // Leather belt + brass buckle + strapped hip grimoire tome (right) + rolled arcane scroll (left)
  mTorso.addLathe(0, 0.03, 0, [[0.170, 0], [0.170, 0.056]], 16, leather, MAT_LEATHER, 1.04, 0.74);
  mTorso.addBox(0, 0.058, 0.136, 0.054, 0.048, 0.022, gold, MAT_METAL);
  // Spellbook grimoire at right hip
  mTorso.addRotZBox(-0.202, -0.04, 0.042, 0.056, 0.165, 0.125, -0.18, [0.24, 0.10, 0.08], MAT_LEATHER);
  mTorso.addRotZBox(-0.208, -0.04, 0.042, 0.036, 0.150, 0.112, -0.18, parchment, MAT_FABRIC);
  mTorso.addRotZBox(-0.232, -0.04, 0.042, 0.008, 0.026, 0.010, -0.18, runeCyan, MAT_EMISSIVE);
  // Rolled arcane scroll at left hip
  mTorso.addTubeSeg(0.185, -0.01, -0.04, 0.215, -0.08, 0.09, 0.024, 0.024, 8, parchment, MAT_FABRIC);
  mTorso.addSphere(0.185, -0.01, -0.04, 0.026, 0.026, 0.026, 6, 4, gold, MAT_METAL);
  mTorso.addSphere(0.215, -0.08,  0.09, 0.026, 0.026, 0.026, 6, 4, gold, MAT_METAL);
  // Flowing layered indigo lower robe + gold rune trim bands
  const robe = (a, v) => 1 + 0.055 * Math.sin(a * 10 + v * 2) * (1 - v);
  mTorso.addSculpt(0, 0, 0, [[0.276, -0.42], [0.240, -0.24], [0.206, -0.10], [0.176, 0.02]], 56, 14, darkIndigo, MAT_FABRIC, 1.02, 0.84, robe, 0.008);
  mTorso.addSculpt(0, 0, 0, [[0.279, -0.424], [0.277, -0.400]], 56, 2, gold, MAT_FABRIC, 1.02, 0.84, (a) => robe(a, 0), 0.010);
  mTorso.addTaperBox(0, -0.28, 0.168, 0.145, 0.022, 0.102, 0.022, 0.34, indigo, MAT_FABRIC);
  mTorso.addBox(0, -0.20, 0.178, 0.042, 0.24, 0.014, gold, MAT_METAL);
  mTorso.addBox(0, -0.25, 0.182, 0.022, 0.036, 0.012, runeCyan, MAT_EMISSIVE);
  const mHead = createMeshBuilder();
  buildHood(mHead, indigo, [0.13, 0.095, 0.065], runeCyan, 0.05);
  const mageBody = {
    torso: mTorso.build(gl), head: mHead.build(gl),
    cape: buildCape(gl, indigo, darkIndigo, false),
    armUR: buildArmUpper(gl, -1, indigo, darkIndigo, gold, darkIndigo, MAT_FABRIC, false, 'mage'),
    armUL: buildArmUpper(gl,  1, indigo, darkIndigo, gold, darkIndigo, MAT_FABRIC, false, 'mage'),
    armFR: buildArmFore(gl, -1, darkIndigo, leather, gold, chainmail, MAT_LEATHER, false, 'mage'),
    armFL: buildArmFore(gl,  1, darkIndigo, leather, gold, chainmail, MAT_LEATHER, false, 'mage'),
    legUR: buildLegUpper(gl, -1, darkIndigo, leather, gold, chainmail, MAT_LEATHER, false),
    legUL: buildLegUpper(gl,  1, darkIndigo, leather, gold, chainmail, MAT_LEATHER, false),
    legL: buildLegLower(gl, leather, darkSteel, gold, MAT_LEATHER, false),
    foot: buildFoot(gl, leather, darkSteel, MAT_LEATHER, false)
  };

  // --- 3. ARCHER BODY (Layered Brigandine Leather Vest, Sculpted Hood Cowl, Bracer & Back Quiver) ---
  const moss = [0.058, 0.076, 0.050], darkMoss = [0.036, 0.046, 0.034], hose = [0.095, 0.075, 0.058], tanLeather = [0.20, 0.125, 0.075];
  const darkLeather = [0.20, 0.12, 0.08];
  const aTorso = createMeshBuilder();
  aTorso.addLathe(0, -0.01, 0, [
    [0.158, 0.0], [0.150, 0.09], [0.162, 0.20], [0.204, 0.35], [0.228, 0.47], [0.166, 0.60], [0.114, 0.68]
  ], 28, moss, MAT_FABRIC, 1.02, 0.78);
  // Layered brigandine leather vest cleanly above belt (ZERO belt z-fighting!) + brass rivets + baldric
  aTorso.addLathe(0, 0.105, 0, [
    [0.168, 0.0], [0.194, 0.14], [0.232, 0.32], [0.198, 0.41]
  ], 28, darkLeather, MAT_LEATHER, 1.03, 0.81);
  for (let row = 0; row < 3; row++) {
    const ry = 0.19 + row * 0.09;
    for (const sx0 of [-0.075, 0, 0.075]) {
      aTorso.addSphere(sx0, ry, 0.150 + row * 0.017, 0.009, 0.009, 0.008, 5, 3, gold, MAT_METAL);
    }
  }
  aTorso.addRotZBox(0, 0.31, 0.0, 0.058, 0.48, 0.312, -0.62, tanLeather, MAT_LEATHER);
  aTorso.addLathe(0, 0.048, 0, [[0.184, 0], [0.184, 0.054]], 18, tanLeather, MAT_LEATHER, 1.04, 0.76);
  aTorso.addBox(0, 0.074, 0.146, 0.054, 0.048, 0.020, gold, MAT_METAL);
  aTorso.addBox(0.186, 0.01, 0.04, 0.054, 0.088, 0.084, tanLeather, MAT_LEATHER);
  // Prominent diagonal back quiver seated cleanly outside thin cloak packed with 5 fletched arrows
  aTorso.addTubeSeg(0.022, 0.20, -0.244, -0.165, 0.58, -0.262, 0.056, 0.072, 14, darkLeather, MAT_LEATHER);
  for (const k of [0.42, 0.68]) aTorso.addTubeSeg(0.12 - 0.285 * k, 0.58 * k, -0.235 - 0.027 * k, 0.12 - 0.285 * (k + 0.06), 0.58 * (k + 0.06), -0.236 - 0.027 * k, 0.062 + 0.012 * k, 0.063 + 0.012 * k, 14, tanLeather, MAT_LEATHER);
  aTorso.addTubeSeg(-0.150, 0.550, -0.260, -0.168, 0.586, -0.262, 0.074, 0.076, 14, gold, MAT_METAL);
  aTorso.addSphere(0.022, 0.20, -0.244, 0.056, 0.056, 0.056, 12, 6, darkLeather, MAT_LEATHER);
  for (let q = 0; q < 5; q++) {
    const qa = (q / 5) * TAU;
    const ox = Math.cos(qa) * 0.030, oz = Math.sin(qa) * 0.024;
    const ax0 = -0.15 + ox * 0.7, ay0 = 0.54, az0 = -0.260 + oz * 0.7;
    const ax1 = -0.25 + ox * 1.4, ay1 = 0.75 + (q % 2) * 0.03, az1 = -0.268 + oz * 1.4;
    aTorso.addTubeSeg(ax0, ay0, az0, ax1, ay1, az1, 0.006, 0.006, 5, [0.68, 0.52, 0.28], MAT_WOOD);
    aTorso.addBox(ax1, ay1 - 0.02, az1, 0.014, 0.075, 0.030, q % 2 === 0 ? [0.94, 0.92, 0.82] : [0.42, 0.14, 0.10], MAT_FABRIC);
  }
  buildClosedPelvisAndMantle(aTorso, tanLeather, darkMoss, gold, moss, darkMoss, chainmail, MAT_LEATHER, false);
  // Sculpted Ranger Hood Cowl (soft draped neck collar + overhanging brow + softly drooping back tail)
  const aHead = createMeshBuilder();
  buildHood(aHead, darkMoss, moss, [0.95, 0.85, 0.55], 0.06);
  const archerBody = {
    torso: aTorso.build(gl), head: aHead.build(gl),
    cape: buildCape(gl, moss, darkMoss, false),
    armUR: buildArmUpper(gl, -1, moss, darkMoss, tanLeather, darkMoss, MAT_LEATHER, false, 'archer'),
    armUL: buildArmUpper(gl,  1, moss, darkMoss, tanLeather, darkMoss, MAT_LEATHER, false, 'archer'),
    armFR: buildArmFore(gl, -1, tanLeather, darkMoss, gold, darkMoss, MAT_LEATHER, false, 'archer'),
    armFL: buildArmFore(gl,  1, tanLeather, darkMoss, gold, darkMoss, MAT_LEATHER, false, 'archer'),
    legUR: buildLegUpper(gl, -1, hose, darkLeather, gold, darkMoss, MAT_LEATHER, false),
    legUL: buildLegUpper(gl,  1, hose, darkLeather, gold, darkMoss, MAT_LEATHER, false),
    legL: buildLegLower(gl, hose, darkLeather, gold, MAT_LEATHER, false),
    foot: buildFoot(gl, darkLeather, hose, MAT_LEATHER, false)
  };

  // --- 4. ALL 15 WEAPONS, STAFFS, BOWS, DYNAMIC BOWSTRINGS & STATUS MESHES ---
  const mkWep = (fn) => { const b = createMeshBuilder(); fn(b); return b.build(gl); };
  const weapons = {
    sword_1h:      mkWep((b) => b.addSword(1.16, 0.038, [0.80,0.84,0.90], gold, leather, null)),
    greatsword_2h: mkWep((b) => b.addSword(1.58, 0.054, [0.82,0.86,0.92], [0.46,0.48,0.55], leather, [0.92,0.42,0.14])),
    dual_swords:   mkWep((b) => b.addSword(0.94, 0.033, [0.82,0.86,0.92], gold, leather, [0.45,0.82,1.0])),
    mace_1h:       mkWep((b) => b.addMace(0.92, 0.92, steel, leather, [0.30, 0.31, 0.34], null)),
    giant_mace_2h: mkWep((b) => b.addMace(1.52, 1.48, darkSteel, leather, gold, [1.0,0.46,0.12])),
    staff_fire:      mkWep((b) => b.addStaff(1.62, [0.22,0.12,0.08], gold, [1.0,0.38,0.10])),
    staff_ice:       mkWep((b) => b.addStaff(1.62, [0.16,0.22,0.28], steel, [0.42,0.90,1.0])),
    staff_water:     mkWep((b) => b.addStaff(1.62, [0.12,0.20,0.24], [0.58,0.68,0.78], [0.26,0.66,1.0])),
    staff_lightning: mkWep((b) => b.addStaff(1.62, [0.18,0.14,0.24], gold, [0.86,0.72,1.0])),
    bow_common:    mkWep((b) => b.addBow(1.36, [0.38,0.24,0.13], gold, null, true)),
    bow_fast:      mkWep((b) => b.addBow(1.22, [0.46,0.30,0.17], steel, [1.0,0.85,0.42], true)),
    bow_great:     mkWep((b) => b.addBow(1.74, [0.26,0.17,0.12], gold, [1.0,0.48,0.14], true)),
    bow_magic:     mkWep((b) => b.addBow(1.40, [0.14,0.22,0.38], [0.68,0.78,0.92], [0.32,0.76,1.0], true)),
    bow_lightning: mkWep((b) => b.addBow(1.26, [0.24,0.18,0.32], gold, [0.84,0.72,1.0], true)),
    bow_vine:      mkWep((b) => b.addBow(1.46, [0.18,0.42,0.16], [0.46,0.74,0.26], [0.36,0.96,0.38], true))
  };

  return {
    bodies: { warrior: warriorBody, mage: mageBody, archer: archerBody },
    weapons,
    // Reward card illustrations: iron heart, rune stone, gauntlet, flask, war hammer
    relics: {
      hp: mkWep((b) => {
        const H = (g) => (u, v) => {
          const a = u * TAU, k = Math.pow(Math.sin(PI * clamp(v, 1e-6, 1 - 1e-6)), 0.55) * 0.026 * g;
          return [Math.pow(Math.sin(a), 3) * 14.5 * k, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * k, -Math.cos(v * PI) * 0.2 * g];
        };
        b.addShell(H(1), 48, 16, [0.30, 0.27, 0.27], MAT_METAL);
        // Fire showing through the cracks, two riveted bands
        const Z = [[-0.02, 0.17, -0.09, 0.03], [-0.09, 0.03, 0.02, -0.08], [0.02, -0.08, -0.04, -0.25], [-0.09, 0.03, -0.24, 0.08], [0.02, -0.08, 0.17, -0.02], [0.17, -0.02, 0.24, 0.10]];
        const z = (x, y) => 0.205 - 0.75 * (x * x + y * y) * (0.6 + Math.abs(x));
        for (const q of Z) b.addTubeSeg(q[0], q[1], z(q[0], q[1]), q[2], q[3], z(q[2], q[3]), 0.007, 0.004, 6, [0.55, 0.07, 0.012], MAT_EMISSIVE);
        b.addLathe(0, 0.10, 0, [[0.07, 0], [0.085, 0.10], [0.06, 0.24], [0.075, 0.30]], 16, darkSteel, MAT_METAL);
      }),
      atk: mkWep((b) => {
        b.addTaperBox(0, -0.5, 0, 0.44, 0.20, 0.30, 0.12, 0.92, [0.20, 0.19, 0.21], MAT_CREATURE);
        for (const q of [[0, -0.26, 0, 0.30], [0, 0.04, -0.12, 0.13], [0.0, -0.10, 0.12, 0.13], [-0.12, 0.13, -0.12, 0.04], [0.12, -0.19, 0.12, -0.10]]) b.addTubeSeg(q[0], q[1], 0.092, q[2], q[3], 0.080, 0.014, 0.014, 6, [1.0, 0.34, 0.08], MAT_EMISSIVE);
        for (const y of [-0.42, 0.34]) b.addTaperBox(0, y, 0, y > 0 ? 0.36 : 0.46, y > 0 ? 0.16 : 0.22, y > 0 ? 0.35 : 0.45, y > 0 ? 0.155 : 0.215, 0.05, gold, MAT_METAL);
      }),
      spd: mkWep((b) => {
        // Bronze wing: three rows of overlapping feathers fanning out of a clasp
        for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) {
          const a = 0.10 + i * 0.175 + r * 0.05, L = (0.98 - i * 0.062) * (1 - r * 0.27), c = Math.cos(a), s = Math.sin(a);
          b.addShell((u, v) => {
            const w = (u - 0.5) * 0.17 * Math.pow(Math.sin(PI * (0.10 + 0.88 * v)), 0.6), q = v * L, d = v * v * 0.16;
            return [-0.36 + c * w + s * q + d, -0.34 - s * w + c * q - d * 0.4, r * 0.035 + i * 0.006 - Math.abs(u - 0.5) * 0.05 + 0.05 * Math.sin(v * 3)];
          }, 8, 10, r & 1 ? [0.80, 0.83, 0.88] : [0.62, 0.70, 0.80], MAT_METAL, 0.006);
        }
        b.addSphere(-0.34, -0.33, 0.09, 0.115, 0.115, 0.05, 24, 10, gold, MAT_METAL);
        b.addSphere(-0.34, -0.33, 0.135, 0.055, 0.055, 0.03, 18, 8, [0.30, 0.80, 1.0], MAT_EMISSIVE);
      }),
      sp: mkWep((b) => {
        b.addSculpt(0, -0.4, 0, [[0.002, 0], [0.16, 0.01], [0.25, 0.10], [0.27, 0.24], [0.20, 0.38], [0.09, 0.46]], 48, 24, [0.13, 0.036, 0.004], MAT_EMISSIVE, 1, 1, () => 1);
        b.addLathe(0, 0.05, 0, [[0.09, 0], [0.075, 0.12], [0.10, 0.20], [0.09, 0.22]], 20, steel, MAT_METAL);
        b.addLathe(0, 0.25, 0, [[0.07, 0], [0.065, 0.12], [0, 0.13]], 14, [0.42, 0.28, 0.16], MAT_WOOD);
        for (const q of [[0.262, 0.10], [0.282, 0.22], [0.215, 0.37]]) b.addLathe(0, q[1] - 0.40, 0, [[q[0], 0], [q[0] + 0.012, 0.014], [q[0], 0.028]], 28, gold, MAT_METAL);
      }),
      post: mkWep((b) => {
        b.addBox(0, 0.26, 0, 0.42, 0.26, 0.24, steel, MAT_METAL);
        for (const s of [-1, 1]) b.addBox(s * 0.25, 0.26, 0, 0.10, 0.32, 0.30, darkSteel, MAT_METAL);
        b.addBox(0, 0.26, 0, 0.10, 0.31, 0.29, gold, MAT_METAL);
        b.addTubeSeg(0, -0.6, 0, 0, 0.44, 0, 0.034, 0.030, 12, [0.34, 0.21, 0.12], MAT_WOOD);
        b.addLathe(0, -0.34, 0, [[0.036, 0], [0.042, 0.02], [0.042, 0.22], [0.036, 0.24]], 12, leather, MAT_LEATHER);
      })
    },
    shield: mkWep((b) => b.addHeaterShield(0.48, 0.64, navy, steel, gold)),
    dualOff: mkWep((b) => b.addSword(0.90, 0.032, [0.82,0.86,0.92], gold, leather, [0.45,0.82,1.0])),
    arrow: mkWep((b) => b.addArrow(0.82, [0.68,0.52,0.28], steel, [0.94,0.92,0.84], null)),
    nockedArrow: mkWep((b) => b.addArrow(0.98, [0.76,0.60,0.34], steel, [0.97,0.95,0.88], [0.92,1.0,0.78])),
    bowStrIdle: mkWep((b) => b.addBowString(1.0, 0.04 - 0.32 + 0.22 * 0.26, [0.94,0.90,0.78], 0.0)),
    bowStrDrawn: mkWep((b) => b.addBowString(1.0, -0.56, [0.98,0.95,0.84], 0.06)),
    vineCoil: mkWep((b) => b.addVineCoil(0.44, 1.52)),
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
  const mailCol = [0.40, 0.41, 0.44];
  const helmStyle = isGolem ? 0 : (isWraith ? 1 : rng.int(0, 2));

  const scaleMul = isBoss ? 1.18 : rng.range(0.98, 1.06);
  const sx = arch.scale[0] * scaleMul;
  const sy = arch.scale[1] * scaleMul;
  const sz = arch.scale[2] * scaleMul;
  const bodyMat = isGolem ? MAT_CREATURE : MAT_METAL;
  const style = isWraith ? 'wraith' : (isGolem ? 'golem' : 'knight');

  // Distinct Archetype Torso Silhouette: full armored Gothic Wraith vs beveled Colossus vs Gothic Knight!
  const bTorso = createMeshBuilder();
  if (isGolem) {
    buildCuirass(bTorso, [[0.206, -0.02], [0.198, 0.09], [0.216, 0.19], [0.252, 0.31], [0.278, 0.42], [0.276, 0.51], [0.228, 0.60], [0.140, 0.66]], metalCol, accentCol, bodyMat, 1.16, 0.80);
    // Overlapping belly lames, bolted chest plates and a riveted gorget break up the barrel
    for (let k = 0; k < 4; k++) { const y = 0.10 + k * 0.045, r = 0.200 + k * k * 0.004; bTorso.addLathe(0, y, 0, [[r + 0.014, 0], [r + 0.022, 0.012], [r + 0.010, 0.052]], 32, k & 1 ? darkMetal : metalCol, MAT_METAL, 1.16, 0.82); }
    for (const s of [-1, 1]) {
      bTorso.addShell((u, v) => {
        const a = s * lerp(0.34, 1.02, u), y = lerp(0.295 + 0.05 * u * u, 0.520, v), r = 0.278 + 0.028 * Math.pow(Math.sin(PI * clamp(v, 0.03, 0.97)) * Math.sin(PI * clamp(u, 0.03, 0.97)), 0.35) - Math.abs(y - 0.45) * 0.25;
        return [Math.sin(a) * r * 1.16, y, Math.cos(a) * r * 0.84];
      }, 14, 12, metalCol, MAT_METAL, 0.012);
      for (let k = 0; k < 6; k++) { const a = s * (k < 3 ? 0.43 : 0.90), y = 0.345 + (k % 3) * 0.070, r = 0.303 - Math.abs(y - 0.45) * 0.25; bTorso.addSphere(Math.sin(a) * r * 1.16, y, Math.cos(a) * r * 0.84, 0.014, 0.014, 0.012, 8, 5, accentCol, MAT_METAL); }
    }
    bTorso.addLathe(0, 0.585, 0, [[0.235, 0], [0.215, 0.05], [0.150, 0.11], [0.165, 0.125]], 32, accentCol, MAT_METAL, 1.16, 0.80);
    // Furnace core burning behind an octagonal bronze bezel
    const ring = (R, w, z, c, mt, q) => bTorso.addShell((u, v) => { const a = u * TAU, t = v * TAU, k = R + Math.cos(t) * w; return [Math.cos(a) * k, 0.40 - Math.sin(a) * k, z + Math.sin(t) * w * q]; }, 32, 8, c, mt);
    ring(0.084, 0.020, 0.224, accentCol, MAT_METAL, 1.6);
    for (const q of [[-0.034, 0.142], [0, 0.166], [0.034, 0.142]]) bTorso.addBox(q[0], 0.40, 0.250, 0.013, q[1], 0.013, darkMetal, MAT_METAL);
    bTorso.addSphere(0, 0.40, 0.222, 0.078, 0.078, 0.020, 24, 10, [glowCol[0] * 0.55, glowCol[1] * 0.4, glowCol[2] * 0.35], MAT_EMISSIVE);
  } else {
    const k = isWraith ? 0.93 : 1.10;
    buildCuirass(bTorso, [[0.156, -0.02], [0.150, 0.08], [0.166, 0.18], [0.200, 0.30], [0.226, 0.41], [0.214, 0.49], [0.166, 0.56], [0.106, 0.62]].map((q) => [q[0] * k, q[1]]), metalCol, accentCol, MAT_METAL, 1.08, 0.76);
  }
  for (const s of [-1, 1]) bTorso.addSphere(s * (isGolem ? 0.262 : 0.180), 0.525, 0, isGolem ? 0.125 : 0.098, 0.100, 0.096, 12, 8, isGolem ? darkMetal : mailCol, isGolem ? bodyMat : MAT_MAIL);
    const beltR = isWraith ? 0.184 : (isGolem ? 0.228 : 0.188);
  bTorso.addLathe(0, 0.048, 0, [[beltR, 0], [beltR, 0.056]], 18, darkMetal, MAT_METAL, 1.05, 0.77);
  buildClosedPelvisAndMantle(bTorso, metalCol, darkMetal, accentCol, clothCol, darkCloth, mailCol, bodyMat, isWraith);

  // Distinct Enemy Helms: Sculpted Gothic Dark-Iron Dread-Helm & 3D Forged Crown (Wraith) vs Cathedral Greathelm (Knight/Golem)
  const bHead = createMeshBuilder();
  buildHelm(bHead, metalCol, accentCol, isWraith ? 0.034 : (isGolem ? 0.028 : 0.060), glowCol);
  if (isWraith || isBoss) {
    // Forged crown: beaten band and nine uneven thorns
    bHead.addLathe(0, 0.232, -0.008, [[0.120, 0], [0.128, 0.012], [0.126, 0.036], [0.118, 0.040]], 28, accentCol, MAT_METAL, 0.98, 1.17);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + PI * 0.5, h = (k % 2 ? 0.085 : 0.150) * (isBoss ? 1.25 : 1);
      const x = Math.cos(a) * 0.121, z = Math.sin(a) * 0.144 - 0.008;
      bHead.addTubeSeg(x, 0.262, z, x * 1.22, 0.262 + h, z * 1.22, 0.012, 0.0015, 6, accentCol, MAT_METAL);
    }
  }
  if (helmStyle === 0 && !isWraith) {
    // Curved horns tapering in one continuous sweep
    for (const s of [-1, 1]) {
      bHead.addShell((u, v) => {
        const a = u * TAU, r = 0.034 * (1 - v * 0.96) * (1 + 0.05 * Math.sin(v * 60)), t = v * 1.75;
        const x = 0.095 + Math.sin(t) * 0.165, y = 0.255 + (1 - Math.cos(t)) * 0.165, nx = Math.sin(t), ny = -Math.cos(t);
        return [s * (x + nx * Math.cos(a) * r), y + ny * Math.cos(a) * r, Math.sin(a) * r * s + 0.01 + v * v * 0.05];
      }, 12, 18, [0.30, 0.26, 0.20], MAT_LEATHER);
    }
  } else if (helmStyle === 2) {
    bHead.addSculpt(0, 0.30, -0.02, [[0.03, 0], [0.022, 0.05], [0.004, 0.10]], 16, 6, accentCol, MAT_METAL, 0.5, 4.2);
  }

  const bWep = createMeshBuilder();
  const gripCol = [0.18, 0.12, 0.09], haft = [0.26, 0.17, 0.10], bladeCol = [0.62, 0.65, 0.70];
  if (arch.weapon === 'greatsword') {
    bWep.addSword(1.52, 0.052, [0.74, 0.78, 0.84], accentCol, gripCol, glowCol);
  } else if (arch.weapon === 'axe') {
    bWep.addCylinder(0, -0.25, 0, 0.026, 0.030, 1.50, 14, haft, MAT_WOOD);
    for (const y of [-0.27, 0.70, 1.20]) bWep.addSculpt(0, y, 0, [[0.030, 0], [0.040, 0.012], [0.040, 0.030], [0.030, 0.042]], 18, 5, accentCol, MAT_METAL);
    bWep.addAxe(1, 0.98, 0.36, 0.13, 0.52, 0.030, bladeCol); bWep.addAxe(-1, 0.98, 0.30, 0.13, 0.44, 0.030, bladeCol);
    bWep.addTaperBox(0, 0.86, 0, 0.078, 0.076, 0.070, 0.070, 0.26, accentCol, MAT_METAL);
    bWep.addSphere(0, 0.98, 0, 0.020, 0.030, 0.043, 12, 6, glowCol, MAT_EMISSIVE);
  } else if (arch.weapon === 'halberd') {
    bWep.addCylinder(0, -0.55, 0, 0.022, 0.024, 2.36, 14, haft, MAT_WOOD);
    for (const y of [-0.57, 1.18, 1.44, 1.78]) bWep.addSculpt(0, y, 0, [[0.025, 0], [0.034, 0.010], [0.034, 0.026], [0.025, 0.036]], 18, 5, accentCol, MAT_METAL);
    for (const s of [-1, 1]) bWep.addBox(0, 1.32, s * 0.023, 0.018, 0.27, 0.008, accentCol, MAT_METAL);
    bWep.addAxe(1, 1.62, 0.27, 0.12, 0.40, 0.024, bladeCol);
    // Rear beak and leaf spear point
    bWep.addShell((u, v) => { const a = u * TAU, r = 0.030 * (1 - v) + 0.001; return [-0.02 - v * 0.20, 1.63 - v * v * 0.07 + Math.cos(a) * r, Math.sin(a) * r * 0.55]; }, 10, 8, bladeCol, MAT_BLADE);
    bWep.addShell((u, v) => { const a = u * TAU, r = 0.040 * Math.pow(Math.sin(PI * Math.min(0.12 + v * 0.88, 1)), 0.8) * (1 - v * 0.35) + 0.001; return [Math.cos(a) * r, 1.80 + v * 0.42, Math.sin(a) * r * 0.34]; }, 12, 12, bladeCol, MAT_BLADE);
    bWep.addBox(0, 1.62, 0, 0.022, 0.05, 0.054, glowCol, MAT_EMISSIVE);
  } else if (arch.weapon === 'hammer') {
    // Monumental 6-Flanged War Mace with bright contrasting forged flanges
    bWep.addCylinder(0, -0.42, 0, 0.030, 0.036, 1.50, 14, haft, MAT_WOOD);
    bWep.addCylinder(0, -0.30, 0, 0.034, 0.034, 0.52, 14, gripCol, MAT_LEATHER);
    bWep.addLathe(0, -0.46, 0, [[0,0],[0.058,0.032],[0.036,0.070]], 8, accentCol, MAT_METAL);
    bWep.addLathe(0, 0.92, 0, [
      [0.052, 0.0], [0.090, 0.10], [0.098, 0.26], [0.072, 0.40], [0.040, 0.48]
    ], 8, darkMetal, bodyMat);
    bWep.addSculpt(0, 0.98, 0, [[0.060, -0.03], [0.128, 0.02], [0.140, 0.05], [0.134, 0.20], [0.140, 0.35], [0.128, 0.38], [0.050, 0.42], [0.002, 0.43]], 32, 24, darkMetal, MAT_METAL, 1, 1, () => 1);
    for (const y of [1.03, 1.33]) bWep.addLathe(0, y - 0.02, 0, [[0.138, 0], [0.154, 0.008], [0.154, 0.032], [0.138, 0.040]], 28, accentCol, MAT_METAL);
    // Hand-forged spikes in staggered rows
    for (let f = 0; f < 24; f++) {
      const a = (f % 8 + (f >> 3) * 0.5) / 8 * TAU, y = 1.09 + (f >> 3) * 0.09, c = Math.cos(a), s = Math.sin(a);
      bWep.addTubeSeg(c * 0.12, y, s * 0.12, c * 0.236, y + 0.006, s * 0.236, 0.027, 0.002, 6, bladeCol, MAT_METAL);
    }
    bWep.addLathe(0, 1.38, 0, [[0.050, 0], [0.040, 0.04], [0.001, 0.20]], 10, bladeCol, MAT_METAL);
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
  const armW = isWraith ? 0.184 : (isGolem ? 0.325 : 0.268);
  const meshes = {
    torso: bTorso.build(gl), head: bHead.build(gl),
    cape: buildCape(gl, clothCol, darkCloth, isWraith),
    armUR: buildArmUpper(gl, -1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy, style),
    armUL: buildArmUpper(gl,  1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy, style),
    armFR: buildArmFore(gl, -1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy, style),
    armFL: buildArmFore(gl,  1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy, style),
    legUR: buildLegUpper(gl, -1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy),
    legUL: buildLegUpper(gl,  1, metalCol, darkMetal, accentCol, mailCol, bodyMat, heavy),
    legL: buildLegLower(gl, metalCol, darkMetal, accentCol, bodyMat, heavy),
    foot: buildFoot(gl, metalCol, darkMetal, bodyMat, heavy),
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
    hitFlash: 0, deadTimer: 0, jumpY: 0, lastAtk: '', attackCount: 0,
    freezeTimer: 0, frostStacks: 0, slowTimer: 0, shockTimer: 0, vineTimer: 0, vineStacks: 0,
    snapPose: true, sp: 100, meshes,
    wepTipWorld: new Float32Array(3), wepBaseWorld: new Float32Array(3),
    dispose() {
      for (const k in meshes) if (meshes[k] && meshes[k].vao) disposeMesh(gl, meshes[k]);
    }
  };
}
