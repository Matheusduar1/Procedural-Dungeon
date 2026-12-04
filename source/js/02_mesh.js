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

  function addOpenLathe(cx, cy, cz, profile, segs, arcStart, arcSpan, col, mat, sx, sz, thick) {
    const r = col[0], g = col[1], b = col[2];
    const scaleX = sx || 1, scaleZ = sz || 1;
    const rows = profile.length;
    const stride = segs + 1;
    const th = thick || 0.014;
    const baseOut = verts.length / 10;
    for (let j = 0; j < rows; j++) {
      const rad = profile[j][0], y = cy + profile[j][1];
      const prev = profile[Math.max(0, j - 1)];
      const next = profile[Math.min(rows - 1, j + 1)];
      const dy = next[1] - prev[1], dr = next[0] - prev[0];
      const nLen = Math.hypot(dy, dr) || 1;
      const nr = dy / nLen, ny = -dr / nLen;
      for (let i = 0; i <= segs; i++) {
        const a = arcStart + (i / segs) * arcSpan;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = ca * nr / scaleX, nz = sa * nr / scaleZ;
        const nl = Math.hypot(nx, ny, nz) || 1;
        pushVert(cx + ca * rad * scaleX, y, cz + sa * rad * scaleZ, nx / nl, ny / nl, nz / nl, r, g, b, mat);
      }
    }
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < segs; i++) {
        const a = baseOut + j * stride + i;
        inds.push(a, a + stride, a + stride + 1, a, a + stride + 1, a + 1);
      }
    }
    if (th > 0) {
      const baseIn = verts.length / 10;
      for (let j = 0; j < rows; j++) {
        const rad = Math.max(0.002, profile[j][0] - th), y = cy + profile[j][1];
        const prev = profile[Math.max(0, j - 1)];
        const next = profile[Math.min(rows - 1, j + 1)];
        const dy = next[1] - prev[1], dr = next[0] - prev[0];
        const nLen = Math.hypot(dy, dr) || 1;
        const nr = -dy / nLen, ny = dr / nLen;
        for (let i = 0; i <= segs; i++) {
          const a = arcStart + (i / segs) * arcSpan;
          const ca = Math.cos(a), sa = Math.sin(a);
          const nx = ca * nr / scaleX, nz = sa * nr / scaleZ;
          const nl = Math.hypot(nx, ny, nz) || 1;
          pushVert(cx + ca * rad * scaleX, y, cz + sa * rad * scaleZ, nx / nl, ny / nl, nz / nl, r * 0.55, g * 0.55, b * 0.55, mat);
        }
      }
      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < segs; i++) {
          const a = baseIn + j * stride + i;
          inds.push(a, a + stride + 1, a + stride, a, a + 1, a + stride + 1);
        }
      }
      // Stitch side rims (i = 0 and i = segs) + top/bottom rims
      for (let j = 0; j < rows - 1; j++) {
        const o0 = baseOut + j * stride, n0 = baseIn + j * stride;
        inds.push(o0, n0, n0 + stride, o0, n0 + stride, o0 + stride);
        const o1 = baseOut + j * stride + segs, n1 = baseIn + j * stride + segs;
        inds.push(o1, o1 + stride, n1 + stride, o1, n1 + stride, n1);
      }
      for (let i = 0; i < segs; i++) {
        const ob = baseOut + i, nb = baseIn + i;
        inds.push(ob, ob + 1, nb + 1, ob, nb + 1, nb);
        const ot = baseOut + (rows - 1) * stride + i, nt = baseIn + (rows - 1) * stride + i;
        inds.push(ot, nt + 1, ot + 1, ot, nt, nt + 1);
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

  // Balanced forged medieval longsword: grip centered at y=0, cutting edges & quillons along ±Z, crisp bevel flats along ±X
  function addSword(bladeLen, bladeW, bladeCol, guardCol, gripCol, runeCol) {
    // Teardrop wheel pommel seated tightly at base of grip (NO gap below gauntlet)
    addLathe(0, -0.142, 0, [[0,0],[0.028,0.015],[0.031,0.036],[0.016,0.052]], 10, guardCol, MAT_METAL);
    // Leather grip spanning -0.095..+0.090 centered cleanly inside gauntlet (y=0)
    addCylinder(0, -0.095, 0, 0.020, 0.023, 0.185, 8, gripCol, MAT_WOOD);
    // Gothic cruciform crossguard aligned along ±Z (matching fist cutting-edge plane)
    addBox(0, 0.104, 0, bladeW * 1.45, 0.034, bladeW * 4.4, guardCol, MAT_METAL);
    addBox(0, 0.114, -bladeW * 2.45, bladeW * 1.05, 0.028, bladeW * 1.15, guardCol, MAT_METAL);
    addBox(0, 0.114,  bladeW * 2.45, bladeW * 1.05, 0.028, bladeW * 1.15, guardCol, MAT_METAL);
    addTaperBox(0, 0.116, 0, bladeW * 1.25, bladeW * 1.85, bladeW * 0.90, bladeW * 1.35, 0.044, guardCol, MAT_METAL);
    // Sleek diamond-section double-edged blade: edges in ±Z, beveled faces in ±X, darkened central fuller
    const y0 = 0.120, yMid = 0.120 + bladeLen * 0.80, yTip = 0.120 + bladeLen;
    const w0 = bladeW, w1 = bladeW * 0.56, th0 = bladeW * 0.34, th1 = bladeW * 0.18;
    const r = bladeCol[0], g = bladeCol[1], b = bladeCol[2];
    const shade = [r * 0.72, g * 0.76, b * 0.82];
    addQuad(0,y0,-w0, th0,y0,0, th1,yMid,0, 0,yMid,-w1, r,g,b, MAT_METAL);
    addQuad(th0,y0,0, 0,y0,w0, 0,yMid,w1, th1,yMid,0, shade[0],shade[1],shade[2], MAT_METAL);
    addQuad(0,y0,w0, -th0,y0,0, -th1,yMid,0, 0,yMid,w1, r,g,b, MAT_METAL);
    addQuad(-th0,y0,0, 0,y0,-w0, 0,yMid,-w1, -th1,yMid,0, shade[0],shade[1],shade[2], MAT_METAL);
    addTri(0,yMid,-w1, th1,yMid,0, 0,yTip,0, r,g,b, MAT_METAL);
    addTri(th1,yMid,0, 0,yMid,w1, 0,yTip,0, shade[0],shade[1],shade[2], MAT_METAL);
    addTri(0,yMid,w1, -th1,yMid,0, 0,yTip,0, r,g,b, MAT_METAL);
    addTri(-th1,yMid,0, 0,yMid,-w1, 0,yTip,0, shade[0],shade[1],shade[2], MAT_METAL);
    // Dark forged fuller groove running up center of both flat faces
    addBox(0, y0 + bladeLen * 0.31, 0, th0 * 1.14, bladeLen * 0.58, bladeW * 0.28, [r * 0.40, g * 0.44, b * 0.52], MAT_METAL);
    if (runeCol) {
      addBox(0, y0 + bladeLen * 0.32, 0, th0 * 1.24, bladeLen * 0.42, bladeW * 0.16, runeCol, MAT_EMISSIVE);
    }
  }

  // Sleek Curved Thin Medieval Heater Shield (1.5cm steel+leather shell, smooth cylindrical normals & low-relief emblem!)
  function addHeaterShield(w, h, faceCol, rimCol, emblemCol) {
    const hw = w * 0.5, hh = h * 0.5;
    const cols = 6, rows = 4;
    const th = 0.015;
    const fc = faceCol, rc = rimCol;
    const leather = [0.20, 0.13, 0.09];
    const zCurve = (nx) => Math.cos(nx * 0.68) * 0.058 - 0.022;
    const yAt = (t, nx) => lerp(hh * (0.94 + 0.06 * Math.cos(nx * PI * 0.5)), -hh * 0.54, t);
    const wAt = (t) => hw * Math.pow(Math.cos(t * PI * 0.37), 0.72);

    const stride = cols + 1;
    const fBase = verts.length / 10;
    const bBase = fBase + (rows + 1) * stride + 1;
    // Front curved painted heraldic enamel surface (MAT_WOOD satin finish avoids noisy metallic aliasing)
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const rw = wAt(t);
      for (let c = 0; c <= cols; c++) {
        const nx = (c / cols) * 2 - 1;
        const px = nx * rw, py = yAt(t, nx), pz = zCurve(nx);
        const nl = Math.hypot(nx * 0.48, 0.04, 1.0);
        pushVert(px, py, pz, (nx * 0.48) / nl, 0.04 / nl, 1.0 / nl, fc[0], fc[1], fc[2], MAT_WOOD);
      }
    }
    const fTip = pushVert(0, -hh, zCurve(0), 0, -0.06, 1.0, fc[0], fc[1], fc[2], MAT_WOOD);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = fBase + r * stride + c;
        inds.push(i0, i0 + stride, i0 + stride + 1, i0, i0 + stride + 1, i0 + 1);
      }
    }
    for (let c = 0; c < cols; c++) {
      const i0 = fBase + rows * stride + c;
      inds.push(i0, fTip, i0 + 1);
    }

    // Back leather surface + bottom tip
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const rw = wAt(t);
      for (let c = 0; c <= cols; c++) {
        const nx = (c / cols) * 2 - 1;
        const px = nx * rw, py = yAt(t, nx), pz = zCurve(nx) - th;
        const nl = Math.hypot(nx * 0.48, 0.04, 1.0);
        pushVert(px, py, pz, -(nx * 0.48) / nl, -0.04 / nl, -1.0 / nl, leather[0], leather[1], leather[2], MAT_WOOD);
      }
    }
    const bTip = pushVert(0, -hh, zCurve(0) - th, 0, 0.06, -1.0, leather[0], leather[1], leather[2], MAT_WOOD);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = bBase + r * stride + c;
        inds.push(i0, i0 + stride + 1, i0 + stride, i0, i0 + 1, i0 + stride + 1);
      }
    }
    for (let c = 0; c < cols; c++) {
      const i0 = bBase + rows * stride + c;
      inds.push(i0, i0 + 1, bTip);
    }

    // Perimeter outer rim loop (thin 1.8cm forged iron edge + subtle front bevel)
    const perim = [];
    for (let c = 0; c <= cols; c++) {
      const nx = (c / cols) * 2 - 1;
      perim.push([nx * wAt(0), yAt(0, nx), zCurve(nx)]);
    }
    for (let r = 1; r <= rows; r++) {
      const t = r / rows;
      perim.push([wAt(t), yAt(t, 1), zCurve(1)]);
    }
    perim.push([0, -hh, zCurve(0)]);
    for (let r = rows; r >= 1; r--) {
      const t = r / rows;
      perim.push([-wAt(t), yAt(t, -1), zCurve(-1)]);
    }
    for (let i = 0; i < perim.length; i++) {
      const a = perim[i], b = perim[(i + 1) % perim.length];
      addQuad(a[0], a[1], a[2] + 0.004, b[0], b[1], b[2] + 0.004, b[0], b[1], b[2] - th - 0.002, a[0], a[1], a[2] - th - 0.002, rc[0], rc[1], rc[2], MAT_METAL);
      const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5, mz = (a[2] + b[2]) * 0.5;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      addRotZBox(mx, my, mz + 0.002, len + 0.006, 0.020, 0.018, ang, rc, MAT_METAL);
    }

    // Low-relief curved Gothic emblem cross + compact central boss
    const cz0 = zCurve(0) + 0.006;
    addBox(0, hh * 0.06, cz0, w * 0.075, h * 0.64, 0.010, emblemCol, MAT_METAL);
    for (const s of [-1, 1]) {
      const segW = w * 0.25;
      addRotZBox(s * segW * 0.54, hh * 0.20, zCurve(s * 0.26) + 0.005, segW, w * 0.075, 0.010, -s * 0.14, emblemCol, MAT_METAL);
    }
    addCylinder(0, hh * 0.20 - 0.02, cz0 + 0.002, 0.036, 0.022, 0.014, 8, emblemCol, MAT_METAL);

    // Slim flush leather forearm harness & compact center grip tucked cleanly behind shield curve
    const bz = zCurve(0) - th;
    addBox(0, 0.02, bz - 0.008, 0.09, 0.22, 0.012, [0.14, 0.09, 0.06], MAT_WOOD);
    addBox(0, 0.05, bz - 0.018, 0.09, 0.030, 0.028, leather, MAT_WOOD);
    addBox(0, -0.04, bz - 0.018, 0.08, 0.028, 0.026, rc, MAT_METAL);
  }

  // Balanced 1H/2H Forged Flanged War Mace (grip centered at y=0)
  function addMace(len, headSc, headCol, haftCol, accentCol, runeCol) {
    const bot = len > 1.1 ? -0.34 : -0.18;
    addLathe(0, bot - 0.04, 0, [[0,0],[0.034*headSc,0.02],[0.024*headSc,0.05]], 8, accentCol, MAT_METAL);
    addCylinder(0, bot, 0, 0.022 * (headSc > 1.2 ? 1.15 : 1), 0.028 * (headSc > 1.2 ? 1.2 : 1), len * 0.78 - bot, 8, haftCol, MAT_WOOD);
    addLathe(0, -0.09, 0, [[0.028,0],[0.030,0.18]], 8, [0.18,0.11,0.08], MAT_WOOD);
    const hy = len * 0.72;
    addLathe(0, hy, 0, [[0.034*headSc,0],[0.058*headSc,0.07*headSc],[0.064*headSc,0.19*headSc],[0.036*headSc,0.28*headSc]], 8, headCol, MAT_METAL);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      addTaperBox(ca * 0.072 * headSc, hy + 0.04 * headSc, sa * 0.072 * headSc,
        Math.abs(ca)*0.065*headSc + 0.018, Math.abs(sa)*0.065*headSc + 0.018,
        Math.abs(ca)*0.025*headSc + 0.012, Math.abs(sa)*0.025*headSc + 0.012, 0.24 * headSc, accentCol, MAT_METAL);
    }
    addTaperBox(0, hy + 0.27 * headSc, 0, 0.055 * headSc, 0.055 * headSc, 0.008, 0.008, 0.18 * headSc, accentCol, MAT_METAL);
    if (runeCol) addLathe(0, hy + 0.11 * headSc, 0, [[0.062*headSc,0],[0.067*headSc,0.035*headSc],[0.062*headSc,0.065*headSc]], 8, runeCol, MAT_EMISSIVE);
  }

  // Arcane Channelling Staff with Pronged Crown & Luminous Crystal Core (balanced grip near middle-lower shaft)
  function addStaff(len, shaftCol, trimCol, orbCol) {
    addCylinder(0, -0.62, 0, 0.021, 0.027, len + 0.48, 8, shaftCol, MAT_WOOD);
    addLathe(0, -0.64, 0, [[0,0],[0.032,0.03],[0.022,0.06]], 8, trimCol, MAT_METAL);
    addLathe(0, -0.09, 0, [[0.028,0],[0.032,0.18]], 8, [0.22,0.16,0.10], MAT_WOOD);
    const top = len - 0.14;
    addLathe(0, top - 0.06, 0, [[0.030,0],[0.060,0.05],[0.044,0.10]], 8, trimCol, MAT_METAL);
    for (const s of [-1, 1]) {
      addRotZBox(s * 0.054, top + 0.09, 0, 0.024, 0.14, 0.026, -s * 0.32, trimCol, MAT_METAL);
      addRotZBox(s * 0.070, top + 0.21, 0, 0.020, 0.12, 0.022,  s * 0.26, trimCol, MAT_METAL);
    }
    addSphere(0, top + 0.17, 0, 0.066, 0.078, 0.066, 8, 6, orbCol, MAT_EMISSIVE);
  }

  // Sculpted Recurve Bow held vertically at grip y=0 with bold readable limbs & glowing tips
  function addBow(span, woodCol, trimCol, glowCol) {
    const hs = span * 0.5;
    addCylinder(0, -0.10, 0.04, 0.024, 0.026, 0.20, 8, [0.18,0.11,0.07], MAT_WOOD);
    addLathe(0, -0.10, 0.04, [[0.027,0],[0.030,0.04]], 8, trimCol, MAT_METAL);
    addLathe(0,  0.06, 0.04, [[0.027,0],[0.030,0.04]], 8, trimCol, MAT_METAL);
    const steps = 6;
    for (const dir of [-1, 1]) {
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const y0 = dir * (0.09 + t0 * (hs - 0.09)), y1 = dir * (0.09 + t1 * (hs - 0.09));
        const z0 = 0.04 - Math.pow(t0, 1.50) * 0.32 + (t0 > 0.78 ? (t0 - 0.78) * 0.26 : 0);
        const z1 = 0.04 - Math.pow(t1, 1.50) * 0.32 + (t1 > 0.78 ? (t1 - 0.78) * 0.26 : 0);
        const w0 = lerp(0.036, 0.018, t0), w1 = lerp(0.036, 0.018, t1);
        const my = (y0 + y1) * 0.5, mz = (z0 + z1) * 0.5;
        const segL = Math.hypot(y1 - y0, z1 - z0);
        addBox(0, my, mz, (w0 + w1) * 0.95, segL + 0.016, 0.034 * (1 - t0 * 0.35), i === steps - 1 ? trimCol : woodCol, i === steps - 1 ? MAT_METAL : MAT_WOOD);
        if (glowCol && (i === 1 || i === 3 || i === 5)) addBox(0, my, mz + 0.016, w0 * 0.70, segL * 0.85, 0.012, glowCol, MAT_EMISSIVE);
      }
    }
    const tipZ = 0.04 - 0.32 + 0.22 * 0.26;
    addCylinder(0, -hs + 0.01, tipZ, 0.006, 0.006, span - 0.02, 5, [0.88,0.84,0.74], MAT_FABRIC);
  }

  // Slender Flight Arrow aligned along +Z
  function addArrow(len, shaftCol, headCol, fletchCol, glowCol) {
    const hl = len * 0.5;
    addBox(0, 0, -0.02, 0.012, 0.012, len * 0.88, shaftCol, MAT_WOOD);
    addTaperBox(0, 0, hl - 0.03, 0.034, 0.012, 0.004, 0.004, 0.02, glowCol || headCol, glowCol ? MAT_EMISSIVE : MAT_METAL);
    addBox(0, 0, hl + 0.01, 0.032, 0.008, 0.08, glowCol || headCol, glowCol ? MAT_EMISSIVE : MAT_METAL);
    addBox(0, 0, hl + 0.01, 0.008, 0.032, 0.08, glowCol || headCol, glowCol ? MAT_EMISSIVE : MAT_METAL);
    addBox(0, 0.016, -hl + 0.07, 0.004, 0.028, 0.11, fletchCol, MAT_FABRIC);
    addBox(0.014, -0.008, -hl + 0.07, 0.026, 0.004, 0.11, fletchCol, MAT_FABRIC);
    addBox(-0.014, -0.008, -hl + 0.07, 0.026, 0.004, 0.11, fletchCol, MAT_FABRIC);
  }

  // 3D Helical Climbing Vine Snare wrapping an enemy in living green thorns & leaves
  function addVineCoil(rad, h) {
    const darkV = [0.09, 0.30, 0.10], leafV = [0.22, 0.62, 0.18], tipV = [0.32, 0.82, 0.24];
    for (let s = 0; s < 3; s++) {
      const aOff = (s / 3) * TAU;
      const segs = 14;
      for (let i = 0; i < segs; i++) {
        const f = i / segs;
        const a = aOff + f * TAU * 1.45;
        const vy = 0.08 + f * h;
        const vr = rad * (1.0 - f * 0.14);
        const vx = Math.cos(a) * vr, vz = Math.sin(a) * vr;
        addRotZBox(vx, vy, vz, 0.065, 0.15, 0.065, -Math.cos(a) * 0.55, i % 2 === 0 ? darkV : leafV, MAT_WOOD);
        if (i % 3 === 1) {
          addBox(vx * 1.14, vy + 0.03, vz * 1.14, 0.09, 0.035, 0.055, tipV, MAT_FABRIC);
        }
      }
    }
  }

  // Faceted Tapered Crystalline Ice Shards encasing enemy without blinding floor slab
  function addIcePrison(rad, h) {
    const iceA = [0.34, 0.80, 0.98], iceB = [0.64, 0.93, 1.0];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.28;
      const rr = rad * (0.76 + (i % 2) * 0.16);
      const ch = h * (0.58 + (i % 3) * 0.20);
      const ca = Math.cos(a), sa = Math.sin(a);
      addTaperBox(ca * rr, ch * 0.50, sa * rr, 0.115, 0.115, 0.016, 0.016, ch, i % 2 === 0 ? iceA : iceB, MAT_METAL);
    }
    addCylinder(0, 0.015, 0, rad * 0.96, rad * 0.82, 0.032, 10, [0.22, 0.58, 0.78], MAT_METAL);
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
    addOpenLathe, addSphere, addGothicArch, addChain, addSword, addHeaterShield,
    addMace, addStaff, addBow, addArrow, addVineCoil, addIcePrison, build
  };
}

function disposeMesh(gl, mesh) {
  if (!mesh) return;
  gl.deleteVertexArray(mesh.vao);
  gl.deleteBuffer(mesh.vbo);
  gl.deleteBuffer(mesh.ebo);
}
