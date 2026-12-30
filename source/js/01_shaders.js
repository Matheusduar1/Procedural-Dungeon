// 01_shaders.js - GLSL ES 3.00: GPU-baked material atlas, PBR + shadowed firelight, SSAO/volumetrics, SSR, TAA, bloom, AgX
'use strict';

// Shared noise helpers. The '//glsl' marker tells the bundler to compact this chunk like a full shader.
const GL_C = `
//glsl
precision highp float;precision highp sampler2DArray;precision highp sampler2DShadow;
float hash31(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(1.0, 0.0);
  return mix(
    mix(mix(hash31(i), hash31(i + e.xyy), f.x), mix(hash31(i + e.yxy), hash31(i + e.xxy), f.x), f.y),
    mix(mix(hash31(i + e.yyx), hash31(i + e.xyx), f.x), mix(hash31(i + e.yxx), hash31(i + e.xxx), f.x), f.y), f.z);
}
float fbm(vec3 p){
  return 0.56 * vnoise(p) + 0.29 * vnoise(p * 2.17 + 7.3) + 0.15 * vnoise(p * 4.53 + 13.1);
}
float ign(vec2 p){
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
`;

const VS_POST = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Runs once per layer at startup. Every pattern is periodic in [0,1) so the result tiles and mip-maps cleanly.
// o0 = slope.xy, height, cavity AO | o1 = albedo multiplier * 0.5, roughness
const FS_BAKE = `#version 300 es
${GL_C}
in vec2 vUv;
uniform int uL;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
vec4 M;
float h2(vec2 p){
  uvec2 q = uvec2(ivec2(p) + 512) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15;
  return float(n * 2654435769u) / 4294967295.0;
}
float pn(vec2 u, vec2 n, float s){
  vec2 p = u * n, i = floor(p), f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = mod(i, n) + s, b = mod(i + 1.0, n) + s;
  return mix(mix(h2(a), h2(vec2(b.x, a.y)), f.x), mix(h2(vec2(a.x, b.y)), h2(b), f.x), f.y);
}
float pf(vec2 u, vec2 n, float s){
  float r = 0.0, a = 0.5;
  for(int i = 0; i < 6; i++){ r += a * pn(u, n, s); n *= 2.0; a *= 0.5; s += 31.0; }
  return r;
}
vec3 wo(vec2 u, float n){
  vec2 p = u * n, i = floor(p);
  vec3 r = vec3(9.0);
  for(int y = -1; y < 2; y++) for(int x = -1; x < 2; x++){
    vec2 c = i + vec2(x, y), k = mod(c, n);
    float d = length(c + vec2(h2(k + 60.0), h2(k + 190.0)) - p);
    if(d < r.x){ r.y = r.x; r.x = d; r.z = h2(k + 330.0); } else r.y = min(r.y, d);
  }
  return r;
}
// Irregular masonry: returns distance to the nearest joint (uv units), stone id and position inside the stone
float jt(float i, float c, float r){ return (h2(vec2(mod(i, c), r + 20.0)) - 0.5) * 0.44; }
float brick(vec2 u, float R, float C, out vec2 id, out vec2 q){
  float y = u.y * R, r = mod(floor(y), R), c = C + floor(h2(vec2(r, 7.0)) * 2.0);
  float x = u.x * c + h2(vec2(r, 3.0)), i = floor(x), f = x - i, k = i;
  float a = jt(i, c, r), b = jt(i + 1.0, c, r) + 1.0;
  if(f < a){ k = i - 1.0; b = a; a = jt(k, c, r) - 1.0; }
  else if(f > b){ k = i + 1.0; a = b; b = jt(i + 2.0, c, r) + 2.0; }
  q = vec2((f - a) / (b - a), fract(y));
  id = vec2(mod(k, c), r);
  return min(min(f - a, b - f) / c, min(q.y, 1.0 - q.y) / R);
}
float S(vec2 u){
  float n = pf(u, vec2(8.0), 1.0), f = pf(u, vec2(44.0), 90.0), h;
  if(uL < 2){
    bool fl = uL == 1;
    vec2 id, q, w = vec2(pf(u, vec2(9.0), 200.0), pf(u, vec2(9.0), 260.0)) - 0.5;
    float d = brick(u + w * 0.014, fl ? 3.0 : 6.0, fl ? 3.0 : 4.0, id, q) * 3.0;
    float k = h2(id + 40.0), j = h2(id + 80.0);
    vec3 c = wo(u + w * 0.05, 5.0);
    float m = smoothstep(0.004, 0.026, d + (f - 0.5) * 0.030);
    float chip = smoothstep(0.0, fl ? 0.05 : 0.09, d + (n - 0.5) * 0.12);
    float crack = smoothstep(0.035, 0.0, (c.y - c.x) + (f - 0.5) * 0.05) * step(0.62, j);
    float pit = smoothstep(0.60, 0.74, pf(u, vec2(38.0), 640.0)) * smoothstep(0.40, 0.62, n), ch = fl ? 0.0 : pf(vec2(u.x + u.y, u.y - u.x), vec2(20.0, 62.0), 700.0) - 0.5;
    h = 0.30 * k + (fl ? 0.16 : 0.42) * n + (fl ? 0.05 : 0.17) * f + (q.x - 0.5) * (j - 0.5) * 0.26 + (q.y - 0.5) * (k - 0.5) * 0.2
      + 0.24 * chip - 0.28 * crack - 0.16 * pit + 0.16 * ch * step(0.35, k);
    h = mix(0.05 + f * 0.13, 0.16 + h * 0.82, m);
    vec3 t = mix(vec3(0.90, 0.95, 1.05), vec3(1.12, 1.0, 0.86), j) * (0.66 + 0.62 * k) * (0.52 + 0.96 * n) * (0.80 + 0.4 * f);
    M.rgb = mix(vec3(0.74, 0.70, 0.64) * (0.5 + 0.7 * f), t * (1.0 - 0.5 * crack - 0.25 * pit) * (0.84 + 0.16 * chip), m);
    M.a = fl ? mix(0.92, 0.34 + 0.46 * f + 0.22 * (1.0 - chip) + 0.1 * j, m) : 0.70 + 0.26 * f;
  } else if(uL == 2){
    float c = pf(u, vec2(60.0, 9.0), 300.0), p = smoothstep(0.58, 0.74, pf(u, vec2(30.0), 660.0)) * smoothstep(0.40, 0.62, n);
    h = 0.2 + 0.46 * n + 0.18 * f + 0.14 * c - 0.26 * p;
    M = vec4(mix(vec3(0.92, 0.96, 1.04), vec3(1.08, 1.0, 0.88), n) * (0.56 + 0.84 * n) * (0.80 + 0.40 * f) * (1.0 - 0.3 * p), 0.60 + 0.34 * f);
  } else if(uL == 3){
    float s = 0.0;
    for(int k = 0; k < 7; k++){
      float g = float(k);
      vec2 a = floor(vec2(h2(vec2(g, 1.0)), h2(vec2(g, 2.0))) * 9.0) - 4.0;
      float c = dot(u, a) * 14.0 + g * 0.37;
      s = max(s, step(0.70, h2(vec2(mod(floor(c), 14.0), g + 5.0))) * smoothstep(0.52, 0.66, pn(u, vec2(6.0), g * 9.0)) * smoothstep(0.022 * length(a), 0.0, abs(fract(c) - 0.5)));
    }
    float r = smoothstep(0.55, 0.72, pf(u, vec2(5.0), 400.0) * 0.72 + f * 0.30), dn = smoothstep(0.36, 0.0, wo(u, 9.0).x);
    h = 0.5 + 0.34 * (n - 0.5) - 0.10 * dn - 0.07 * s + r * (f - 0.6) * 0.42;
    M = vec4(mix(vec3(0.86 + 0.28 * n), vec3(0.56, 0.35, 0.23) * (0.5 + f), r * 0.78), 0.20 + 0.30 * n * n + 0.14 * f + 0.10 * s + 0.40 * r);
  } else if(uL == 4){
    float g = pf(u, vec2(46.0, 3.0), 500.0), w = pf(u, vec2(5.0, 2.0), 540.0);
    float r = abs(sin((u.x * 9.0 + w * 2.2) * 6.2831853)), k = smoothstep(0.62, 0.70, g);
    h = 0.35 + 0.34 * g + 0.22 * r - 0.30 * k;
    M = vec4(mix(vec3(0.60, 0.56, 0.54), vec3(1.22, 1.10, 0.96), 0.55 * r + 0.45 * g) * (1.0 - 0.45 * k), 0.58 + 0.30 * g);
  } else if(uL == 5){
    vec3 c = wo(u + (n - 0.5) * 0.03, 26.0), b = wo(u, 6.0);
    float e = smoothstep(0.02, 0.34, c.y - c.x), z = smoothstep(0.0, 0.10, b.y - b.x);
    h = 0.2 + 0.36 * e + 0.2 * z + 0.24 * n;
    M = vec4(vec3(1.06, 1.0, 0.94) * (0.52 + 0.30 * e * z + 0.60 * n), 0.44 + 0.30 * (1.0 - e) + 0.18 * f);
  } else if(uL == 6){
    vec2 p = u * 56.0, i = floor(p), g = fract(p) - 0.5;
    float o = mod(i.x + i.y, 2.0), a = cos(g.x * 3.14159) , b = cos(g.y * 3.14159);
    h = mix(a * (0.62 + 0.38 * b), b * (0.62 + 0.38 * a), o) * (0.72 + 0.56 * pn(u, vec2(56.0, 14.0), 600.0));
    M = vec4(vec3((0.55 + 0.45 * h) * (0.62 + 0.76 * n)), 0.92);
  } else {
    vec2 p = u * 15.0;
    h = 0.0;
    for(int k = 0; k < 2; k++){
      vec2 g = fract(p + float(k) * 0.5) - 0.5;
      float r = abs(length(g * vec2(1.0, 1.12)) - 0.36);
      h = max(h, sqrt(max(0.0, 1.0 - r * r / 0.0121)) * (0.80 + 0.36 * (k == 0 ? g.y : -g.y)));
    }
    M = vec4(vec3((0.10 + 0.95 * smoothstep(0.05, 0.5, h)) * (0.7 + 0.6 * n)), 0.30 + 0.24 * f);
  }
  return h;
}
void main(){
  float e = 1.0 / 1024.0, h = S(vUv), c = 0.0;
  o1 = vec4(M.rgb * 0.5, M.a);
  vec2 g = h - vec2(S(vUv + vec2(e, 0.0)), S(vUv + vec2(0.0, e)));
  float r = uL < 2 ? 14.0 : 7.0;
  for(int i = 0; i < 6; i++){
    float a = float(i) * 1.047;
    c += max(S(vUv + vec2(cos(a), sin(a)) * e * r * (1.0 + float(i & 1))) - h, 0.0);
  }
  o0 = vec4(g * (uL == 3 ? 24.0 : (uL > 5 ? 3.0 : 9.0)) * 0.5 + 0.5, h, clamp(1.0 - c * 0.42, 0.0, 1.0));
}`;

