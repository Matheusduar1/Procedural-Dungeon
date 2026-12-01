// 01_shaders.js - GLSL ES 3.00 PBR, Shadow, Hammered Metal, Chiseled Stone, Analytic AO, Souls Fog Gate & Post-FX
'use strict';

const VS_SHADOW = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uLightVP;
uniform mat4 uModel;
void main(){
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}`;

const FS_SHADOW = `#version 300 es
precision highp float;
out vec4 oCol;
void main(){
  oCol = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0);
}`;

const VS_MAIN = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec3 aCol;
layout(location=3) in float aMat;

uniform mat4 uVP;
uniform mat4 uModel;
uniform mat4 uLightVP;

out vec3 vWPos;
out vec3 vWNorm;
out vec3 vCol;
out float vMat;
out vec4 vShadowPos;

void main(){
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWPos = wp.xyz;
  vWNorm = normalize(mat3(uModel) * aNorm);
  vCol = aCol;
  vMat = aMat;
  vShadowPos = uLightVP * vec4(wp.xyz + vWNorm * 0.04, 1.0);
  gl_Position = uVP * wp;
}`;

const FS_MAIN = `#version 300 es
precision highp float;

in vec3 vWPos;
in vec3 vWNorm;
in vec3 vCol;
in float vMat;
in vec4 vShadowPos;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyCol;
uniform vec3 uGroundCol;
uniform vec3 uFogCol;
uniform float uFogDens;
uniform float uTime;
uniform float uHitFlash;
uniform vec3 uTint;
uniform float uRoomHalfW;
uniform float uRoomHalfD;
uniform float uWetness;
uniform float uDoorOpen;

uniform vec4 uActors[2];

uniform int uNumLights;
uniform vec4 uLightPos[8];
uniform vec4 uLightCol[8];

uniform sampler2D uShadowMap;
uniform vec2 uShadowTexel;

out vec4 oCol;

float hash31(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec3 p){
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1,0,0));
  float n010 = hash31(i + vec3(0,1,0));
  float n110 = hash31(i + vec3(1,1,0));
  float n001 = hash31(i + vec3(0,0,1));
  float n101 = hash31(i + vec3(1,0,1));
  float n011 = hash31(i + vec3(0,1,1));
  float n111 = hash31(i + vec3(1,1,1));
  return mix(
    mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y),
    mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y),
    f.z
  );
}

float fbm(vec3 p){
  return 0.56 * vnoise(p) + 0.29 * vnoise(p * 2.17 + 7.3) + 0.15 * vnoise(p * 4.53 + 13.1);
}

vec3 bumpNormal(vec3 N, float h, float strength){
  vec3 dPdx = dFdx(vWPos);
  vec3 dPdy = dFdy(vWPos);
  float dhx = dFdx(h);
  float dhy = dFdy(h);
  vec3 r1 = cross(dPdy, N);
  vec3 r2 = cross(N, dPdx);
  float det = dot(dPdx, r1);
  if(abs(det) < 1e-6) return N;
  vec3 surfGrad = (sign(det) / max(abs(det), 1e-4)) * (dhx * r1 + dhy * r2);
  vec3 pert = surfGrad * (strength * 0.015);
  float pLen = length(pert);
  if(pLen > 0.42) pert *= (0.42 / pLen);
  return normalize(N - pert);
}

float sampleShadow(vec4 sp, vec3 N, vec3 L){
  vec3 proj = sp.xyz / sp.w;
  proj = proj * 0.5 + 0.5;
  if(proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) return 1.0;
  float bias = max(0.0028 * (1.0 - max(dot(N, L), 0.0)), 0.0009);
  float sh = 0.0;
  for(int y = -1; y <= 1; y++){
    for(int x = -1; x <= 1; x++){
      float d = texture(uShadowMap, proj.xy + vec2(x, y) * uShadowTexel).r;
      sh += (proj.z - bias > d) ? 0.0 : 1.0;
    }
  }
  return sh / 9.0;
}

vec3 evalPBR(vec3 N, vec3 V, vec3 L, vec3 radiance, vec3 albedo, float metal, float rough){
  float NdotL = max(dot(N, L), 0.0);
  if(NdotL <= 0.0) return vec3(0.0);
  vec3 H = normalize(V + L);
  float NdotV = max(dot(N, V), 0.001);
  float NdotH = max(dot(N, H), 0.0);
  float HdotV = max(dot(H, V), 0.0);

  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - HdotV, 5.0);

  float a = rough * rough;
  float a2 = a * a;
  float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159265 * denom * denom + 0.0001);

  float k = (rough + 1.0);
  k = (k * k) / 8.0;
  float G = (NdotV / (NdotV * (1.0 - k) + k)) * (NdotL / (NdotL * (1.0 - k) + k));

  vec3 spec = (D * G * F) / (4.0 * NdotV * NdotL + 0.0001);
  vec3 kD = (1.0 - F) * (1.0 - metal);
  return (kD * albedo / 3.14159265 + spec) * radiance * NdotL;
}

void main(){
  vec3 N = normalize(vWNorm);
  vec3 V = normalize(uCamPos - vWPos);
  int mId = int(vMat + 0.5);
  vec3 albedo = vCol * uTint;

  // Material 6: Full-Arch Multi-Layer Dark Souls Swirling Fog Gate (fills 100% of archway wall-to-wall with zero black margins!)
  if(mId == 6){
    vec2 p = vec2(vWPos.x * 0.58, vWPos.y * 0.54);
    float sw1 = fbm(vec3(p * 1.35 + vec2(0.0, -uTime * 0.40), uTime * 0.16));
    float sw2 = fbm(vec3(p * 2.75 + vec2(sw1 * 1.85, uTime * 0.30), 2.3));
    float sw3 = fbm(vec3(p * 5.00 - vec2(uTime * 0.24, sw2 * 1.45), 5.1));
    float par = fbm(vec3(p * 2.05 + vec2(-sw2 * 1.15, -uTime * 0.48), 7.4));
    float warpY = (sw2 - 0.5) * 0.48;
    // Wall-to-wall luminous curtain filling the full portal with gentle vignette & organic bottom melt into steps
    float ex = 0.52 + 0.48 * smoothstep(0.0, 0.85, 1.0 - abs(vWPos.x) * 0.56);
    float ey = smoothstep(0.32, 1.35, vWPos.y + warpY) * (0.62 + 0.38 * smoothstep(4.35, 3.1, vWPos.y));
    float veil = ex * ey;
    float wisp = pow(clamp(sw2 * 0.46 + sw3 * 0.26 + par * 0.28, 0.0, 1.0), 1.18);
    vec3 abyss = vec3(0.004, 0.006, 0.011);
    vec3 lockedFog = abyss * (0.75 + 0.35 * sw2);
    vec3 baseMist = vec3(0.11, 0.16, 0.24);
    vec3 brightWisp = vec3(0.46, 0.59, 0.72);
    vec3 openFog = mix(abyss, mix(baseMist, brightWisp, wisp * (0.42 + 0.58 * sw1)), veil);
    vec3 fc = mix(lockedFog, openFog, smoothstep(0.06, 0.82, uDoorOpen));
    oCol = vec4(fc, 1.0);
    return;
  }

  // Material 4: Controlled HDR Emissive
  if(mId == 4){
    float pulse = 0.88 + 0.12 * sin(uTime * 6.0 + vWPos.x * 2.5 + vWPos.z * 2.0);
    vec3 eCol = albedo * 1.95 * pulse;
    float dist = length(uCamPos - vWPos);
    float fog = 1.0 - exp(-pow(dist * uFogDens * 0.65, 1.5));
    oCol = vec4(mix(eCol, uFogCol, clamp(fog, 0.0, 0.55)), 1.0);
    return;
  }

  float metal = 0.04;
  float rough = 0.80;
  float ao = 1.0;

  if(mId == 0){
    // Hand-dressed weathered dungeon stone with subtle mortar seams, micro-cracks & damp baseboard grime
    float isFloor = smoothstep(0.65, 0.88, abs(N.y));
    float grain = fbm(vWPos * 2.4);
    float fine = vnoise(vWPos * 16.0);
    float pit = vnoise(vWPos * 34.0);
    float crack = smoothstep(0.06, 0.0, abs(fbm(vWPos * 3.8 + vec3(1.7, 0.4, 3.1)) - 0.50));

    vec2 uv = isFloor > 0.5 ? vWPos.xz * 0.54 : vec2((abs(N.x) > 0.5 ? vWPos.z : vWPos.x) * 0.62, vWPos.y * 0.88);
    float row = floor(uv.y);
    uv.x += mod(row, 2.0) * 0.47;
    vec2 cell = floor(uv);
    vec2 fuv = fract(uv);
    float tileId = hash31(vec3(cell, isFloor));

    float jitter = (grain - 0.5) * 0.028;
    float edgeX = min(fuv.x, 1.0 - fuv.x) + jitter;
    float edgeY = min(fuv.y, 1.0 - fuv.y) + jitter;
    float mortar = smoothstep(0.008, 0.032, min(edgeX, edgeY));
    float bevel = smoothstep(0.022, 0.10, min(edgeX, edgeY));

    albedo *= mix(0.68, 1.15, tileId * 0.50 + grain * 0.50);
    albedo *= mix(0.42, 1.0, mortar);
    albedo *= (1.0 - crack * 0.24);
    albedo *= mix(0.86, 1.10, fine * 0.6 + pit * 0.4);

    float h = mortar * 0.90 + bevel * 0.45 + grain * 0.30 + fine * 0.16 + pit * 0.09 - crack * 0.35;
    N = bumpNormal(N, h, isFloor > 0.5 ? 0.54 : 0.70);

    rough = clamp(mix(0.95, 0.68, fine * 0.5 + grain * 0.5), 0.64, 0.96);
    if(isFloor > 0.5 && vWPos.y < 0.16){
      float puddleMask = smoothstep(0.68 - uWetness * 0.14, 0.80 - uWetness * 0.10, fbm(vWPos * 0.44 + vec3(2.4, 0.0, 6.1)));
      rough = mix(rough, 0.24, puddleMask * uWetness * mortar);
      albedo *= mix(1.0, 0.66, puddleMask * uWetness * 0.58);
    }

    float wallDist = min(abs(uRoomHalfW - abs(vWPos.x)), abs(uRoomHalfD - abs(vWPos.z)));
    float damp = fbm(vWPos * 1.15 + vec3(3.1, 0.0, 2.2));
    float floorGrime = mix(0.44 + damp * 0.16, 1.0, smoothstep(0.0, 1.25, vWPos.y));
    float cornerAO = mix(0.44, 1.0, smoothstep(0.0, 1.55, wallDist));
    ao = (isFloor > 0.5) ? cornerAO : min(floorGrime, mix(0.54, 1.0, smoothstep(0.0, 1.2, wallDist)));
    ao *= mix(0.68, 1.0, mortar);
  } else if(mId == 1){
    // Clean Forged Brushed Steel & Burnished Bronze (ZERO white polka-dot noise speckles!)
    float hammer = fbm(vWPos * 9.5);
    float grain = fbm(vWPos * 22.0);
    metal = 0.90;
    rough = clamp(0.24 + hammer * 0.18 + (grain - 0.5) * 0.08, 0.20, 0.46);
    albedo *= mix(0.82, 1.06, hammer * 0.65 + grain * 0.35);
    float soot = mix(0.64, 1.0, smoothstep(0.0, 0.45, vWPos.y));
    ao *= soot * mix(0.62, 1.0, clamp(N.y * 0.5 + 0.62, 0.0, 1.0));
    N = bumpNormal(N, hammer * 0.42 + grain * 0.16, 0.10);
  } else if(mId == 2){
    // Rough Aged Oak Planks & Hardened Leather with crisp wood grain relief
    float grain = sin(vWPos.x * 26.0 + vWPos.y * 12.0 + fbm(vWPos * 8.0) * 6.5) * 0.5 + 0.5;
    float fibers = vnoise(vWPos * 32.0);
    metal = 0.04;
    rough = mix(0.68, 0.94, grain * 0.6 + fibers * 0.4);
    albedo *= mix(0.64, 1.14, grain * 0.55 + fibers * 0.45);
    N = bumpNormal(N, grain * 0.60 + fibers * 0.40, 0.34);
  } else if(mId == 3){
    // Weathered Woven Fabric (visible coarse weave, foot-worn dust patina & darkened hem)
    float weave = vnoise(vWPos * 46.0);
    float wear = fbm(vWPos * 2.4);
    float dust = smoothstep(0.40, 0.78, fbm(vWPos * 1.5 + vec3(5.2, 0.0, 1.9)));
    float damask = sin(vWPos.x * 7.5) * sin(vWPos.z * 7.5) * 0.5 + 0.5;
    metal = 0.02;
    rough = 0.96;
    albedo *= mix(0.68, 1.06, wear * 0.60 + weave * 0.40);
    float hemGrime = mix(0.70, 1.0, smoothstep(0.18, 0.72, vWPos.y));
    albedo *= hemGrime;
    if(abs(N.y) > 0.6){
      float footWear = smoothstep(0.85, 0.0, abs(vWPos.x)) * dust * 0.52;
      albedo = mix(albedo, vec3(0.18, 0.16, 0.14), footWear);
      float edgeFade = smoothstep(0.78, 1.22, abs(vWPos.x));
      albedo *= mix(0.86 + damask * 0.22, 0.44, edgeFade * 0.65);
      ao *= mix(1.0, 0.52, smoothstep(1.02, 1.24, abs(vWPos.x)));
    }
    N = bumpNormal(N, wear * 0.55 + weave * 0.42 + damask * 0.22, 0.24);
  } else if(mId == 5){
    // Rough Sooty Cast-Iron, Hammered Obsidian & Matte Dark Creature Plate (authentic matte forged roughness!)
    float cr = fbm(vWPos * 8.0);
    float pit = vnoise(vWPos * 26.0);
    metal = 0.42;
    rough = clamp(0.54 + cr * 0.28 + (pit - 0.5) * 0.12, 0.46, 0.86);
    albedo *= mix(0.70, 1.08, cr * 0.65 + pit * 0.35);
    float soot = mix(0.58, 1.0, smoothstep(0.0, 0.48, vWPos.y));
    ao *= soot;
    N = bumpNormal(N, cr * 0.55 + pit * 0.28, 0.20);
  }

  // Tight Grounded Analytic Contact Shadows directly under Warrior & Enemy boots (works on stone floor AND raised carpet!)
  float contactOccl = 1.0;
  if(vWPos.y < 0.30 && N.y > 0.55){
    for(int a = 0; a < 2; a++){
      float rad = uActors[a].w;
      if(rad > 0.01){
        vec2 d = vWPos.xz - uActors[a].xz;
        float dist = length(d);
        float csh = smoothstep(rad * 0.12, rad * 1.12, dist);
        contactOccl *= mix(0.08, 1.0, csh);
      }
    }
  }
  ao *= contactOccl;

  vec3 Lo = vec3(0.0);

  vec3 Lsun = normalize(uSunDir);
  float sh = sampleShadow(vShadowPos, N, Lsun);
  Lo += evalPBR(N, V, Lsun, uSunCol * (0.05 + 0.95 * sh), albedo, metal, rough);

  for(int i = 0; i < 8; i++){
    if(i >= uNumLights) break;
    vec3 lPos = uLightPos[i].xyz;
    float lRad = uLightPos[i].w;
    vec3 toL = lPos - vWPos;
    float dist2 = dot(toL, toL);
    float dist = sqrt(dist2);
    if(dist > lRad) continue;
    vec3 L = toL / max(dist, 0.001);
    float att = clamp(1.0 - dist / lRad, 0.0, 1.0);
    att = (att * att) / (1.0 + 0.25 * dist2);
    Lo += evalPBR(N, V, L, uLightCol[i].rgb * uLightCol[i].w * att, albedo, metal, rough);
  }
  Lo *= mix(0.14, 1.0, contactOccl);

  float hemi = N.y * 0.5 + 0.5;
  vec3 ambLight = mix(uGroundCol, uSkyCol, hemi);
  vec3 ambient = ambLight * albedo * (1.0 - metal * 0.72) * ao * 0.82;

  // Crisp metallic environment reflections & subtle rim separating armor from deep crypt shadows
  vec3 R = reflect(-V, N);
  vec3 envSpec = mix(uGroundCol * 1.0, uSkyCol * 2.5, R.y * 0.5 + 0.5);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  float NdotV = max(dot(N, V), 0.0);
  float fres = pow(1.0 - NdotV, 4.0);
  vec3 specAmb = envSpec * mix(F0, vec3(1.0), fres * (1.0 - rough)) * (1.0 - rough * 0.78) * ao * 0.72;

  float rim = pow(1.0 - NdotV, 3.0);
  vec3 rimCol = (mId == 3) ? albedo * 0.18 * rim : uSkyCol * (mId == 1 ? 0.82 : (mId == 5 ? 0.45 : 0.16)) * rim;

  vec3 col = ambient + specAmb + Lo + rimCol;

  if(uHitFlash > 0.01){
    col += vec3(1.4, 0.58, 0.22) * (0.20 + 1.15 * rim) * uHitFlash;
  }

  float dist = length(uCamPos - vWPos);
  float hFog = exp(-max(vWPos.y - 0.4, 0.0) * 0.16);
  float fogF = 1.0 - exp(-pow(dist * uFogDens * (0.76 + 0.24 * hFog), 1.55));
  col = mix(col, uFogCol, clamp(fogF, 0.0, 0.90));

  oCol = vec4(col, 1.0);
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
precision highp float;
in vec4 vCol;
in vec2 vUv;
out vec4 oCol;

void main(){
  if(vUv.x > 3.5){
    // Velocity-stretched molten spark streak (u in [4..5], v in [0..1] -> smooth tapered comet, ZERO + crosses!)
    float sx = (vUv.x - 4.0) * 2.0 - 1.0;
    float sy = vUv.y;
    float wMask = exp(-sx * sx * 4.5);
    float lenMask = smoothstep(0.0, 0.22, sy) * smoothstep(1.0, 0.55, sy);
    float a = wMask * lenMask * vCol.a;
    vec3 c = mix(vCol.rgb, vec3(2.4, 2.1, 1.5), wMask * smoothstep(0.35, 0.95, sy) * 0.65);
    oCol = vec4(c * a, a);
    return;
  }
  if(vUv.x > 1.5){
    // Organic animated flickering flame tongue with turbulent licks & ember-red tips
    float fx = (vUv.x - 2.0) * 2.0 - 1.0;
    float fy = clamp(vUv.y, 0.0, 1.0);
    float t = vCol.a;
    float sway = sin(fy * 4.8 + t * 9.5) * 0.14 * fy + cos(fy * 8.2 - t * 14.0) * 0.06 * fy * fy;
    float tongue = 1.0 - 0.14 * sin(fy * 12.0 - t * 16.0);
    float width = (1.0 - pow(fy, 0.82)) * (0.62 + 0.38 * sin(fy * 3.14159)) * tongue;
    float dx = abs(fx - sway) / max(width, 0.025);
    float body = smoothstep(1.0, 0.16, dx) * smoothstep(0.0, 0.16, fy) * smoothstep(1.0, 0.68, fy);
    float core = smoothstep(0.52, 0.0, dx) * smoothstep(0.0, 0.22, fy) * smoothstep(0.72, 0.18, fy);
    vec3 deepRed = vCol.rgb * vec3(1.15, 0.26, 0.04);
    vec3 goldFire = vCol.rgb * vec3(1.45, 0.88, 0.22);
    vec3 fireCol = mix(deepRed, goldFire, smoothstep(0.78, 0.18, fy));
    fireCol = mix(fireCol, vec3(2.1, 1.85, 1.15), core * 0.82);
    float a = body * 0.90;
    oCol = vec4(fireCol * a, a);
    return;
  }
  if(vUv.x < -1.5){
    float edge = 1.0 - abs(vUv.y);
    float a = vCol.a * pow(clamp(edge, 0.0, 1.0), 2.8);
    oCol = vec4(vCol.rgb * a, a);
    return;
  }
  if(vUv.x < -0.5){
    // Fluid blade-anchored incandescent sword slash ribbon (smooth razor outer edge fading to warm mist — ZERO hard stripes!)
    float grad = smoothstep(-0.85, 0.86, vUv.y);
    float outerCut = smoothstep(1.0, 0.84, vUv.y);
    float razor = smoothstep(0.68, 0.92, vUv.y) * outerCut;
    float wisp = 0.84 + 0.16 * sin(vUv.y * 7.5 + vCol.a * 5.0);
    float a = vCol.a * pow(grad, 1.35) * outerCut * wisp;
    vec3 c = mix(vCol.rgb * 0.72, vec3(2.5, 2.25, 1.65), razor * 0.90);
    oCol = vec4(c * a, a);
    return;
  }
  vec2 d = vUv * 2.0 - 1.0;
  float r2 = dot(d, d);
  if(r2 > 1.0) discard;
  float falloff = pow(1.0 - r2, 2.4);
  float core = smoothstep(0.24, 0.0, r2);
  vec3 c = vCol.rgb * (falloff * 0.80 + core * 1.35);
  float a = vCol.a * falloff;
  oCol = vec4(c * a, a);
}`;

