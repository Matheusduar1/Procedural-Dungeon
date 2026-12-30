// 05_rig.js - Character animation: key-pose clips, inertial blending, foot planting + limb IK, verlet cape, hit springs
'use strict';

// Pose channels: 0 hip height, 1 pitch, 2 yaw, 3 roll, 4 head pitch | right hand 5-7 xyz (torso space), 8-9 blade azimuth/elevation (facing space)
// left hand 10-12 xyz, 13-14 off-hand azimuth/elevation | 15 stance split (left foot forward +), 16 hip shift forward
const NP = 17;
const GUARD = {
  '1h':  [0.96, 0.07, 0.12, 0, 0, -0.38, 0.04, 0.28, -0.12, 0.48, 0.32, 0.12, 0.32, 0.25, 0, 0.24, 0],
  '2h':  [0.95, 0.09, 0.22, 0, 0, -0.18, 0.04, 0.34, -0.25, 0.72, 0.10, 0.0, 0.30, 0, 0, 0.32, 0],
  pole:  [0.95, 0.10, -0.30, 0, 0, -0.30, 0.06, 0.20, 0.05, 0.42, 0.16, 0.2, 0.40, 0, 0, 0.36, 0],
  dual:  [0.94, 0.12, 0.05, 0, 0, -0.38, 0.02, 0.28, -0.25, 0.30, 0.38, 0.02, 0.28, 0.25, 0.30, 0.26, 0],
  staff: [0.97, 0.05, 0.10, 0, 0, -0.38, 0.12, 0.30, 0, 1.42, 0.30, 0.0, 0.16, 0, 0, 0.18, 0],
  bow:   [0.97, 0.06, -0.20, 0, 0, -0.32, -0.02, 0.16, 0, 0, 0.34, 0.02, 0.28, 0.35, -0.55, 0.22, 0]
};
const RUN = {
  '1h':  [0.93, 0.20, 0, 0, 0, -0.42, -0.02, -0.06, -2.75, -0.22, 0.34, 0.16, 0.22, 0.7, 0, 0, 0],
  '2h':  [0.93, 0.20, 0, 0, 0, -0.24, 0.26, 0.26, -0.2, 2.45, 0.12, 0.2, 0.30, 0, 0, 0, 0],
  dual:  [0.92, 0.26, 0, 0, 0, -0.42, 0.02, -0.08, -2.7, -0.15, 0.42, 0.02, -0.08, 2.7, -0.15, 0, 0],
  staff: [0.94, 0.17, 0, 0, 0, -0.38, 0.12, 0.18, -0.2, 1.05, 0.34, 0.08, 0.12, 0, 0, 0, 0],
  bow:   [0.94, 0.17, 0, 0, 0, -0.34, 0.06, 0.12, 0, 0, 0.38, 0.06, 0.12, 0.3, -0.35, 0, 0]
};
RUN.pole = RUN['2h'];
// Strikes: [anticipation, contact time, contact, follow-through]
const SLASH = [
  [0.93, 0.02, -0.80, 0.06, 0, -0.52, 0.66, -0.14, -2.80, 0.60, 0.26, 0.24, 0.36, 0.3, 0, 0.45, -0.08], 0.40,
  [0.88, 0.22, 0.10, -0.06, 0, -0.20, 0.42, 0.58, -0.10, 0.06, 0.36, 0.08, 0.16, 0.6, 0, -0.10, 0.10],
  [0.86, 0.28, 0.76, -0.10, 0, 0.09, 0.15, 0.40, 2.05, -0.26, 0.42, 0.06, -0.02, 1.3, 0, -0.34, 0.13]];
const STRIKES = {
  slash: SLASH, cleave: SLASH, sweep: SLASH,
  back: [
    [0.92, 0.05, 0.82, -0.05, 0, 0.10, 0.50, 0.32, 2.45, 0.55, 0.38, 0.10, 0.04, 1.1, 0, -0.30, 0], 0.40,
    [0.88, 0.22, 0.00, 0.06, 0, -0.16, 0.42, 0.58, 0.10, 0.06, 0.38, 0.08, 0.12, 0.6, 0, 0.05, 0.10],
    [0.87, 0.24, -0.70, 0.10, 0, -0.52, 0.28, 0.32, -1.95, -0.10, 0.34, 0.10, 0.24, 0.1, 0, 0.36, 0.12]],
  slam: [
    [0.99, -0.22, -0.30, 0.04, -0.12, -0.24, 0.97, 0.00, -0.10, 2.35, 0.16, 0.66, 0.34, 0.2, 0, 0.42, -0.12], 0.42,
    [0.87, 0.34, 0.08, 0, 0, -0.12, 0.54, 0.60, 0, 0.40, 0.28, 0.20, 0.30, 0.5, 0, -0.20, 0.12],
    [0.78, 0.54, 0.16, 0, -0.30, -0.07, 0.10, 0.50, 0, -0.38, 0.36, 0.06, 0.12, 0.8, 0, -0.44, 0.16]],
  thrust: [
    [0.90, 0.10, -0.76, 0, 0, -0.36, 0.34, -0.18, 0.05, 0.04, 0.28, 0.32, 0.40, 0.2, 0, 0.50, -0.14], 0.45,
    [0.85, 0.28, 0.34, 0, -0.10, -0.10, 0.48, 0.61, 0, 0.02, 0.38, 0.08, -0.06, 1.1, 0, -0.56, 0.18],
    [0.85, 0.30, 0.42, 0, -0.10, -0.07, 0.46, 0.61, 0, 0, 0.38, 0.08, -0.08, 1.2, 0, -0.60, 0.20]],
  shieldbash: [
    [0.90, 0.10, 0.60, 0, 0, -0.42, 0.02, 0.18, -0.6, 0.3, 0.34, 0.34, 0.18, 0.2, 0, -0.44, -0.10], 0.45,
    [0.88, 0.32, -0.50, 0, -0.10, -0.46, 0.04, -0.06, -1.8, 0.1, 0.08, 0.44, 0.60, 0, 0, 0.44, 0.16],
    [0.88, 0.34, -0.56, 0, -0.10, -0.46, 0.04, -0.10, -2.0, 0.1, 0.06, 0.44, 0.60, 0, 0, 0.46, 0.18]],
  cross: [
    [0.96, -0.12, 0, 0, 0, -0.44, 0.82, -0.06, -2.80, 0.95, 0.44, 0.82, -0.06, 2.80, 0.95, 0.35, -0.08], 0.42,
    [0.87, 0.30, 0, 0, 0, -0.14, 0.42, 0.58, -0.15, 0.10, 0.14, 0.46, 0.58, 0.15, 0.10, -0.10, 0.10],
    [0.83, 0.40, 0, 0, -0.1, 0.05, 0.16, 0.42, 1.70, -0.25, -0.05, 0.22, 0.46, -1.70, -0.25, -0.34, 0.14]],
  uppercut: [
    [0.80, 0.32, -0.74, 0.10, 0, -0.50, -0.02, 0.02, -2.30, -0.32, 0.20, 0.10, 0.36, 0, 0, 0.50, -0.06], 0.42,
    [0.91, 0.06, 0.05, 0, 0, -0.18, 0.38, 0.60, -0.10, 0.10, 0.34, 0.14, 0.20, 0.6, 0, -0.10, 0.10],
    [0.99, -0.16, 0.66, -0.10, -0.12, -0.02, 0.82, 0.38, 0.90, 1.25, 0.42, 0.10, 0.02, 1.2, 0, -0.30, 0.10]],
  spin: [
    [0.88, 0.14, -1.25, 0, 0, -0.52, 0.42, 0.30, -2.40, 0.05, 0.46, 0.36, 0.26, 0.2, 0.05, 0.30, 0], 0.36,
    [0.86, 0.20, 1.50, 0, 0, -0.52, 0.40, 0.40, 0.40, -0.02, 0.50, 0.36, 0.36, 2.6, 0, 0.30, 0.05],
    [0.87, 0.18, 5.08, 0, 0, -0.50, 0.38, 0.36, 3.90, -0.05, 0.48, 0.34, 0.32, 6.2, 0, 0.30, 0.05]],
  staff: [
    [0.99, -0.08, -0.30, 0, -0.10, -0.32, 0.64, 0.20, -0.20, 1.55, 0.22, 0.44, 0.38, 0, 0, 0.30, -0.08], 0.30,
    [0.91, 0.18, 0.18, 0, 0, -0.16, 0.56, 0.58, 0, 0.72, 0.20, 0.50, 0.56, 0, 0, -0.30, 0.12],
    [0.91, 0.16, 0.16, 0, 0, -0.18, 0.54, 0.56, 0, 0.80, 0.26, 0.40, 0.46, 0, 0, -0.30, 0.11]]
};
STRIKES.quake = STRIKES.delay = STRIKES.leap = STRIKES.slam;
STRIKES.charge = STRIKES.doublethrust = STRIKES.thrust;
const BLOCK = [0.88, 0.15, 0.10, 0, 0, -0.38, 0.12, 0.10, -0.50, 0.95, 0.09, 0.36, 0.44, 0.02, 0, 0.40, 0];
const HURT = [0.90, -0.30, -0.22, 0.08, 0.2, -0.50, 0.18, 0.12, -1.3, 0.2, 0.50, 0.18, 0.12, 1.2, 0, -0.36, -0.10];
const KNEEL = [0.70, 0.44, 0.16, 0.08, 0.35, -0.34, -0.06, 0.42, -0.10, -0.72, 0.36, -0.04, 0.24, 0.5, -0.3, 0.62, 0];
const DRINK = [0.97, -0.04, 0.10, 0, -0.38, -0.40, 0.0, 0.18, -0.3, -0.1, 0.05, 0.70, 0.27, 1.5, 0, 0.20, 0];

