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
uniform int uNumProps;
uniform vec4 uProps[12];

uniform int uNumLights;
uniform vec4 uLightPos[8];
uniform vec4 uLightCol[8];

uniform sampler2D uShadowMap;
uniform vec2 uShadowTexel;
uniform float uLowGfx;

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

float ignNoise(vec2 p){
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float sampleShadow(vec4 sp, vec3 N, vec3 L){
  vec3 proj = sp.xyz / sp.w;
  proj = proj * 0.5 + 0.5;
  if(proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) return 1.0;
  float bias = max(0.0026 * (1.0 - max(dot(N, L), 0.0)), 0.0008);
  const vec2 pdisk[8] = vec2[8](
    vec2(-0.6134,  0.6175), vec2( 0.1700, -0.0403),
    vec2(-0.2994,  0.7919), vec2( 0.6457,  0.5286),
    vec2(-0.4885, -0.1708), vec2( 0.8748, -0.2367),
    vec2(-0.1819, -0.7852), vec2( 0.2952, -0.6459)
  );
  float ang = ignNoise(gl_FragCoord.xy) * 6.2831853;
  float cs = cos(ang), sn = sin(ang);
  mat2 rot = mat2(cs, -sn, sn, cs);
  vec2 rad = uShadowTexel * 2.85;
  float sh = 0.0;
  for(int i = 0; i < 8; i++){
    vec2 off = (rot * pdisk[i]) * rad;
    float d = texture(uShadowMap, proj.xy + off).r;
    sh += (proj.z - bias > d) ? 0.0 : 1.0;
  }
  vec2 bEdge = smoothstep(vec2(0.0), vec2(0.06), proj.xy) * smoothstep(vec2(1.0), vec2(0.94), proj.xy);
  return mix(1.0, sh * 0.125, bEdge.x * bEdge.y);
}

vec3 evalPBR(vec3 N, vec3 V, vec3 L, vec3 radiance, vec3 albedo, float metal, float rough, float coat, float sheen){
  float NdotL = max(dot(N, L), 0.0);
  if(NdotL <= 0.0) return vec3(0.0);
  vec3 H = normalize(V + L);
  float NdotV = max(dot(N, V), 0.001);
  float NdotH = max(dot(N, H), 0.0);
  float HdotV = max(dot(H, V), 0.0);

  vec3 F0 = mix(vec3(sheen > 0.05 ? 0.015 : 0.04), albedo, metal);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - HdotV, 5.0);

  float a = rough * rough;
  float a2 = a * a;
  float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
  float D = min(a2 / (3.14159265 * denom * denom + 0.0001), 14.0);
  if(metal > 0.35){
    float r2 = min(rough + 0.16, 0.65);
    float b2 = r2 * r2;
    b2 = b2 * b2;
    float d2 = NdotH * NdotH * (b2 - 1.0) + 1.0;
    D = D * 0.84 + min(b2 / (3.14159265 * d2 * d2 + 0.0001), 8.0) * 0.18;
  }

  float k = (rough + 1.0);
  k = (k * k) / 8.0;
  float G = (NdotV / (NdotV * (1.0 - k) + k)) * (NdotL / (NdotL * (1.0 - k) + k));

  vec3 spec = min((D * G * F) / max(4.0 * NdotV * NdotL, 0.08), vec3(3.2));
  if(coat > 0.01){
    float ca2 = 0.0028;
    float cd = NdotH * NdotH * (ca2 - 1.0) + 1.0;
    float cD = ca2 / (3.14159265 * cd * cd + 0.00002);
    float cF = 0.04 + 0.96 * pow(1.0 - HdotV, 5.0);
    spec += vec3(min(cD * cF * 0.25, 2.2)) * coat;
  }
  vec3 kD = (1.0 - F) * (1.0 - metal);
  vec3 res = kD * albedo / 3.14159265 + spec;
  if(sheen > 0.05){
    float sinH = sqrt(max(1.0 - NdotH * NdotH, 0.001));
    float charlie = pow(sinH, 1.65) * (0.35 + 0.65 * pow(1.0 - NdotV, 2.2));
    res += mix(albedo, vec3(0.92, 0.88, 0.84), 0.42) * charlie * (0.24 * sheen);
  }
  return res * radiance * NdotL;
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
    // Wall-to-wall luminous curtain filling the full portal with gentle vignette & organic melt into steps
    float ex = 0.56 + 0.44 * smoothstep(0.0, 0.88, 1.0 - abs(vWPos.x) * 0.54);
    float ey = smoothstep(0.0, 0.48, vWPos.y + warpY * 0.30) * (0.72 + 0.28 * smoothstep(4.6, 3.1, vWPos.y));
    float veil = ex * ey;
    float wisp = pow(clamp(sw2 * 0.48 + sw3 * 0.28 + par * 0.24, 0.0, 1.0), 1.08);
    vec3 abyss = vec3(0.004, 0.006, 0.011);
    vec3 lockedFog = mix(vec3(0.005, 0.002, 0.003), vec3(0.014, 0.005, 0.007) * (0.65 + 0.55 * sw2), veil * 0.65);
    vec3 baseMist = vec3(0.16, 0.23, 0.34);
    vec3 brightWisp = vec3(0.70, 0.84, 0.96);
    vec3 openFog = mix(abyss, mix(baseMist, brightWisp, wisp * (0.42 + 0.58 * sw1)), veil);
    float baseBlend = smoothstep(0.0, 0.52, vWPos.y);
    openFog = mix(vec3(0.11, 0.16, 0.24) * (0.62 + 0.38 * sw2), openFog, baseBlend);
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
  float coat = 0.0;
  float sheen = 0.0;
  float camDist = length(uCamPos - vWPos);

  if(uLowGfx > 0.5){
    if(mId == 1){ metal = 0.82; rough = 0.36; }
    else if(mId == 5){ metal = 0.36; rough = 0.68; }
    else if(mId == 3){ metal = 0.02; rough = 0.94; }
    else if(mId == 2){ metal = 0.04; rough = 0.82; }
    else { rough = 0.86; }
    ao *= mix(0.62, 1.0, smoothstep(0.0, 0.7, vWPos.y));
  } else if(mId == 0){
    // Chiseled dressed ashlar masonry, natural porous mineral grain, sparse weathered fractures & wet puddles
    float isFloor = smoothstep(0.65, 0.88, abs(N.y));
    float stoneFade = 1.0 / (1.0 + camDist * 0.22);
    float grain = fbm(vWPos * 2.1);
    float mottle = fbm(vWPos * 5.4 + vec3(3.7, 1.1, 2.5));
    float strata = sin(vWPos.y * 5.2 + grain * 2.1) * 0.5 + 0.5;
    float fine = vnoise(vWPos * 14.0);
    float pit = smoothstep(0.75, 0.92, vnoise(vWPos * 26.0)) * stoneFade;
    float chisel = vnoise(vec3(vWPos.x * 24.0 + vWPos.y * 5.0, vWPos.y * 22.0, vWPos.z * 24.0));
    float crackZone = smoothstep(0.66, 0.80, fbm(vWPos * 0.92 + vec3(4.1, 0.7, 2.3)));
    float crack = pow(1.0 - abs(vnoise(vWPos * 6.8 + grain * 1.4) * 2.0 - 1.0), 10.0) * crackZone;

    // Continuous world-space UVs across doorH (no horizontal seam line above North door lintel)
    vec2 uv = isFloor > 0.5 ? vWPos.xz * 0.52 : vec2((abs(N.x) > abs(N.z) ? vWPos.z : vWPos.x) * 0.58, vWPos.y * 0.84);
    float row = floor(uv.y);
    uv.x += mod(row, 2.0) * 0.48 + hash31(vec3(row, 1.3, isFloor)) * 0.14;
    vec2 cell = floor(uv);
    vec2 fuv = fract(uv);
    float tileId = hash31(vec3(cell, isFloor));

    float jitter = (grain - 0.5) * 0.028 + (fine - 0.5) * 0.010;
    float edgeX = min(fuv.x, 1.0 - fuv.x) + jitter;
    float edgeY = min(fuv.y, 1.0 - fuv.y) + jitter;
    float edgeD = min(edgeX, edgeY);
    float mortar = smoothstep(0.008, 0.036, edgeD);
    float bevel = smoothstep(0.024, 0.125, edgeD);
    float edgeChip = smoothstep(0.032, 0.072, edgeD) * (1.0 - smoothstep(0.072, 0.14, edgeD));

    vec3 tileTint = mix(vec3(0.94, 0.96, 1.02), vec3(1.05, 1.00, 0.94), tileId);
    albedo *= tileTint * mix(0.66, 1.16, tileId * 0.44 + grain * 0.28 + mottle * 0.18 + strata * 0.10);
    albedo *= mix(0.38, 1.0, mortar);
    albedo *= (1.0 - crack * 0.34 - pit * 0.18);
    albedo *= mix(0.84, 1.14, fine * 0.55 + chisel * 0.45 * stoneFade);
    albedo += albedo * edgeChip * 0.08 * stoneFade;

    float h = mortar * 0.95 + bevel * 0.52 + grain * 0.24 + mottle * 0.20 + strata * 0.08 + (fine * 0.18 + chisel * 0.12) * stoneFade - pit * 0.26 - crack * 0.42;
    N = bumpNormal(N, h, (isFloor > 0.5 ? 0.58 : 0.78) * (0.45 + 0.55 * stoneFade));

    rough = clamp(mix(0.95, 0.66, fine * 0.40 + mottle * 0.38 + grain * 0.22) + pit * 0.08, 0.62, 0.97);
    float wallDist = min(abs(uRoomHalfW - abs(vWPos.x)), abs(uRoomHalfD - abs(vWPos.z)));
    float damp = fbm(vWPos * 1.15 + vec3(3.1, 0.0, 2.2));
    float mossNoise = fbm(vWPos * 2.6 + vec3(6.4, 1.2, 4.7));
    float baseBand = smoothstep(1.10, 0.08, vWPos.y);
    float mossMask = baseBand * smoothstep(0.46, 0.74, mossNoise) * (0.38 + 0.62 * (1.0 - mortar * 0.55));
    mossMask *= clamp(0.36 + uWetness * 0.72, 0.36, 1.0) * mix(1.0, 0.42, isFloor * smoothstep(0.0, 2.2, wallDist));
    albedo = mix(albedo, vec3(0.065, 0.115, 0.055) * (0.72 + 0.56 * grain), mossMask * 0.68);
    rough = mix(rough, 0.92, mossMask * 0.55);

    if(uWetness > 0.55){
      float wetWall = smoothstep(0.55, 0.88, uWetness) * mortar;
      rough = mix(rough, 0.26 + grain * 0.18, wetWall * 0.76);
      coat = max(coat, wetWall * 0.28);
    }
    if(isFloor > 0.5 && vWPos.y < 0.22){
      float puddleMask = smoothstep(0.60 - uWetness * 0.18, 0.76 - uWetness * 0.12, fbm(vWPos * 0.46 + vec3(2.4, 0.0, 6.1)));
      float waterAmt = puddleMask * clamp(0.36 + uWetness * 0.84, 0.0, 1.0);
      N = normalize(mix(N, vec3(0.0, 1.0, 0.0), waterAmt * 0.72));
      rough = mix(rough, 0.12, waterAmt * 0.86);
      albedo *= mix(1.0, 0.58, waterAmt * 0.62);
      coat = max(coat, waterAmt * 0.88);
    }

    float floorGrime = mix(0.44 + damp * 0.16, 1.0, smoothstep(0.0, 1.15, vWPos.y));
    float cornerAO = mix(0.44, 1.0, smoothstep(0.0, 1.55, wallDist));
    ao = (isFloor > 0.5) ? cornerAO : min(floorGrime, mix(0.54, 1.0, smoothstep(0.0, 1.2, wallDist)));
    ao *= mix(0.62, 1.0, mortar);
  } else if(mId == 1){
    // Hand-forged hammered steel & burnished bronze with strong patina/roughness breakup & matte crevices
    float detailFade = 1.0 / (1.0 + camDist * 0.42);
    vec3 anisoT = normalize(abs(N.y) < 0.92 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0)));
    vec3 anisoB = cross(N, anisoT);
    float hammer = fbm(vWPos * 9.5);
    float dent = vnoise(vWPos * 19.0);
    float brushCoord = dot(vWPos, anisoT) * 4.5 + dot(vWPos, anisoB) * 26.0;
    float brushed = vnoise(vec3(brushCoord, dot(vWPos, anisoT) * 6.0, dot(vWPos, N) * 14.0));
    float patina = fbm(vWPos * 4.2 + vec3(2.1, 0.8, 5.3));
    float edgeWear = clamp(length(fwidth(N)) * 0.55, 0.0, 0.32) * detailFade;
    float crevice = smoothstep(0.62, 0.22, hammer) * 0.58 + (1.0 - clamp(N.y * 0.5 + 0.58, 0.0, 1.0)) * 0.42;
    float oxMask = smoothstep(0.50, 0.78, patina);
    metal = mix(0.90, 0.58, oxMask * 0.55);
    rough = clamp(0.18 + hammer * 0.28 + oxMask * 0.22 + (brushed - 0.5) * 0.12 * detailFade - edgeWear * 0.06, 0.17, 0.72);
    albedo *= mix(0.64, 1.18, hammer * 0.42 + brushed * 0.22 + dent * 0.14 + (1.0 - patina) * 0.22);
    albedo = mix(albedo, albedo * vec3(0.60, 0.66, 0.78), crevice * 0.44);
    albedo += vec3(0.06, 0.065, 0.075) * edgeWear;
    float soot = mix(0.56, 1.0, smoothstep(0.0, 0.48, vWPos.y));
    ao *= soot * mix(0.54, 1.0, clamp(N.y * 0.5 + 0.60, 0.0, 1.0)) * mix(0.76, 1.0, hammer);
    N = bumpNormal(N, hammer * 0.58 + dent * 0.18 + brushed * 0.24, 0.58 * detailFade);
  } else if(mId == 2){
    // Rich oiled leather & aged oak grain with subtle worn-edge oil sheen
    float detailFade = 1.0 / (1.0 + camDist * 0.38);
    float warp = fbm(vWPos * 5.2);
    float rings = sin((vWPos.x * 22.0 + vWPos.z * 14.0 + vWPos.y * 7.0) + warp * 7.5) * 0.5 + 0.5;
    float grain = pow(rings, 0.72);
    float pores = vnoise(vWPos * 28.0);
    float edgeOil = clamp(length(fwidth(N)) * 0.65, 0.0, 0.38) * detailFade;
    metal = 0.05;
    rough = clamp(mix(0.46, 0.86, grain * 0.52 + pores * 0.48) - edgeOil * 0.10, 0.38, 0.90);
    albedo *= mix(0.62, 1.16, grain * 0.56 + pores * 0.24 + warp * 0.20);
    albedo += albedo * edgeOil * 0.15;
    ao *= mix(0.70, 1.0, smoothstep(0.0, 0.45, vWPos.y));
    coat = 0.14 * (1.0 - grain * 0.5) * (0.4 + 0.6 * detailFade);
    N = bumpNormal(N, grain * 0.62 + pores * 0.38 * detailFade, 0.48 * (0.45 + 0.55 * detailFade));
  } else if(mId == 3){
    // Weathered woven cloth & velvet with physical Charlie grazing sheen along folds
    float detailFade = 1.0 / (1.0 + camDist * 0.36);
    float crossWeave = (sin(vWPos.x * 54.0) * sin(vWPos.y * 54.0 + vWPos.z * 54.0) * 0.5 + 0.5) * detailFade;
    float weave = mix(0.5, vnoise(vWPos * 42.0), detailFade);
    float wear = fbm(vWPos * 2.4);
    float dust = smoothstep(0.40, 0.78, fbm(vWPos * 1.5 + vec3(5.2, 0.0, 1.9)));
    float damask = sin(vWPos.x * 7.5) * sin(vWPos.z * 7.5) * 0.5 + 0.5;
    metal = 0.01;
    rough = 0.96;
    sheen = abs(N.y) > 0.6 ? 0.18 : 0.85;
    albedo *= mix(0.68, 1.08, wear * 0.56 + weave * 0.30 + crossWeave * 0.14);
    float hemGrime = mix(0.68, 1.0, smoothstep(0.16, 0.70, vWPos.y));
    albedo *= hemGrime;
    if(abs(N.y) > 0.6){
      float footWear = smoothstep(0.85, 0.0, abs(vWPos.x)) * dust * 0.52;
      albedo = mix(albedo, vec3(0.18, 0.16, 0.14), footWear);
      float edgeFade = smoothstep(0.78, 1.22, abs(vWPos.x));
      albedo *= mix(0.86 + damask * 0.22, 0.44, edgeFade * 0.65);
      ao *= mix(1.0, 0.52, smoothstep(1.02, 1.24, abs(vWPos.x)));
    }
    N = bumpNormal(N, wear * 0.52 + weave * 0.34 + crossWeave * 0.14 + damask * 0.20, 0.35 * (0.45 + 0.55 * detailFade));
  } else if(mId == 5){
    // Cast-iron braziers, oil-quenched dark armor & hammered obsidian with matte soot & forged edge glints
    float detailFade = 1.0 / (1.0 + camDist * 0.42);
    vec3 anisoT = normalize(abs(N.y) < 0.92 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0)));
    vec3 anisoB = cross(N, anisoT);
    float cr = fbm(vWPos * 9.2);
    float patina = fbm(vWPos * 3.9 + vec3(1.4, 2.7, 0.9));
    float brushCoord = dot(vWPos, anisoT) * 4.5 + dot(vWPos, anisoB) * 24.0;
    float brushed = vnoise(vec3(brushCoord, dot(vWPos, anisoT) * 6.0, dot(vWPos, N) * 14.0));
    float pit = vnoise(vWPos * 20.0);
    float edgeWear = clamp(length(fwidth(N)) * 0.52, 0.0, 0.30) * detailFade;
    float crevice = smoothstep(0.64, 0.22, cr) * 0.60 + (1.0 - clamp(N.y * 0.5 + 0.58, 0.0, 1.0)) * 0.40;
    float sootPatch = smoothstep(0.48, 0.76, patina);
    metal = mix(0.64, 0.30, sootPatch * 0.65);
    rough = clamp(0.32 + cr * 0.32 + sootPatch * 0.24 + (pit - 0.5) * 0.12 * detailFade - edgeWear * 0.08, 0.28, 0.92);
    albedo *= mix(0.58, 1.16, cr * 0.46 + brushed * 0.24 + pit * 0.16 + (1.0 - patina) * 0.14);
    albedo = mix(albedo, albedo * vec3(0.56, 0.62, 0.74), crevice * 0.48);
    albedo += vec3(0.05, 0.056, 0.07) * edgeWear;
    float soot = mix(0.50, 1.0, smoothstep(0.0, 0.52, vWPos.y));
    ao *= soot * mix(0.56, 1.0, clamp(N.y * 0.5 + 0.60, 0.0, 1.0)) * mix(0.74, 1.0, cr);
    N = bumpNormal(N, cr * 0.55 + pit * 0.20 + brushed * 0.25, 0.66 * detailFade);
  }

  // Geometric specular anti-aliasing: eliminates 1px specular firefly pinpoints on thin bevels & pillar rings
  if(uLowGfx < 0.5){
    vec3 dNdx = dFdx(N);
    vec3 dNdy = dFdy(N);
    float geomRough = clamp(max(dot(dNdx, dNdx), dot(dNdy, dNdy)) * 0.90, 0.0, 0.48);
    rough = max(clamp(sqrt(rough * rough + geomRough), 0.16, 0.98), clamp(geomRough * 1.5, 0.0, 0.68));
    coat *= clamp(1.0 - geomRough * 2.5, 0.0, 1.0);
  }

  // Grounded Analytic Contact Shadows (softened central actor shadow so SSAO + shadow map anchor each boot)
  float contactOccl = 1.0;
  if(vWPos.y < 0.45 && N.y > 0.30){
    if(vWPos.y < 0.36 && N.y > 0.45){
      for(int a = 0; a < 2; a++){
        float rad = uActors[a].w;
        if(rad > 0.01){
          vec2 d = vWPos.xz - uActors[a].xz;
          float dist = length(d);
          float csh = smoothstep(rad * 0.15, rad * 1.25, dist);
          contactOccl *= mix(0.42, 1.0, csh);
        }
      }
    }
    for(int p = 0; p < 12; p++){
      if(p >= uNumProps) break;
      float rad = uProps[p].w;
      if(rad > 0.01){
        float dist = length(vWPos.xz - uProps[p].xz);
        float psh = smoothstep(rad * 0.55, rad * 1.65, dist);
        float hFade = smoothstep(0.0, 0.42, vWPos.y);
        contactOccl *= mix(0.28, 1.0, max(psh, hFade));
      }
    }
  }
  ao *= contactOccl;

  vec3 Lo = vec3(0.0);

  vec3 Lsun = normalize(uSunDir);
  float sh = uLowGfx > 0.5 ? 1.0 : sampleShadow(vShadowPos, N, Lsun);
  Lo += evalPBR(N, V, Lsun, uSunCol * (0.05 + 0.95 * sh), albedo, metal, rough, coat, sheen);

  int maxL = uLowGfx > 0.5 ? min(uNumLights, 4) : uNumLights;
  for(int i = 0; i < 8; i++){
    if(i >= maxL) break;
    vec3 lPos = uLightPos[i].xyz;
    float lRad = uLightPos[i].w;
    vec3 toL = lPos - vWPos;
    float dist2 = dot(toL, toL);
    float dist = sqrt(dist2);
    if(dist > lRad) continue;
    vec3 L = toL / max(dist, 0.001);
    float att = clamp(1.0 - dist / lRad, 0.0, 1.0);
    att = (att * att) / (1.0 + 0.25 * dist2);
    Lo += evalPBR(N, V, L, uLightCol[i].rgb * uLightCol[i].w * att, albedo, metal, rough, coat, sheen);
  }
  Lo *= mix(0.32, 1.0, contactOccl);

  float hemi = N.y * 0.5 + 0.5;
  vec3 ambLight = mix(uGroundCol, uSkyCol, hemi);
  vec3 ambient = ambLight * albedo * (1.0 - metal * 0.72) * ao * 0.82;

  // Tighter directional Fresnel reflections + dark matte cast-iron crevices / velvet fabric sheen
  vec3 R = reflect(-V, N);
  float rH = R.y * 0.5 + 0.5;
  float horizBand = exp(-abs(R.y) * 5.5);
  vec3 envSpec = mix(uGroundCol * 0.95, uSkyCol * 2.55, rH) + uSkyCol * horizBand * 0.42;
  vec3 F0 = mix(vec3(mId == 3 ? 0.015 : 0.04), albedo, metal);
  float NdotV = max(dot(N, V), 0.0);
  float fres = pow(1.0 - NdotV, 4.2);
  float specAtten = pow(1.0 - rough, 1.65);
  vec3 specAmb = envSpec * mix(F0, vec3(1.0), fres * (1.0 - rough)) * specAtten * ao * 0.84;
  if(coat > 0.01){
    specAmb += envSpec * (0.04 + 0.96 * fres) * coat * ao * 0.62;
  }

  float rim = pow(1.0 - NdotV, 3.2);
  vec3 coolRim = mix(uSkyCol, vec3(0.46, 0.64, 0.92), 0.28);
  vec3 rimCol = (mId == 3)
    ? mix(albedo * 1.35, uSkyCol * 1.4 + vec3(0.16, 0.13, 0.12), 0.30) * pow(1.0 - NdotV, 2.6) * (0.28 + 0.24 * hemi) * ao * sheen
    : coolRim * (mId == 1 ? 0.82 : (mId == 5 ? 0.42 : 0.14)) * rim * (0.35 + 0.65 * (1.0 - rough)) * ao;

  vec3 col = ambient + specAmb + Lo + rimCol;

  if(uHitFlash > 0.01){
    col += vec3(1.15, 0.42, 0.16) * (0.05 + 0.52 * pow(rim, 1.8)) * uHitFlash;
  }

  float hFog = exp(-max(vWPos.y - 0.4, 0.0) * 0.16);
  float fogF = 1.0 - exp(-pow(camDist * uFogDens * (0.76 + 0.24 * hFog), 1.55));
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
    // Silky translucent crescent slash ribbon with luminous razor leading edge & soft feathered inner border
    float grad = smoothstep(-0.92, 0.72, vUv.y);
    float outerCut = smoothstep(1.0, 0.88, vUv.y);
    float razor = smoothstep(0.72, 0.94, vUv.y) * outerCut;
    float wisp = 0.84 + 0.16 * sin(vUv.y * 8.0 + vCol.a * 5.0);
    float a = vCol.a * pow(grad, 2.2) * outerCut * wisp;
    vec3 c = mix(vCol.rgb * 0.65, vec3(2.7, 2.35, 1.75), razor);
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
uniform sampler2D uDepth;
uniform vec2 uTexel;
uniform float uNear;
uniform float uFar;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uDamagePulse;
uniform float uFade;
uniform float uLowGfx;

