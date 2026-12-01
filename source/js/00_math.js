// 00_math.js - Deterministic PRNG & zero-allocation 3D math utilities
'use strict';

const TAU = Math.PI * 2;
const PI = Math.PI;
const DEG2RAD = PI / 180;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
function wrapAngle(a) {
  a = (a + PI) % TAU;
  return a < 0 ? a + PI : a - PI;
}
function lerpAngle(a, b, t) {
  return a + wrapAngle(b - a) * t;
}

// Fast deterministic PRNG (Mulberry32)
function createRng(seed) {
  let s = seed >>> 0;
  return {
    next() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(a, b) { return a + (b - a) * this.next(); },
    int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  };
}

// Zero-allocation Mat4 operations (column-major Float32Array(16))
function m4Create() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}
function m4Identity(out) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}
function m4Copy(out, a) {
  out.set(a);
  return out;
}
function m4Mul(out, a, b) {
  const a00=a[0],a01=a[1],a02=a[2],a03=a[3],
        a10=a[4],a11=a[5],a12=a[6],a13=a[7],
        a20=a[8],a21=a[9],a22=a[10],a23=a[11],
        a30=a[12],a31=a[13],a32=a[14],a33=a[15];
  let b0, b1, b2, b3;
  b0=b[0]; b1=b[1]; b2=b[2]; b3=b[3];
  out[0]=b0*a00+b1*a10+b2*a20+b3*a30;
  out[1]=b0*a01+b1*a11+b2*a21+b3*a31;
  out[2]=b0*a02+b1*a12+b2*a22+b3*a32;
  out[3]=b0*a03+b1*a13+b2*a23+b3*a33;
  b0=b[4]; b1=b[5]; b2=b[6]; b3=b[7];
  out[4]=b0*a00+b1*a10+b2*a20+b3*a30;
  out[5]=b0*a01+b1*a11+b2*a21+b3*a31;
  out[6]=b0*a02+b1*a12+b2*a22+b3*a32;
  out[7]=b0*a03+b1*a13+b2*a23+b3*a33;
  b0=b[8]; b1=b[9]; b2=b[10]; b3=b[11];
  out[8]=b0*a00+b1*a10+b2*a20+b3*a30;
  out[9]=b0*a01+b1*a11+b2*a21+b3*a31;
  out[10]=b0*a02+b1*a12+b2*a22+b3*a32;
  out[11]=b0*a03+b1*a13+b2*a23+b3*a33;
  b0=b[12]; b1=b[13]; b2=b[14]; b3=b[15];
  out[12]=b0*a00+b1*a10+b2*a20+b3*a30;
  out[13]=b0*a01+b1*a11+b2*a21+b3*a31;
  out[14]=b0*a02+b1*a12+b2*a22+b3*a32;
  out[15]=b0*a03+b1*a13+b2*a23+b3*a33;
  return out;
}
function m4Translate(out, a, x, y, z) {
  if (out !== a) out.set(a);
  out[12] = a[0]*x + a[4]*y + a[8]*z + a[12];
  out[13] = a[1]*x + a[5]*y + a[9]*z + a[13];
  out[14] = a[2]*x + a[6]*y + a[10]*z + a[14];
  out[15] = a[3]*x + a[7]*y + a[11]*z + a[15];
  return out;
}
function m4Scale(out, a, x, y, z) {
  out[0]=a[0]*x; out[1]=a[1]*x; out[2]=a[2]*x; out[3]=a[3]*x;
  out[4]=a[4]*y; out[5]=a[5]*y; out[6]=a[6]*y; out[7]=a[7]*y;
  out[8]=a[8]*z; out[9]=a[9]*z; out[10]=a[10]*z; out[11]=a[11]*z;
  out[12]=a[12]; out[13]=a[13]; out[14]=a[14]; out[15]=a[15];
  return out;
}
function m4RotX(out, a, rad) {
  const s = Math.sin(rad), c = Math.cos(rad);
  const a10=a[4],a11=a[5],a12=a[6],a13=a[7], a20=a[8],a21=a[9],a22=a[10],a23=a[11];
  if (out !== a) {
    out[0]=a[0];out[1]=a[1];out[2]=a[2];out[3]=a[3];
    out[12]=a[12];out[13]=a[13];out[14]=a[14];out[15]=a[15];
  }
  out[4]=a10*c+a20*s; out[5]=a11*c+a21*s; out[6]=a12*c+a22*s; out[7]=a13*c+a23*s;
  out[8]=a20*c-a10*s; out[9]=a21*c-a11*s; out[10]=a22*c-a12*s; out[11]=a23*c-a13*s;
  return out;
}
function m4RotY(out, a, rad) {
  const s = Math.sin(rad), c = Math.cos(rad);
  const a00=a[0],a01=a[1],a02=a[2],a03=a[3], a20=a[8],a21=a[9],a22=a[10],a23=a[11];
  if (out !== a) {
    out[4]=a[4];out[5]=a[5];out[6]=a[6];out[7]=a[7];
    out[12]=a[12];out[13]=a[13];out[14]=a[14];out[15]=a[15];
  }
  out[0]=a00*c-a20*s; out[1]=a01*c-a21*s; out[2]=a02*c-a22*s; out[3]=a03*c-a23*s;
  out[8]=a00*s+a20*c; out[9]=a01*s+a21*c; out[10]=a02*s+a22*c; out[11]=a03*s+a23*c;
  return out;
}
function m4RotZ(out, a, rad) {
  const s = Math.sin(rad), c = Math.cos(rad);
  const a00=a[0],a01=a[1],a02=a[2],a03=a[3], a10=a[4],a11=a[5],a12=a[6],a13=a[7];
  if (out !== a) {
    out[8]=a[8];out[9]=a[9];out[10]=a[10];out[11]=a[11];
    out[12]=a[12];out[13]=a[13];out[14]=a[14];out[15]=a[15];
  }
  out[0]=a00*c+a10*s; out[1]=a01*c+a11*s; out[2]=a02*c+a12*s; out[3]=a03*c+a13*s;
  out[4]=a10*c-a00*s; out[5]=a11*c-a01*s; out[6]=a12*c-a02*s; out[7]=a13*c-a03*s;
  return out;
}
function m4Perspective(out, fovY, aspect, near, far) {
  const f = 1.0 / Math.tan(fovY * 0.5);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}