const GL_CAPE = `//glsl
uniform vec3 uC[14];
uniform float uCk;
// Cloth skinned on a smooth curve through the verlet chain (0-6 points, 7-13 side vectors carried without twist)
vec3 cape(vec3 p, vec3 C[14], inout vec3 n){
  float t = clamp(-p.y / 0.19, 0.0, 5.999), f = fract(t), e = -p.y / 0.19 - t;
  int i = int(t);
  vec3 a = C[max(i - 1, 0)], b = C[i], c = C[i + 1], d = C[min(i + 2, 6)], u = c - a, v = 2.0 * a - 5.0 * b + 4.0 * c - d, w = 3.0 * (b - c) + d - a;
  vec3 D = (u + f * (2.0 * v + 3.0 * f * w)) * 0.5, q = b + f * (u + f * (v + f * w)) * 0.5 + D * e, X = mix(C[7 + i], C[8 + i], f), Y = -normalize(D);
  float s = length(X);
  X = normalize(X - Y * dot(X, Y));
  vec3 Z = cross(X, Y);
  n = X * n.x + Y * n.y + Z * n.z;
  return q + (X * p.x + Z * p.z) * s;
}`;

const VS_SHADOW = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uLightVP, uModel;
${GL_CAPE}
invariant gl_Position;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vec3 n = vec3(0.0);
  if(uCk > 0.5) w.xyz = cape(aPos, uC, n);
  gl_Position = uLightVP * w;
}`;

const FS_SHADOW = `#version 300 es
precision highp float;
void main(){}`;

const VS_MAIN = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec3 aCol;
layout(location=3) in float aMat;
uniform mat4 uVP, uModel, uCVP, uPVP, uPModel;
uniform vec3 uPC[14];
${GL_CAPE}
out vec3 vP, vL, vO, vC, vG;
out float vM;
out vec4 vA, vB;
invariant gl_Position;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0), o = uPModel * vec4(aPos, 1.0);
  vG = mat3(uModel) * aNorm;
  if(uCk > 0.5){
    vec3 n = aNorm;
    o.xyz = cape(aPos, uPC, n);
    n = aNorm;
    w.xyz = cape(aPos, uC, n);
    vG = n;
  }
  vP = w.xyz; vL = aPos; vO = aNorm; vC = aCol; vM = aMat;
  vA = uCVP * w;
  vB = uPVP * o;
  gl_Position = uVP * w;
}`;