const T_LEN = 0.47, S_LEN = 0.44, UA_LEN = 0.32, FA_LEN = 0.355, ANKLE = 0.098;
const JT = new Float32Array(3), BZ = new Float32Array(3), TV = new Float32Array(3), VA = new Float32Array(3), VB = new Float32Array(3), VD = new Float32Array(3);

// Rigid bone: origin a, -Y towards b, +Z as close as possible to the hint
function bone(o, ax, ay, az, bx, by, bz, hx, hy, hz, sx, sy) {
  let yx = ax - bx, yy = ay - by, yz = az - bz, l = Math.hypot(yx, yy, yz) || 1;
  yx /= l; yy /= l; yz /= l;
  const d = hx * yx + hy * yy + hz * yz;
  hx -= yx * d; hy -= yy * d; hz -= yz * d;
  l = Math.hypot(hx, hy, hz);
  if (l < 1e-4) { hx = 0; hy = -yz; hz = yy; l = Math.hypot(hy, hz) || 1; }
  hx /= l; hy /= l; hz /= l;
  BZ[0] = hx; BZ[1] = hy; BZ[2] = hz;
  o[0] = (yy * hz - yz * hy) * sx; o[1] = (yz * hx - yx * hz) * sx; o[2] = (yx * hy - yy * hx) * sx; o[3] = 0;
  o[4] = yx * sy; o[5] = yy * sy; o[6] = yz * sy; o[7] = 0;
  o[8] = hx * sx; o[9] = hy * sx; o[10] = hz * sx; o[11] = 0;
  o[12] = ax; o[13] = ay; o[14] = az; o[15] = 1;
}

// Two-bone IK: clamps t to reach and leaves the middle joint in JT
function ik(s, t, a, b, px, py, pz) {
  let x = t[0] - s[0], y = t[1] - s[1], z = t[2] - s[2];
  const l = Math.hypot(x, y, z) || 1e-4, d = clamp(l, Math.abs(a - b) + 0.03, (a + b) * 0.998);
  x /= l; y /= l; z /= l;
  t[0] = s[0] + x * d; t[1] = s[1] + y * d; t[2] = s[2] + z * d;
  const k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(a * a - k * k, 0)), q = px * x + py * y + pz * z;
  px -= x * q; py -= y * q; pz -= z * q;
  const m = h / (Math.hypot(px, py, pz) || 1);
  JT[0] = s[0] + x * k + px * m; JT[1] = s[1] + y * k + py * m; JT[2] = s[2] + z * k + pz * m;
}

function createRig() {
  const m = [];
  for (let i = 0; i < 22; i++) m.push(m4Create());
  return {
    m, p: new Float32Array(NP), q: new Float32Array(NP), off: new Float32Array(NP), offT: 9, offD: 1,
    st: '', atk: null, tm: 0, blk: false, hf: 0, amp: 0, run: 0, lx: 0, lz: 0, vx: 0, vz: 0,
    fp: 0, fv: 0, fy: 0, fw: 0, side: 1, bob: 0, twist: 0, hy: 0, drawK: 0, landed: 0, init: false,
    // Feet (0 left, 1 right): planted position, swing start, yaw, swing progress, height, pitch
    fx: new Float32Array(2), fz: new Float32Array(2), sx: new Float32Array(2), sz: new Float32Array(2),
    ya: new Float32Array(2), sya: new Float32Array(2), ft: new Float32Array([1, 1]), fh: new Float32Array(2), fr: new Float32Array(2),
    c: new Float32Array(21), cp: new Float32Array(21), cs: new Float32Array(42), cape: false, bx: 0, bz: 0
  };
}

function mixPose(o, a, b, k) { for (let i = 0; i < NP; i++) o[i] = a[i] + (b[i] - a[i]) * k; }