out vec4 oCol;

vec3 aces(vec3 x){
  return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0);
}

float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }

float ignNoise(vec2 p){
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float linDepth(vec2 uv){
  float z = texture(uDepth, uv).r * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 0.0001);
}

float calcSSAO(vec2 uv){
  float dC = linDepth(uv);
  if(dC > 26.0) return 1.0;
  float rNorm = clamp(0.036 / max(dC, 0.90), 0.004, 0.022);
  vec2 aspectRad = vec2(uTexel.x / max(uTexel.y, 0.00001), 1.0) * rNorm;
  float maxR = 0.55 + dC * 0.045;
  float bias = 0.016 + dC * 0.0055;
  float a0 = ignNoise(gl_FragCoord.xy) * 6.2831853;
  float occ = 0.0;
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float ang = a0 + fi * 2.3999632;
    float sc = 0.28 + fi * 0.24;
    vec2 off = vec2(cos(ang), sin(ang)) * aspectRad * sc;
    float d1 = linDepth(uv + off);
    float d2 = linDepth(uv - off);
    float dz1 = dC - d1;
    float dz2 = dC - d2;
    float w1 = smoothstep(maxR, maxR * 0.18, abs(dz1));
    float w2 = smoothstep(maxR, maxR * 0.18, abs(dz2));
    float pSum = dz1 * w1 + dz2 * w2;
    occ += smoothstep(bias, bias + maxR * 0.52, pSum) * min(w1, w2);
  }
  float distFade = smoothstep(26.0, 11.0, dC);
  return 1.0 - clamp(occ * 0.24, 0.0, 0.38) * distFade;
}