const VS_POST = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FS_BLOOM_EXTRACT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
out vec4 oCol;
void main(){
  vec3 c = texture(uTex, vUv).rgb;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float knee = smoothstep(0.88, 1.75, lum);
  oCol = vec4(c * knee * 0.85, 1.0);
}`;

const FS_BLOOM_BLUR = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 oCol;
void main(){
  vec3 s = texture(uTex, vUv).rgb * 0.227027;
  s += texture(uTex, vUv + uDir * 1.384615).rgb * 0.316216;
  s += texture(uTex, vUv - uDir * 1.384615).rgb * 0.316216;
  s += texture(uTex, vUv + uDir * 3.230769).rgb * 0.070270;
  s += texture(uTex, vUv - uDir * 3.230769).rgb * 0.070270;
  oCol = vec4(s, 1.0);
}`;

const FS_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uTexel;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uDamagePulse;
uniform float uFade;

out vec4 oCol;

vec3 aces(vec3 x){
  return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0);
}

float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 tonemap(vec2 uv){
  vec3 hdr = texture(uScene, uv).rgb + texture(uBloom, uv).rgb * uBloomStrength;
  hdr *= uExposure;
  vec3 mapped = aces(hdr);
  return pow(mapped, vec3(1.0 / 2.2));
}

void main(){
  vec3 rgbM = tonemap(vUv);
  vec3 rgbNW = tonemap(vUv + vec2(-1.0, -1.0) * uTexel);
  vec3 rgbNE = tonemap(vUv + vec2( 1.0, -1.0) * uTexel);
  vec3 rgbSW = tonemap(vUv + vec2(-1.0,  1.0) * uTexel);
  vec3 rgbSE = tonemap(vUv + vec2( 1.0,  1.0) * uTexel);

  float lM = luma(rgbM);
  float lNW = luma(rgbNW), lNE = luma(rgbNE), lSW = luma(rgbSW), lSE = luma(rgbSE);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));

  vec3 col = rgbM;
  if(lMax - lMin > max(0.04, lMax * 0.10)){
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
    float dirRed = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirRed);
    dir = clamp(dir * rcp, vec2(-4.0), vec2(4.0)) * uTexel;
    vec3 rgbA = 0.5 * (tonemap(vUv + dir * (1.0/3.0 - 0.5)) + tonemap(vUv + dir * (2.0/3.0 - 0.5)));
    vec3 rgbB = rgbA * 0.5 + 0.25 * (tonemap(vUv + dir * -0.5) + tonemap(vUv + dir * 0.5));
    float lB = luma(rgbB);
    col = (lB < lMin || lB > lMax) ? rgbA : rgbB;
  }

  vec2 vc = vUv * 2.0 - 1.0;
  float r2 = dot(vc, vc);
  float vig = 1.0 - r2 * 0.30;
  col *= clamp(vig, 0.48, 1.0);
  if(uDamagePulse > 0.001){
    float redEdge = smoothstep(0.22, 1.30, r2) * uDamagePulse;
    col = mix(col, vec3(0.60, 0.04, 0.03), clamp(redEdge, 0.0, 0.72));
  }

  col *= (1.0 - uFade);
  oCol = vec4(col, 1.0);
}`;