// True from the instant the blow lands: damage waits for it
let hitK = false;
// Strike curve through anticipation -> contact -> follow-through with continuous velocity at the hit
function strikePose(o, s, t) {
  hitK = t >= s[1];
  const m = s[1], A = s[0], B = s[2], C = s[3];
  for (let i = 0; i < NP; i++) {
    const v = (C[i] - A[i]);
    let k, p0, p1, m0, m1;
    if (t < m) { k = t / m; p0 = A[i]; p1 = B[i]; m0 = 0; m1 = v * m; } else { k = (t - m) / (1 - m); p0 = B[i]; p1 = C[i]; m0 = v * (1 - m); m1 = 0; }
    const k2 = k * k, k3 = k2 * k;
    o[i] = (2 * k3 - 3 * k2 + 1) * p0 + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * p1 + (k3 - k2) * m1;
  }
}

function mirrorPose(o) {
  o[2] = -o[2]; o[3] = -o[3]; o[15] = -o[15];
  for (let i = 5; i < 10; i++) { const a = o[i], g = i === 5 || i === 8 ? -1 : 1; o[i] = o[i + 5] * g; o[i + 5] = a * g; }
}

// Arm solver: shared state instead of closures, so a frame allocates nothing
let aDt = 0, aY = 0, aSx = 1, aSy = 1, aSz = 1, aW = 1, aS = 1, aB = 0, aL = false, aT = null;

function ez(a, b, x) { return aDt > 0 ? lerp(a, b, 1 - Math.exp(-x * aDt)) : a; }

function dirTo(o, a, e) {
  const T = aT, c = Math.cos(e);
  if (aL) { const x = Math.sin(a) * c / aSx, y = Math.sin(e) / aSy, z = Math.cos(a) * c / aSz; for (let i = 0; i < 3; i++) o[i] = T[i] * x + T[4 + i] * y + T[8 + i] * z; return; }
  a += aY; o[0] = Math.sin(a) * c; o[1] = Math.sin(e); o[2] = Math.cos(a) * c;
}

function arm(u, fo, g) {
  const T = aT;
  m4TransformPoint(VA, T, g * aB, 0.535, 0);
  const px = g * 0.62 / aSx, py = -0.62 / aSy, pz = -0.48 / aSz, wx = T[0] * px + T[4] * py + T[8] * pz, wy = T[1] * px + T[5] * py + T[9] * pz, wz = T[2] * px + T[6] * py + T[10] * pz;
  ik(VA, TV, UA_LEN * aS, FA_LEN * aS, wx, wy, wz);
  bone(u, VA[0], VA[1], VA[2], JT[0], JT[1], JT[2], -wx, -wy, -wz, aW, aS);
  bone(fo, JT[0], JT[1], JT[2], TV[0], TV[1], TV[2], -wx, -wy, -wz, aW, aS);
  bone(fo, JT[0], JT[1], JT[2], TV[0] - BZ[0] * 0.046 * aW, TV[1] - BZ[1] * 0.046 * aW, TV[2] - BZ[2] * 0.046 * aW, -wx, -wy, -wz, aW, aS);
}

function grab(o, fo, a, e) {
  dirTo(VD, a, e); m4TransformPoint(VA, fo, 0, -0.352, 0.046);
  // The edge leads along the forearm plane, biased to the swing direction when arm and blade line up
  const ya = a + aY;
  bone(o, VA[0], VA[1], VA[2], VA[0] - VD[0], VA[1] - VD[1], VA[2] - VD[2], -fo[4] / aS + Math.cos(ya) * 0.25, -fo[5] / aS - 0.1, -fo[6] / aS - Math.sin(ya) * 0.25, aS, aS);
}