function m4Ortho(out, left, right, bottom, top, near, far) {
  const lr = 1 / (left - right), bt = 1 / (bottom - top), nf = 1 / (near - far);
  out.fill(0);
  out[0] = -2 * lr;
  out[5] = -2 * bt;
  out[10] = 2 * nf;
  out[12] = (left + right) * lr;
  out[13] = (top + bottom) * bt;
  out[14] = (far + near) * nf;
  out[15] = 1;
  return out;
}
function m4LookAt(out, ex, ey, ez, cx, cy, cz, ux, uy, uz) {
  let z0 = ex - cx, z1 = ey - cy, z2 = ez - cz;
  let len = Math.hypot(z0, z1, z2) || 1;
  z0 /= len; z1 /= len; z2 /= len;
  let x0 = uy * z2 - uz * z1;
  let x1 = uz * z0 - ux * z2;
  let x2 = ux * z1 - uy * z0;
  len = Math.hypot(x0, x1, x2);
  if (len < 1e-6) { x0 = 1; x1 = 0; x2 = 0; } else { x0 /= len; x1 /= len; x2 /= len; }
  const y0 = z1 * x2 - z2 * x1;
  const y1 = z2 * x0 - z0 * x2;
  const y2 = z0 * x1 - z1 * x0;
  out[0]=x0; out[1]=y0; out[2]=z0; out[3]=0;
  out[4]=x1; out[5]=y1; out[6]=z1; out[7]=0;
  out[8]=x2; out[9]=y2; out[10]=z2; out[11]=0;
  out[12]=-(x0*ex+x1*ey+x2*ez);
  out[13]=-(y0*ex+y1*ey+y2*ez);
  out[14]=-(z0*ex+z1*ey+z2*ez);
  out[15]=1;
  return out;
}

// Project 3D world point to NDC [-1,1] into preallocated out3
function projectPoint(out, vp, x, y, z) {
  const cx = vp[0]*x + vp[4]*y + vp[8]*z + vp[12];
  const cy = vp[1]*x + vp[5]*y + vp[9]*z + vp[13];
  const cz = vp[2]*x + vp[6]*y + vp[10]*z + vp[14];
  const cw = vp[3]*x + vp[7]*y + vp[11]*z + vp[15];
  if (cw <= 0.001) { out[2] = -1; return false; }
  out[0] = cx / cw;
  out[1] = cy / cw;
  out[2] = cz / cw;
  return true;
}

// Matrix stack for hierarchical articulated characters (zero allocation!)
const MSTACK_MAX = 16;
const MSTACK = new Array(MSTACK_MAX);
for (let i = 0; i < MSTACK_MAX; i++) MSTACK[i] = m4Create();
let mstackTop = 0;

function msReset() { mstackTop = 0; m4Identity(MSTACK[0]); return MSTACK[0]; }
function msPush() {
  const prev = MSTACK[mstackTop];
  mstackTop++;
  MSTACK[mstackTop].set(prev);
  return MSTACK[mstackTop];
}
function msPop() { mstackTop--; return MSTACK[mstackTop]; }
function msCur() { return MSTACK[mstackTop]; }

// Transform a local point by a 4x4 matrix into out3
function m4TransformPoint(out, m, x, y, z) {
  out[0] = m[0]*x + m[4]*y + m[8]*z + m[12];
  out[1] = m[1]*x + m[5]*y + m[9]*z + m[13];
  out[2] = m[2]*x + m[6]*y + m[10]*z + m[14];
  return out;
}