const FS_MAIN = `#version 300 es
${GL_C}
in vec3 vP, vL, vO, vC, vG;
in float vM;
in vec4 vA, vB;
uniform mat4 uModel, uLightVP, uSpotVP;
uniform vec3 uCam, uSunDir, uSunCol, uSkyCol, uGroundCol, uFogCol, uTint, uRoom, uStone;
uniform float uFogDens, uTime, uHitFlash, uWetness, uDoorOpen, uLow, uQ, uFrame, uDyn;
uniform vec4 uActors[2];
uniform int uNumLights, uNumShadow, uKey;
uniform vec4 uLightPos[10], uLightCol[10];
uniform sampler2DShadow uSun, uAtlas, uSpot;
uniform sampler2DArray uTN, uTC;
layout(location=0) out vec4 oCol;
layout(location=1) out vec4 oN;
layout(location=2) out vec4 oV;

vec3 N, V, alb, F0, gN, dX, dY;
vec4 tn, tc;
float metal, rough, coat, sheen, rnd;

const vec2 PD[8] = vec2[8](
  vec2(-0.6134, 0.6175), vec2(0.17, -0.0403), vec2(-0.2994, 0.7919), vec2(0.6457, 0.5286),
  vec2(-0.4885, -0.1708), vec2(0.8748, -0.2367), vec2(-0.1819, -0.7852), vec2(0.2952, -0.6459));

// Projected texture fetch in OBJECT space (details stay glued to moving armor). Flat faces cost one fetch pair, curved ones two.
void tex(vec3 p, vec3 n, float L, float s){
  vec3 w = pow(abs(n), vec3(8.0));
  w /= w.x + w.y + w.z;
  p *= s;
  vec3 a = dX * s, b = dY * s;
  tn = tc = vec4(0.0); gN = vec3(0.0);
  vec4 t;
  if(w.x > 0.04){ vec3 u = vec3(p.zy, L); t = textureGrad(uTN, u, a.zy, b.zy); tn += t * w.x; gN += vec3(0.0, t.y - 0.5, t.x - 0.5) * w.x; tc += textureGrad(uTC, u, a.zy, b.zy) * w.x; }
  if(w.y > 0.04){ vec3 u = vec3(p.xz, L); t = textureGrad(uTN, u, a.xz, b.xz); tn += t * w.y; gN += vec3(t.x - 0.5, 0.0, t.y - 0.5) * w.y; tc += textureGrad(uTC, u, a.xz, b.xz) * w.y; }
  if(w.z > 0.04){ vec3 u = vec3(p.xy, L); t = textureGrad(uTN, u, a.xy, b.xy); tn += t * w.z; gN += vec3(t.xy - 0.5, 0.0) * w.z; tc += textureGrad(uTC, u, a.xy, b.xy) * w.z; }
  tc.rgb *= 2.0;
}

vec3 brdf(vec3 L, float wide){
  float nl = dot(N, L);
  if(nl <= 0.0) return vec3(0.0);
  vec3 H = normalize(V + L);
  float nv = abs(dot(N, V)) + 0.001, nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  float a0 = rough * rough, a = min(a0 + wide, 1.0), a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0;
  float f5 = pow(1.0 - vh, 5.0), nrm = a0 / a;
  vec3 F = F0 + (1.0 - F0) * f5;
  float vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2));
  vec3 r = (1.0 - F) * (1.0 - metal) * alb * 0.3183 + min(a2 / (3.1416 * d * d) * nrm * nrm * vis, 24.0) * F;
  if(coat > 0.01){
    float c = 0.02 + wide, c2 = c * c, e = nh * nh * (c2 - 1.0) + 1.0;
    r = r * (1.0 - coat * 0.3) + min(c2 / (3.1416 * e * e) * pow(0.02 / c, 2.0) * 0.25 / max(vh * vh, 0.1), 40.0) * (0.03 + 0.97 * f5) * coat;
  }
  if(sheen > 0.0) r += alb * sheen * pow(1.0 - nh * nh, 2.0) * 0.35;
  return r * nl;
}

float sunS(vec3 P, float nl){
  vec4 q = uLightVP * vec4(P, 1.0);
  vec3 p = q.xyz * 0.5 + 0.5;
  if(any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) return 0.0;
  p.z -= 0.0010 + 0.0022 * (1.0 - nl);
  float c = cos(rnd * 6.2832), s = sin(rnd * 6.2832), r = 0.0;
  for(int i = 0; i < 8; i++) r += texture(uSun, vec3(p.xy + mat2(c, s, -s, c) * PD[i] * 0.0042, p.z));
  return r * 0.125;
}

// Static room occlusion of torch i: six 90-degree faces packed in one depth atlas row, rendered once per room
float torchS(int i, vec3 P, int k){
  vec3 d = P - uLightPos[i].xyz, a = abs(d);
  float m, f, r = 0.0;
  vec2 u;
  if(a.x > a.y && a.x > a.z){ m = a.x; f = d.x > 0.0 ? 0.0 : 1.0; u = vec2(d.z * sign(d.x), d.y); }
  else if(a.y > a.z){ m = a.y; f = d.y > 0.0 ? 2.0 : 3.0; u = vec2(d.x * sign(d.y), d.z); }
  else { m = a.z; f = d.z > 0.0 ? 4.0 : 5.0; u = vec2(-d.x * sign(d.z), d.y); }
  if(m < 0.16) return 1.0;
  const float zn = 0.15, zf = 24.0;
  float z = (zf + zn) / (zf - zn) - 2.0 * zf * zn / ((zf - zn) * (m - 0.03 - m * 0.012));
  z = z * 0.5 + 0.5;
  u = u / m / 1.03 * 0.5 + 0.5;
  float c = cos(rnd * 6.2832), s = sin(rnd * 6.2832);
  for(int j = 0; j < k; j++){
    vec2 q = clamp(u + mat2(c, s, -s, c) * PD[j] * 0.011, 0.004, 0.996);
    r += texture(uAtlas, vec3((f + q.x) / 6.0, (float(i) + q.y) / 8.0, z));
  }
  return r / float(k);
}

// Fighters occlude the key fire through a real shadow map, every other fire through a soft analytic body cylinder
float bodyS(int i, vec3 P, float nl){
  if(i == uKey){
    vec4 q = uSpotVP * vec4(P, 1.0);
    vec3 p = q.xyz / q.w * 0.5 + 0.5;
    if(q.w < 0.0 || any(lessThan(p.xy, vec2(0.0))) || any(greaterThan(p, vec3(1.0)))) return 1.0;
    float r = 0.0, c = cos(rnd * 6.2832), s = sin(rnd * 6.2832);
    p.z -= (0.0016 + 0.003 * (1.0 - nl)) / q.w;
    for(int j = 0; j < 6; j++) r += texture(uSpot, vec3(p.xy + mat2(c, s, -s, c) * PD[j] * 0.0045, p.z));
    return r / 6.0;
  }
  if(uDyn > 0.5 || i >= uNumShadow) return 1.0;
  float o = 1.0;
  vec3 L = uLightPos[i].xyz - P;
  for(int k = 0; k < 2; k++){
    vec4 A = uActors[k];
    if(A.w < 0.01) continue;
    float t = dot(A.xz - P.xz, L.xz) / dot(L.xz, L.xz);
    if(t < 0.0 || t > 1.0) continue;
    float d = length(P.xz + L.xz * t - A.xz), w = A.w * 0.5;
    o *= 1.0 - 0.82 * smoothstep(w + 0.12 + t * 0.5, w * 0.4 - t * 0.1, d) * smoothstep(A.y + 0.12, A.y - 0.25, P.y + L.y * t);
  }
  return o;
}

void main(){
  vec3 gn = normalize(vG);
  N = gn;
  V = normalize(uCam - vP);
  alb = vC * uTint;
  int m = int(vM + 0.5);
  // Quarried stone is nearly neutral: tint comes from the light
  if(m == 0 || m == 7) alb = mix(vec3(dot(alb, vec3(0.33))), alb, 0.55) + 0.012;
  float dist = length(uCam - vP);
  oV = vec4((vA.xy / vA.w - vB.xy / vB.w) * 0.5, 0.0, 1.0);
  oN = vec4(N * 0.5 + 0.5, 0.0);

  // Souls fog gate
  if(m == 6){
    vec2 p = vec2(vP.x * 0.58, vP.y * 0.54);
    float a = fbm(vec3(p * 1.35 + vec2(0.0, -uTime * 0.30), uTime * 0.13));
    float b = fbm(vec3(p * 2.75 + vec2(a * 1.85, uTime * 0.22), 2.3));
    float c = fbm(vec3(p * 5.0 - vec2(uTime * 0.18, b * 1.45), 5.1));
    float veil = (0.45 + 0.55 * smoothstep(0.0, 0.88, 1.0 - abs(vP.x) * 0.54)) * smoothstep(-0.1, 0.9, vP.y + b * 0.4);
    vec3 shut = vec3(0.010, 0.004, 0.005) * (0.5 + b);
    vec3 open = mix(vec3(0.018, 0.030, 0.050), vec3(0.42, 0.54, 0.68), pow(b * 0.5 + c * 0.5, 2.6) * (0.4 + 1.6 * a)) * veil * mix(1.0, 0.35, smoothstep(0.6, 3.6, vP.y + (a - 0.5) * 2.0));
    oCol = vec4(mix(shut, open, smoothstep(0.06, 0.82, uDoorOpen)), 1.0);
    return;
  }
  // Ice: a stochastic veil that the temporal filter resolves into real transparency
  if(m == 10){
    N = normalize(cross(dFdx(vP), dFdy(vP)));
    if(dot(N, V) < 0.0) N = -N;
  }
  if(m == 4){
    float e = 0.72 + 0.56 * vnoise(vL * 26.0 + vec3(0.0, uTime * 0.5, 0.0));
    oCol = vec4(alb * 3.2 * e, 1.0);
    return;
  }

  metal = 0.0; rough = 0.85; coat = 0.0; sheen = 0.0;
  float ao = 1.0;
  rnd = fract(ign(gl_FragCoord.xy) + uFrame * 0.61803);
  dX = dFdx(vL); dY = dFdy(vL);
  bool flr = m == 0 && gn.y > 0.7 && vP.y < 0.4;

  if(uLow > 0.5){
    // Super Baixo: one plain fetch pair, no relief
    float L = m == 0 ? (flr ? 1.0 : 0.0) : (m == 7 ? 2.0 : (m == 1 || m == 5 ? 3.0 : (m == 2 ? 4.0 : (m == 8 ? 5.0 : (m == 3 ? 6.0 : 7.0)))));
    tex(vL, vO, L, m == 0 ? 0.3333 : (m == 7 ? 0.8 : (m == 9 ? 6.0 : 2.0)));
    alb *= tc.rgb; rough = tc.a; ao = tn.a;
    if(m == 1 || m == 5 || m == 9) metal = 0.9;
  } else if(m == 0){
    vec3 p = vL;
    if(uQ > 1.5 && dist < 11.0){
      // Parallax occlusion: joints and proud stones get real depth
      vec3 an = abs(vO), T = V / max(abs(dot(V, gn)), 0.24);
      float L = flr ? 1.0 : 0.0, dep = (flr ? 0.034 : 0.055) * smoothstep(11.0, 6.0, dist), st = 1.0 / 10.0, z = 1.0 - st * rnd, h = 0.0, ph = 0.0;
      T -= gn * dot(T, gn);
      for(int i = 0; i < 11; i++){
        vec3 q = (vL - T * dep * (1.0 - z)) * 0.3333;
        vec2 u = an.x > 0.7 ? q.zy : (an.y > 0.7 ? q.xz : q.xy);
        h = textureLod(uTN, vec3(u, L), log2(max(dist * 0.55, 1.0))).z;
        if(h >= z) break;
        ph = h; z -= st;
      }
      float w = (h - z) / max(h - z + z + st - ph, 0.001);
      p = vL - T * dep * (1.0 - z - st * clamp(w, 0.0, 1.0));
    }
    tex(p, vO, flr ? 1.0 : 0.0, 0.3333);
    vec4 n1 = tn, c1 = tc;
    vec3 g1 = gN;
    tex(p, vO, 2.0, 1.27);
    float big = fbm(vP * 0.55), h = n1.z, wall = min(uRoom.x - abs(vP.x), uRoom.z - abs(vP.z));
    alb *= c1.rgb * mix(vec3(1.0), tc.rgb, 0.45) * (0.62 + 0.76 * big);
    rough = c1.a;
    ao = n1.a * mix(0.55, 1.0, smoothstep(-0.1, 1.5, flr ? wall : min(vP.y, uRoom.y - vP.y + 0.4)));
    vec3 g = g1 * (flr ? 1.5 : 2.2) + gN * (flr ? 0.35 : 0.7);
    // Damp rising from the ground, moss where it lingers, soot high on the walls
    float dampY = smoothstep(1.7, 0.0, vP.y + (big - 0.5) * 1.6) * (flr ? smoothstep(2.6, 0.2, wall) : 1.0);
    float moss = dampY * smoothstep(0.50, 0.66, vnoise(vP * 3.1) * 0.5 + vnoise(vP * 11.0) * 0.25 + (1.0 - h) * 0.42) * (0.25 + 0.75 * uWetness);
    alb = mix(alb, vec3(0.034, 0.050, 0.020) * (0.5 + tc.g), moss * 0.85);
    alb *= 1.0 - 0.38 * dampY * uWetness;
    rough = mix(rough, 0.95, moss);
    if(flr){
      // Water settles in the lowest relief first
      float lv = (smoothstep(0.42, 0.72, fbm(vP * 0.42 + 6.1)) * 0.95 - 0.10) * (0.35 + 0.75 * uWetness);
      float w = smoothstep(0.02, -0.10, h - lv - 0.06);
      float wet = max(w, smoothstep(0.30, -0.12, h - lv) * 0.75 * uWetness);
      g *= 1.0 - w * 0.96;
      alb *= 1.0 - 0.52 * wet;
      rough = mix(rough, 0.24, wet * 0.8);
      coat = w;
      oN.a = max(w, wet * 0.45);
    } else coat = uWetness * uWetness * 0.20 * smoothstep(0.5, 0.7, vnoise(vP * vec3(2.2, 0.35, 2.2)));
    N = normalize(gn + mat3(uModel) * g);
  } else if(m == 10){
    tex(vL, vO, 6.0, 0.9);
    float cr = smoothstep(0.55, 0.75, vnoise(vL * 7.0) * 0.6 + vnoise(vL * 23.0) * 0.4), fr = pow(1.0 - max(dot(N, V), 0.0), 2.0);
    if(uLow < 0.5 && fract(ign(gl_FragCoord.xy * 1.7) + uFrame * 0.61803) > 0.36 + 0.55 * fr + 0.45 * cr) discard;
    alb = mix(alb * alb * 0.5, vec3(0.42, 0.58, 0.70), cr * 0.6);
    rough = 0.10 + 0.5 * cr; coat = 1.0 - cr;
    N = normalize(N + (vec3(vnoise(vL * 9.0), vnoise(vL * 9.0 + 5.0), vnoise(vL * 9.0 + 9.0)) - 0.5) * 0.22);
  } else {
    float L = 3.0, s = 1.5, k = 1.0;
    if(m == 7){ L = 2.0; s = 0.85; k = 2.0; }
    else if(m == 2){ L = 4.0; s = 1.0; k = 1.6; }
    else if(m == 8){ L = 5.0; s = 6.0; k = 1.1; }
    else if(m == 3){ L = 6.0; s = uDyn > 0.5 ? 11.0 : 5.2; k = uDyn > 0.5 ? 0.45 : 0.8; }
    else if(m == 9){ L = 7.0; s = 7.5; k = 1.7; }
    else if(m == 5) k = 1.1;
    tex(vL, vO, L, s);
    // Fractional part of the id: how finely the piece was polished (blades)
    float pol = m == 1 ? vM - 1.0 : 0.0;
    if(pol > 0.0){ tc.rgb = mix(tc.rgb, vec3(dot(tc.rgb, vec3(0.33))), 0.8); tc.rgb = mix(tc.rgb, vec3(1.0), pol * 2.2); tc.a = mix(tc.a, 0.26, pol * 2.0); k *= 1.0 - pol * 2.2; }
    alb *= tc.rgb; rough = tc.a; ao = tn.a;
    float big = fbm(vL * 2.3 + 3.7);
    if(m == 7){
      float dampY = smoothstep(1.5, 0.0, vP.y + (big - 0.5) * 1.8);
      alb *= (0.60 + 0.80 * big) * (1.0 - 0.45 * dampY * uWetness);
      alb = mix(alb, vec3(0.034, 0.050, 0.020), dampY * smoothstep(0.52, 0.70, big + (0.5 - tn.z) * 0.4) * 0.7 * (0.3 + 0.7 * uWetness));
      ao *= mix(0.6, 1.0, smoothstep(-0.05, 0.8, vP.y));
    } else if(m == 3){
      sheen = 0.55;
      if(uDyn < 0.5 && gn.y > 0.7){
        // Trodden runner: grey dust lane, frayed darker borders
        float tr = smoothstep(0.75, 0.1, abs(vP.x) + (big - 0.5) * 0.7);
        alb = mix(vec3(dot(alb, vec3(0.33))), alb, 0.72) * 0.75;
        alb = mix(alb, vec3(0.085, 0.074, 0.064), tr * 0.70 * smoothstep(0.25, 0.60, big));
        alb *= 0.72 + 0.28 * abs(sin(vP.x * 11.1) * sin(vP.z * 5.55));
      } else alb *= 0.50 + 0.9 * big;
      alb *= mix(0.45, 1.0, smoothstep(0.05, 0.9, vP.y + (gn.y > 0.7 ? 1.0 : 0.0)));
    } else if(m == 2 || m == 8){
      alb *= 0.65 + 0.7 * big;
      coat = m == 8 ? 0.10 : 0.0;
    } else {
      metal = m == 5 ? 0.75 : 1.0;
      float gr = smoothstep(0.42, 0.75, big) ;
      gr *= 1.0 - pol * 2.0;
      alb *= 1.0 - 0.42 * gr;
      rough = m == 5 ? min(rough + 0.14, 0.9) : mix(rough, rough + 0.20, gr);
      // Road mud and soot climbing from the boots
      if(uDyn > 0.5){ float mud = smoothstep(0.62, 0.0, vP.y + (tn.z - 0.5) * 0.9); alb = mix(alb, vec3(0.060, 0.046, 0.034), mud * 0.75); metal *= 1.0 - mud * 0.7; rough = mix(rough, 0.85, mud * 0.8); }
    }
    N = normalize(gn + mat3(uModel) * gN * k);
  }
  // Weight: the floor darkens right under each fighter
  if(uDyn < 0.5 && gn.y > 0.7 && vP.y < 0.5) for(int i = 0; i < 2; i++) if(uActors[i].w > 0.01) ao *= 1.0 - 0.62 * pow(smoothstep(uActors[i].w * 1.05, 0.0, length(vP.xz - uActors[i].xz)), 1.4);
  if(dot(N, V) < 0.02) N = normalize(N + V * (0.02 - dot(N, V)));

  // Specular anti-aliasing from normal variance
  vec3 nx = dFdx(N), ny = dFdy(N);
  rough = clamp(sqrt(rough * rough + min(0.35 * (dot(nx, nx) + dot(ny, ny)), 0.30)), 0.09, 1.0);

  F0 = mix(vec3(0.04), alb, metal);
  vec3 Lo = vec3(0.0), P = vP + gn * 0.035;
  float nl = max(dot(gn, uSunDir), 0.0);
  if(uLow > 0.5) Lo += brdf(uSunDir, 0.02) * uSunCol * 0.10;
  else if(nl > 0.0) Lo += brdf(uSunDir, 0.03) * uSunCol * sunS(P, nl);

  // Reflection ray meets the room box: metals mirror the fire-lit walls instead of a flat sky colour
  vec3 R = reflect(-V, N), iR = 1.0 / (R + vec3(equal(R, vec3(0.0))) * 1e-4);
  vec3 tb = max((vec3(-uRoom.x, 0.0, -uRoom.z) - vP) * iR, (vec3(uRoom.x, uRoom.y, uRoom.z) - vP) * iR);
  vec3 Q = vP + R * max(min(tb.x, min(tb.y, tb.z)), 0.0);
  vec3 env = vec3(0.0), bounce = vec3(0.0);

  for(int i = 0; i < 10; i++){
    if(i >= uNumLights) break;
    vec4 lp = uLightPos[i];
    vec3 c = uLightCol[i].rgb * uLightCol[i].w, l = lp.xyz - vP, e = lp.xyz - Q;
    float d2 = dot(l, l), d = sqrt(d2);
    env += c / (1.2 + dot(e, e));
    bounce += c * (0.65 + 0.35 * dot(N, l) / d) / (5.0 + d2);
    if(d > lp.w) continue;
    float at = 1.0 - d / lp.w;
    at = at * at / (1.0 + 0.25 * d2);
    l /= d;
    float g = dot(gn, l), s = 1.0;
    // Fires too weak to be seen here cost nothing; faint ones get a single shadow tap
    float w = max(c.x, max(c.y, c.z)) * at;
    if(g < -0.2 || w < 0.012) continue;
    at *= smoothstep(0.012, 0.03, w);
    if(uLow < 0.5){
      if(i < uNumShadow) s = torchS(i, P, w > 0.10 && uQ > 1.5 ? 3 : 1);
      if(s > 0.0 && (w > 0.06 || i == uKey)) s *= bodyS(i, P, max(g, 0.0));
    }
    if(s > 0.0) Lo += brdf(l, min(0.09 / d, 0.2)) * c * at * s;
  }

  // Sky seen through the oculus acts as a soft portal light from above
  vec2 oc = vP.xz / uRoom.y;
  float portal = (0.35 + 0.65 * max(N.y, 0.0)) / pow(1.0 + dot(oc, oc) * 1.6, 1.5);
  vec3 amb = uSkyCol * portal * 1.5 + uGroundCol + bounce * mix(uStone, vec3(dot(uStone, vec3(0.33))), 0.4) * 1.9 + bounce * vec3(0.040, 0.044, 0.050);
  amb *= 1.0 + uDyn * 0.5;
  vec3 wallR = uStone * (0.35 + 1.3 * vnoise(Q * 2.3));
  float sky = step(uRoom.y - 0.02, Q.y) * smoothstep(2.4 + rough * length(Q - vP) * 1.6, 1.4 - rough * length(Q - vP) * 1.6, length(Q.xz));
  env = env * wallR * 1.15 + sky * uSkyCol * 1.6 / (1.0 + rough * 5.0) + uSkyCol * 0.10 + bounce * 0.05;
  env *= 1.0 + uDyn * 0.6;
  env = mix(env, amb * 1.1, smoothstep(0.35, 0.95, rough));

  float nv = max(dot(N, V), 0.0);
  vec4 r4 = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a4 = min(r4.x * r4.x, exp2(-9.28 * nv)) * r4.x + r4.y;
  vec2 ab = vec2(-1.04, 1.04) * a4 + r4.zw;
  float so = clamp(pow(nv + ao, rough * 2.0) - 1.0 + ao, 0.0, 1.0);
  vec3 col = Lo * mix(0.55, 1.0, ao) + amb * alb * (1.0 - metal) * ao + env * (F0 * ab.x + ab.y) * so;
  col += env * coat * (0.03 + 0.97 * pow(1.0 - nv, 5.0)) * 0.7;
  if(sheen > 0.0) col += alb * amb * pow(1.0 - nv, 3.0) * sheen * ao * 2.0;

  col += vec3(1.3, 0.42, 0.14) * uHitFlash * (0.010 + 0.15 * pow(1.0 - nv, 4.0));

  float fog = 1.0 - exp(-pow(dist * uFogDens * (0.66 + 0.34 * exp(-max(vP.y - 0.4, 0.0) * 0.3)), 1.55));
  oCol = vec4(mix(col, uFogCol, clamp(fog, 0.0, 0.85)), 1.0);
  oN.xyz = N * 0.5 + 0.5;
}`;