vec3 tonemap(vec2 uv, float aoVal){
  vec3 sc = texture(uScene, uv).rgb;
  float sl = dot(sc, vec3(0.2126, 0.7152, 0.0722));
  sc *= mix(aoVal, 1.0, smoothstep(0.95, 2.2, sl));
  vec3 hdr = sc + texture(uBloom, uv).rgb * uBloomStrength;
  hdr *= uExposure;
  vec3 mapped = aces(hdr);
  return pow(mapped, vec3(1.0 / 2.2));
}

void main(){
  vec3 col;
  if(uLowGfx > 0.5){
    col = pow(aces(texture(uScene, vUv).rgb * uExposure), vec3(1.0 / 2.2));
  } else {
    float ssao = calcSSAO(vUv);
    vec3 rgbM = tonemap(vUv, ssao);
    vec3 rgbNW = tonemap(vUv + vec2(-1.0, -1.0) * uTexel, ssao);
    vec3 rgbNE = tonemap(vUv + vec2( 1.0, -1.0) * uTexel, ssao);
    vec3 rgbSW = tonemap(vUv + vec2(-1.0,  1.0) * uTexel, ssao);
    vec3 rgbSE = tonemap(vUv + vec2( 1.0,  1.0) * uTexel, ssao);

    float lM = luma(rgbM);
    float lNW = luma(rgbNW), lNE = luma(rgbNE), lSW = luma(rgbSW), lSE = luma(rgbSE);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));

    col = rgbM;
    float isEdge = 0.0;
    if(lMax - lMin > max(0.04, lMax * 0.10)){
      isEdge = 1.0;
      vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
      float dirRed = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
      float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirRed);
      dir = clamp(dir * rcp, vec2(-4.0), vec2(4.0)) * uTexel;
      vec3 rgbA = 0.5 * (tonemap(vUv + dir * (1.0/3.0 - 0.5), ssao) + tonemap(vUv + dir * (2.0/3.0 - 0.5), ssao));
      vec3 rgbB = rgbA * 0.5 + 0.25 * (tonemap(vUv + dir * -0.5, ssao) + tonemap(vUv + dir * 0.5, ssao));
      float lB = luma(rgbB);
      col = (lB < lMin || lB > lMax) ? rgbA : rgbB;
    }

    // Subtle Contrast-Adaptive Sharpening (CAS) for crisp forged steel & carved masonry
    vec3 rgbN = tonemap(vUv + vec2( 0.0, -1.0) * uTexel, ssao);
    vec3 rgbS = tonemap(vUv + vec2( 0.0,  1.0) * uTexel, ssao);
    vec3 rgbW = tonemap(vUv + vec2(-1.0,  0.0) * uTexel, ssao);
    vec3 rgbE = tonemap(vUv + vec2( 1.0,  0.0) * uTexel, ssao);
    vec3 mnC = min(min(min(rgbN, rgbS), min(rgbW, rgbE)), col);
    vec3 mxC = max(max(max(rgbN, rgbS), max(rgbW, rgbE)), col);
    vec3 amp = sqrt(clamp(min(mnC, 2.0 - mxC) / max(mxC, vec3(0.001)), 0.0, 1.0));
    float sharp = mix(0.44, 0.18, isEdge);
    vec3 wCas = amp * (-1.0 / mix(8.0, 5.0, sharp));
    vec3 casCol = (col + (rgbN + rgbS + rgbW + rgbE) * wCas) / (1.0 + 4.0 * wCas);
    col = clamp(casCol, mnC * 0.96, mxC * 1.04);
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
  if(uLowGfx < 0.5){
    col += (ignNoise(gl_FragCoord.xy) - 0.5) / 255.0;
  }
  oCol = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
