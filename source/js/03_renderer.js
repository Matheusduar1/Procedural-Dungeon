// 03_renderer.js - WebGL2 renderer: baked material atlas, torch shadow atlas, MRT + TAA, SSAO/volumetrics, SSR, bloom, AgX
'use strict';

function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    powerPreference: 'high-performance'
  });
  if (!gl) throw new Error('WebGL2 não suportado neste navegador.');

  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const TEX = gl.TEXTURE_2D, ARR = gl.TEXTURE_2D_ARRAY, FB = gl.FRAMEBUFFER;
  const RGBA = gl.RGBA, UB = gl.UNSIGNED_BYTE, HF = gl.HALF_FLOAT;
  const C0 = gl.COLOR_ATTACHMENT0;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  // Links a program and collects every active uniform location by name into .u
  // (status is read only on failure so the driver can compile all programs in parallel)
  function link(vs, fs) {
    const p = gl.createProgram();
    const a = compile(gl.VERTEX_SHADER, vs), b = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a);
    gl.attachShader(p, b);
    gl.linkProgram(p);
    return { p, a, b, u: null };
  }
  function use(o) {
    if (!o.u) {
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) {
        throw new Error('Shader error: ' + gl.getShaderInfoLog(o.a) + gl.getShaderInfoLog(o.b) + gl.getProgramInfoLog(o.p));
      }
      o.u = {};
      const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const name = gl.getActiveUniform(o.p, i).name.replace('[0]', '');
        o.u[name] = gl.getUniformLocation(o.p, name);
      }
    }
    gl.useProgram(o.p);
    return o.u;
  }

  const progBake = link(VS_POST, FS_BAKE);
  const progShadow = link(VS_SHADOW, FS_SHADOW);
  const progMain = link(VS_MAIN, FS_MAIN);
  const progFx = link(VS_FX, FS_FX);
  const progAir = link(VS_POST, FS_AIR);
  const progSsr = link(VS_POST, FS_SSR);
  const progMerge = link(VS_POST, FS_MERGE);
  const progTaa = link(VS_POST, FS_TAA);
  const progDown = link(VS_POST, FS_DOWN);
  const progComp = link(VS_POST, FS_COMPOSITE);

  const emptyVao = gl.createVertexArray();

  function bindTex(unit, loc, tex, target) {
    if (loc === undefined) return;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target || TEX, tex);
    gl.uniform1i(loc, unit);
  }

  // --- Material atlas: 8 tileable layers painted by the GPU once at startup ---
  function makeArray() {
    const t = gl.createTexture();
    gl.bindTexture(ARR, t);
    gl.texStorage3D(ARR, 11, gl.RGBA8, 1024, 1024, 8);
    gl.texParameteri(ARR, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameteri(ARR, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  const texN = makeArray(), texC = makeArray();
  {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(FB, f);
    gl.drawBuffers([C0, C0 + 1]);
    gl.viewport(0, 0, 1024, 1024);
    gl.bindVertexArray(emptyVao);
    const u = use(progBake);
    for (let l = 0; l < 8; l++) {
      gl.framebufferTextureLayer(FB, C0, texN, 0, l);
      gl.framebufferTextureLayer(FB, C0 + 1, texC, 0, l);
      gl.uniform1i(u.uL, l);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.deleteFramebuffer(f);
    gl.bindTexture(ARR, texN); gl.generateMipmap(ARR);
    gl.bindTexture(ARR, texC); gl.generateMipmap(ARR);
  }

  // Dynamic FX buffer (preallocated for particles, flames, embers, slash ribbons)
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

  function makeTex(internal, w, h, format, type, filter, compare) {
    const t = gl.createTexture();
    gl.bindTexture(TEX, t);
    gl.texImage2D(TEX, 0, internal, w, h, 0, format, type, null);
    gl.texParameteri(TEX, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(TEX, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(TEX, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(TEX, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (compare) gl.texParameteri(TEX, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    return t;
  }
  function makeFbo(colors, depth) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(FB, f);
    for (let i = 0; i < colors.length; i++) gl.framebufferTexture2D(FB, C0 + i, TEX, colors[i], 0);
    if (depth) gl.framebufferTexture2D(FB, gl.DEPTH_ATTACHMENT, TEX, depth, 0);
    gl.drawBuffers(colors.length ? colors.map((_, i) => C0 + i) : [gl.NONE]);
    return f;
  }
  const colorTex = (w, h) => makeTex(hdr ? gl.RGBA16F : gl.RGBA8, w, h, RGBA, hdr ? HF : UB, gl.LINEAR);
  const depthTex = (w, h, cmp) => makeTex(gl.DEPTH_COMPONENT24, w, h, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, cmp ? gl.LINEAR : gl.NEAREST, cmp);

  // Shadow targets: moonlight, key fire (fighters only), and a 6 faces x 8 torches atlas of the static room
  const SPOT = 1024, FACE = 384;
  let sunSize = 2048;
  const sunTex = depthTex(sunSize, sunSize, true), sunFbo = makeFbo([], sunTex);
  const spotTex = depthTex(SPOT, SPOT, true), spotFbo = makeFbo([], spotTex);
  const atlasTex = depthTex(FACE * 6, FACE * 8, true), atlasFbo = makeFbo([], atlasTex);

  // Screen targets
  let width = 1, height = 1, halfW = 1, halfH = 1;
  let qualityScale = 1.0, quality = 2, lowGfx = 0;
  let texs = [], fbos = [];
  let sceneTex, normTex, velTex, sceneDepth, airTex, ssrTex, sceneFbo, blendFbo, airFbo, ssrFbo;
  const histTex = [null, null], histFbo = [null, null];
  const MIPS = 6;
  const mipTex = new Array(MIPS), mipFbo = new Array(MIPS), mipW = new Int32Array(MIPS), mipH = new Int32Array(MIPS);
  let frame = 0, histValid = false;

  function resize(cssW, cssH, dpr) {
    const effDpr = lowGfx ? 1 : dpr;
    const rw = Math.max(320, Math.floor(cssW * effDpr * qualityScale));
    const rh = Math.max(180, Math.floor(cssH * effDpr * qualityScale));
    if (rw === width && rh === height && sceneFbo) return;
    width = rw; height = rh;
    canvas.width = rw; canvas.height = rh;
    halfW = rw >> 1; halfH = rh >> 1;
    texs.forEach((t) => gl.deleteTexture(t));
    fbos.forEach((f) => gl.deleteFramebuffer(f));
    sceneTex = colorTex(rw, rh);
    normTex = makeTex(gl.RGBA8, rw, rh, RGBA, UB, gl.NEAREST);
    velTex = makeTex(hdr ? gl.RGBA16F : gl.RGBA8, rw, rh, RGBA, hdr ? HF : UB, gl.NEAREST);
    sceneDepth = depthTex(rw, rh);
    airTex = colorTex(halfW, halfH);
    ssrTex = colorTex(halfW, halfH);
    sceneFbo = makeFbo([sceneTex, normTex, velTex], sceneDepth);
    blendFbo = makeFbo([sceneTex]);
    airFbo = makeFbo([airTex]);
    ssrFbo = makeFbo([ssrTex]);
    for (let i = 0; i < 2; i++) { histTex[i] = colorTex(rw, rh); histFbo[i] = makeFbo([histTex[i]]); }
    for (let i = 0; i < MIPS; i++) {
      mipW[i] = Math.max(2, rw >> (i + 1)); mipH[i] = Math.max(2, rh >> (i + 1));
      mipTex[i] = colorTex(mipW[i], mipH[i]);
      mipFbo[i] = makeFbo([mipTex[i]]);
    }
    texs = [sceneTex, normTex, velTex, sceneDepth, airTex, ssrTex, ...histTex, ...mipTex];
    fbos = [sceneFbo, blendFbo, airFbo, ssrFbo, ...histFbo, ...mipFbo];
    histValid = false;
  }

  function setQuality(q) {
    // -1 = super low, 0 = low, 1 = medium, 2 = high
    quality = q;
    lowGfx = q < 0 || !hdr ? 1 : 0;
    qualityScale = q < 0 ? 0.50 : (q === 0 ? 0.65 : (q === 1 ? 0.85 : 1.0));
    width = 0; // force resize on next frame
  }
  setQuality(2);

  // Preallocated uniforms & camera matrices (ZERO per-frame JS allocations)
  const matProj = m4Create();
  const matView = m4Create();
  const matVP = m4Create();
  const matCVP = m4Create();
  const matPVP = m4Create();
  const matLightProj = m4Create();
  const matLightView = m4Create();
  const matLightVP = m4Create();
  const matSpotVP = m4Create();
  const NL = 10;
  const lightPosArr = new Float32Array(NL * 4);
  const lightColArr = new Float32Array(NL * 4);
  const actorsArr = new Float32Array(2 * 4);
  const camRight = new Float32Array(3);
  const camUp = new Float32Array(3);
  const camPos = new Float32Array(3);

  // Draw queue (preallocated struct-of-arrays so every pass iterates cleanly without allocations)
  // drawShadowCast: 0 = none, 1 = static room, 2 = moving fighter
  const MAX_DRAWS = 192;
  const drawMeshes = new Array(MAX_DRAWS);
  const drawMats = new Array(MAX_DRAWS);
  const prevMeshes = new Array(MAX_DRAWS);
  const prevMats = new Array(MAX_DRAWS);
  const drawFlash = new Float32Array(MAX_DRAWS);
  const drawTint = new Float32Array(MAX_DRAWS * 3);
  const drawShadowCast = new Uint8Array(MAX_DRAWS);
  for (let i = 0; i < MAX_DRAWS; i++) { drawMats[i] = m4Create(); prevMats[i] = m4Create(); }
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
    drawShadowCast[i] = castShadow === undefined ? 2 : (castShadow ? 1 : 0);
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

  // Skinned cloth carries its chain in mesh.sk (this frame) and mesh.pk (last frame)
  function skin(u, m) {
    gl.uniform1f(u.uCk, m.sk ? 1 : 0);
    if (m.sk) { gl.uniform3fv(u.uC, m.sk); if (u.uPC) gl.uniform3fv(u.uPC, m.pk); }
  }

  function drawMesh(m) {
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.count, m.indexType, 0);
  }

  function shadowState(fbo, size) {
    gl.bindFramebuffer(FB, fbo);
    gl.viewport(0, 0, size, size);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
  }

  // Room geometry never moves, so all torch occlusion is rendered once when a room loads
  const FACES = [1,0,0, 0,1,0,  -1,0,0, 0,1,0,  0,1,0, 0,0,1,  0,-1,0, 0,0,1,  0,0,1, 0,1,0,  0,0,-1, 0,1,0];
  function bakeTorches(torches, meshes) {
    shadowState(atlasFbo, FACE);
    const u = use(progShadow), id = m4Create();
    gl.uniform1f(u.uCk, 0);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.uniformMatrix4fv(u.uModel, false, id);
    m4Perspective(matLightProj, 2 * Math.atan(1.03), 1, 0.15, 24);
    for (let i = 0; i < torches.length && i < 8; i++) {
      const t = torches[i];
      for (let f = 0; f < 6; f++) {
        const o = f * 6;
        gl.viewport(f * FACE, i * FACE, FACE, FACE);
        m4LookAt(matLightView, t.x, t.ly, t.z, t.x + FACES[o], t.ly + FACES[o + 1], t.z + FACES[o + 2], FACES[o + 3], FACES[o + 4], FACES[o + 5]);
        m4Mul(matSpotVP, matLightProj, matLightView);
        gl.uniformMatrix4fv(u.uLightVP, false, matSpotVP);
        for (let k = 0; k < meshes.length; k++) drawMesh(meshes[k]);
      }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    histValid = false;
  }

  // Fullscreen helper: bind target, set viewport, select program
  function pass(prog, fbo, w, h) {
    gl.bindFramebuffer(FB, fbo);
    gl.viewport(0, 0, w, h);
    return use(prog);
  }
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  // GPU timing ring (EXT_disjoint_timer_query_webgl2)
  const queries = timer ? [0, 1, 2, 3].map(() => gl.createQuery()) : [];
  const qBusy = new Uint8Array(4);
  let qIdx = 0, gpuMs = 0;
  const gpuLog = new Float32Array(8192);
  let gpuN = 0;

  function halton(i, b) {
    let f = 1, r = 0;
    while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
    return r;
  }

  function lightUniforms(u, env) {
    gl.uniform1i(u.uNumLights, env.numLights);
    gl.uniform4fv(u.uLightPos, lightPosArr);
    gl.uniform4fv(u.uLightCol, lightColArr);
    gl.uniform3fv(u.uSunCol, env.sunCol);
    gl.uniformMatrix4fv(u.uLightVP, false, matLightVP);
    gl.uniform3fv(u.uCam, camPos);
    gl.uniform1f(u.uTime, env.time);
    gl.uniform1f(u.uFrame, frame & 63);
    bindTex(0, u.uSun, sunTex);
  }

  function renderFrame(env) {
    let q = null;
    if (timer) {
      if (qBusy[qIdx] && gl.getQueryParameter(queries[qIdx], gl.QUERY_RESULT_AVAILABLE)) {
        qBusy[qIdx] = 0;
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) {
          gpuMs = gl.getQueryParameter(queries[qIdx], gl.QUERY_RESULT) * 1e-6;
          gpuLog[gpuN++ & 8191] = gpuMs;
        }
      }
      if (!qBusy[qIdx]) { q = queries[qIdx]; gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
    }
    frame++;

    const aspect = width / height;
    m4Perspective(matProj, env.fov, aspect, 0.18, 95.0);
    const pjx = matProj[0], pjy = matProj[5];
    m4LookAt(matView, env.camX, env.camY, env.camZ, env.lookX, env.lookY, env.lookZ, 0, 1, 0);
    m4Mul(matCVP, matProj, matView);
    if (!lowGfx) {
      const k = (frame & 7) + 1;
      matProj[8] = (halton(k, 2) - 0.5) * 2 / width;
      matProj[9] = (halton(k, 3) - 0.5) * 2 / height;
    }
    m4Mul(matVP, matProj, matView);
    if (!histValid) matPVP.set(matCVP);

    camPos[0] = env.camX; camPos[1] = env.camY; camPos[2] = env.camZ;
    camRight[0] = matView[0]; camRight[1] = matView[4]; camRight[2] = matView[8];
    camUp[0] = matView[1]; camUp[1] = matView[5]; camUp[2] = matView[9];

    const sx = env.sunDir[0], sy = env.sunDir[1], sz = env.sunDir[2];
    const span = Math.max(env.room[0], env.room[2]) + 2.0;
    m4Ortho(matLightProj, -span, span, -span, span, 1.0, 32.0);
    m4LookAt(matLightView, sx * 18, sy * 18, sz * 18, 0, 1.2, 0, 0, 0, 1);
    m4Mul(matLightVP, matLightProj, matLightView);

    // --- PASS 1: moonlight + key-fire shadow maps ---
    if (!lowGfx) {
      shadowState(sunFbo, sunSize);
      const u = use(progShadow);
      gl.uniformMatrix4fv(u.uLightVP, false, matLightVP);
      for (let i = 0; i < drawCount; i++) {
        if (!drawShadowCast[i]) continue;
        gl.uniformMatrix4fv(u.uModel, false, drawMats[i]);
        skin(u, drawMeshes[i]); drawMesh(drawMeshes[i]);
      }
      if (env.key >= 0) {
        const o = env.key * 4, lx = lightPosArr[o], ly = lightPosArr[o + 1], lz = lightPosArr[o + 2];
        const f = env.focus, d = Math.hypot(f[0] - lx, f[1] - ly, f[2] - lz);
        m4Perspective(matLightProj, 2 * Math.asin(Math.min(0.94, f[3] / d)), 1, 0.25, d + f[3] + 14);
        m4LookAt(matLightView, lx, ly, lz, f[0], f[1], f[2], 0, 1, 0);
        m4Mul(matSpotVP, matLightProj, matLightView);
        shadowState(spotFbo, SPOT);
        gl.uniformMatrix4fv(u.uLightVP, false, matSpotVP);
        for (let i = 0; i < drawCount; i++) {
          if (drawShadowCast[i] !== 2) continue;
          gl.uniformMatrix4fv(u.uModel, false, drawMats[i]);
          skin(u, drawMeshes[i]); drawMesh(drawMeshes[i]);
        }
      }
    }

    // --- PASS 2: HDR scene + normals + motion vectors ---
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    // Depth first, so the heavy material shader runs exactly once per visible pixel
    let u = pass(progShadow, sceneFbo, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.colorMask(false, false, false, false);
    // Pushed back a hair: the two programs may round the skinned cloth differently
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 2);
    gl.uniformMatrix4fv(u.uLightVP, false, matVP);
    for (let i = 0; i < drawCount; i++) if (!drawMeshes[i].ice) { gl.uniformMatrix4fv(u.uModel, false, drawMats[i]); skin(u, drawMeshes[i]); drawMesh(drawMeshes[i]); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true);
    gl.depthFunc(gl.LEQUAL);
    u = pass(progMain, sceneFbo, width, height);
    lightUniforms(u, env);
    gl.uniformMatrix4fv(u.uVP, false, matVP);
    gl.uniformMatrix4fv(u.uCVP, false, matCVP);
    gl.uniformMatrix4fv(u.uPVP, false, matPVP);
    gl.uniformMatrix4fv(u.uSpotVP, false, matSpotVP);
    gl.uniform3fv(u.uSunDir, env.sunDir);
    gl.uniform3fv(u.uSkyCol, env.skyCol);
    gl.uniform3fv(u.uGroundCol, env.groundCol);
    gl.uniform3fv(u.uFogCol, env.fogCol);
    gl.uniform3fv(u.uRoom, env.room);
    gl.uniform3fv(u.uStone, env.stone);
    gl.uniform1f(u.uFogDens, env.fogDens);
    gl.uniform1f(u.uWetness, env.wetness);
    gl.uniform1f(u.uDoorOpen, env.doorOpen);
    gl.uniform4fv(u.uActors, actorsArr);
    gl.uniform1i(u.uNumShadow, env.numShadow);
    gl.uniform1i(u.uKey, env.key);
    gl.uniform1f(u.uLow, lowGfx);
    gl.uniform1f(u.uQ, quality);
    bindTex(1, u.uAtlas, atlasTex);
    bindTex(2, u.uSpot, spotTex);
    bindTex(3, u.uTN, texN, ARR);
    bindTex(4, u.uTC, texC, ARR);

    for (let i = 0; i < drawCount; i++) {
      const m = drawMeshes[i];
      gl.uniformMatrix4fv(u.uModel, false, drawMats[i]);
      gl.uniformMatrix4fv(u.uPModel, false, prevMeshes[i] === m ? prevMats[i] : drawMats[i]);
      gl.uniform1f(u.uHitFlash, drawFlash[i]);
      gl.uniform1f(u.uDyn, drawShadowCast[i] === 2 ? 1 : 0);
      gl.uniform3f(u.uTint, drawTint[i * 3], drawTint[i * 3 + 1], drawTint[i * 3 + 2]);
      if (m.sk && prevMeshes[i] !== m) m.pk.set(m.sk);
      skin(u, m); drawMesh(m);
      if (m.sk) m.pk.set(m.sk);
      prevMeshes[i] = m;
      prevMats[i].set(drawMats[i]);
    }
    for (let i = drawCount; i < MAX_DRAWS; i++) prevMeshes[i] = null;

    // --- PASS 2B: additive FX (colour attachment only) ---
    gl.disable(gl.CULL_FACE);
    if (fxVertCount > 0) {
      gl.drawBuffers(FX_BUFS);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      u = use(progFx);
      gl.uniformMatrix4fv(u.uVP, false, matVP);
      gl.bindVertexArray(fxVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, fxVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, fxData, 0, fxVertCount * 9);
      gl.drawArrays(gl.TRIANGLES, 0, fxVertCount);
      gl.depthMask(true);
      gl.drawBuffers(MRT_BUFS);
    }
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(emptyVao);

    let out = sceneTex;
    if (!lowGfx) {
      // --- PASS 3: SSAO + volumetric air, then reflections, both at half resolution ---
      for (let k = 0; k < 2; k++) {
        if (k && quality < 1) break;
        u = pass(k ? progSsr : progAir, k ? ssrFbo : airFbo, halfW, halfH);
        if (!k) { lightUniforms(u, env); gl.uniform1f(u.uHaze, env.haze); }
        gl.uniform1f(u.uFrame, frame & 63);
        gl.uniformMatrix4fv(u.uView, false, matView);
        gl.uniform2f(u.uProj, pjx, pjy);
        bindTex(1, u.uDepth, sceneDepth);
        bindTex(2, u.uNorm, normTex);
        bindTex(5, u.uScene, sceneTex);
        tri();
      }
      u = pass(progMerge, blendFbo, width, height);
      gl.uniform2f(u.uTexel, 1 / width, 1 / height);
      bindTex(1, u.uDepth, sceneDepth);
      bindTex(2, u.uAir, airTex);
      bindTex(5, u.uSsr, ssrTex);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.SRC_ALPHA);
      tri();
      gl.disable(gl.BLEND);

      // --- PASS 4: temporal anti-aliasing ---
      const cur = frame & 1;
      u = pass(progTaa, histFbo[cur], width, height);
      gl.uniform2f(u.uTexel, 1 / width, 1 / height);
      gl.uniform1f(u.uBlend, histValid ? 0.075 : 1);
      bindTex(1, u.uDepth, sceneDepth);
      bindTex(2, u.uVel, velTex);
      bindTex(5, u.uScene, sceneTex);
      bindTex(6, u.uHist, histTex[1 - cur]);
      tri();
      out = histTex[cur];
      histValid = true;

      // --- PASS 5: bloom pyramid down and back up ---
      for (let i = 0; i < MIPS; i++) {
        u = pass(progDown, mipFbo[i], mipW[i], mipH[i]);
        gl.uniform1f(u.uUp, 0);
        gl.uniform2f(u.uDir, 0.5 / mipW[i], 0.5 / mipH[i]);
        bindTex(5, u.uTex, i ? mipTex[i - 1] : out);
        tri();
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (let i = MIPS - 1; i > 0; i--) {
        u = pass(progDown, mipFbo[i - 1], mipW[i - 1], mipH[i - 1]);
        gl.uniform1f(u.uUp, 1);
        gl.uniform2f(u.uDir, 1 / mipW[i], 1 / mipH[i]);
        bindTex(5, u.uTex, mipTex[i]);
        tri();
      }
      gl.disable(gl.BLEND);
    }

    // --- PASS 6: motion blur, sharpening, bloom, AgX, grain ---
    u = pass(progComp, null, width, height);
    gl.uniform2f(u.uTexel, 1 / width, 1 / height);
    gl.uniform1f(u.uExposure, env.exposure);
    gl.uniform1f(u.uDamagePulse, env.damagePulse);
    gl.uniform1f(u.uFade, env.fade);
    gl.uniform1f(u.uLow, lowGfx);
    gl.uniform1f(u.uQ, quality);
    gl.uniform1f(u.uFrame, frame & 63);
    bindTex(5, u.uScene, out);
    bindTex(6, u.uBloom, mipTex[0]);
    bindTex(2, u.uVel, velTex);
    tri();
    // Unbind targets so the next frame never samples what it is writing
    for (let i = 1; i < 7; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(TEX, null); }
    matPVP.set(matCVP);

    if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); qBusy[qIdx] = 1; }
    qIdx = (qIdx + 1) & 3;
  }
  const FX_BUFS = [C0, gl.NONE, gl.NONE], MRT_BUFS = [C0, C0 + 1, C0 + 2];

  return {
    gl, resize, setQuality, isLowGfx: () => lowGfx > 0.5, beginFrame, submitMesh, setCameraBasis, pushSprite, pushFlame, pushStreak, pushQuadFx,
    renderFrame, bakeTorches, lightPosArr, lightColArr, actorsArr, matVP,
    getQuality: () => quality,
    getSize: () => [width, height],
    cut() { histValid = false; },
    gpu: () => gpuMs,
    gpuReset() { gpuN = 0; },
    gpuSamples: () => Array.from(gpuLog.subarray(0, Math.min(gpuN, 8192)))
  };
}