const VS_FX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aCol;
layout(location=2) in vec2 aUv;
uniform mat4 uVP;
out vec4 vCol;
out vec2 vUv;
void main(){
  vCol = aCol;
  vUv = aUv;
  gl_Position = uVP * vec4(aPos, 1.0);
}`;

const FS_FX = `#version 300 es
${GL_C}
in vec4 vCol;
in vec2 vUv;
out vec4 oCol;
void main(){
  float a;
  vec3 c = vCol.rgb;
  if(vUv.x > 3.5){
    // Molten spark streak
    float x = (vUv.x - 4.0) * 2.0 - 1.0, y = vUv.y, w = exp(-x * x * 4.5);
    a = w * smoothstep(0.0, 0.5, y) * smoothstep(1.0, 0.72, y) * vCol.a;
    c = mix(c, vec3(4.2, 3.0, 1.7), w * smoothstep(0.35, 0.95, y) * 0.65);
  } else if(vUv.x > 1.5){
    // Fire: advected noise eats a teardrop from the tip down, colour follows temperature
    float x = (vUv.x - 2.0) * 2.0 - 1.0, y = vUv.y, t = vCol.a;
    float n = fbm(vec3(x * 1.7, y * 2.1 - t * 1.9, t * 0.5)), k = vnoise(vec3(x * 5.0, y * 4.6 - t * 3.6, t * 0.9 + 4.0));
    x += (n - 0.5) * 1.15 * y;
    float w = 0.60 * pow(1.0 - y, 0.62) * sqrt(smoothstep(-0.02, 0.26, y)) + 0.02;
    float d = 1.0 - abs(x) / w - (k * 0.75 + n * 0.55 - 0.45) * smoothstep(0.08, 0.9, y) * 1.7;
    a = smoothstep(0.0, 0.42, d) * smoothstep(0.0, 0.10, y);
    float h = clamp(d * 0.95 + 0.25 - y * 0.62, 0.0, 1.0);
    vec3 f = mix(vec3(0.75, 0.10, 0.015), mix(vec3(2.6, 1.05, 0.22), vec3(5.2, 4.3, 3.4), smoothstep(0.50, 0.95, h)), smoothstep(0.0, 0.55, h));
    c *= c.b > c.r ? f.bgr * vec3(1.6, 1.0, 0.9) : f;
    a *= 0.85;
  } else if(vUv.x < -1.5){
    a = vCol.a * pow(clamp(1.0 - abs(vUv.y), 0.0, 1.0), 2.8);
  } else if(vUv.x < -0.5){
    // Slash ribbon
    float cut = smoothstep(1.0, 0.88, vUv.y);
    a = vCol.a * pow(smoothstep(-0.92, 0.72, vUv.y), 2.4) * cut * 0.75;
    c = mix(c * 0.5, vec3(2.7, 2.35, 1.75), smoothstep(0.74, 0.95, vUv.y) * cut);
  } else {
    vec2 d = vUv * 2.0 - 1.0;
    float r = dot(d, d);
    if(r > 1.0) discard;
    a = vCol.a * pow(1.0 - r, 2.4);
    c *= 0.8 + smoothstep(0.24, 0.0, r) * 1.35;
  }
  oCol = vec4(c * a, a);
}`;

// Shared by the screen-space passes: positions from depth
const GL_D = `
//glsl
in vec2 vUv;
uniform sampler2D uDepth, uNorm, uScene;
uniform mat4 uView;
uniform vec2 uProj;
uniform float uFrame;
float lin(vec2 u){ return 34.2 / (95.18 - (texture(uDepth, u).r * 2.0 - 1.0) * 94.82); }
vec3 pos(vec2 u){ float z = lin(u); return vec3((u * 2.0 - 1.0) / uProj * z, -z); }
`;

// Half-res: normal-aware SSAO (alpha) + ray-marched moonlight and analytic fire haze (rgb)
const FS_AIR = `#version 300 es
${GL_C}
${GL_D}
uniform sampler2DShadow uSun;
uniform mat4 uLightVP;
uniform vec3 uCam, uSunCol;
uniform float uTime, uHaze;
uniform int uNumLights;
uniform vec4 uLightPos[10], uLightCol[10];
out vec4 oCol;
void main(){
  vec3 P = pos(vUv), n = mat3(uView) * (texture(uNorm, vUv).xyz * 2.0 - 1.0);
  float j = fract(ign(gl_FragCoord.xy) + uFrame * 0.61803), o = 0.0, D = -P.z;
  float r = clamp(0.62 / D * uProj.y * 0.5, 0.006, 0.20);
  for(int i = 0; i < 12; i++){
    float f = (float(i) + j) / 12.0, a = (f * 5.0 + j) * 6.2832;
    vec3 v = pos(vUv + vec2(cos(a) * uProj.x / uProj.y, sin(a)) * r * (0.08 + 0.92 * f * f)) - P;
    float q = dot(v, v);
    o += max(dot(v, n) - 0.012 * D * 0.35 - 0.008, 0.0) / (q + 0.012) * smoothstep(0.62, 0.1, q);
  }
  float ao = pow(clamp(1.0 - o * 0.115, 0.0, 1.0), 1.35);
  vec3 dir = transpose(mat3(uView)) * P;
  float T = min(length(dir), 28.0), s = 0.0;
  dir = normalize(dir);
  for(int i = 0; i < 11; i++){
    float t = (float(i) + j) / 11.0 * T;
    vec3 p = uCam + dir * t;
    vec3 q = (uLightVP * vec4(p, 1.0)).xyz * 0.5 + 0.5;
    // Wide penumbra: a shaft of moonlight has no blade edge
    float w = (j + float(i) * 0.381) * 6.2832;
    q.xy += vec2(cos(w), sin(w)) * 0.013 * sqrt(fract(j * 9.7 + float(i) * 0.618));
    if(q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) s += texture(uSun, q) * (0.35 + 1.3 * vnoise(p * vec3(1.3, 0.7, 1.3) - vec3(0.0, uTime * 0.06, uTime * 0.05)));
  }
  vec3 c = uSunCol * s / 11.0 * T * 0.0007;
  for(int i = 0; i < 10; i++){
    if(i >= uNumLights) break;
    vec3 l = uLightPos[i].xyz - uCam;
    float b = dot(l, dir), h = sqrt(max(dot(l, l) - b * b, 0.0) + 0.12);
    c += uLightCol[i].rgb * uLightCol[i].w * (atan((T - b) / h) + atan(b / h)) / h * 0.0006;
  }
  oCol = vec4(c * uHaze, ao);
}`;

// Half-res screen-space reflections, only where the floor is wet or polished
const FS_SSR = `#version 300 es
${GL_C}
${GL_D}
out vec4 oCol;
void main(){
  vec4 g = texture(uNorm, vUv);
  oCol = vec4(0.0);
  if(g.a < 0.04) return;
  vec3 P = pos(vUv), n = normalize(mat3(uView) * (g.xyz * 2.0 - 1.0)), v = normalize(P);
  float j = fract(ign(gl_FragCoord.xy) + uFrame * 0.61803), k = fract(j * 7.31 + 0.3) * 6.2832, b = (1.0 - g.a) * 0.10 * j;
  vec3 R = normalize(reflect(v, normalize(n + vec3(cos(k), sin(k), 0.0) * b)));
  float t = 0.05 + 0.10 * j, st = 0.13;
  P += n * 0.02;
  for(int i = 0; i < 30; i++){
    vec3 p = P + R * t;
    if(p.z > -0.2) break;
    vec2 u = p.xy * uProj / -p.z * 0.5 + 0.5;
    if(u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) break;
    float d = -p.z - lin(u);
    if(d > 0.0 && d < st + 0.22){
      for(int q = 0; q < 4; q++){
        st *= 0.5; t += d > 0.0 ? -st : st;
        p = P + R * t; u = p.xy * uProj / -p.z * 0.5 + 0.5; d = -p.z - lin(u);
      }
      vec2 e = smoothstep(0.0, 0.12, u) * smoothstep(1.0, 0.88, u);
      float w = g.a * e.x * e.y * (0.05 + 0.95 * pow(1.0 - max(dot(-v, n), 0.0), 4.0)) * smoothstep(14.0, 6.0, t);
      oCol = vec4(min(texture(uScene, u).rgb, vec3(9.0)) * w, w);
      return;
    }
    t += st; st *= 1.13;
  }
}`;

// Depth-aware upsample, blended straight onto the scene: dst = src.rgb + dst * src.a
const FS_MERGE = `#version 300 es
precision highp float;
${GL_D}
uniform sampler2D uAir, uSsr;
uniform vec2 uTexel;
out vec4 oCol;
void main(){
  float z = lin(vUv), w = 0.0001;
  vec4 a = vec4(0.0), s = a;
  for(int y = -1; y < 2; y++) for(int x = -1; x < 2; x++){
    vec2 u = vUv + vec2(x, y) * uTexel * 2.0;
    float k = 1.0 / (0.02 + abs(lin(u) - z) / z);
    a += texture(uAir, u) * k; s += texture(uSsr, u) * k; w += k;
  }
  a /= w; s /= w;
  oCol = vec4(a.rgb + s.rgb, a.a * (1.0 - s.a));
}`;

const FS_TAA = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene, uHist, uVel, uDepth;
uniform vec2 uTexel;
uniform float uBlend;
out vec4 oCol;
vec3 Y(vec3 c){ c /= 1.0 + max(c.r, max(c.g, c.b)); return vec3(dot(c, vec3(0.25, 0.5, 0.25)), 0.5 * (c.r - c.b), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 Z(vec3 c){ float t = c.x - c.z; vec3 r = max(vec3(t + c.y, c.x + c.z, t - c.y), 0.0); return r / max(1.0 - max(r.r, max(r.g, r.b)), 0.004); }
void main(){
  vec3 m = vec3(0.0), q = m, c = m;
  float zn = 1.0;
  vec2 b = vUv;
  for(int y = -1; y < 2; y++) for(int x = -1; x < 2; x++){
    vec2 u = vUv + vec2(x, y) * uTexel;
    vec3 s = Y(texture(uScene, u).rgb);
    if(x == 0 && y == 0) c = s;
    m += s; q += s * s;
    float z = texture(uDepth, u).r;
    if(z < zn){ zn = z; b = u; }
  }
  m /= 9.0;
  vec3 sd = sqrt(max(q / 9.0 - m * m, 0.0)) * 1.15 + 0.0005;
  vec2 v = texture(uVel, b).xy, h = vUv - v;
  // Catmull-Rom history (5 taps) keeps texture crisp while moving
  vec2 p = h / uTexel, i = floor(p - 0.5) + 0.5, f = p - i;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 wc = w1 + w2, t0 = (i - 1.0) * uTexel, t3 = (i + 2.0) * uTexel, tc = (i + w2 / wc) * uTexel;
  vec4 r = vec4(texture(uHist, tc).rgb, 1.0) * wc.x * wc.y + vec4(texture(uHist, vec2(tc.x, t0.y)).rgb, 1.0) * wc.x * w0.y + vec4(texture(uHist, vec2(tc.x, t3.y)).rgb, 1.0) * wc.x * w3.y
    + vec4(texture(uHist, vec2(t0.x, tc.y)).rgb, 1.0) * w0.x * wc.y + vec4(texture(uHist, vec2(t3.x, tc.y)).rgb, 1.0) * w3.x * wc.y;
  vec3 o = Y(max(r.rgb / r.a, 0.0)), dl = o - m, un = abs(dl / sd);
  float mu = max(un.x, max(un.y, un.z));
  if(mu > 1.0) o = m + dl / mu;
  float k = uBlend + 0.25 * min(length(v / uTexel) * 0.02, 1.0);
  if(h.x < 0.0 || h.y < 0.0 || h.x > 1.0 || h.y > 1.0) k = 1.0;
  oCol = vec4(Z(mix(o, c, k)), 1.0);
}`;

