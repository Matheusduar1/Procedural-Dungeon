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

  // Oriented tapered 3D tube/prism segment between two arbitrary points (zero gimbal-lock!)
  function addTubeSeg(ax, ay, az, bx, by, bz, r0, r1, segs, col, mat) {
    let tx = bx - ax, ty = by - ay, tz = bz - az;
    const len = Math.hypot(tx, ty, tz) || 1;
    tx /= len; ty /= len; tz /= len;
    const upx = Math.abs(ty) < 0.92 ? 0 : 1, upy = Math.abs(ty) < 0.92 ? 1 : 0, upz = 0;
    let ux = upy * tz - upz * ty, uy = upz * tx - upx * tz, uz = upx * ty - upy * tx;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
    const r = col[0], g = col[1], b = col[2];
    const baseIdx = verts.length / 10;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = ca * ux + sa * vx, ny = ca * uy + sa * vy, nz = ca * uz + sa * vz;
      pushVert(ax + nx * r0, ay + ny * r0, az + nz * r0, nx, ny, nz, r, g, b, mat);
      pushVert(bx + nx * r1, by + ny * r1, bz + nz * r1, nx, ny, nz, r, g, b, mat);
    }
    for (let i = 0; i < segs; i++) {
      const i0 = baseIdx + i * 2;
      inds.push(i0, i0 + 2, i0 + 3, i0, i0 + 3, i0 + 1);
    }
  }

  // Balanced forged medieval longsword: crisp bright steel bevels vs darkened central fuller
  function addSword(bladeLen, bladeW, bladeCol, guardCol, gripCol, runeCol) {
    // Faceted wheel pommel + peen boss seated tightly at base of grip
    addLathe(0, -0.148, 0, [[0,0],[0.018,0.008],[0.032,0.024],[0.034,0.042],[0.018,0.058]], 12, guardCol, MAT_METAL);
    addCylinder(0, -0.095, 0, 0.020, 0.023, 0.188, 10, gripCol, MAT_WOOD);
    // Central ribbed leather grip riser & hilt collar
    addLathe(0, -0.012, 0, [[0.022,0],[0.026,0.014],[0.022,0.028]], 10, gripCol, MAT_WOOD);
    // Sculpted Gothic cruciform crossguard with upswept tapered quillon finials
    addBox(0, 0.104, 0, bladeW * 1.48, 0.034, bladeW * 4.5, guardCol, MAT_METAL);
    for (const s of [-1, 1]) {
      addTubeSeg(0, 0.104, s * bladeW * 2.10, 0, 0.128, s * bladeW * 3.15, bladeW * 0.56, bladeW * 0.34, 6, guardCol, MAT_METAL);
      addSphere(0, 0.130, s * bladeW * 3.22, bladeW * 0.40, bladeW * 0.40, bladeW * 0.42, 6, 4, guardCol, MAT_METAL);
    }
    addTaperBox(0, 0.116, 0, bladeW * 1.32, bladeW * 1.98, bladeW * 0.92, bladeW * 1.42, 0.046, guardCol, MAT_METAL);
    // High-contrast diamond-section double-edged blade: bright polished bevels vs dark central fuller
    const y0 = 0.120, yMid = 0.120 + bladeLen * 0.80, yTip = 0.120 + bladeLen;
    const w0 = bladeW * 1.12, w1 = bladeW * 0.64, th0 = bladeW * 0.36, th1 = bladeW * 0.19;
    const br = [Math.min(0.96, bladeCol[0] * 1.13), Math.min(0.97, bladeCol[1] * 1.11), Math.min(0.99, bladeCol[2] * 1.10)];
    const sh = [br[0] * 0.72, br[1] * 0.75, br[2] * 0.82];
    addQuad(0,y0,-w0, th0,y0,0, th1,yMid,0, 0,yMid,-w1, br[0],br[1],br[2], MAT_METAL);
    addQuad(th0,y0,0, 0,y0,w0, 0,yMid,w1, th1,yMid,0, sh[0],sh[1],sh[2], MAT_METAL);
    addQuad(0,y0,w0, -th0,y0,0, -th1,yMid,0, 0,yMid,w1, br[0],br[1],br[2], MAT_METAL);
    addQuad(-th0,y0,0, 0,y0,-w0, 0,yMid,-w1, -th1,yMid,0, sh[0],sh[1],sh[2], MAT_METAL);
    addTri(0,yMid,-w1, th1,yMid,0, 0,yTip,0, br[0],br[1],br[2], MAT_METAL);
    addTri(th1,yMid,0, 0,yMid,w1, 0,yTip,0, sh[0],sh[1],sh[2], MAT_METAL);
    addTri(0,yMid,w1, -th1,yMid,0, 0,yTip,0, br[0],br[1],br[2], MAT_METAL);
    addTri(-th1,yMid,0, 0,yMid,-w1, 0,yTip,0, sh[0],sh[1],sh[2], MAT_METAL);
    // Dark oil-quenched fuller groove + fine central channel contrasting sharply with polished bevel edges
    addBox(0, y0 + bladeLen * 0.31, 0, th0 * 1.08, bladeLen * 0.60, bladeW * 0.34, [0.16, 0.18, 0.23], MAT_METAL);
    addBox(0, y0 + bladeLen * 0.30, 0, th0 * 1.16, bladeLen * 0.52, bladeW * 0.16, [0.11, 0.12, 0.16], MAT_METAL);
    if (runeCol) {
      addBox(0, y0 + bladeLen * 0.32, 0, th0 * 1.24, bladeLen * 0.42, bladeW * 0.14, runeCol, MAT_EMISSIVE);
    }
  }

  // Sleek Curved Thin Medieval Heater Shield with Forged Steel Rim Rivets & Low-Relief Heraldic Cross
  function addHeaterShield(w, h, faceCol, rimCol, emblemCol) {
    const hw = w * 0.5, hh = h * 0.5;
    const cols = 8, rows = 5;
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

    // Perimeter forged steel rim loop + raised steel rim rivets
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
    const rivetCol = [Math.min(0.95, rc[0] * 1.25), Math.min(0.95, rc[1] * 1.25), Math.min(0.98, rc[2] * 1.25)];
    for (let i = 0; i < perim.length; i++) {
      const a = perim[i], b = perim[(i + 1) % perim.length];
      addQuad(a[0], a[1], a[2] + 0.004, b[0], b[1], b[2] + 0.004, b[0], b[1], b[2] - th - 0.002, a[0], a[1], a[2] - th - 0.002, rc[0], rc[1], rc[2], MAT_METAL);
      const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5, mz = (a[2] + b[2]) * 0.5;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      addRotZBox(mx, my, mz + 0.002, len + 0.006, 0.022, 0.018, ang, rc, MAT_METAL);
      if (i % 2 === 0) {
        addSphere(mx * 0.94, my * 0.96, mz + 0.010, 0.007, 0.007, 0.006, 5, 3, rivetCol, MAT_METAL);
      }
    }

    // Low-relief curved Gothic heraldic cross with flared finials & sculpted central umbo boss
    const cz0 = zCurve(0) + 0.006;
    addBox(0, hh * 0.06, cz0, w * 0.078, h * 0.66, 0.011, emblemCol, MAT_METAL);
    addTaperBox(0, hh * 0.68, cz0, w * 0.078, 0.012, w * 0.135, 0.012, h * 0.06, emblemCol, MAT_METAL);
    addTaperBox(0, -hh * 0.62, cz0, w * 0.115, 0.012, w * 0.070, 0.012, h * 0.07, emblemCol, MAT_METAL);
    for (const s of [-1, 1]) {
      const segW = w * 0.27;
      addRotZBox(s * segW * 0.52, hh * 0.20, zCurve(s * 0.28) + 0.006, segW, w * 0.078, 0.011, -s * 0.14, emblemCol, MAT_METAL);
      addRotZBox(s * segW * 0.98, hh * 0.18, zCurve(s * 0.54) + 0.005, w * 0.044, w * 0.120, 0.011, -s * 0.14, emblemCol, MAT_METAL);
    }
    // Raised central umbo boss + outer steel collar ring
    addLathe(0, hh * 0.20 - 0.02, cz0 + 0.001, [[0.052,0],[0.044,0.012],[0.024,0.020],[0,0.024]], 10, rc, MAT_METAL);
    addSphere(0, hh * 0.20, cz0 + 0.012, 0.028, 0.028, 0.016, 8, 5, emblemCol, MAT_METAL);

    // Slim flush leather forearm harness & compact center grip tucked cleanly behind shield curve
    const bz = zCurve(0) - th;
    addBox(0, 0.02, bz - 0.008, 0.09, 0.22, 0.012, [0.14, 0.09, 0.06], MAT_WOOD);
    addBox(0, 0.05, bz - 0.018, 0.09, 0.030, 0.028, leather, MAT_WOOD);
    addBox(0, -0.04, bz - 0.018, 0.08, 0.028, 0.026, rc, MAT_METAL);
  }

  // Balanced 1H/2H Forged Flanged War Mace (grip centered at y=0)
  function addMace(len, headSc, headCol, haftCol, accentCol, runeCol) {
    const bot = len > 1.1 ? -0.34 : -0.18;
    addLathe(0, bot - 0.04, 0, [[0,0],[0.034*headSc,0.02],[0.024*headSc,0.05]], 10, accentCol, MAT_METAL);
    addCylinder(0, bot, 0, 0.022 * (headSc > 1.2 ? 1.15 : 1), 0.028 * (headSc > 1.2 ? 1.2 : 1), len * 0.78 - bot, 10, haftCol, MAT_WOOD);
    addLathe(0, -0.09, 0, [[0.028,0],[0.030,0.18]], 10, [0.18,0.11,0.08], MAT_WOOD);
    const hy = len * 0.72;
    addLathe(0, hy, 0, [[0.034*headSc,0],[0.058*headSc,0.07*headSc],[0.064*headSc,0.19*headSc],[0.036*headSc,0.28*headSc]], 10, headCol, MAT_METAL);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      addTaperBox(ca * 0.072 * headSc, hy + 0.04 * headSc, sa * 0.072 * headSc,
        Math.abs(ca)*0.065*headSc + 0.018, Math.abs(sa)*0.065*headSc + 0.018,
        Math.abs(ca)*0.025*headSc + 0.012, Math.abs(sa)*0.025*headSc + 0.012, 0.24 * headSc, accentCol, MAT_METAL);
    }
    addTaperBox(0, hy + 0.27 * headSc, 0, 0.055 * headSc, 0.055 * headSc, 0.008, 0.008, 0.18 * headSc, accentCol, MAT_METAL);
    if (runeCol) addLathe(0, hy + 0.11 * headSc, 0, [[0.062*headSc,0],[0.067*headSc,0.035*headSc],[0.062*headSc,0.065*headSc]], 10, runeCol, MAT_EMISSIVE);
  }

  // Ornate Carved Arcane Staff with 4-Prong Gothic Crown, Halo Ring & Faceted Crystal Core
  function addStaff(len, shaftCol, trimCol, orbCol) {
    addCylinder(0, -0.62, 0, 0.020, 0.027, len + 0.48, 10, shaftCol, MAT_WOOD);
    addLathe(0, -0.65, 0, [[0,0],[0.034,0.03],[0.022,0.065]], 10, trimCol, MAT_METAL);
    addLathe(0, -0.09, 0, [[0.028,0],[0.032,0.18]], 10, [0.22,0.16,0.10], MAT_WOOD);
    const top = len - 0.14;
    // Carved metallic ferrule rings along upper shaft
    addLathe(0, top - 0.24, 0, [[0.029,0],[0.037,0.022],[0.029,0.044]], 10, trimCol, MAT_METAL);
    addLathe(0, top - 0.13, 0, [[0.030,0],[0.042,0.028],[0.032,0.056]], 10, trimCol, MAT_METAL);
    addLathe(0, top - 0.06, 0, [[0.032,0],[0.066,0.055],[0.050,0.11]], 12, trimCol, MAT_METAL);
    // Sculpted 4-prong Gothic crown cradling the levitating faceted crystal
    for (const s of [-1, 1]) {
      addTubeSeg(s * 0.032, top + 0.03, 0, s * 0.088, top + 0.12, 0, 0.016, 0.013, 6, trimCol, MAT_METAL);
      addTubeSeg(s * 0.088, top + 0.12, 0, s * 0.096, top + 0.24, 0, 0.013, 0.010, 6, trimCol, MAT_METAL);
      addTubeSeg(s * 0.096, top + 0.24, 0, s * 0.042, top + 0.34, 0, 0.010, 0.005, 6, trimCol, MAT_METAL);
      addTubeSeg(0, top + 0.03, s * 0.030, 0, top + 0.14, s * 0.072, 0.013, 0.009, 6, trimCol, MAT_METAL);
      addTubeSeg(0, top + 0.14, s * 0.072, 0, top + 0.23, s * 0.046, 0.009, 0.005, 6, trimCol, MAT_METAL);
    }
    // Crown halo ring & faceted double-pyramid arcane crystal
    const haloN = 10;
    for (let i = 0; i < haloN; i++) {
      const a0 = (i / haloN) * TAU, a1 = ((i + 1) / haloN) * TAU;
      addTubeSeg(Math.cos(a0) * 0.112, top + 0.19 + Math.sin(a0) * 0.112, 0,
        Math.cos(a1) * 0.112, top + 0.19 + Math.sin(a1) * 0.112, 0, 0.006, 0.006, 5, trimCol, MAT_METAL);
    }
    addLathe(0, top + 0.08, 0, [
      [0, 0], [0.056, 0.07], [0.068, 0.12], [0.048, 0.19], [0, 0.25]
    ], 6, orbCol, MAT_EMISSIVE);
  }

  // Sculpted Recurve Bow held vertically at grip y=0 with smooth oriented limbs & horn nock tips
  function addBow(span, woodCol, trimCol, glowCol, noString) {
    const hs = span * 0.5;
    addCylinder(0, -0.10, 0.04, 0.024, 0.026, 0.20, 10, [0.18,0.11,0.07], MAT_WOOD);
    addLathe(0, -0.10, 0.04, [[0.027,0],[0.032,0.042]], 10, trimCol, MAT_METAL);
    addLathe(0,  0.06, 0.04, [[0.027,0],[0.032,0.042]], 10, trimCol, MAT_METAL);
    const steps = 8;
    for (const dir of [-1, 1]) {
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const y0 = dir * (0.09 + t0 * (hs - 0.09)), y1 = dir * (0.09 + t1 * (hs - 0.09));
        const z0 = 0.04 - Math.pow(t0, 1.50) * 0.32 + (t0 > 0.78 ? (t0 - 0.78) * 0.26 : 0);
        const z1 = 0.04 - Math.pow(t1, 1.50) * 0.32 + (t1 > 0.78 ? (t1 - 0.78) * 0.26 : 0);
        const r0 = lerp(0.024, 0.011, t0), r1 = lerp(0.024, 0.011, t1);
        const isTip = i === steps - 1;
        addTubeSeg(0, y0, z0, 0, y1, z1, r0, r1, 6, isTip ? trimCol : woodCol, isTip ? MAT_METAL : MAT_WOOD);
        if (glowCol && (i === 1 || i === 4 || i === 6)) {
          addTubeSeg(0, y0, z0 + 0.012, 0, y1, z1 + 0.012, r0 * 0.45, r1 * 0.45, 4, glowCol, MAT_EMISSIVE);
        }
      }
    }
    if (!noString) {
      const tipZ = 0.04 - 0.32 + 0.22 * 0.26;
      addCylinder(0, -hs + 0.01, tipZ, 0.006, 0.006, span - 0.02, 5, [0.90,0.86,0.74], MAT_FABRIC);
    }
  }

  // Taut 3D Bowstring (idle straight or V-shaped drawn to nockY, nockZ) matching exact addBow limb tips
  function addBowString(span, nockZ, col, nockY) {
    const hs = span * 0.5;
    const tipZ = 0.04 - 0.32 + 0.22 * 0.26;
    const ny = nockY !== undefined ? nockY : 0.06;
    const sc = col || [0.94, 0.88, 0.76];
    if (Math.abs(nockZ - tipZ) < 0.01) {
      addTubeSeg(0, -hs, tipZ, 0, hs, tipZ, 0.006, 0.006, 5, sc, MAT_FABRIC);
    } else {
      addTubeSeg(0,  hs, tipZ, 0, ny, nockZ, 0.0070, 0.0078, 5, sc, MAT_FABRIC);
      addTubeSeg(0, -hs, tipZ, 0, ny, nockZ, 0.0070, 0.0078, 5, sc, MAT_FABRIC);
      // Serving wrap knot at draw-hand nock point
      addSphere(0, ny, nockZ, 0.014, 0.015, 0.014, 6, 4, [0.22, 0.14, 0.09], MAT_WOOD);
    }
  }

  // Crisp Flight Arrow aligned along +Z (nock at -len*0.5, sculpted broadhead at +len*0.5)
  function addArrow(len, shaftCol, headCol, fletchCol, glowCol) {
    const hl = len * 0.5;
    addTubeSeg(0, 0, -hl, 0, 0, hl - 0.04, 0.0092, 0.0092, 6, shaftCol, MAT_WOOD);
    // Nock binding collar seated directly on bowstring
    addTubeSeg(0, 0, -hl - 0.012, 0, 0, -hl + 0.032, 0.0115, 0.010, 6, [0.18, 0.11, 0.07], MAT_WOOD);
    // Sculpted faceted barbed broadhead + glowing core tip
    const hc = glowCol || headCol;
    const hm = glowCol ? MAT_EMISSIVE : MAT_METAL;
    addTubeSeg(0, 0, hl - 0.06, 0, 0, hl - 0.01, 0.011, 0.014, 6, headCol, MAT_METAL);
    addTri(0, 0, hl + 0.105,  0.028, 0, hl - 0.025, 0,  0.009, hl - 0.005, hc[0], hc[1], hc[2], hm);
    addTri(0, 0, hl + 0.105, 0,  0.009, hl - 0.005, -0.028, 0, hl - 0.025, hc[0], hc[1], hc[2], hm);
    addTri(0, 0, hl + 0.105, -0.028, 0, hl - 0.025, 0, -0.009, hl - 0.005, hc[0], hc[1], hc[2], hm);
    addTri(0, 0, hl + 0.105, 0, -0.009, hl - 0.005,  0.028, 0, hl - 0.025, hc[0], hc[1], hc[2], hm);
    addTri(0, 0, hl + 0.105, 0,  0.024, hl - 0.025,  0.008, 0, hl - 0.005, hc[0], hc[1], hc[2], hm);
    addTri(0, 0, hl + 0.105,  0.008, 0, hl - 0.005, 0, -0.024, hl - 0.025, hc[0], hc[1], hc[2], hm);
    addTri(0, 0, hl + 0.105, 0, -0.024, hl - 0.025, -0.008, 0, hl - 0.005, hc[0], hc[1], hc[2], hm);
    addTri(0, 0, hl + 0.105, -0.008, 0, hl - 0.005, 0,  0.024, hl - 0.025, hc[0], hc[1], hc[2], hm);
    // Bold crisp 3-vane feather fletching anchored right at the nock
    const fz0 = -hl + 0.015, fz1 = -hl + 0.165;
    const fc = fletchCol;
    for (let v = 0; v < 3; v++) {
      const a = (v / 3) * TAU + PI * 0.5;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rIn = 0.008, rOut = 0.038;
      addQuad(ca * rIn, sa * rIn, fz0, ca * rOut, sa * rOut, fz0 + 0.018, ca * rOut * 0.85, sa * rOut * 0.85, fz1 - 0.025, ca * rIn, sa * rIn, fz1, fc[0], fc[1], fc[2], MAT_FABRIC);
      addQuad(ca * rIn, sa * rIn, fz1, ca * rOut * 0.85, sa * rOut * 0.85, fz1 - 0.025, ca * rOut, sa * rOut, fz0 + 0.018, ca * rIn, sa * rIn, fz0, fc[0] * 0.88, fc[1] * 0.88, fc[2] * 0.88, MAT_FABRIC);
    }
  }

  // Continuous Overlapping 3D Helical Climbing Vine Snare with Pointed Thorns & Tightly-Anchored Leaf Blades
  function addVineCoil(rad, h) {
    const barkV = [0.09, 0.25, 0.09], vineV = [0.15, 0.44, 0.14], thornV = [0.20, 0.24, 0.10];
    const leafA = [0.18, 0.58, 0.17], leafB = [0.28, 0.74, 0.22];
    const strands = 4;
    const segs = 26;
    const sides = 5;
    for (let s = 0; s < strands; s++) {
      const dir = s === 3 ? -1 : 1;
      const aOff = (s / 3) * TAU + (s === 3 ? 0.6 : 0);
      const turns = s === 3 ? 1.15 : 1.55;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const a = aOff + dir * f * TAU * turns;
        const vr = rad * (0.96 - f * 0.15) + Math.sin(f * 11.0 + s * 2.1) * 0.018;
        const vy = 0.04 + f * (h + 0.02) + Math.cos(f * 9.0 + s * 1.7) * 0.015;
        pts.push([Math.cos(a) * vr, vy, Math.sin(a) * vr, a]);
      }
      const baseIdx = verts.length / 10;
      const col = s % 2 === 0 ? vineV : barkV;
      const frames = [];
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(segs, i + 1)];
        let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
        const tl = Math.hypot(tx, ty, tz) || 1;
        tx /= tl; ty /= tl; tz /= tl;
        const rx = Math.cos(p[3]), rz = Math.sin(p[3]);
        const dt = rx * tx + rz * tz;
        let ux = rx - dt * tx, uy = -dt * ty, uz = rz - dt * tz;
        const ul = Math.hypot(ux, uy, uz) || 1;
        ux /= ul; uy /= ul; uz /= ul;
        const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
        const rTube = lerp(s === 3 ? 0.026 : 0.038, 0.013, f);
        const shade = 0.85 + 0.25 * Math.sin(f * 18 + s);
        frames.push([tx, ty, tz, ux, uy, uz, vx, vy, vz, rTube]);
        for (let k = 0; k <= sides; k++) {
          const ka = (k / sides) * TAU;
          const ca = Math.cos(ka), sa = Math.sin(ka);
          const nx = ca * ux + sa * vx, ny = ca * uy + sa * vy, nz = ca * uz + sa * vz;
          pushVert(p[0] + nx * rTube, p[1] + ny * rTube, p[2] + nz * rTube, nx, ny, nz,
            col[0] * shade, col[1] * shade, col[2] * shade, MAT_WOOD);
        }
      }
      const stride = sides + 1;
      for (let i = 0; i < segs; i++) {
        for (let k = 0; k < sides; k++) {
          const a = baseIdx + i * stride + k;
          inds.push(a, a + 1, a + stride + 1, a, a + stride + 1, a + stride);
        }
      }
      // Second pass: attach pointed 3D thorns & tightly-anchored upward-curving leaves (starting above y=0.25m so ZERO float on carpet!)
      for (let i = 4; i < segs - 1; i++) {
        const p = pts[i], fr = frames[i];
        const tx = fr[0], ty = fr[1], tz = fr[2], ux = fr[3], uy = fr[4], uz = fr[5], vx = fr[6], vy = fr[7], vz = fr[8], rTube = fr[9];
        if (i % 3 === 1) {
          const bx = p[0] + ux * rTube * 0.65, by = p[1] + uy * rTube * 0.65, bz = p[2] + uz * rTube * 0.65;
          const tipX = bx + ux * 0.062 + tx * 0.028, tipY = by + uy * 0.062 + ty * 0.028, tipZ = bz + uz * 0.062 + tz * 0.028;
          addTri(bx + tx * 0.016, by + ty * 0.016, bz + tz * 0.016, bx - tx * 0.016 + vx * 0.014, by - ty * 0.016 + vy * 0.014, bz - tz * 0.016 + vz * 0.014, tipX, tipY, tipZ, thornV[0], thornV[1], thornV[2], MAT_WOOD);
          addTri(bx - tx * 0.016 - vx * 0.014, by - ty * 0.016 - vy * 0.014, bz - tz * 0.016 - vz * 0.014, bx + tx * 0.016, by + ty * 0.016, bz + tz * 0.016, tipX, tipY, tipZ, thornV[0] * 0.8, thornV[1] * 0.8, thornV[2] * 0.8, MAT_WOOD);
        }
        if (i % 4 === 2) {
          const sideSign = (i + s) % 2 === 0 ? 1 : -1;
          const lx = ux * 0.72 + tx * 0.34 + vx * sideSign * 0.28, ly = uy * 0.72 + ty * 0.34 + vy * sideSign * 0.28 + 0.20, lz = uz * 0.72 + tz * 0.34 + vz * sideSign * 0.28;
          const bx = p[0] + ux * rTube * 0.45, by = p[1] + uy * rTube * 0.45, bz = p[2] + uz * rTube * 0.45;
          const mx = bx + lx * 0.060, my = by + ly * 0.060, mz = bz + lz * 0.060;
          const tipX = bx + lx * 0.118, tipY = by + ly * 0.112, tipZ = bz + lz * 0.118;
          const w1x = tx * 0.034 + vx * 0.012, w1y = ty * 0.034 + vy * 0.012, w1z = tz * 0.034 + vz * 0.012;
          const lc = (i % 8 === 2) ? leafB : leafA;
          addQuad(bx, by, bz, mx + w1x, my + w1y, mz + w1z, tipX, tipY, tipZ, mx, my + 0.010, mz, lc[0], lc[1], lc[2], MAT_FABRIC);
          addQuad(bx, by, bz, mx, my + 0.010, mz, tipX, tipY, tipZ, mx - w1x, my - w1y, mz - w1z, lc[0] * 0.82, lc[1] * 0.82, lc[2] * 0.82, MAT_FABRIC);
        }
      }
    }
    // Tight coiled root anchor grounding the vines cleanly into the stone floor
    const rootN = 12;
    for (let i = 0; i < rootN; i++) {
      const a0 = (i / rootN) * TAU, a1 = ((i + 1) / rootN) * TAU;
      const r0 = rad * (0.94 + (i % 2) * 0.04), r1 = rad * (0.94 + ((i + 1) % 2) * 0.04);
      addTubeSeg(Math.cos(a0) * r0, 0.032, Math.sin(a0) * r0, Math.cos(a1) * r1, 0.045, Math.sin(a1) * r1, 0.032, 0.026, 5, barkV, MAT_WOOD);
    }
  }

  // Organic Asymmetric Multi-Faceted 6-Sided Tapered Crystal Ice Spires (zero flat slabs, zero floor glare)
  function addIcePrison(rad, h) {
    const iceDeep = [0.20, 0.56, 0.82], iceMid = [0.38, 0.78, 0.96], iceHigh = [0.64, 0.92, 1.0];
    function addSpire(bx, by, bz, dx, dy, dz, rBase, len, seedAng) {
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;
      const upx = Math.abs(dy) < 0.92 ? 0 : 1, upy = Math.abs(dy) < 0.92 ? 1 : 0, upz = 0;
      let ux = upy * dz - upz * dy, uy = upz * dx - upx * dz, uz = upx * dy - upy * dx;
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul; uy /= ul; uz /= ul;
      const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
      const bRing = [], mRing = [];
      const midH = len * 0.68;
      for (let k = 0; k < 6; k++) {
        const a = seedAng + (k / 6) * TAU;
        const asym = 0.84 + 0.30 * ((k * 37 + Math.round(seedAng * 10)) % 5) / 4;
        const ca = Math.cos(a) * asym, sa = Math.sin(a) * asym;
        const ox = ca * ux + sa * vx, oy = ca * uy + sa * vy, oz = ca * uz + sa * vz;
        bRing.push([bx + ox * rBase, by + oy * rBase, bz + oz * rBase]);
        mRing.push([bx + dx * midH + ox * rBase * 0.74, by + dy * midH + oy * rBase * 0.74, bz + dz * midH + oz * rBase * 0.74]);
      }
      const tipX = bx + dx * len, tipY = by + dy * len, tipZ = bz + dz * len;
      for (let k = 0; k < 6; k++) {
        const kn = (k + 1) % 6;
        const col = k % 3 === 0 ? iceDeep : (k % 3 === 1 ? iceMid : iceHigh);
        const p0 = bRing[k], p1 = bRing[kn], q1 = mRing[kn], q0 = mRing[k];
        addQuad(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], q1[0], q1[1], q1[2], q0[0], q0[1], q0[2], col[0], col[1], col[2], MAT_METAL);
        const tCol = k % 2 === 0 ? iceHigh : iceMid;
        addTri(q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], tipX, tipY, tipZ, tCol[0], tCol[1], tCol[2], MAT_METAL);
      }
    }
    // 6 tall primary crystal spires tilting outward at organic varied angles & heights
    const primCfg = [
      [0.12, 0.78, 1.08, 0.26,  0.10, 0.088],
      [1.18, 0.84, 0.88, 0.34, -0.08, 0.082],
      [2.16, 0.74, 1.14, 0.22,  0.12, 0.092],
      [3.28, 0.82, 0.94, 0.32, -0.10, 0.084],
      [4.30, 0.76, 1.04, 0.28,  0.08, 0.086],
      [5.34, 0.86, 0.80, 0.38, -0.12, 0.078]
    ];
    for (let i = 0; i < primCfg.length; i++) {
      const c = primCfg[i];
      const ca = Math.cos(c[0]), sa = Math.sin(c[0]);
      const rr = rad * c[1];
      addSpire(ca * rr, 0.01, sa * rr, ca * c[3] - sa * c[4], 1.0, sa * c[3] + ca * c[4], c[5], h * c[2], c[0]);
    }
    // 6 jagged shorter secondary crystal shards bursting outward around base
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.62 + (i % 2) * 0.14;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rr = rad * (0.86 + (i % 3) * 0.07);
      const tilt = 0.56 + (i % 3) * 0.14;
      addSpire(ca * rr, 0.01, sa * rr, ca * tilt, 0.82, sa * tilt, 0.056 + (i % 2) * 0.012, h * (0.34 + (i % 3) * 0.11), a + 0.4);
    }
    // Subtle dark-frost perimeter ring grounding spires cleanly (MAT_STONE prevents white floor glare)
    const fSegs = 12;
    for (let i = 0; i < fSegs; i++) {
      const a0 = (i / fSegs) * TAU, a1 = ((i + 1) / fSegs) * TAU;
      const r0 = rad * (0.98 + (i % 2) * 0.08), r1 = rad * (0.98 + ((i + 1) % 2) * 0.08);
      addTubeSeg(Math.cos(a0) * r0, 0.016, Math.sin(a0) * r0, Math.cos(a1) * r1, 0.018, Math.sin(a1) * r1, 0.026, 0.024, 5, [0.10, 0.24, 0.36], MAT_STONE);
    }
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
    addOpenLathe, addSphere, addTubeSeg, addGothicArch, addChain, addSword, addHeaterShield,
    addMace, addStaff, addBow, addBowString, addArrow, addVineCoil, addIcePrison, build
  };
}

function disposeMesh(gl, mesh) {
  if (!mesh) return;
  gl.deleteVertexArray(mesh.vao);
  gl.deleteBuffer(mesh.vbo);
  gl.deleteBuffer(mesh.ebo);
}