function animateCharacter(ent, isPlayer, time, dt) {
  const r = ent.rig || (ent.rig = createRig()), M = r.m, q = r.q, p = r.p;
  const w = isPlayer ? ent.weapon : null, wk = isPlayer ? '' : ent.archetype.weapon, st = ent.state;
  const grip = w ? w.grip : (wk === 'twinblades' ? 'dual' : (wk === 'halberd' ? 'pole' : (ent.archetype.hasShield ? '1h' : '2h')));
  const sx = isPlayer ? 1 : ent.sx, sy = isPlayer ? 1 : ent.sy, sz = isPlayer ? 1 : ent.sz, sw = (sx + sz) * 0.5, ws = (sw + sy) * 0.5;
  const snap = !r.init || ent.snapPose, frozen = !isPlayer && ent.freezeTimer > 0;
  if (frozen && !snap) dt = 0;
  const vx = ent.vx || 0, vz = ent.vz || 0, spd = Math.hypot(vx, vz), cy = Math.cos(ent.yaw), sn = Math.sin(ent.yaw);
  aDt = dt;
  r.amp = snap ? clamp(spd / 4.2, 0, 1) : ez(r.amp, clamp(spd / 4.2, 0, 1), 12);
  r.run = snap ? 0 : ez(r.run, st === 'idle' && !ent.guarded ? smoothstep(3.2, 4.6, spd) : 0, 8);
  const G = GUARD[grip], tired = isPlayer ? smoothstep(45, 8, ent.sp) : 0;

  // --- 1. Target pose ---
  mixPose(q, G, RUN[grip], r.run);
  const breath = Math.sin(time * (1.7 + tired * 2.6)) * (0.5 + tired);
  let tuck = 0, tz = 0, ty = 0, drawing = false, twoHand = grip === '2h' || grip === 'pole', local = false, blendT = 0.24;
  const fwdV = (vx * sn + vz * cy), latV = (vx * cy - vz * sn);

  if (st === 'dead') {
    // Knees give way first, then the weight of the armour takes the body down with a dull rebound
    const t = isPlayer ? ent.stateTimer : ent.deadTimer, a = clamp(t / 0.42, 0, 1), b0 = clamp((t - 0.34) / 0.46, 0, 1);
    const b = b0 * b0 * (1 - 0.0) - (t > 0.8 ? Math.sin(clamp((t - 0.8) / 0.22, 0, 1) * PI) * 0.035 : 0), g = isPlayer ? -1 : 1, e = a * a * (3 - 2 * a);
    q[0] = lerp(lerp(0.95, 0.52, e), 0.15, b); q[1] = lerp(0.28 * e * g, 1.52 * g, b); q[2] = lerp(0.1, 0.24, b); q[3] = 0.10 * b; q[4] = lerp(0.45 * e, isPlayer ? 0.1 : -0.12, b);
    q[5] = lerp(-0.42, -0.56, b); q[6] = lerp(-0.08, 0.66, b); q[7] = lerp(0.24, g * 0.08, b); q[8] = -0.5 - b * 0.7; q[9] = lerp(-0.5, 0.0, b);
    q[10] = lerp(0.42, 0.60, b); q[11] = lerp(-0.08, 0.40, b); q[12] = lerp(0.2, g * 0.08, b); q[13] = 1.2; q[14] = -0.1; q[15] = 0.2; q[16] = 0;
    tuck = b; tz = -g * 0.82; ty = ANKLE * 0.9; twoHand = false; blendT = 0.16;
  } else if (st === 'roll') {
    const t = clamp(1 - ent.stateTimer / ent.rollDur, 0, 1), th = (t * t * (3 - 2 * t)) * TAU, k = Math.pow(Math.sin(t * PI), 0.45), c = Math.cos(th), s = Math.sin(th);
    q[0] = lerp(0.82, 0.50 - (0.26 * c - 0.10 * s), k); q[16] = lerp(0, 0.10 - (0.26 * s + 0.10 * c), k);
    q[1] = th + 0.35 * k; q[2] = 0; q[3] = 0; q[4] = 0.75 * k;
    q[5] = -0.26; q[6] = 0.12; q[7] = 0.34; q[8] = -1.35; q[9] = 0.35; q[10] = 0.26; q[11] = 0.12; q[12] = 0.36; q[13] = 0.5; q[14] = 0.2; q[15] = 0.1;
    tuck = smoothstep(0.06, 0.24, t) * smoothstep(1.0, 0.80, t); local = true; blendT = 0.07;
  } else if (st === 'heal') {
    const t = clamp(1 - ent.stateTimer / 0.72, 0, 1);
    mixPose(q, G, DRINK, smoothstep(0, 0.32, t) * smoothstep(1, 0.72, t)); twoHand = false;
  } else if (st === 'parry') {
    const t = clamp(1 - ent.stateTimer / 0.34, 0, 1), k = smoothstep(0.02, 0.42, t);
    q[0] = 0.88; q[1] = 0.10; q[2] = lerp(-0.40, 0.55, k); q[15] = 0.45;
    q[10] = lerp(-0.04, 0.44, k); q[11] = lerp(0.26, 0.58, k); q[12] = lerp(0.42, 0.42, k); q[13] = lerp(-0.7, 0.9, k); q[14] = grip === 'dual' ? lerp(0.2, 1.3, k) : 0;
    blendT = 0.06;
  } else if (st === 'attack' || st === 'windup' || st === 'active' || st === 'recover') {
    let S = SLASH, mir = false, t; hitK = false;
    if (isPlayer) {
      const c = ent.atkHeavy ? 2 : ent.comboStep;
      S = grip === 'staff' ? STRIKES.staff : (grip === 'dual' ? (c === 2 ? STRIKES.cross : SLASH) : (c === 2 ? STRIKES.slam : (c ? STRIKES.back : SLASH)));
      mir = grip === 'dual' && c === 1; blendT = 0.09;
    } else {
      const n = ent.atk ? ent.atk.name : 'slash';
      mir = n === 'offhand';
      S = n === 'cross' && grip !== 'dual' ? STRIKES.back : (n === 'leap' && grip === 'dual' ? STRIKES.cross : STRIKES[n] || SLASH);
    }
    const nm = !isPlayer && ent.atk ? ent.atk.name : '';
    let ret = 0;
    if (st === 'attack') {
      t = clamp(1 - ent.stateTimer / ent.atkDur, 0, 1);
      if (grip === 'bow') {
        // Side-on archer stance: the string hand is solved on the nock itself
        const k = smoothstep(0.02, 0.34, t), f = smoothstep(0.42, 0.50, t), e = smoothstep(0.62, 1, t);
        drawing = t < 0.42; r.drawK = drawing ? smoothstep(0.08, 0.36, t) : 0;
        q[0] = 0.94; q[1] = 0.03; q[2] = lerp(lerp(-0.2, -0.95, k), G[2], e); q[4] = 0; q[15] = lerp(0.5, G[15], e); q[16] = -0.03;
        q[10] = lerp(0.70, G[10], e); q[11] = lerp(0.58, G[11], e); q[12] = lerp(0.42, G[12], e); q[13] = lerp(0, G[13], e); q[14] = lerp(0.02 + f * 0.05, G[14], e);
        q[5] = lerp(-0.42, G[5], e); q[6] = lerp(0.52, G[6], e); q[7] = lerp(-0.10, G[7], e);
      } else {
        const h = ent.atkHeavy, a = h ? 0.34 : 0.26, b = grip === 'staff' ? 0.52 : (h ? 0.68 : 0.62);
        if (t < a) { const k = t / a; mixPose(q, G, S[0], 1 - Math.pow(1 - k, 2.4)); } else strikePose(q, S, clamp((t - a) / (b - a), 0, 1));
        ret = smoothstep(b + 0.10, 1, t);
      }
    } else if (st === 'windup') {
      // Coil quickly, then keep creeping and trembling so the blow can be read
      t = clamp(1 - ent.stateTimer / ent.atk.wind, 0, 1);
      const k = (nm === 'delay' ? smoothstep(0, 0.55, t) * 0.92 : 1 - Math.pow(1 - t, 2.6)) * (1 + 0.07 * smoothstep(0.65, 1, t));
      mixPose(q, G, S[0], k); q[3] += Math.sin(time * 41) * 0.006 * t; blendT = 0.18;
      if (nm === 'leap') { q[0] -= 0.20 * smoothstep(0.35, 0.95, t); q[1] += 0.40 * smoothstep(0.35, 0.95, t); }
    } else if (st === 'active') {
      t = clamp(1 - ent.stateTimer / ent.atk.act, 0, 1);
      if (nm === 'doublethrust') t = t < 0.45 ? t / 0.45 : (t < 0.62 ? lerp(1, 0.12, (t - 0.45) / 0.17) : lerp(0.12, 1, (t - 0.62) / 0.38));
      strikePose(q, S, smoothstep(0, 1, t * 0.5 + 0.5 * t * t + 0.02)); blendT = 0.045;
      if (nm === 'uppercut') q[0] += 0.02;
    } else {
      t = clamp(1 - ent.stateTimer / ent.atk.rec, 0, 1);
      strikePose(q, S, 1);
      if (nm === 'spin') { q[2] -= TAU; q[8] -= TAU; q[13] -= TAU; }
      q[0] -= 0.02 * Math.sin(Math.min(t * 3, 1) * PI); ret = smoothstep(0.30, 0.95, t); blendT = 0.10;
    }
    if (mir) mirrorPose(q);
    if (ret > 0) for (let i = 0; i < NP; i++) q[i] = lerp(q[i], G[i], ret);
    if (twoHand) { q[5] = q[5] * 0.62 + 0.02; q[7] = q[7] * 0.9 + 0.04; }
  } else if (st === 'stagger') {
    mixPose(q, G, isPlayer ? HURT : KNEEL, isPlayer ? smoothstep(0, 0.22, ent.stateTimer) : smoothstep(0, 0.35, ent.stateTimer));
    if (!isPlayer) { q[1] += breath * 0.03; q[3] += Math.sin(time * 1.9) * 0.04; }
    blendT = isPlayer ? 0.09 : 0.22; twoHand = twoHand && isPlayer;
  } else if (st === 'backstep') {
    const t = clamp(1 - ent.stateTimer / 0.36, 0, 1);
    q[0] = 0.86 + Math.sin(t * PI) * 0.08; q[1] = lerp(0.26, 0.05, t); q[15] = 0.4; blendT = 0.1;
  } else if (ent.blocking) {
    mixPose(q, q, BLOCK, 1); blendT = 0.13;
  }
  if (st !== 'dead' && st !== 'roll') {
    q[1] += breath * 0.012 + tired * 0.05; q[0] -= tired * 0.012 + breath * 0.003;
    q[6] += breath * 0.007; q[11] += breath * 0.007;
  }

  // --- 2. Inertial blending: every state change keeps the current pose and lets the difference decay ---
  if (snap) {
    p.set(q); r.offT = 9;
  } else {
    if (st !== r.st || ent.atk !== r.atk || !!ent.blocking !== r.blk || ((st === 'attack' || st === 'windup') && ent.stateTimer > r.tm + 0.02)) {
      for (let i = 0; i < NP; i++) r.off[i] = (i === 2 || i === 8 || i === 13) ? wrapAngle(p[i] - q[i]) : p[i] - q[i];
      if (r.st === 'roll') r.off[1] = 0;
      r.offT = 0; r.offD = blendT;
    }
    r.offT += dt;
    const k = Math.pow(1 - clamp(r.offT / r.offD, 0, 1), 3);
    for (let i = 0; i < NP; i++) p[i] = q[i] + r.off[i] * k;
  }
  r.hit = (st === 'attack' || st === 'active') && hitK;
  r.st = st; r.atk = ent.atk; r.blk = !!ent.blocking; r.tm = ent.stateTimer;

  // --- 3. Secondary motion: impact springs, acceleration lean, counter-rotation ---
  if (dt > 0) {
    if (ent.hitFlash > r.hf + 0.3) { r.fv -= isPlayer ? 9 : 6; r.side = -r.side; r.fw += r.side * 7; }
    if (ent.kick) { r.fv -= 3.2; r.fw += 1.6; ent.kick = 0; }
    r.fv += (-150 * r.fp - 15 * r.fv) * dt; r.fp += r.fv * dt;
    r.fw += (-130 * r.fy - 14 * r.fw) * dt; r.fy += r.fw * dt;
    r.lx = ez(r.lx, clamp((fwdV - r.vz) / dt, -30, 30), 9); r.lz = ez(r.lz, clamp((latV - r.vx) / dt, -30, 30), 9);
    r.vz = fwdV; r.vx = latV;
  }
  r.hf = ent.hitFlash;
  const free = st === 'idle' || st === 'stalk' ? 1 : 0;
  const pitch = p[1] + r.fp + free * (r.lx * 0.009 + clamp(fwdV, -3, 3) * 0.018), roll = p[3] + r.fy * 0.3 - free * (r.lz * 0.007 + latV * 0.014) + (!isPlayer && ent.shockTimer > 0 ? Math.sin(time * 95) * 0.05 : 0);
  const byaw = p[2] + r.fy + r.twist * free;

  // --- 4. Feet stay where they were planted; each one steps only when the body leaves it behind ---
  const jump = ent.jumpY || 0, air = jump > 0.02, spin = st === 'active' && ent.atk && ent.atk.name === 'spin';
  const legYaw = ent.yaw + byaw * (spin ? 1 : 0.22), lc = Math.cos(legYaw), ls = Math.sin(legYaw);
  const lead = spd < 0.15 ? 0 : Math.min(0.40, 0.08 + spd * 0.13) * sy, ld = spd > 0.15 ? lead / spd : 0;
  // Sideways travel shuffles with shorter steps so the legs never cross
  const lvx = (sn * fwdV + cy * latV * 0.5) * ld, lvz = (cy * fwdV - sn * latV * 0.5) * ld;
  const dur = free ? lerp(0.27, 0.36, smoothstep(1, 5, spd)) : 0.17, width = (isPlayer ? 0.135 : 0.145) * sx;
  r.landed = 0;
  for (let f = 0; f < 2; f++) {
    const g = f ? -1 : 1, hx = ent.x + lc * g * width + ls * (p[15] * g * 0.5 + p[16] * 0.4) * sy, hz = ent.z - ls * g * width + lc * (p[15] * g * 0.5 + p[16] * 0.4) * sy, toe = legYaw + g * (0.24 - 0.14 * r.amp);
    if (snap || air || spin || Math.hypot(r.fx[f] - hx, r.fz[f] - hz) > 1.3 * sy) {
      const k = snap || !air ? 1 : 1 - Math.exp(-14 * dt);
      r.fx[f] = lerp(r.fx[f], hx, k); r.fz[f] = lerp(r.fz[f], hz, k); r.ya[f] = toe; r.ft[f] = 1;
      r.fh[f] = air ? jump + 0.10 * sy : 0; r.fr[f] = air ? 0.5 : 0;
      continue;
    }
    if (tuck > 0.5 || dt <= 0) continue;
    if (r.ft[f] >= 1) {
      const ex = hx - r.fx[f], e2 = hz - r.fz[f], err = Math.hypot(ex, e2), o = 1 - f;
      const other = r.ft[o] >= 1 ? 1 : r.ft[o];
      const oe = r.ft[o] >= 1 ? Math.hypot(r.fx[o] - (ent.x - lc * g * width - ls * p[15] * g * 0.5 * sy), r.fz[o] - (ent.z + ls * g * width - lc * p[15] * g * 0.5 * sy)) : 0;
      const lim = Math.max(0.10 * sy, lead * 0.92);
      if (((err > lim && ex * lvx + e2 * lvz >= -1e-4) || err > lim + 0.22 || Math.abs(wrapAngle(toe - r.ya[f])) > 0.55) && other > (r.amp > 0.5 ? 0.42 : 0.92) && err >= oe - 0.02) {
        r.ft[f] = 0; r.sx[f] = r.fx[f]; r.sz[f] = r.fz[f]; r.sya[f] = r.ya[f];
      }
      r.fh[f] = 0; r.fr[f] = 0;
    }
    if (r.ft[f] < 1) {
      const t = r.ft[f] = Math.min(1, r.ft[f] + dt / dur), k = t * t * (3 - 2 * t), rem = (1 - t) * dur;
      r.fx[f] = lerp(r.sx[f], hx + lvx + vx * rem, k); r.fz[f] = lerp(r.sz[f], hz + lvz + vz * rem, k);
      r.ya[f] = r.sya[f] + wrapAngle(toe - r.sya[f]) * k;
      r.fh[f] = Math.sin(Math.pow(t, 0.8) * PI) * (0.05 + 0.13 * r.amp * (fwdV > 0 ? 1 : 0.5)) * sy;
      r.fr[f] = (Math.sin(clamp(t * 1.35, 0, 1) * PI) * 0.75 - 0.28 * smoothstep(0.62, 0.92, t) * smoothstep(1, 0.95, t)) * r.amp;
      if (t >= 1) { r.landed = 1; r.fh[f] = 0; r.fr[f] = 0; }
    }
  }
  const fl = (r.fx[0] - ent.x) * sn + (r.fz[0] - ent.z) * cy, fr = (r.fx[1] - ent.x) * sn + (r.fz[1] - ent.z) * cy, stride = clamp((fl - fr) / sy, -0.9, 0.9) * r.amp;
  if (dt > 0) {
    // Inverted pendulum: the pelvis sinks while the legs are spread, rises over the supporting foot and floats in flight
    let b = 0.03 * r.amp;
    if (r.ft[0] >= 1 || r.ft[1] >= 1) { const d = Math.min(r.ft[0] >= 1 ? Math.abs(fl) : 9, r.ft[1] >= 1 ? Math.abs(fr) : 9) / sy; b = -(0.9 - Math.sqrt(Math.max(0.81 - d * d, 0.3))) * 0.55 * r.amp; }
    r.bob = ez(r.bob, b, 16); r.twist = ez(r.twist, stride * 0.24, 16);
  } else if (snap) { r.bob = 0; r.twist = 0; }
  if (free) { const k = stride * (0.30 - 0.12 * (grip === '1h' ? 1 : 0)); p[7] += k * (twoHand ? 0.2 : 1); p[12] -= k * (ent.blocking ? 0 : 1); p[6] += Math.abs(k) * 0.12; }

  // --- 5. Torso, head ---
  const sway = (r.ft[0] < 1 ? -1 : (r.ft[1] < 1 ? 1 : 0)) * 0.022 * r.amp;
  r.hy = dt > 0 ? ez(r.hy, sway, 10) : r.hy;
  const hipY = (p[0] + r.bob * (free || st === 'attack' ? 1 : 0)) * sy + jump, hx = ent.x + sn * p[16] * sy + cy * r.hy, hz = ent.z + cy * p[16] * sy - sn * r.hy;
  const T = M[0]; ent.tm = T;
  m4Identity(T); m4Translate(T, T, hx, hipY, hz); m4RotY(T, T, ent.yaw + byaw); m4RotX(T, T, pitch); m4RotZ(T, T, roll); m4Scale(T, T, sx, sy, sz);
  let hYaw = -byaw * 0.6, hPit = p[4];
  if (st !== 'dead' && st !== 'roll') {
    if (ent.lookOn) { const d = wrapAngle(Math.atan2(ent.lookX - ent.x, ent.lookZ - ent.z) - ent.yaw - byaw); hYaw = Math.abs(d) < 2.2 ? clamp(d, -0.95, 0.95) : 0; }
    hPit += clamp(-pitch * 0.75, -0.5, 0.4);
  }
  r.hyaw = snap || r.hyaw === undefined ? hYaw : (dt > 0 ? ez(r.hyaw, hYaw, 11) : r.hyaw);
  m4Translate(M[1], T, 0, 0.605, 0.004); m4RotY(M[1], M[1], r.hyaw); m4RotX(M[1], M[1], hPit); m4Scale(M[1], M[1], 1.06, 1.06, 1.06);

  // --- 6. Arms and weapons, solved from hand targets ---
  aY = ent.yaw; aSx = sx; aSy = sy; aSz = sz; aW = sw; aS = ws; aL = local; aT = T; aB = isPlayer ? 0.250 : (ent.meshes.armW || 0.29);
  const W = M[10], L = M[13];
  if (grip === 'bow') {
    m4TransformPoint(TV, T, p[10], p[11], p[12]); arm(M[11], M[12], 1);
    dirTo(VD, p[13], p[14]); m4TransformPoint(VA, M[12], 0, -0.352, 0.046);
    const c = 0.20 + 0.5 * smoothstep(-0.1, -0.5, p[14]), a = p[13] + ent.yaw, ux = -VD[0] * VD[1] - Math.cos(a) * c, uy = 1 - VD[1] * VD[1], uz = -VD[2] * VD[1] + Math.sin(a) * c;
    bone(L, VA[0], VA[1], VA[2], VA[0] - ux, VA[1] - uy, VA[2] - uz, VD[0], VD[1], VD[2], 1, 1);
    const span = (w && w.span) || 1.4, k = r.drawK;
    if (drawing) m4TransformPoint(TV, L, 0, 0.06 * span, -0.60 + (1 - k) * 0.337); else m4TransformPoint(TV, T, p[5], p[6], p[7]);
    if (drawing && r.offT < r.offD * 2.2) { m4TransformPoint(VB, T, p[5], p[6], p[7]); const b = smoothstep(0, 1, r.offT / (r.offD * 2.2)); for (let i = 0; i < 3; i++) TV[i] = lerp(VB[i], TV[i], b); }
    arm(M[8], M[9], -1);
    m4Copy(W, M[9]);
    m4Translate(M[20], L, 0, 0, drawing ? -0.223 * (1 - k) : 0); m4Scale(M[20], M[20], 1, span, drawing ? Math.max(k, 0.02) : 1);
    m4Translate(M[21], L, 0.012, 0.06 * span, -0.07 + (1 - k) * 0.337);
  } else {
    m4TransformPoint(TV, T, p[5], p[6], p[7]);
    const lo = isPlayer ? (w.id === 'giant_mace_2h' ? -0.28 : -0.13) : -0.32, hi = isPlayer ? lo : 0.55;
    if (twoHand) {
      // The weapon is drawn in until both arms can really hold the haft
      dirTo(VD, p[8], p[9]); m4TransformPoint(VB, T, aB, 0.535, 0);
      const h = (r.g === undefined || snap ? lo : r.g) * ws, lim = (UA_LEN + FA_LEN) * ws * 0.96;
      for (let k = 0; k < 2; k++) {
        const x = TV[0] + VD[0] * h - VB[0], y = TV[1] + VD[1] * h - VB[1], z = TV[2] + VD[2] * h - VB[2], c = 1 - lim / (Math.hypot(x, y, z) || 1);
        if (c > 0) { TV[0] -= x * c; TV[1] -= y * c; TV[2] -= z * c; }
      }
    }
    arm(M[8], M[9], -1); grab(W, M[9], p[8], p[9]);
    if (twoHand) {
      // Off hand slides on the haft to wherever the shoulder reaches it best
      m4TransformPoint(VB, T, aB * 0.8, 0.30, 0.26);
      let g = (VB[0] - W[12]) * W[4] + (VB[1] - W[13]) * W[5] + (VB[2] - W[14]) * W[6]; g /= ws * ws;
      g = clamp(g, lo, hi); if (Math.abs(g) < 0.17) g = isPlayer ? lo : (g > 0 ? 0.17 : -0.17);
      r.g = r.g === undefined || snap ? g : (dt > 0 ? ez(r.g, g, 14) : r.g);
      m4TransformPoint(TV, W, 0, r.g, 0);
    } else m4TransformPoint(TV, T, p[10], p[11], p[12]);
    arm(M[11], M[12], 1);
    if (grip === '1h') {
      dirTo(VD, p[13], 0);
      const F = M[12], bx = JT[0] * 0.3 + TV[0] * 0.7, by = JT[1] * 0.3 + TV[1] * 0.7, bz = JT[2] * 0.3 + TV[2] * 0.7, o = 0.105 * sw;
      if (local) bone(L, bx + VD[0] * o, by + VD[1] * o, bz + VD[2] * o, bx + VD[0] * o - T[4], by + VD[1] * o - T[5], bz + VD[2] * o - T[6], VD[0], VD[1], VD[2], sw, ws);
      else bone(L, bx + VD[0] * o, by, bz + VD[2] * o, bx + VD[0] * o + F[0] * 0.04 + VD[0] * 0.10, by - 1, bz + VD[2] * o + F[2] * 0.04 + VD[2] * 0.10, VD[0], VD[1], VD[2], sw, ws);
    } else if (grip === 'dual') grab(L, M[12], p[13], p[14]);
  }
  if (ent.wepTipWorld) { m4TransformPoint(ent.wepTipWorld, W, 0, isPlayer ? (grip === 'staff' ? 1.65 : (grip === '2h' ? 1.62 : 1.24)) : 1.36, 0); m4TransformPoint(ent.wepBaseWorld, W, 0, 0.22, 0); }

  // --- 7. Legs reach the planted feet; heels peel off the ground before the leg over-stretches ---
  const reach = (T_LEN + S_LEN) * sy * 0.995;
  for (let f = 0; f < 2; f++) {
    const g = f ? -1 : 1, ya = r.ya[f];
    m4TransformPoint(VA, T, g * 0.115, -0.02, 0);
    TV[0] = r.fx[f]; TV[1] = ANKLE * sy + r.fh[f]; TV[2] = r.fz[f];
    let fp = r.fr[f], kx = Math.sin(ya) * 0.6 + ls * 0.4 + lc * g * 0.10, ky = 0.05, kz = Math.cos(ya) * 0.6 + lc * 0.4 - ls * g * 0.10;
    if (tuck > 0) {
      if (st === 'roll') { m4TransformPoint(VB, T, g * 0.12, -0.24, 0.34); kx = lerp(kx, T[8] + T[4] * 0.6, tuck); ky = lerp(ky, T[9] + T[5] * 0.6, tuck); kz = lerp(kz, T[10] + T[6] * 0.6, tuck); fp = lerp(fp, pitch + 0.6, tuck); } else {
        VB[0] = hx + cy * g * 0.20 * sx + sn * tz * sy; VB[1] = ty * sy; VB[2] = hz - sn * g * 0.20 * sx + cy * tz * sy; ky = isPlayer ? 0.7 * tuck : -0.5 * tuck; fp = lerp(fp, isPlayer ? -0.5 : 1.25, tuck); kx += cy * g * 0.5 * tuck; kz -= sn * g * 0.5 * tuck;
      }
      for (let i = 0; i < 3; i++) TV[i] = lerp(TV[i], VB[i], tuck);
    } else {
      const dx = TV[0] - VA[0], dz = TV[2] - VA[2], need = VA[1] - Math.sqrt(Math.max(reach * reach - dx * dx - dz * dz, 0.01)) - TV[1];
      if (need > 0) { const h = Math.min(need, 0.17 * sy); TV[1] += h; TV[0] += Math.sin(ya) * h * 0.35; TV[2] += Math.cos(ya) * h * 0.35; fp += Math.asin(h / (0.21 * sy)) * (dx * sn + dz * cy > 0.05 ? -0.35 : 1); }
    }
    const b = 14 + f * 3;
    ik(VA, TV, T_LEN * sy, S_LEN * sy, kx, ky, kz);
    bone(M[b], VA[0], VA[1], VA[2], JT[0], JT[1], JT[2], kx, ky, kz, sw, sy);
    bone(M[b + 1], JT[0], JT[1], JT[2], TV[0], TV[1], TV[2], kx, ky, kz, sw, sy);
    const F = M[b + 2];
    m4Identity(F); m4Translate(F, F, TV[0], TV[1], TV[2]); m4RotY(F, F, ya); m4RotX(F, F, fp); m4Scale(F, F, sw, sy, sw);
  }

  // --- 8. Cape: seven-point verlet chain pinned to the shoulders, pushed out by back, legs and floor ---
  const C = r.c, O = r.cp, seg = 0.190 * sy, bk = grip === 'bow' ? -0.172 : -0.20;
  m4TransformPoint(VA, T, 0, 0.54, bk);
  const fresh = snap || !r.cape || Math.hypot(VA[0] - C[0], VA[1] - C[1], VA[2] - C[2]) > 1.2;
  if (fresh) { for (let i = 0; i < 7; i++) { C[i * 3] = O[i * 3] = VA[0] - T[8] * 0.03 * i; C[i * 3 + 1] = O[i * 3 + 1] = Math.max(VA[1] - seg * i, 0.05); C[i * 3 + 2] = O[i * 3 + 2] = VA[2] - T[10] * 0.03 * i; } r.cape = true; }
  // The air around the body travels with it: the cloth trails and settles instead of whipping
  const ix = (hx - r.bx) * 0.68, iz = (hz - r.bz) * 0.68;
  if (!fresh && dt > 0) for (let i = 3; i < 21; i += 3) { C[i] += ix; O[i] += ix; C[i + 2] += iz; O[i + 2] += iz; }
  if (fresh || dt > 0) { r.bx = hx; r.bz = hz; }
  const n = fresh ? 40 : (dt > 0 ? 2 : 0), h = fresh ? 1 / 60 : dt / 2;
  const back = Math.min(fl, fr) / sy, wind = 0.6 + r.amp;
  for (let it = 0; it < n; it++) {
    C[0] = VA[0]; C[1] = VA[1]; C[2] = VA[2];
    for (let i = 1; i < 7; i++) {
      const a = i * 3, g = Math.sin(time * 2.1 + i * 0.9) * wind;
      for (let k = 0; k < 3; k++) {
        const v = (C[a + k] - O[a + k]) * (1 - 2.4 * h);
        O[a + k] = C[a + k];
        C[a + k] += v + (k === 1 ? -9.8 : (k ? -cy : -sn) * (0.7 + g * 0.55) + (k ? -sn : cy) * g * 0.35) * h * h;
      }
    }
    for (let c = 0; c < 4; c++) for (let i = 1; i < 7; i++) {
      const a = i * 3, b = a - 3, dx = C[a] - C[b], dy = C[a + 1] - C[b + 1], dz = C[a + 2] - C[b + 2], l = Math.hypot(dx, dy, dz) || 1, e = (l - seg) / l, u = i === 1 ? 0 : 0.5;
      C[b] += dx * e * u; C[b + 1] += dy * e * u; C[b + 2] += dz * e * u;
      C[a] -= dx * e * (1 - u); C[a + 1] -= dy * e * (1 - u); C[a + 2] -= dz * e * (1 - u);
      // Bending stiffness: heavy wool never folds onto itself
      if (i > 1) {
        const d = a - 6, ex = C[a] - C[d], ey = C[a + 1] - C[d + 1], ez2 = C[a + 2] - C[d + 2], m = Math.hypot(ex, ey, ez2) || 1, f = seg * 1.86 - m;
        if (f > 0) { const u2 = f / m * 0.5; C[a] += ex * u2; C[a + 1] += ey * u2; C[a + 2] += ez2 * u2; if (i > 2) { C[d] -= ex * u2; C[d + 1] -= ey * u2; C[d + 2] -= ez2 * u2; } }
      }
      // Stay behind the back plate...
      const zz = ((C[a] - VA[0]) * T[8] + (C[a + 1] - VA[1]) * T[9] + (C[a + 2] - VA[2]) * T[10]) / (sz * sz), over = zz - (st === 'roll' ? -0.02 : 0.012) * i;
      if (over > 0 && (i < 5 || st === 'roll')) { C[a] -= T[8] * over; C[a + 1] -= T[9] * over; C[a + 2] -= T[10] * over; }
      // ...and behind the trailing leg
      if (i > 2 && st !== 'dead' && !local) {
        const q0 = (C[a] - hx) * ls + (C[a + 2] - hz) * lc, lim = (-0.13 + Math.min(back + 0.02, 0) * (i - 2) * 0.22) * sy, o2 = q0 - lim;
        if (o2 > 0) { C[a] -= ls * o2; C[a + 2] -= lc * o2; }
      }
      const top = VA[1] - seg * i * 0.42;
      if (!local && st !== 'dead' && C[a + 1] > top) { C[a + 1] = top; O[a + 1] = Math.max(O[a + 1], top); }
      // Rolling: the wool wraps the body instead of standing in the air
      const roof = (0.66 - i * 0.06) * sy; if (st === 'roll' && C[a + 1] > roof) { C[a + 1] = lerp(C[a + 1], roof, 0.5); O[a + 1] = C[a + 1]; }
      if (C[a + 1] < 0.035) { C[a + 1] = 0.035; O[a] = lerp(O[a], C[a], 0.5); O[a + 2] = lerp(O[a + 2], C[a + 2], 0.5); }
    }
  }
  C[0] = VA[0]; C[1] = VA[1]; C[2] = VA[2];
  // Cloth never stretches, not even in a full-speed spin
  for (let i = 3; i < 21; i += 3) {
    const dx = C[i] - C[i - 3], dy = C[i + 1] - C[i - 2], dz = C[i + 2] - C[i - 1], l = Math.hypot(dx, dy, dz) || 1;
    if (l > seg * 1.01) { const k = seg / l; C[i] = C[i - 3] + dx * k; C[i + 1] = C[i - 2] + dy * k; C[i + 2] = C[i - 1] + dz * k; }
  }
  // Chain and side vectors for the skinned cloth; parallel transport keeps the weave from twisting
  const K = r.cs, wd = grip === 'bow' ? 0.86 : 1;
  let ax = T[0] * wd, ay = T[1] * wd, az = T[2] * wd;
  for (let i = 0; i < 7; i++) {
    const a = i * 3, b = i ? a : 3, g = Math.hypot(ax, ay, az), dx = C[b] - C[b - 3], dy = C[b + 1] - C[b - 2], dz = C[b + 2] - C[b - 1], l = Math.hypot(dx, dy, dz) || 1, q = (ax * dx + ay * dy + az * dz) / (l * l);
    ax -= dx * q; ay -= dy * q; az -= dz * q;
    const n2 = g / (Math.hypot(ax, ay, az) || 1);
    ax *= n2; ay *= n2; az *= n2;
    K[a] = C[a]; K[a + 1] = C[a + 1]; K[a + 2] = C[a + 2]; K[a + 21] = ax; K[a + 22] = ay; K[a + 23] = az;
  }
  r.grip = grip; r.drawing = drawing; r.init = true; ent.snapPose = false;
}