const FS_DOWN = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
uniform float uUp;
out vec4 oCol;
vec3 T(float x, float y){ return texture(uTex, vUv + vec2(x, y) * uDir).rgb; }
void main(){
  vec3 c;
  if(uUp > 0.5) c = T(0.0, 0.0) * 0.25 + (T(-1.0, 0.0) + T(1.0, 0.0) + T(0.0, 1.0) + T(0.0, -1.0)) * 0.125 + (T(-1.0, -1.0) + T(1.0, -1.0) + T(-1.0, 1.0) + T(1.0, 1.0)) * 0.0625;
  else c = min((T(-1.0, -1.0) + T(1.0, -1.0) + T(-1.0, 1.0) + T(1.0, 1.0)) * 0.125 + (T(0.0, 0.0) + (T(-2.0, 0.0) + T(2.0, 0.0) + T(0.0, 2.0) + T(0.0, -2.0)) * 0.25) * 0.25, vec3(14.0));
  oCol = vec4(c, uUp > 0.5 ? 0.5 : 1.0);
}`;

const FS_COMPOSITE = `#version 300 es
${GL_C}
in vec2 vUv;
uniform sampler2D uScene, uBloom, uVel;
uniform vec2 uTexel;
uniform float uExposure, uDamagePulse, uFade, uLow, uFrame, uQ;
out vec4 oCol;
// AgX (minimal fit) with a slightly denser, more saturated look: fire keeps its hue while rolling off to white
vec3 agx(vec3 c){
  c = mat3(0.842479, 0.0423282, 0.0423757, 0.0784336, 0.8784686, 0.0784336, 0.0792237, 0.0791661, 0.879143) * c;
  c = clamp((log2(max(c, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 a = c * c, b = a * a;
  c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + 0.4298 * a + 0.1191 * c - 0.00232;
  c = pow(max(c, 0.0), vec3(1.52));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = l + 1.12 * (c - l);
  return mat3(1.196879, -0.0528969, -0.0529716, -0.0980209, 1.151903, -0.0980435, -0.0990297, -0.0989612, 1.151074) * c;
}
void main(){
  vec3 c = texture(uScene, vUv).rgb;
  if(uLow < 0.5){
    // Short shutter blur along real motion vectors
    vec2 v = texture(uVel, vUv).xy * 0.38;
    float l = length(v / uTexel);
    if(uQ > 0.5 && l > 1.5){
      v *= min(1.0, 22.0 / l);
      float j = ign(gl_FragCoord.xy + uFrame * 5.6) - 0.5;
      for(int i = 1; i < 6; i++) c += texture(uScene, vUv + v * ((float(i) + j) / 5.0 - 0.5)).rgb;
      c /= 6.0;
    } else {
      vec3 n = texture(uScene, vUv + vec2(0.0, uTexel.y)).rgb, s = texture(uScene, vUv - vec2(0.0, uTexel.y)).rgb, e = texture(uScene, vUv + vec2(uTexel.x, 0.0)).rgb, w = texture(uScene, vUv - vec2(uTexel.x, 0.0)).rgb;
      c = clamp(c + (c - (n + s + e + w) * 0.25) * 0.55, min(c, min(min(n, s), min(e, w))), max(c, max(max(n, s), max(e, w))));
    }
    c = mix(c, texture(uBloom, vUv).rgb, 0.10);
  }
  vec2 d = vUv * 2.0 - 1.0;
  float r = dot(d, d);
  c *= 1.0 - 0.24 * r;
  c = agx(c * uExposure);
  // A blow tightens the vision and drains it to red at the very edge only
  c *= mix(vec3(1.0), vec3(0.62, 0.20, 0.16), smoothstep(0.55, 1.75, r) * uDamagePulse);
  c += (hash31(vec3(gl_FragCoord.xy, mod(uFrame, 64.0))) - 0.5) * (uLow > 0.5 ? 0.004 : 0.016);
  oCol = vec4(clamp(c * (1.0 - uFade), 0.0, 1.0), 1.0);
}`;
