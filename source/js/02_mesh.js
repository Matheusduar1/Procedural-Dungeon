// 02_mesh.js - Procedural 3D geometry sculptor (solid Gothic voussoir arches, chains, shields, swords & armor)
'use strict';

const MAT_STONE = 0;
const MAT_METAL = 1;
const MAT_WOOD = 2;
const MAT_FABRIC = 3;
const MAT_EMISSIVE = 4;
const MAT_CREATURE = 5;
const MAT_FOGWALL = 6;

function createMeshBuilder() {
  const verts = []; // 10 floats/vert: x,y,z, nx,ny,nz, r,g,b, mat
  const inds = [];

  function pushVert(x, y, z, nx, ny, nz, r, g, b, mat) {
    const idx = verts.length / 10;
    verts.push(x, y, z, nx, ny, nz, r, g, b, mat);
    return idx;
  }

  function addTri(ax,ay,az, bx,by,bz, cx,cy,cz, r,g,b, mat) {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const i0 = pushVert(ax,ay,az, nx,ny,nz, r,g,b, mat);
    const i1 = pushVert(bx,by,bz, nx,ny,nz, r,g,b, mat);
    const i2 = pushVert(cx,cy,cz, nx,ny,nz, r,g,b, mat);
    inds.push(i0, i1, i2);
  }

  function addQuad(ax,ay,az, bx,by,bz, cx,cy,cz, dx,dy,dz, r,g,b, mat) {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const i0 = pushVert(ax,ay,az, nx,ny,nz, r,g,b, mat);
    const i1 = pushVert(bx,by,bz, nx,ny,nz, r,g,b, mat);
    const i2 = pushVert(cx,cy,cz, nx,ny,nz, r,g,b, mat);
    const i3 = pushVert(dx,dy,dz, nx,ny,nz, r,g,b, mat);
    inds.push(i0, i1, i2, i0, i2, i3);
  }

  function addBox(cx, cy, cz, sx, sy, sz, col, mat) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const x0 = cx - hx, x1 = cx + hx;
    const y0 = cy - hy, y1 = cy + hy;
    const z0 = cz - hz, z1 = cz + hz;
    const r = col[0], g = col[1], b = col[2];
    addQuad(x0,y0,z1, x1,y0,z1, x1,y1,z1, x0,y1,z1, r,g,b, mat); // +Z
    addQuad(x1,y0,z0, x0,y0,z0, x0,y1,z0, x1,y1,z0, r,g,b, mat); // -Z
    addQuad(x1,y0,z1, x1,y0,z0, x1,y1,z0, x1,y1,z1, r,g,b, mat); // +X
    addQuad(x0,y0,z0, x0,y0,z1, x0,y1,z1, x0,y1,z0, r,g,b, mat); // -X
    addQuad(x0,y1,z1, x1,y1,z1, x1,y1,z0, x0,y1,z0, r,g,b, mat); // +Y
    addQuad(x0,y0,z0, x1,y0,z0, x1,y0,z1, x0,y0,z1, r,g,b, mat); // -Y
  }

  // Oriented box rotated around Z (great for solid stone arch voussoirs, angled horns & armor plates!)
  function addRotZBox(cx, cy, cz, sx, sy, sz, angZ, col, mat) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const c = Math.cos(angZ), s = Math.sin(angZ);
    const p = (x, y, z) => [cx + x * c - y * s, cy + x * s + y * c, cz + z];
    const v000 = p(-hx,-hy,-hz), v100 = p(hx,-hy,-hz), v110 = p(hx,hy,-hz), v010 = p(-hx,hy,-hz);
    const v001 = p(-hx,-hy, hz), v101 = p(hx,-hy, hz), v111 = p(hx,hy, hz), v011 = p(-hx,hy, hz);
    const r = col[0], g = col[1], b = col[2];
    const q = (a,b0,c0,d) => addQuad(a[0],a[1],a[2], b0[0],b0[1],b0[2], c0[0],c0[1],c0[2], d[0],d[1],d[2], r,g,b, mat);
    q(v001,v101,v111,v011); // +Z
    q(v100,v000,v010,v110); // -Z
    q(v101,v100,v110,v111); // +X
    q(v000,v001,v011,v010); // -X
    q(v011,v111,v110,v010); // +Y
    q(v000,v100,v101,v001); // -Y
  }

  function addTaperBox(cx, y0, cz, sx0, sz0, sx1, sz1, h, col, mat) {
    const y1 = y0 + h;
    const ax0 = cx - sx0*0.5, ax1 = cx + sx0*0.5, az0 = cz - sz0*0.5, az1 = cz + sz0*0.5;
    const bx0 = cx - sx1*0.5, bx1 = cx + sx1*0.5, bz0 = cz - sz1*0.5, bz1 = cz + sz1*0.5;
    const r = col[0], g = col[1], b = col[2];
    addQuad(ax0,y0,az1, ax1,y0,az1, bx1,y1,bz1, bx0,y1,bz1, r,g,b, mat); // +Z
    addQuad(ax1,y0,az0, ax0,y0,az0, bx0,y1,bz0, bx1,y1,bz0, r,g,b, mat); // -Z
    addQuad(ax1,y0,az1, ax1,y0,az0, bx1,y1,bz0, bx1,y1,bz1, r,g,b, mat); // +X
    addQuad(ax0,y0,az0, ax0,y0,az1, bx0,y1,bz1, bx0,y1,bz0, r,g,b, mat); // -X
    addQuad(bx0,y1,bz1, bx1,y1,bz1, bx1,y1,bz0, bx0,y1,bz0, r,g,b, mat); // +Y
    addQuad(ax0,y0,az0, ax1,y0,az0, ax1,y0,az1, ax0,y0,az1, r,g,b, mat); // -Y
  }

  function addCylinder(cx, y0, cz, rBot, rTop, h, segs, col, mat, capBot, capTop) {
    const r = col[0], g = col[1], b = col[2];
    const y1 = y0 + h;
    const baseIdx = verts.length / 10;
    const dr = rBot - rTop;
    const slen = Math.hypot(h, dr) || 1;
    const ny = dr / slen, nr = h / slen;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      pushVert(cx + ca * rBot, y0, cz + sa * rBot, ca * nr, ny, sa * nr, r, g, b, mat);
      pushVert(cx + ca * rTop, y1, cz + sa * rTop, ca * nr, ny, sa * nr, r, g, b, mat);
    }
    for (let i = 0; i < segs; i++) {
      const i0 = baseIdx + i * 2;
      inds.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2);
    }
    if (capTop !== false && rTop > 0.0001) {
      const cIdx = pushVert(cx, y1, cz, 0, 1, 0, r, g, b, mat);
      const ring = verts.length / 10;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        pushVert(cx + Math.cos(a) * rTop, y1, cz + Math.sin(a) * rTop, 0, 1, 0, r, g, b, mat);
      }
      for (let i = 0; i < segs; i++) inds.push(cIdx, ring + i + 1, ring + i);
    }
    if (capBot !== false && rBot > 0.0001) {
      const cIdx = pushVert(cx, y0, cz, 0, -1, 0, r, g, b, mat);
      const ring = verts.length / 10;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        pushVert(cx + Math.cos(a) * rBot, y0, cz + Math.sin(a) * rBot, 0, -1, 0, r, g, b, mat);
      }
      for (let i = 0; i < segs; i++) inds.push(cIdx, ring + i, ring + i + 1);
    }
  }

  function addLathe(cx, cy, cz, profile, segs, col, mat, sx, sz) {
    const r = col[0], g = col[1], b = col[2];
    const scaleX = sx || 1, scaleZ = sz || 1;
    const rows = profile.length;
    const baseIdx = verts.length / 10;
    for (let j = 0; j < rows; j++) {
      const rad = profile[j][0], y = cy + profile[j][1];
      const prev = profile[Math.max(0, j - 1)];
      const next = profile[Math.min(rows - 1, j + 1)];
      const dy = next[1] - prev[1];
      const dr = next[0] - prev[0];
      const nLen = Math.hypot(dy, dr) || 1;
      const nr = dy / nLen, ny = -dr / nLen;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = ca * nr / scaleX, nz = sa * nr / scaleZ;
        const nl = Math.hypot(nx, ny, nz) || 1;
        pushVert(cx + ca * rad * scaleX, y, cz + sa * rad * scaleZ, nx/nl, ny/nl, nz/nl, r, g, b, mat);
      }
    }
    const stride = segs + 1;
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < segs; i++) {
        const a = baseIdx + j * stride + i;
        inds.push(a, a + stride, a + stride + 1, a, a + stride + 1, a + 1);
      }
    }
  }

  function addSphere(cx, cy, cz, rx, ry, rz, segs, rings, col, mat) {
    const prof = [];
    for (let j = 0; j <= rings; j++) {
      const t = (j / rings) * PI - PI * 0.5;
      prof.push([Math.cos(t), Math.sin(t) * ry]);
    }
    addLathe(cx, cy, cz, prof, segs, col, mat, rx, rz);
  }

  // Rock-solid Gothic pointed stone arch built from beveled voussoir blocks (ZERO inverted faces or floating slivers!)
  function addGothicArch(cx, cz, spanW, springY, apexY, depth, thick, col, mat) {
    const segs = 9;
    const hw = spanW * 0.5;
    const archH = apexY - springY;
    for (const side of [-1, 1]) {
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs, t1 = (i + 1) / segs;
        const a0 = t0 * (PI * 0.5), a1 = t1 * (PI * 0.5);
        const x0 = side * hw * Math.cos(a0);
        const y0 = springY + archH * Math.sin(a0);
        const x1 = side * hw * Math.cos(a1);
        const y1 = springY + archH * Math.sin(a1);
        const mx = cx + (x0 + x1) * 0.5;
        const my = (y0 + y1) * 0.5;
        const segLen = Math.hypot(x1 - x0, y1 - y0) * 1.16;
        const ang = Math.atan2(y1 - y0, x1 - x0);
        // Slightly alternate shade per stone block for authentic carved voussoirs!
        const sh = (i % 2 === 0) ? 1.0 : 0.90;
        addRotZBox(mx, my, cz, segLen, thick, depth, ang, [col[0]*sh, col[1]*sh, col[2]*sh], mat);
      }
    }
    // Carved keystone crowning the apex
    addTaperBox(cx, apexY - thick * 0.55, cz, thick * 0.82, depth * 1.12, thick * 1.12, depth * 1.18, thick * 1.15, col, mat);
  }

  // Forged iron hanging chain made of real interlocking links ending in a heavy iron hook finial!
  function addChain(x, yTop, z, length, col) {
    const linkH = 0.24;
    const count = Math.max(2, Math.floor(length / linkH));
    for (let i = 0; i < count; i++) {
      const y = yTop - (i + 0.5) * linkH;
      const rot = (i % 2 === 0);
      const lx = rot ? 0.11 : 0.04;
      const lz = rot ? 0.04 : 0.11;
      addBox(x - (rot ? 0.045 : 0), y, z - (rot ? 0 : 0.045), 0.032, linkH * 0.92, 0.032, col, MAT_METAL);
      addBox(x + (rot ? 0.045 : 0), y, z + (rot ? 0 : 0.045), 0.032, linkH * 0.92, 0.032, col, MAT_METAL);
      addBox(x, y + linkH * 0.42, z, lx, 0.034, lz, col, MAT_METAL);
      addBox(x, y - linkH * 0.42, z, lx, 0.034, lz, col, MAT_METAL);
    }
    const yEnd = yTop - count * linkH;
    // Heavy iron collar & forged counterweight hook finial (zero chains ending abruptly!)
    addLathe(x, yEnd - 0.14, z, [[0.03,0],[0.09,0.06],[0.09,0.14],[0.04,0.20]], 8, col, MAT_METAL);
    addBox(x - 0.06, yEnd - 0.24, z, 0.036, 0.18, 0.036, col, MAT_METAL);
    addBox(x, yEnd - 0.33, z, 0.15, 0.036, 0.036, col, MAT_METAL);
    addTaperBox(x + 0.06, yEnd - 0.33, z, 0.036, 0.036, 0.010, 0.010, 0.12, col, MAT_METAL);
  }

  // Sculpted beveled medieval longsword with compact wheel pommel, tapered gothic crossguard & darkened central fuller ridge
  function addSword(bladeLen, bladeW, bladeCol, guardCol, gripCol, runeCol) {
    // Compact teardrop/wheel pommel neatly seated below gauntlet (NO oversized golden ball!)
    addLathe(0, -0.155, 0, [[0,0],[0.032,0.018],[0.035,0.044],[0.018,0.068]], 10, guardCol, MAT_METAL);
    addCylinder(0, -0.095, 0, 0.022, 0.025, 0.21, 8, gripCol, MAT_WOOD);
    // Sleek sculpted cruciform crossguard with tapered upturned quillons
    addBox(0, 0.125, 0, bladeW * 3.1, 0.038, 0.056, guardCol, MAT_METAL);
    addRotZBox(-bladeW * 1.65, 0.140, 0, bladeW * 1.15, 0.028, 0.044, -0.28, guardCol, MAT_METAL);
    addRotZBox( bladeW * 1.65, 0.140, 0, bladeW * 1.15, 0.028, 0.044,  0.28, guardCol, MAT_METAL);
    addTaperBox(0, 0.14, 0, bladeW * 1.15, 0.062, bladeW * 0.72, 0.034, 0.055, guardCol, MAT_METAL);
    // Broad beveled diamond-profile blade with darkened central fuller channel
    const y0 = 0.145, yMid = 0.145 + bladeLen * 0.78, yTip = 0.145 + bladeLen;
    const w0 = bladeW, w1 = bladeW * 0.62, th0 = bladeW * 0.34, th1 = bladeW * 0.20;
    const r = bladeCol[0], g = bladeCol[1], b = bladeCol[2];
    addQuad(-w0,y0,0, 0,y0,th0, 0,yMid,th1, -w1,yMid,0, r,g,b, MAT_METAL);
    addQuad(0,y0,th0, w0,y0,0, w1,yMid,0, 0,yMid,th1, r,g,b, MAT_METAL);
    addQuad(w0,y0,0, 0,y0,-th0, 0,yMid,-th1, w1,yMid,0, r,g,b, MAT_METAL);
    addQuad(0,y0,-th0, -w0,y0,0, -w1,yMid,0, 0,yMid,-th1, r,g,b, MAT_METAL);
    addTri(-w1,yMid,0, 0,yMid,th1, 0,yTip,0, r,g,b, MAT_METAL);
    addTri(0,yMid,th1, w1,yMid,0, 0,yTip,0, r,g,b, MAT_METAL);
    addTri(w1,yMid,0, 0,yMid,-th1, 0,yTip,0, r,g,b, MAT_METAL);
    addTri(0,yMid,-th1, -w1,yMid,0, 0,yTip,0, r,g,b, MAT_METAL);
    // Crisp dark forged central fuller ridge along lower 60% of blade
    addBox(0, y0 + bladeLen * 0.30, 0, bladeW * 0.24, bladeLen * 0.56, th0 * 1.12, [r * 0.45, g * 0.48, b * 0.54], MAT_METAL);
    if (runeCol) {
      addBox(0, y0 + bladeLen * 0.32, 0, bladeW * 0.16, bladeLen * 0.42, th0 * 1.24, runeCol, MAT_EMISSIVE);
    }
  }

  // Solid, sculpted curved Heater Shield facing +Z with outward winding, forged steel border & leather forearm enarmes!
  function addHeaterShield(w, h, faceCol, rimCol, emblemCol) {
    const hw = w * 0.5, hh = h * 0.5;
    const pts = [
      [-hw, hh * 0.90],
      [-hw * 0.94, -hh * 0.08],
      [ 0, -hh],
      [ hw * 0.94, -hh * 0.08],
      [ hw, hh * 0.90]
    ];
    const fz = 0.045, bz = -0.04;
    const cx = 0, cy = hh * 0.14, cz = fz + 0.068;
    const fc = faceCol, rc = rimCol;
    const leather = [0.20, 0.13, 0.09];

    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      addTri(cx, cy, cz, a[0], a[1], fz, b[0], b[1], fz, fc[0], fc[1], fc[2], MAT_METAL);
      addTri(cx, cy, bz, b[0], b[1], bz, a[0], a[1], bz, leather[0], leather[1], leather[2], MAT_WOOD);
      addQuad(a[0], a[1], fz, a[0], a[1], bz, b[0], b[1], bz, b[0], b[1], fz, rc[0], rc[1], rc[2], MAT_METAL);
      const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      addRotZBox(mx, my, fz + 0.014, len + 0.02, 0.052, 0.048, ang, rc, MAT_METAL);
    }
    addBox(0, cy - hh * 0.08, cz - 0.012, w * 0.11, h * 0.66, 0.036, emblemCol, MAT_METAL);
    addBox(0, cy + hh * 0.06, cz - 0.012, w * 0.58, w * 0.11, 0.036, emblemCol, MAT_METAL);
    addSphere(0, cy + hh * 0.04, cz + 0.01, w * 0.14, w * 0.14, 0.052, 10, 6, emblemCol, MAT_METAL);
    // Forearm cradle cushion, wrapped leather enarmes straps & iron grip bar on rear face
    addBox(0, 0.0, bz - 0.018, 0.20, 0.44, 0.032, [0.14, 0.09, 0.06], MAT_WOOD);
    addBox(0, 0.13, bz - 0.06, 0.22, 0.065, 0.12, leather, MAT_WOOD);
    addBox(0, -0.14, bz - 0.06, 0.20, 0.065, 0.12, leather, MAT_WOOD);
    addCylinder(0, -0.18, bz - 0.085, 0.022, 0.022, 0.18, 6, rc, MAT_METAL);
  }

  function build(gl) {
    const vData = new Float32Array(verts);
    const iData = inds.length > 65535 ? new Uint32Array(inds) : new Uint16Array(inds);
    const indexType = inds.length > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vData, gl.STATIC_DRAW);

    const stride = 10 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);

    const ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, iData, gl.STATIC_DRAW);

    gl.bindVertexArray(null);
    return { vao, vbo, ebo, count: inds.length, indexType };
  }

  return {
    pushVert, addTri, addQuad, addBox, addRotZBox, addTaperBox, addCylinder, addLathe,
    addSphere, addGothicArch, addChain, addSword, addHeaterShield, build
  };
}

function disposeMesh(gl, mesh) {
  if (!mesh) return;
  gl.deleteVertexArray(mesh.vao);
  gl.deleteBuffer(mesh.vbo);
  gl.deleteBuffer(mesh.ebo);
}