let dR = null, dM = null, dF = 0, dr = 1, dg = 1, db = 1;
function put(mesh, i) { dR.submitMesh(mesh, dM[i], dF, dr, dg, db); }

function drawCharacter(renderer, ent, isPlayer, heroMeshes) {
  const m = isPlayer ? ent.bodyMeshes : ent.meshes, r = ent.rig, M = r.m, f = ent.hitFlash || 0, w = ent.weapon;
  const frozen = !isPlayer && ent.freezeTimer > 0, slow = !isPlayer && ent.slowTimer > 0;
  dR = renderer; dM = M; dF = f;
  dr = frozen ? 0.65 : (slow ? 0.78 : 1); dg = frozen ? 0.92 : (slow ? 0.88 : 1); db = frozen ? 1.28 : (slow ? 1.15 : 1);
  put(m.torso, 0); put(m.head, 1);
  m.cape.sk = r.cs; put(m.cape, 2);
  put(m.armUR, 8); put(m.armFR, 9); put(m.armUL, 11); put(m.armFL, 12);
  put(m.legUL, 14); put(m.legL, 15); put(m.foot, 16); put(m.legUR, 17); put(m.legL, 18); put(m.foot, 19);
  if (!isPlayer) {
    put(m.weapon, 10);
    if (m.offhand) put(m.offhand, 13);
    if (frozen || ent.vineTimer > 0) {
      const o = msReset();
      m4Translate(o, o, ent.x, 0, ent.z); m4Scale(o, o, ent.sx * 1.15, ent.sy, ent.sz * 1.15);
      renderer.submitMesh(frozen ? heroMeshes.icePrison : heroMeshes.vineCoil, o, 0);
    }
  } else if (r.grip === 'bow') {
    put(ent.wepMesh, 13); put(r.drawing ? heroMeshes.bowStrDrawn : heroMeshes.bowStrIdle, 20);
    const c = w.elem !== 'phys' && w.col;
    if (r.drawing) renderer.submitMesh(heroMeshes.nockedArrow, M[21], f, c ? lerp(1, c[0], 0.36) : 1, c ? lerp(1, c[1], 0.36) : 1, c ? lerp(1, c[2], 0.36) : 1);
  } else {
    put(ent.wepMesh, 10);
    if (r.grip === 'dual') put(heroMeshes.dualOff, 13); else if (w.canBlock) put(heroMeshes.shield, 13);
  }
}
