// 03_renderer.js - Pure WebGL2 PBR + Shadow + Bloom + ACES + FXAA renderer (zero per-frame allocs)
'use strict';

function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    powerPreference: 'high-performance'
  });
  if (!gl) throw new Error('WebGL2 não suportado neste navegador.');

  const hasFloatFBO = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error('Shader error: ' + gl.getShaderInfoLog(s));
    }
    return s;
  }

  function link(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + gl.getProgramInfoLog(p));
    }
    return p;
  }

  const progShadow = link(VS_SHADOW, FS_SHADOW);
  const progMain = link(VS_MAIN, FS_MAIN);
  const progFx = link(VS_FX, FS_FX);
  const progBloomExt = link(VS_POST, FS_BLOOM_EXTRACT);
  const progBloomBlur = link(VS_POST, FS_BLOOM_BLUR);
  const progComp = link(VS_POST, FS_COMPOSITE);

  function uLocs(prog, names) {
    const o = {};
    for (let i = 0; i < names.length; i++) o[names[i]] = gl.getUniformLocation(prog, names[i]);
    return o;
  }

  const uShadow = uLocs(progShadow, ['uLightVP', 'uModel']);
  const uMain = uLocs(progMain, [
    'uVP', 'uModel', 'uLightVP', 'uTime', 'uCamPos', 'uSunDir', 'uSunCol',
    'uSkyCol', 'uGroundCol', 'uFogCol', 'uFogDens', 'uHitFlash', 'uTint',
    'uRoomHalfW', 'uRoomHalfD', 'uWetness', 'uDoorOpen', 'uActors',
    'uNumProps', 'uProps',
    'uNumLights', 'uLightPos', 'uLightCol', 'uShadowMap', 'uShadowTexel', 'uLowGfx'
  ]);
  const uFx = uLocs(progFx, ['uVP']);
  const uExt = uLocs(progBloomExt, ['uTex']);
  const uBlur = uLocs(progBloomBlur, ['uTex', 'uDir']);
  const uComp = uLocs(progComp, [
    'uScene', 'uBloom', 'uDepth', 'uTexel', 'uNear', 'uFar',
    'uExposure', 'uBloomStrength', 'uDamagePulse', 'uFade', 'uLowGfx'
  ]);

  // Empty VAO for fullscreen triangle passes
  const emptyVao = gl.createVertexArray();

  // Dynamic FX buffer (preallocated for particles, flames, embers, slash ribbons, volumetric beams)
  // 9 floats per vertex: x,y,z, r,g,b,a, u,v
  const MAX_FX_VERTS = 16384;
  const fxData = new Float32Array(MAX_FX_VERTS * 9);
  let fxVertCount = 0;
  const fxVao = gl.createVertexArray();
  const fxVbo = gl.createBuffer();
  gl.bindVertexArray(fxVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, fxVbo);
  gl.bufferData(gl.ARRAY_BUFFER, fxData.byteLength, gl.STREAM_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 36, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 36, 28);
  gl.bindVertexArray(null);

  function makeDepthTex(w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // Shadow map FBO (1024x1024 depth texture)
  let shadowSize = 1024;
  let shadowFbo = null, shadowTex = null;

  function createShadowFbo(size) {
    if (shadowFbo) { gl.deleteFramebuffer(shadowFbo); gl.deleteTexture(shadowTex); }
    shadowSize = size;
    shadowTex = makeDepthTex(size, size);
    shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  createShadowFbo(1024);

  // HDR Scene FBO + quarter-res Bloom Ping-Pong FBOs
  let width = 1, height = 1, bloomW = 1, bloomH = 1;
  let sceneFbo = null, sceneTex = null, sceneDepth = null;
  let bloomFboA = null, bloomTexA = null, bloomFboB = null, bloomTexB = null;
  let qualityScale = 1.0, lowGfx = 0;

  function makeColorTex(w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const internal = hasFloatFBO ? gl.RGBA16F : gl.RGBA8;
    const type = hasFloatFBO ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function resize(cssW, cssH, dpr) {
    const effDpr = lowGfx > 0.5 ? 1 : dpr;
    const rw = Math.max(320, Math.floor(cssW * effDpr * qualityScale));
    const rh = Math.max(180, Math.floor(cssH * effDpr * qualityScale));
    if (rw === width && rh === height && sceneFbo) return;
    width = rw; height = rh;
    canvas.width = rw; canvas.height = rh;
    bloomW = Math.max(128, rw >> 2);
    bloomH = Math.max(72, rh >> 2);

    if (sceneFbo) {
      gl.deleteFramebuffer(sceneFbo); gl.deleteTexture(sceneTex); gl.deleteTexture(sceneDepth);
      gl.deleteFramebuffer(bloomFboA); gl.deleteTexture(bloomTexA);
      gl.deleteFramebuffer(bloomFboB); gl.deleteTexture(bloomTexB);
    }

    sceneTex = makeColorTex(width, height);
    sceneDepth = makeDepthTex(width, height);
    sceneFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sceneDepth, 0);

    bloomTexA = makeColorTex(bloomW, bloomH);
    bloomFboA = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboA);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bloomTexA, 0);

    bloomTexB = makeColorTex(bloomW, bloomH);
    bloomFboB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bloomTexB, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function setQuality(q) {
    // -1 = super low, 0 = low, 1 = medium, 2 = high
    lowGfx = q < 0 ? 1 : 0;
    qualityScale = q < 0 ? 0.50 : (q === 0 ? 0.65 : (q === 1 ? 0.85 : 1.0));
    if (!lowGfx) {
      const targetSh = q === 0 ? 512 : (q === 1 ? 768 : 1024);
      if (targetSh !== shadowSize) createShadowFbo(targetSh);
    }
    width = 0; // force resize on next frame
  }

  // Preallocated uniforms & camera matrices (ZERO per-frame JS allocations)
  const matProj = m4Create();
  const matView = m4Create();
  const matVP = m4Create();
  const matLightProj = m4Create();
  const matLightView = m4Create();
  const matLightVP = m4Create();
  const lightPosArr = new Float32Array(8 * 4);
  const lightColArr = new Float32Array(8 * 4);
  const actorsArr = new Float32Array(2 * 4);
  const propArr = new Float32Array(12 * 4);
  const camRight = new Float32Array(3);
  const camUp = new Float32Array(3);
  const camPos = new Float32Array(3);

  // Draw queue (preallocated struct-of-arrays so shadow & main pass iterate cleanly without allocations)
  const MAX_DRAWS = 192;
  const drawMeshes = new Array(MAX_DRAWS);
  const drawMats = new Array(MAX_DRAWS);
  const drawFlash = new Float32Array(MAX_DRAWS);
  const drawTint = new Float32Array(MAX_DRAWS * 3);
  const drawShadowCast = new Uint8Array(MAX_DRAWS);
  for (let i = 0; i < MAX_DRAWS; i++) drawMats[i] = m4Create();
  let drawCount = 0;

  function beginFrame() {
    drawCount = 0;
    fxVertCount = 0;
  }

  function submitMesh(mesh, modelMat, hitFlash, tintR, tintG, tintB, castShadow) {
    if (!mesh || drawCount >= MAX_DRAWS) return;
    const i = drawCount++;
    drawMeshes[i] = mesh;
    drawMats[i].set(modelMat);
    drawFlash[i] = hitFlash || 0;
    drawTint[i * 3] = tintR === undefined ? 1 : tintR;
    drawTint[i * 3 + 1] = tintG === undefined ? 1 : tintG;
    drawTint[i * 3 + 2] = tintB === undefined ? 1 : tintB;
    drawShadowCast[i] = castShadow === false ? 0 : 1;
  }

  function setCameraBasis(rx, ry, rz, ux, uy, uz, cx, cy, cz) {
    camRight[0] = rx; camRight[1] = ry; camRight[2] = rz;
    camUp[0] = ux; camUp[1] = uy; camUp[2] = uz;
    if (cx !== undefined) { camPos[0] = cx; camPos[1] = cy; camPos[2] = cz; }
  }

  // Push a camera-facing glowing billboard quad into preallocated FX vertex buffer
  function pushSprite(x, y, z, size, r, g, b, a) {
    if (fxVertCount + 6 > MAX_FX_VERTS) return;
    const rx = camRight[0] * size, ry = camRight[1] * size, rz = camRight[2] * size;
    const ux = camUp[0] * size, uy = camUp[1] * size, uz = camUp[2] * size;
    const p0x = x - rx - ux, p0y = y - ry - uy, p0z = z - rz - uz;
    const p1x = x + rx - ux, p1y = y + ry - uy, p1z = z + rz - uz;
    const p2x = x + rx + ux, p2y = y + ry + uy, p2z = z + rz + uz;
    const p3x = x - rx + ux, p3y = y - ry + uy, p3z = z - rz + uz;
    let o = fxVertCount * 9;
    fxData[o++]=p0x; fxData[o++]=p0y; fxData[o++]=p0z; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=0; fxData[o++]=0;
    fxData[o++]=p1x; fxData[o++]=p1y; fxData[o++]=p1z; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=1; fxData[o++]=0;
    fxData[o++]=p2x; fxData[o++]=p2y; fxData[o++]=p2z; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=1; fxData[o++]=1;
    fxData[o++]=p0x; fxData[o++]=p0y; fxData[o++]=p0z; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=0; fxData[o++]=0;
    fxData[o++]=p2x; fxData[o++]=p2y; fxData[o++]=p2z; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=1; fxData[o++]=1;
    fxData[o++]=p3x; fxData[o++]=p3y; fxData[o++]=p3z; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=0; fxData[o++]=1;
    fxVertCount += 6;
  }

  // Push an upright camera-facing organic flame tongue quad (UV.x in [2..3], UV.y in [0..1])
  function pushFlame(x, y, z, w, h, r, g, b, phase) {
    if (fxVertCount + 6 > MAX_FX_VERTS) return;
    const rx = camRight[0] * w, rz = camRight[2] * w;
    let o = fxVertCount * 9;
    fxData[o++]=x-rx; fxData[o++]=y;   fxData[o++]=z-rz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=phase; fxData[o++]=2; fxData[o++]=0;
    fxData[o++]=x+rx; fxData[o++]=y;   fxData[o++]=z+rz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=phase; fxData[o++]=3; fxData[o++]=0;
    fxData[o++]=x+rx; fxData[o++]=y+h; fxData[o++]=z+rz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=phase; fxData[o++]=3; fxData[o++]=1;
    fxData[o++]=x-rx; fxData[o++]=y;   fxData[o++]=z-rz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=phase; fxData[o++]=2; fxData[o++]=0;
    fxData[o++]=x+rx; fxData[o++]=y+h; fxData[o++]=z+rz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=phase; fxData[o++]=3; fxData[o++]=1;
    fxData[o++]=x-rx; fxData[o++]=y+h; fxData[o++]=z-rz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=phase; fxData[o++]=2; fxData[o++]=1;
    fxVertCount += 6;
  }

  // Push a velocity-stretched molten spark comet quad (UV.x in [4..5], UV.y in [0..1])
  function pushStreak(x, y, z, vx, vy, vz, w, len, r, g, b, a) {
    if (fxVertCount + 6 > MAX_FX_VERTS) return;
    const vl = Math.hypot(vx, vy, vz) || 1;
    const dx = vx / vl, dy = vy / vl, dz = vz / vl;
    // Perpendicular vector in billboard plane: cross(viewDir, velDir)
    const tx = camPos[0] - x, ty = camPos[1] - y, tz = camPos[2] - z;
    let sx = ty * dz - tz * dy, sy = tz * dx - tx * dz, sz = tx * dy - ty * dx;
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx = (sx / sl) * w; sy = (sy / sl) * w; sz = (sz / sl) * w;
    const bx = x - dx * len, by = y - dy * len, bz = z - dz * len;
    const ex = x + dx * len * 0.25, ey = y + dy * len * 0.25, ez = z + dz * len * 0.25;
    let o = fxVertCount * 9;
    fxData[o++]=bx-sx; fxData[o++]=by-sy; fxData[o++]=bz-sz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=4; fxData[o++]=0;
    fxData[o++]=bx+sx; fxData[o++]=by+sy; fxData[o++]=bz+sz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=5; fxData[o++]=0;
    fxData[o++]=ex+sx; fxData[o++]=ey+sy; fxData[o++]=ez+sz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=5; fxData[o++]=1;
    fxData[o++]=bx-sx; fxData[o++]=by-sy; fxData[o++]=bz-sz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=4; fxData[o++]=0;
    fxData[o++]=ex+sx; fxData[o++]=ey+sy; fxData[o++]=ez+sz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=5; fxData[o++]=1;
    fxData[o++]=ex-sx; fxData[o++]=ey-sy; fxData[o++]=ez-sz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a; fxData[o++]=4; fxData[o++]=1;
    fxVertCount += 6;
  }

  // Push a 3D additive ribbon/beam quad (uFlag: -1 = sword slash arc, -2 = soft volumetric beam)
  function pushQuadFx(ax,ay,az, bx,by,bz, cx,cy,cz, dx,dy,dz, r,g,b, a0, a1, uFlag) {
    if (fxVertCount + 6 > MAX_FX_VERTS) return;
    const uf = uFlag || -1;
    let o = fxVertCount * 9;
    fxData[o++]=ax; fxData[o++]=ay; fxData[o++]=az; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a0; fxData[o++]=uf; fxData[o++]=-1;
    fxData[o++]=bx; fxData[o++]=by; fxData[o++]=bz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a0; fxData[o++]=uf; fxData[o++]= 1;
    fxData[o++]=cx; fxData[o++]=cy; fxData[o++]=cz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a1; fxData[o++]=uf; fxData[o++]= 1;
    fxData[o++]=ax; fxData[o++]=ay; fxData[o++]=az; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a0; fxData[o++]=uf; fxData[o++]=-1;
    fxData[o++]=cx; fxData[o++]=cy; fxData[o++]=cz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a1; fxData[o++]=uf; fxData[o++]= 1;
    fxData[o++]=dx; fxData[o++]=dy; fxData[o++]=dz; fxData[o++]=r; fxData[o++]=g; fxData[o++]=b; fxData[o++]=a1; fxData[o++]=uf; fxData[o++]=-1;
    fxVertCount += 6;
  }

  function renderFrame(env) {
    const aspect = width / height;
    m4Perspective(matProj, env.fov || (54 * DEG2RAD), aspect, 0.18, 95.0);
    m4LookAt(matView, env.camX, env.camY, env.camZ, env.lookX, env.lookY, env.lookZ, 0, 1, 0);
    m4Mul(matVP, matProj, matView);

    camPos[0] = env.camX; camPos[1] = env.camY; camPos[2] = env.camZ;
    camRight[0] = matView[0]; camRight[1] = matView[4]; camRight[2] = matView[8];
    camUp[0] = matView[1]; camUp[1] = matView[5]; camUp[2] = matView[9];

    const sx = env.sunDir[0], sy = env.sunDir[1], sz = env.sunDir[2];
    const span = Math.max(env.roomHalfW, env.roomHalfD) + 3.0;
    m4Ortho(matLightProj, -span, span, -span, span, 1.0, 42.0);
    m4LookAt(matLightView, sx * 18, sy * 18, sz * 18, 0, 1.2, 0, 0, 1, 0);
    m4Mul(matLightVP, matLightProj, matLightView);

    // --- PASS 1: SHADOW MAP ---
    if (!lowGfx) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
      gl.viewport(0, 0, shadowSize, shadowSize);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.clear(gl.DEPTH_BUFFER_BIT);

      gl.useProgram(progShadow);
      gl.uniformMatrix4fv(uShadow.uLightVP, false, matLightVP);
      for (let i = 0; i < drawCount; i++) {
        if (!drawShadowCast[i]) continue;
        const m = drawMeshes[i];
        gl.uniformMatrix4fv(uShadow.uModel, false, drawMats[i]);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, m.indexType, 0);
      }
    } else {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    // --- PASS 2: HDR SCENE PASS ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.viewport(0, 0, width, height);
    gl.cullFace(gl.BACK);
    gl.clearColor(env.fogCol[0], env.fogCol[1], env.fogCol[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(progMain);
    gl.uniformMatrix4fv(uMain.uVP, false, matVP);
    gl.uniformMatrix4fv(uMain.uLightVP, false, matLightVP);
    gl.uniform1f(uMain.uTime, env.time);
    gl.uniform3fv(uMain.uCamPos, camPos);
    gl.uniform3fv(uMain.uSunDir, env.sunDir);
    gl.uniform3fv(uMain.uSunCol, env.sunCol);
    gl.uniform3fv(uMain.uSkyCol, env.skyCol);
    gl.uniform3fv(uMain.uGroundCol, env.groundCol);
    gl.uniform3fv(uMain.uFogCol, env.fogCol);
    gl.uniform1f(uMain.uFogDens, env.fogDens);
    gl.uniform1f(uMain.uRoomHalfW, env.roomHalfW);
    gl.uniform1f(uMain.uRoomHalfD, env.roomHalfD);
    gl.uniform1f(uMain.uWetness, env.wetness);
    gl.uniform1f(uMain.uDoorOpen, env.doorOpen || 0);
    gl.uniform4fv(uMain.uActors, actorsArr);
    gl.uniform1i(uMain.uNumProps, env.numProps || 0);
    gl.uniform4fv(uMain.uProps, propArr);
    gl.uniform1i(uMain.uNumLights, env.numLights);
    gl.uniform4fv(uMain.uLightPos, lightPosArr);
    gl.uniform4fv(uMain.uLightCol, lightColArr);
    gl.uniform1f(uMain.uLowGfx, lowGfx);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.uniform1i(uMain.uShadowMap, 0);
    gl.uniform2f(uMain.uShadowTexel, 1 / shadowSize, 1 / shadowSize);

    for (let i = 0; i < drawCount; i++) {
      const m = drawMeshes[i];
      gl.uniformMatrix4fv(uMain.uModel, false, drawMats[i]);
      gl.uniform1f(uMain.uHitFlash, drawFlash[i]);
      gl.uniform3f(uMain.uTint, drawTint[i * 3], drawTint[i * 3 + 1], drawTint[i * 3 + 2]);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, m.indexType, 0);
    }

    // --- PASS 2B: ADDITIVE FX ---
    if (fxVertCount > 0) {
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(progFx);
      gl.uniformMatrix4fv(uFx.uVP, false, matVP);
      gl.bindVertexArray(fxVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, fxVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, fxData.subarray(0, fxVertCount * 9));
      gl.drawArrays(gl.TRIANGLES, 0, fxVertCount);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    // --- PASS 3: BLOOM ---
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(emptyVao);

    if (!lowGfx) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboA);
      gl.viewport(0, 0, bloomW, bloomH);
      gl.useProgram(progBloomExt);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.uniform1i(uExt.uTex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(progBloomBlur);
      gl.uniform1i(uBlur.uTex, 0);
      for (let k = 0; k < 2; k++) {
        const spread = 1.0 + k * 0.7;
        gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboB);
        gl.bindTexture(gl.TEXTURE_2D, bloomTexA);
        gl.uniform2f(uBlur.uDir, spread / bloomW, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboA);
        gl.bindTexture(gl.TEXTURE_2D, bloomTexB);
        gl.uniform2f(uBlur.uDir, 0, spread / bloomH);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }

    // --- PASS 4: COMPOSITE + SSAO + ACES + FXAA + CAS + IGN DITHER ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(progComp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(uComp.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomTexA);
    gl.uniform1i(uComp.uBloom, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, sceneDepth);
    gl.uniform1i(uComp.uDepth, 2);
    gl.uniform2f(uComp.uTexel, 1 / width, 1 / height);
    gl.uniform1f(uComp.uNear, 0.18);
    gl.uniform1f(uComp.uFar, 95.0);
    gl.uniform1f(uComp.uExposure, env.exposure || 1.15);
    gl.uniform1f(uComp.uBloomStrength, lowGfx ? 0.0 : (env.bloomStrength || 0.45));
    gl.uniform1f(uComp.uDamagePulse, env.damagePulse || 0);
    gl.uniform1f(uComp.uFade, env.fade || 0);
    gl.uniform1f(uComp.uLowGfx, lowGfx);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  return {
    gl, resize, setQuality, isLowGfx: () => lowGfx > 0.5, beginFrame, submitMesh, setCameraBasis, pushSprite, pushFlame, pushStreak, pushQuadFx,
    renderFrame, lightPosArr, lightColArr, actorsArr, propArr, matVP,
    getSize: () => [width, height]
  };
}
