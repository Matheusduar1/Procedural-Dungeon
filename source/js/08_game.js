// 08_game.js - Main Souls-like Procedural Dungeon Simulation, Combat, Lock-On, FX & UI
'use strict';

(function () {
  const canvas = document.getElementById('gl');
  const renderer = createRenderer(canvas);
  const gl = renderer.gl;
  const audio = createAudioEngine();
  const input = createInputManager(canvas);

  const $ = (id) => document.getElementById(id);
  const ui = {
    hud: $('hud'),
    hpFill: $('hp-fill'), hpTrail: $('hp-trail'),
    spFill: $('sp-fill'), spTrail: $('sp-trail'),
    flaskCount: $('flask-count'),
    weaponBadge: $('weapon-badge'),
    roomBadge: $('room-badge'),
    biomeBadge: $('biome-badge'),
    killsBadge: $('kills-badge'),
    doorStatus: $('door-status'),
    enemyHud: $('enemy-hud'),
    enemyName: $('enemy-name'),
    enemyHp: $('enemy-hp'),
    enemyTrail: $('enemy-trail'),
    enemyPosture: $('enemy-posture'),
    doorBanner: $('door-banner'),
    callout: $('callout'),
    reticle: $('reticle'),
    gpToast: $('gp-toast'),
    hints: $('hints'),
    perf: $('perf'),
    menuTitle: $('menu-title'),
    menuPause: $('menu-pause'),
    menuControls: $('menu-controls'),
    menuOptions: $('menu-options'),
    menuCards: $('menu-cards'),
    cardBtns: [$('card-0'), $('card-1'), $('card-2')],
    clsBtns: { warrior: $('cls-warrior'), mage: $('cls-mage'), archer: $('cls-archer') },
    classDesc: $('class-desc'),
    menuDead: $('menu-dead'),
    deadStats: $('dead-stats'),
    seedLabel: $('seed-label'),
    gpStatus: $('gp-status'),
    optVol: $('opt-vol'),
    optSens: $('opt-sens'),
    optQual: $('opt-qual'),
    optPerf: $('opt-perf')
  };

  // Preallocated Particle Pool (512 slots, Struct-of-Arrays -> ZERO GC!)
  const MAX_P = 512;
  const pActive = new Uint8Array(MAX_P);
  const px = new Float32Array(MAX_P), py = new Float32Array(MAX_P), pz = new Float32Array(MAX_P);
  const pvx = new Float32Array(MAX_P), pvy = new Float32Array(MAX_P), pvz = new Float32Array(MAX_P);
  const pr = new Float32Array(MAX_P), pg = new Float32Array(MAX_P), pb = new Float32Array(MAX_P);
  const pLife = new Float32Array(MAX_P), pMaxLife = new Float32Array(MAX_P), pSize = new Float32Array(MAX_P);
  const pAlpha = new Float32Array(MAX_P), pGrav = new Float32Array(MAX_P);
  let pCursor = 0;

  function spawnParticle(x, y, z, vx, vy, vz, r, g, b, life, size, grav, alpha) {
    const i = pCursor;
    pCursor = (pCursor + 1) % MAX_P;
    pActive[i] = 1;
    px[i] = x; py[i] = y; pz[i] = z;
    pvx[i] = vx; pvy[i] = vy; pvz[i] = vz;
    pr[i] = r; pg[i] = g; pb[i] = b;
    pLife[i] = life; pMaxLife[i] = life;
    pSize[i] = size; pGrav[i] = grav || 0;
    pAlpha[i] = alpha === undefined ? 0.92 : alpha;
  }

  // Soft grey dust hugging the floor
  function puff(x, z, n, w, s) {
    for (let i = 0; i < n; i++) spawnParticle(x + fxRng.range(-w, w), 0.08, z + fxRng.range(-w, w), fxRng.range(-s, s), fxRng.range(0.2, 0.7), fxRng.range(-s, s), 0.030, 0.026, 0.022, fxRng.range(0.5, 0.9), fxRng.range(0.30, 0.52), -0.4, 0.30);
  }

  // The blow lands when the steel really reaches the body, not only at the scripted instant
  function touches(a, b) {
    const B = a.wepBaseWorld, T = a.wepTipWorld, h = b.sy || 1, r = 0.30 * h;
    for (let k = 0.4; k < 1.01; k += 0.15) if (Math.hypot(lerp(B[0], T[0], k) - b.x, lerp(B[2], T[2], k) - b.z) < r && lerp(B[1], T[1], k) < 1.85 * h) return true;
    return false;
  }

  function spawnBurst(x, y, z, count, speed, r, g, b, size, grav) {
    for (let i = 0; i < count; i++) {
      const a = fxRng.next() * TAU;
      const el = fxRng.range(-0.25, 1.05);
      const sp = speed * fxRng.range(0.35, 1.30);
      spawnParticle(
        x, y, z,
        Math.cos(a) * Math.cos(el) * sp,
        Math.sin(el) * sp + 0.85,
        Math.sin(a) * Math.cos(el) * sp,
        r, g, b, fxRng.range(0.18, 0.52), size * fxRng.range(0.65, 1.3), grav, 0.95
      );
    }
  }

  // True World-Space Blade-Anchored Slash Ribbon Ring Buffer (zero allocation, 100% locked to live sword!)
  const MAX_TRAIL = 72;
  const tBx = new Float32Array(MAX_TRAIL), tBy = new Float32Array(MAX_TRAIL), tBz = new Float32Array(MAX_TRAIL);
  const tTx = new Float32Array(MAX_TRAIL), tTy = new Float32Array(MAX_TRAIL), tTz = new Float32Array(MAX_TRAIL);
  let trailCount = 0, trailAlpha = 0, trailHeavy = false;
  const eTBx = new Float32Array(MAX_TRAIL), eTBy = new Float32Array(MAX_TRAIL), eTBz = new Float32Array(MAX_TRAIL);
  const eTTx = new Float32Array(MAX_TRAIL), eTTy = new Float32Array(MAX_TRAIL), eTTz = new Float32Array(MAX_TRAIL);
  let eTrailCount = 0, eTrailAlpha = 0, eTrailHeavy = false;
  let ringX = 0, ringZ = 0, ringRad = 0, ringMaxRad = 3.5, ringLife = 0, ringMaxLife = 0.55;
  const ringCol = new Float32Array([1.0, 0.45, 0.14]);

  function pushTrailSampleTo(arrBx, arrBy, arrBz, arrTx, arrTy, arrTz, count, bx, by, bz, tx, ty, tz) {
    if (count < MAX_TRAIL) {
      arrBx[count] = bx; arrBy[count] = by; arrBz[count] = bz;
      arrTx[count] = tx; arrTy[count] = ty; arrTz[count] = tz;
      return count + 1;
    }
    for (let i = 0; i < MAX_TRAIL - 1; i++) {
      arrBx[i] = arrBx[i + 1]; arrBy[i] = arrBy[i + 1]; arrBz[i] = arrBz[i + 1];
      arrTx[i] = arrTx[i + 1]; arrTy[i] = arrTy[i + 1]; arrTz[i] = arrTz[i + 1];
    }
    const k = MAX_TRAIL - 1;
    arrBx[k] = bx; arrBy[k] = by; arrBz[k] = bz;
    arrTx[k] = tx; arrTy[k] = ty; arrTz[k] = tz;
    return count;
  }

  function spawnShockRing(x, z, maxRad, col) {
    ringX = x; ringZ = z; ringRad = 0.35; ringMaxRad = maxRad; ringLife = 0.55; ringMaxLife = 0.55;
    ringCol[0] = col[0]; ringCol[1] = col[1]; ringCol[2] = col[2];
  }

  const fxRng = createRng(99173);
  const projOut = new Float32Array(3);
  const camArr = new Float32Array(3);
  const matStatic = m4Create();
  const SUN_K = 8.0, EXPO = 3.6;
  const matDoor = m4Create();
  const matSeal = m4Create();
  const envObj = {
    camX: 0, camY: 3, camZ: 8, lookX: 0, lookY: 1.4, lookZ: 0,
    fov: 48 * DEG2RAD, time: 0,
    sunDir: new Float32Array([0.22, 0.94, 0.24]),
    sunCol: new Float32Array(3),
    skyCol: new Float32Array(3),
    groundCol: new Float32Array(3),
    fogCol: new Float32Array(3),
    fogDens: 0.036, room: new Float32Array(3), stone: new Float32Array(3), focus: new Float32Array(4), key: -1, wetness: 0.3, doorOpen: 0,
    numLights: 0, numShadow: 0, exposure: 1.24, haze: 1, damagePulse: 0, fade: 0
  };

  const heroMeshes = createHeroMeshes(gl);
  const RELICS = [
    { kind:'relic', id:'hp',    tag:'RELÍQUIA', title:'Coração de Ferro', col:[1,0.22,0.14], desc:'+25 de vida máxima e cura 45 na hora', apply() { player.maxHp += 25; player.hp = Math.min(player.maxHp, player.hp + 45); } },
    { kind:'relic', id:'atk',   tag:'RELÍQUIA', title:'Fúria Rúnica', col:[1,0.42,0.12], desc:'+18% de dano em todos os ataques', apply() { player.dmgMul += 0.18; } },
    { kind:'relic', id:'spd',   tag:'RELÍQUIA', title:'Vento Veloz', col:[0.45,0.85,1], desc:'+15% de velocidade de ataque',     apply() { player.atkSpdMul += 0.15; } },
    { kind:'relic', id:'sp',    tag:'RELÍQUIA', title:'Fôlego Eterno', col:[1,0.66,0.2], desc:'+25 de estamina máxima e +1 frasco de cura',  apply() { player.maxSp += 25; player.sp = player.maxSp; player.maxFlasks = Math.min(5, player.maxFlasks + 1); player.flasks = Math.min(player.maxFlasks, player.flasks + 1); } },
    { kind:'relic', id:'post',  tag:'RELÍQUIA', title:'Impacto Bruto', col:[0.85,0.72,0.5], desc:'+35% de dano de quebra de postura', apply() { player.postMul += 0.35; } }
  ];

  // Preallocated Projectile Pool (Magic Orbs & Arrows)
  const MAX_PROJ = 24;
  const pjActive = new Uint8Array(MAX_PROJ);
  const pjX = new Float32Array(MAX_PROJ), pjY = new Float32Array(MAX_PROJ), pjZ = new Float32Array(MAX_PROJ);
  const pjVx = new Float32Array(MAX_PROJ), pjVy = new Float32Array(MAX_PROJ), pjVz = new Float32Array(MAX_PROJ);
  const pjLife = new Float32Array(MAX_PROJ), pjDmg = new Float32Array(MAX_PROJ), pjPost = new Float32Array(MAX_PROJ);
  const pjHeavy = new Uint8Array(MAX_PROJ);
  const pjWep = new Array(MAX_PROJ);
  const matProjW = m4Create();

  let screen = 'title';
  let prevMenuScreen = 'title';
  let runSeed = 42137;
  let roomIndex = 0;
  let kills = 0;
  let parries = 0;
  let room = null;
  let enemy = null;
  let lockedOn = false;
  let time = 0, lastAnimTime = 0;
  let hitstop = 0;
  let shakeMag = 0;
  let damagePulse = 0;
  let combatLight = 0;
  const combatLightPos = new Float32Array(3);
  const combatLightCol = new Float32Array([1.0, 0.82, 0.4]);
  let transition = 0, fadeVal = 0;
  let calloutTimer = 0;
  let doorBannerTimer = 0;
  let pendingCardDraft = 0;
  let activeCards = [];

  function showCallout(text, colHex) {
    ui.callout.textContent = text;
    ui.callout.style.color = colHex || '#f2d394';
    ui.callout.classList.add('show');
    calloutTimer = 1.65;
  }

  const player = {
    x: 0, z: 6, vx: 0, vz: 0, yaw: PI,
    radius: 0.56,
    classId: 'warrior',
    weaponId: 'sword_1h',
    weapon: WEAPONS.sword_1h,
    bodyMeshes: heroMeshes.bodies.warrior,
    wepMesh: heroMeshes.weapons.sword_1h,
    dmgMul: 1.0, atkSpdMul: 1.0, postMul: 1.0,
    hp: 100, maxHp: 100, displayHp: 100,
    sp: 100, maxSp: 100, displaySp: 100,
    spRegenDelay: 0,
    flasks: 3, maxFlasks: 3,
    state: 'idle', stateTimer: 0,
    atkDur: 0.44, rollDur: 0.46,
    comboStep: 0, comboWindow: 0, comboQueued: false,
    atkHeavy: false, atkHitDone: false, projFired: false,
    blocking: false, forceBlockTimer: 0, blockStartTime: -10,
    iframes: 0, rollDx: 0, rollDz: -1,
    hitFlash: 0,
    snapPose: true, kick: 0,
    wepTipWorld: new Float32Array(3),
    wepBaseWorld: new Float32Array(3)
  };

  function equipWeapon(wepId) {
    const w = WEAPONS[wepId] || WEAPONS.sword_1h;
    player.weaponId = w.id;
    player.weapon = w;
    player.wepMesh = heroMeshes.weapons[w.id];
    player.atkDur = w.dur / player.atkSpdMul;
    player.snapPose = true;
    if (ui.weaponBadge) {
      ui.weaponBadge.textContent = `${CLASSES[player.classId].name} · ${w.name}`;
    }
  }

  function applyPlayerClass(clsId, resetStats) {
    const c = CLASSES[clsId] || CLASSES.warrior;
    player.classId = c.id;
    player.bodyMeshes = heroMeshes.bodies[c.id];
    if (resetStats !== false) {
      player.dmgMul = 1.0; player.atkSpdMul = 1.0; player.postMul = 1.0;
      player.maxHp = c.hp; player.hp = c.hp; player.displayHp = c.hp;
      player.maxSp = c.sp; player.sp = c.sp; player.displaySp = c.sp;
      player.maxFlasks = 3; player.flasks = 3; player.relics = {};
    }
    equipWeapon(c.starter);
    for (const k in ui.clsBtns) if (ui.clsBtns[k]) ui.clsBtns[k].classList.toggle('sel', k === c.id);
    if (ui.classDesc) ui.classDesc.textContent = c.desc;
  }

  function rollRoomCards() {
    const pool = [], rPool = RELICS.slice();
    for (const id in WEAPONS) {
      const w = WEAPONS[id];
      if (w.cls === player.classId && w.id !== player.weaponId) pool.push({ kind:'wep', wep: w, tag: w.kind === 'magic' ? 'MAGIA' : (w.kind === 'bow' ? 'ARCO' : 'ARMA'), title: w.name, desc: w.desc, col: w.col || [1, 0.60, 0.28] });
    }
    const pick = (arr) => arr.splice(Math.floor(fxRng.next() * arr.length), 1)[0];
    // Rooms alternate between two weapons + one relic and one weapon + two relics, so the build keeps growing
    const out = [pick(pool)];
    out.push(pick(roomIndex & 1 ? rPool : pool), pick(rPool));
    return out;
  }

  // What the hero would really have in hand: the same multipliers the combat code uses
  const cardStats = (w) => [
    ['Dano', Math.round(w.dmg * player.dmgMul), 80], ['Golpes/s', Math.round(10 * player.atkSpdMul / w.dur) / 10, 5],
    ['Postura', Math.round(w.post * player.postMul), 80], w.range ? ['Alcance', w.range, 3.6, ' m'] : ['Projétil', w.projSpd, 36, ' m/s'],
    ['Estamina', w.spCost, 30], ['Vida máx.', player.maxHp, 260], ['Vida', Math.round(player.hp), 260], ['Fôlego', player.maxSp, 260], ['Frascos', player.maxFlasks, 5]
  ];

  let cardT = 0, cardPick = -1, artN = 3;
  function openCardDraft() {
    activeCards = rollRoomCards();
    pendingCardDraft = 0;
    const now = cardStats(player.weapon), num = (v) => String(v).replace('.', ',');
    activeCards.forEach((c, i) => {
      const w = c.wep, chips = [];
      let st;
      if (w) {
        st = cardStats(w).slice(0, 5);
        if (w.canBlock) chips.push('Escudo'); else if (player.weapon.canBlock) chips.push('!Sem escudo');
        if (w.canParry) chips.push('Parry');
        if (w.grip === '2h') chips.push('Duas mãos');
        if (w.shockwave) chips.push('Onda sísmica');
        if (w.elem !== 'phys') chips.push({ fire: 'Fogo', ice: 'Congela', water: 'Lentidão', magic: 'Lentidão', lightning: 'Atordoa', vine: 'Prende' }[w.elem]);
      } else {
        // Try the relic on, read the numbers, put everything back
        const keep = Object.assign({}, player);
        c.apply(); st = cardStats(player.weapon).filter((q, k) => q[1] !== now[k][1]);
        Object.assign(player, keep);
        chips.push(c.id === 'hp' || c.id === 'sp' ? 'Permanente' : 'Vale para toda arma');
        if (player.relics[c.id]) chips.push(`Já tem ${player.relics[c.id]}`);
      }
      const rows = st.map((q) => {
        const o = now.find((n) => n[0] === q[0]), d = o ? Math.round((q[1] - o[1]) * 100) / 100 : 0, up = q[0] === 'Estamina' ? d < 0 : d > 0;
        if (!w) return `<b class="c-big">${num(o[1])} <i>→</i> ${num(q[1])}</b><i>${q[0]}</i>`;
        return `<i>${q[0]}</i><u style="--v:${Math.min(1, q[1] / q[2])};--o:${o ? Math.min(1, o[1] / q[2]) : 0}"></u><b>${num(q[1])}${q[3] || ''}</b><em class="${d ? (up ? 'up' : 'dn') : ''}">${d ? (d > 0 ? '+' : '−') + num(Math.abs(d)) : '='}</em>`;
      }).join('');
      const btn = ui.cardBtns[i];
      btn.innerHTML = `<canvas width="560" height="560"></canvas><span class="c-tag">${c.tag}</span><span class="c-title">${c.title}</span><span class="c-desc">${c.desc}</span><span class="c-st${w ? '' : ' rel'}">${rows}</span><span class="c-chips">${chips.map((t) => t[0] === '!' ? `<s>${t.slice(1)}</s>` : `<span>${t}</span>`).join('')}</span><span class="c-key">${i + 1}</span>`;
      btn.style.setProperty('--c', `rgb(${c.col.map((v) => Math.round(90 + 165 * v)).join()})`);
      btn.className = 'r-card';
    });
    focusCard(0);
    cardT = time; cardPick = -1; artN = 0;
    ui.menuCards.classList.remove('done');
    openScreen('cards');
  }

  function focusCard(k) { for (let i = 0; i < 3; i++) ui.cardBtns[i].classList.toggle('focus', i === k); }

  // Input path: ignores the presses left over from the fight, then lets the chosen card leave the table
  function pickCard(i) {
    if (cardPick >= 0 || time - cardT < 0.6) return;
    cardPick = i; cardT = time; focusCard(i);
    ui.menuCards.classList.add('done');
    audio.cardSelect();
  }

  // Studio portrait of the reward, lit and shaded by the game's own renderer and copied into the card
  const artM = m4Create();
  function artPart(mesh, h, roll, yaw, x, y, z, str) {
    const k = h / (mesh.y1 - mesh.y0);
    m4Identity(artM); m4Translate(artM, artM, x, 1.5 + y, z); m4RotZ(artM, artM, roll); m4RotY(artM, artM, yaw);
    m4Scale(artM, artM, k, k, k); m4Translate(artM, artM, 0, -(mesh.y0 + mesh.y1) / 2, 0);
    renderer.submitMesh(mesh, artM, 0, 1, 1, 1);
    if (str) { m4Scale(artM, artM, 1, str, 1); renderer.submitMesh(heroMeshes.bowStrIdle, artM, 0, 1, 1, 1); }
  }
  function drawArt(i) {
    const c = activeCards[i], w = c.wep, e = envObj, H = PI / 2, lp = renderer.lightPosArr, lc = renderer.lightColArr, fov = e.fov;
    renderer.beginFrame(); renderer.cut();
    if (!w) artPart(heroMeshes.relics[c.id], 1.5, c.id === 'post' ? -0.5 : 0.06, c.id === 'post' ? 0.42 : 0.24, 0, 0, 0);
    else {
      const m = heroMeshes.weapons[w.id];
      if (w.grip === 'dual') { artPart(m, 1.95, 0.62, H + 0.3, 0, 0, 0.1); artPart(heroMeshes.dualOff, 1.95, -0.62, H - 0.3, 0, 0, -0.1); }
      else if (w.grip === 'staff') artPart(m, 3.3, -0.20, 0.5, -0.24, -1.05, 0);
      else if (w.grip === 'bow') artPart(m, 1.95, -0.42, H + 0.35, -0.1, 0, 0, w.span);
      else {
        if (w.canBlock) artPart(heroMeshes.shield, 1.35, 0.14, -0.35, -0.22, -0.08, -0.5);
        artPart(m, 2.15, -0.62, H + 0.35, 0.06, 0, 0);
      }
    }
    e.camX = e.lookX = e.lookZ = 0; e.camY = e.lookY = 1.5; e.camZ = 6; e.fov = 0.36;
    e.sunCol.fill(0); e.skyCol.fill(0.022); e.groundCol.fill(0.012);
    e.fogDens = e.haze = e.numShadow = e.damagePulse = e.fade = e.doorOpen = 0; e.key = -1; e.exposure = 3.4;
    renderer.actorsArr[3] = renderer.actorsArr[7] = 0;
    // Warm key, cold rim, and the element's own light from below
    [[-2.6, 3.5, 2.6, 1, 0.74, 0.50, 26], [2.4, 2.8, -1.4, 0.50, 0.66, 1, 30], [1.7, 0.1, 1.5, ...c.col, 9]].forEach((q, k) => {
      for (let j = 0; j < 3; j++) { lp[k * 4 + j] = q[j]; lc[k * 4 + j] = q[3 + j]; }
      lp[k * 4 + 3] = 14; lc[k * 4 + 3] = q[6];
    });
    e.numLights = 3;
    renderer.setCameraBasis(1, 0, 0, 0, 1, 0, 0, 1.5, 6);
    for (let k = 1; k < 7; k++) renderer.pushSprite(0, 1.5, -1.6, k * 0.42, c.col[0] * 0.009, c.col[1] * 0.009, c.col[2] * 0.009, 1);
    for (let k = 0; k < 5; k++) renderer.renderFrame(e);
    e.fov = fov; e.haze = 1; renderer.cut();
    const x = ui.cardBtns[i].firstChild.getContext('2d'), h = canvas.height;
    x.imageSmoothingQuality = 'high';
    x.drawImage(canvas, (canvas.width - h) / 2, 0, h, h, 0, 0, 560, 560);
  }

  function chooseCard(idx) {
    const c = activeCards[idx];
    if (!c) return;
    if (cardPick < 0) audio.cardSelect();
    if (c.kind === 'wep') {
      equipWeapon(c.wep.id);
      showCallout(`${c.title.toUpperCase()} EQUIPADO!`, '#ffd478');
    } else {
      c.apply();
      player.relics[c.id] = (player.relics[c.id] || 0) + 1;
      player.atkDur = player.weapon.dur / player.atkSpdMul;
      showCallout(`${c.title.toUpperCase()}!`, '#88f0b8');
    }
    openScreen('play');
  }

  function spawnPlayerProjectile(heavy) {
    const w = player.weapon;
    let dx = Math.sin(player.yaw), dy = 0, dz = Math.cos(player.yaw);
    if (lockedOn && enemy && enemy.state !== 'dead') {
      const ex = enemy.x - player.x, ez = enemy.z - player.z;
      const dist = Math.hypot(ex, ez) || 1;
      dx = ex / dist; dz = ez / dist;
      dy = (1.15 * enemy.sy - 1.32) / dist;
    } else if (enemy && enemy.state !== 'dead') {
      const ex = enemy.x - player.x, ez = enemy.z - player.z;
      const dist = Math.hypot(ex, ez) || 1;
      if (Math.abs(wrapAngle(Math.atan2(ex, ez) - player.yaw)) < 0.28) {
        dx = ex / dist; dz = ez / dist;
        dy = (1.15 * enemy.sy - 1.32) / dist;
      }
    }
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len; dy /= len; dz /= len;
    for (let i = 0; i < MAX_PROJ; i++) {
      if (pjActive[i]) continue;
      pjActive[i] = 1;
      const ox = player.x + dx * 0.65, oy = 1.32, oz = player.z + dz * 0.65;
      const spd = (w.projSpd || 22) * (heavy ? 1.15 : 1.0);
      pjX[i] = ox; pjY[i] = oy; pjZ[i] = oz;
      pjVx[i] = dx * spd; pjVy[i] = dy * spd; pjVz[i] = dz * spd;
      pjLife[i] = 1.5;
      pjDmg[i] = heavy ? w.heavyDmg : w.dmg;
      pjPost[i] = w.post * (heavy ? 1.5 : 1.0);
      pjHeavy[i] = heavy ? 1 : 0;
      pjWep[i] = w;
      const c = w.col || [1, 0.8, 0.4];
      spawnBurst(ox, oy, oz, 8, 2.2, c[0], c[1], c[2], 0.04, 0);
      break;
    }
  }

  let camYaw = 0, camPitch = 0.26;
  let camCurX = 0, camCurY = 3.2, camCurZ = 10.5;
  let camLookX = 0, camLookY = 1.5, camLookZ = 2.0;
  let fixedPose = 0;

  const PERF_N = 120;
  const frameTimes = new Float32Array(PERF_N);
  let frameIdx = 0, frameSamples = 0, showPerf = false;

  function loadRoom(idx, keepPlayerStats) {
    if (room) room.dispose();
    if (enemy) enemy.dispose();
    roomIndex = idx;
    room = generateDungeonRoom(gl, roomIndex, runSeed);
    enemy = createProceduralEnemy(gl, roomIndex, runSeed, room);
    renderer.bakeTorches(room.torches, [room.staticMesh, room.ceilingMesh]);
    lockedOn = false;
    pActive.fill(0);
    pjActive.fill(0);
    pendingCardDraft = 0;
    trailCount = 0; trailAlpha = 0; eTrailCount = 0; eTrailAlpha = 0; ringLife = 0;

    player.x = 0;
    player.z = room.halfD - 5.95;
    player.vx = 0; player.vz = 0;
    player.yaw = PI;
    player.state = 'idle'; player.stateTimer = 0;
    player.blocking = false; player.iframes = 0; player.hitFlash = 0; player.snapPose = true;

    if (!keepPlayerStats) {
      applyPlayerClass(player.classId, true);
      kills = 0; parries = 0;
    } else {
      equipWeapon(player.weaponId);
      player.hp = Math.min(player.maxHp, player.hp + 25);
      player.sp = player.maxSp;
      player.flasks = (idx % 5 === 0) ? player.maxFlasks : Math.min(player.maxFlasks, player.flasks + 1);
    }

    camYaw = 0; camPitch = 0.26;
    camCurX = player.x + 0.55; camCurY = 3.2; camCurZ = player.z + 4.8;
    camLookX = player.x; camLookY = 1.55; camLookZ = player.z - 2.4;

    // Fine delicate floating crypt ash/dust motes & sunlit skylight dust motes
    for (let i = 0; i < 36; i++) {
      spawnParticle(
        fxRng.range(-room.halfW + 1, room.halfW - 1),
        fxRng.range(0.5, room.ceilH - 1.2),
        fxRng.range(-room.halfD + 1, room.halfD - 1),
        fxRng.range(-0.06, 0.06), fxRng.range(0.03, 0.12), fxRng.range(-0.06, 0.06),
        room.biome.torch[0] * 0.65, room.biome.torch[1] * 0.55, room.biome.torch[2] * 0.45,
        fxRng.range(3.0, 6.5), fxRng.range(0.018, 0.032), 0, 0.30
      );
    }
    if (!renderer.isLowGfx()) {
      for (let i = 0; i < 18; i++) {
        spawnParticle(
          fxRng.range(-2.3, 2.3), fxRng.range(0.9, room.ceilH - 0.7), fxRng.range(-2.3, 2.3),
          fxRng.range(-0.05, 0.05), fxRng.range(-0.06, 0.04), fxRng.range(-0.05, 0.05),
          room.biome.sun[0] * 0.95, room.biome.sun[1] * 1.0, room.biome.sun[2] * 1.05,
          fxRng.range(3.5, 6.8), fxRng.range(0.015, 0.025), 0, 0.28
        );
      }
    }

    ui.roomBadge.textContent = `SALA ${roomIndex + 1}`;
    ui.biomeBadge.textContent = room.biome.name;
    ui.killsBadge.textContent = `DERROTADOS: ${kills}`;
    ui.doorStatus.className = 'locked';
    ui.doorStatus.textContent = '● PORTA SELADA';
    ui.seedLabel.textContent = `SEMENTE #${runSeed}`;
    ui.enemyName.textContent = enemy.name;
    setShow(ui.enemyHud, 'block');
    ui.enemyHud.style.opacity = '1';
    ui.doorBanner.className = 'door-banner locked';
    ui.doorBanner.textContent = 'PORTA SELADA — DERROTE O GUARDIÃO DA SALA';
    ui.doorBanner.style.opacity = '1';
    doorBannerTimer = 3.2;
  }

  function startPlayerAttack(heavy) {
    const w = player.weapon;
    const cost = heavy ? w.heavySp : w.spCost;
    if (player.sp < 8) return;
    player.sp = Math.max(0, player.sp - cost);
    player.spRegenDelay = 0.65;
    player.blocking = false;
    player.state = 'attack';
    player.atkHeavy = heavy;
    player.atkHitDone = false;
    player.projFired = false;
    player.comboQueued = false;
    trailCount = 0;
    trailAlpha = 0;
    trailHeavy = heavy || player.comboStep === 2;

    const baseDur = heavy ? w.heavyDur : (player.comboStep === 1 && w.grip === '1h' ? w.dur : (w.grip === '1h' && player.comboStep === 2 ? w.dur * 1.25 : w.dur));
    if (heavy) {
      player.comboStep = 2; player.atkDur = baseDur / player.atkSpdMul;
    } else {
      player.comboStep = (player.comboWindow > 0 && w.kind === 'melee') ? ((player.comboStep + 1) % 3) : 0;
      player.atkDur = ((player.comboStep === 2 && w.kind === 'melee') ? w.dur * 1.32 : w.dur) / player.atkSpdMul;
    }
    player.stateTimer = player.atkDur;
    player.comboWindow = 0;

    if (lockedOn && enemy && enemy.state !== 'dead') {
      player.yaw = Math.atan2(enemy.x - player.x, enemy.z - player.z);
    }
    if (w.kind === 'bow') audio.bowRelease(heavy);
    else if (w.kind === 'magic') audio.magicCast(w.elem);
    else audio.swordSwing(heavy || player.comboStep === 2);
  }

  function startPlayerRoll(moveX, moveZ) {
    if (player.sp < 12) return;
    player.sp = Math.max(0, player.sp - 22);
    player.spRegenDelay = 0.60;
    player.blocking = false;
    player.state = 'roll';
    player.rollDur = 0.46;
    player.stateTimer = player.rollDur;
    player.iframes = 0.30;

    const fX = -Math.sin(camYaw), fZ = -Math.cos(camYaw);
    const rX = Math.cos(camYaw), rZ = -Math.sin(camYaw);
    let dx = rX * moveX + fX * moveZ;
    let dz = rZ * moveX + fZ * moveZ;
    const len = Math.hypot(dx, dz);
    if (len > 0.1) { dx /= len; dz /= len; player.yaw = Math.atan2(dx, dz); }
    else { dx = Math.sin(player.yaw); dz = Math.cos(player.yaw); }
    player.rollDx = dx; player.rollDz = dz;
    audio.roll();
    puff(player.x, player.z, 10, 0.3, 1.3);
  }

  function startPlayerHeal() {
    if (player.flasks <= 0 || player.hp >= player.maxHp) return;
    player.flasks--;
    player.blocking = false;
    player.state = 'heal';
    player.stateTimer = 0.72;
    player.hp = Math.min(player.maxHp, player.hp + 48);
    audio.heal();
    spawnBurst(player.x, 1.0, player.z, 28, 2.4, 1.0, 0.76, 0.20, 0.06, 1.6);
    combatLight = 0.9;
    combatLightPos[0] = player.x; combatLightPos[1] = 1.3; combatLightPos[2] = player.z;
    combatLightCol[0] = 1.0; combatLightCol[1] = 0.78; combatLightCol[2] = 0.25;
    showCallout('FRASCO DE CINZAS', '#ffcf66');
  }

  function triggerParrySuccess() {
    parries++;
    hitstop = 0.11; shakeMag = 0.24;
    enemy.state = 'stagger'; enemy.stateTimer = 2.35;
    enemy.posture = 0; enemy.hitFlash = 1.0;
    player.state = 'parry'; player.stateTimer = 0.24;
    player.sp = Math.min(player.maxSp, player.sp + 22);
    audio.parry();
    input.rumble(0.95, 0.85, 220);
    const mx = (player.x + enemy.x) * 0.5, mz = (player.z + enemy.z) * 0.5;
    spawnBurst(mx, 1.3, mz, 42, 6.8, 1.0, 0.86, 0.34, 0.055, -8.5);
    combatLight = 1.4;
    combatLightPos[0] = mx; combatLightPos[1] = 1.4; combatLightPos[2] = mz;
    combatLightCol[0] = 1.0; combatLightCol[1] = 0.88; combatLightCol[2] = 0.42;
    showCallout('PARRY PERFEITO!', '#ffe078');
  }

  function damageEnemy(rawDmg, postureDmg, isHeavy, wepOpt, hitXOpt, hitZOpt) {
    if (!enemy || enemy.state === 'dead') return;
    const wep = wepOpt || player.weapon;
    const isRiposte = enemy.state === 'stagger' && (!wep || wep.kind === 'melee');
    const dmg = Math.round(rawDmg * player.dmgMul * (isRiposte ? 2.0 : 1.0));
    const post = Math.round(postureDmg * player.postMul);
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.posture = Math.max(0, enemy.posture - post);
    enemy.hitFlash = 1.0;
    hitstop = isRiposte ? 0.095 : (isHeavy ? 0.055 : 0.032);
    shakeMag = isRiposte ? 0.22 : (isHeavy ? 0.14 : 0.07);

    const dx = enemy.x - player.x, dz = enemy.z - player.z;
    const d = Math.hypot(dx, dz) || 1;
    const kb = wep && wep.kind !== 'melee' ? (isHeavy ? 2.8 : 1.2) : (isHeavy ? 4.4 : 2.4);
    enemy.vx += (dx / d) * kb;
    enemy.vz += (dz / d) * kb;

    audio.hitEnemy(isHeavy || isRiposte);
    input.rumble(isHeavy ? 0.7 : 0.35, 0.4, 120);

    const hx = hitXOpt !== undefined ? hitXOpt : lerp(player.x, enemy.x, 0.65);
    const hz = hitZOpt !== undefined ? hitZOpt : lerp(player.z, enemy.z, 0.65);
    const nx = dx / d, nz = dz / d, bw = player.wepBaseWorld, tw = player.wepTipWorld;
    const hy = wep && wep.kind === 'melee' ? clamp(lerp(bw[1], tw[1], 0.7), 0.55, 1.75 * enemy.sy) : 1.24;
    const sc = (wep && wep.col) ? wep.col : [1.45, 0.88, 0.30];
    const cnt = isHeavy ? 34 : 20;
    for (let i = 0; i < cnt; i++) {
      const sp = fxRng.range(1.4, 6.2);
      const spread = fxRng.range(-0.75, 0.75);
      const svx = (nx * 0.45 - nz * 0.85 + spread * 0.45) * sp;
      const svy = fxRng.range(0.55, 2.35);
      const svz = (nz * 0.45 + nx * 0.85 + spread * 0.45) * sp;
      spawnParticle(
        hx + fxRng.range(-0.10, 0.10), hy + fxRng.range(-0.05, 0.06), hz + fxRng.range(-0.10, 0.10),
        svx, svy, svz, sc[0] * 2.2, sc[1] * 1.3, sc[2] * 1.1,
        fxRng.range(0.12, 0.42), fxRng.range(0.010, 0.020), -9.0, 0.96
      );
    }
    combatLight = 0.85;
    combatLightPos[0] = hx - nx * 0.25; combatLightPos[1] = hy + 0.15; combatLightPos[2] = hz - nz * 0.25;
    for (let k = 0; k < 3; k++) combatLightCol[k] = lerp(sc[k], 0.9, 0.35);

    if (wep && wep.shockwave && enemy.hp > 0) {
      spawnShockRing(enemy.x, enemy.z, 3.25, [1.0, 0.56, 0.16]);
      spawnBurst(enemy.x, 0.25, enemy.z, 22, 4.8, 1.0, 0.56, 0.16, 0.055, -6.5);
    }
    if (wep && enemy.hp > 0) {
      if (wep.elem === 'fire') {
        spawnBurst(enemy.x, 1.2, enemy.z, 18, 4.5, 1.0, 0.40, 0.08, 0.06, -4.0);
      } else if (wep.elem === 'ice') {
        enemy.frostStacks += isHeavy ? 2 : 1;
        if (enemy.frostStacks >= (wep.freezeHits || 3)) {
          enemy.freezeTimer = 2.6; enemy.frostStacks = 0; enemy.state = 'stagger'; enemy.stateTimer = 0.22;
          showCallout('CONGELADO!', '#7ee8ff'); audio.statusProc('ice');
          spawnBurst(enemy.x, 1.1, enemy.z, 28, 4.8, 0.48, 0.92, 1.0, 0.06, -3.5);
        }
      } else if (wep.elem === 'water' || wep.elem === 'magic') {
        enemy.slowTimer = wep.slowDur || 3.4;
        showCallout('LENTIDÃO!', '#5eb8ff');
      } else if (wep.elem === 'lightning') {
        enemy.shockTimer = wep.microStun || 0.20;
        enemy.vx *= 0.2; enemy.vz *= 0.2;
        audio.statusProc('lightning');
        spawnBurst(enemy.x, 1.2, enemy.z, 16, 5.4, 0.90, 0.80, 1.0, 0.045, -5.0);
      } else if (wep.elem === 'vine') {
        enemy.vineStacks += isHeavy ? 2 : 1;
        if (enemy.vineStacks >= (wep.vineHits || 3)) {
          enemy.vineTimer = 2.6; enemy.vineStacks = 0; enemy.state = 'stagger'; enemy.stateTimer = 0.30;
          showCallout('PRESO POR VINHAS!', '#6be874'); audio.statusProc('vine');
          spawnBurst(enemy.x, 0.9, enemy.z, 26, 4.4, 0.26, 0.86, 0.28, 0.055, -2.5);
        }
      }
    }

    if (isRiposte) {
      showCallout(`GOLPE CRÍTICO! -${dmg}`, '#ff9440');
      enemy.stateTimer = Math.min(enemy.stateTimer, 0.35);
    } else if (enemy.posture <= 0 && enemy.hp > 0 && enemy.state !== 'stagger' && enemy.freezeTimer <= 0 && enemy.vineTimer <= 0) {
      enemy.state = 'stagger'; enemy.stateTimer = 2.0; enemy.posture = enemy.maxPosture;
      showCallout('POSTURA QUEBRADA!', '#ffd26a');
    }
    if (enemy.hp <= 0) killEnemy(true);
  }

  function killEnemy(triggerCards) {
    enemy.hp = 0; enemy.displayHp = 0;
    enemy.state = 'dead'; enemy.deadTimer = 0;
    enemy.freezeTimer = 0; enemy.vineTimer = 0; enemy.slowTimer = 0; enemy.shockTimer = 0;
    lockedOn = false;
    kills++;
    hitstop = 0.11; shakeMag = 0.26;
    audio.enemyDeath();
    input.rumble(1.0, 0.7, 350);

    spawnBurst(enemy.x, 1.15, enemy.z, 52, 4.6, enemy.glowCol[0], enemy.glowCol[1], enemy.glowCol[2], 0.065, 1.6);
    spawnBurst(enemy.x, 0.90, enemy.z, 34, 2.8, 0.45, 0.42, 0.40, 0.08, 0.8);

    room.doorUnlocked = true;
    audio.doorUnlock();
    spawnBurst(0, 2.1, -room.halfD + 0.35, 38, 4.8, 0.42, 0.85, 1.0, 0.065, -2.5);
    ui.killsBadge.textContent = `DERROTADOS: ${kills}`;
    ui.doorStatus.className = 'unlocked';
    ui.doorStatus.textContent = '✦ PORTA DESTRANCADA';
    setShow(ui.enemyHud, 'none');
    setBar(ui.enemyHp, 0);
    setBar(ui.enemyTrail, 0);
    ui.doorBanner.className = 'door-banner unlocked';
    ui.doorBanner.textContent = 'PORTA DESTRANCADA — AVANCE PARA A PRÓXIMA SALA';
    ui.doorBanner.style.opacity = '1';
    doorBannerTimer = 999;
    pendingCardDraft = triggerCards ? 0.65 : 0;
    showCallout(enemy.isBoss ? 'GUARDIÃO ABATIDO!' : 'INIMIGO DERROTADO — PORTA ABERTA', '#76e4ff');
  }

  function resolveEnemyStrike(atk) {
    const dx = player.x - enemy.x, dz = player.z - enemy.z;
    const dist = Math.hypot(dx, dz);
    if (dist > atk.range + player.radius) return;
    if (Math.abs(wrapAngle(Math.atan2(dx, dz) - enemy.yaw)) > atk.arc * 0.55) return;

    if (player.iframes > 0) { showCallout('ESQUIVA!', '#a6e0ff'); return; }

    const toEnemy = Math.atan2(enemy.x - player.x, enemy.z - player.z);
    const facingDiff = Math.abs(wrapAngle(toEnemy - player.yaw));
    const dmg = Math.round(atk.dmg * enemy.dmgScale);

    const parryWindow = (player.state === 'parry') || (player.blocking && (time - player.blockStartTime) <= 0.24);
    if (parryWindow && facingDiff < 1.35) { triggerParrySuccess(); return; }

    if (player.blocking && facingDiff < 1.40) {
      const spCost = atk.heavy ? 36 : 20;
      const chip = Math.round(dmg * (atk.heavy ? 0.15 : 0.08));
      player.sp = Math.max(0, player.sp - spCost);
      player.spRegenDelay = 0.72;
      player.hp = Math.max(1, player.hp - chip);
      shakeMag = 0.14; player.kick = 1;
      // Spawn shield-block sparks directly at the Warrior's left-front raised shield face!
      const sx = player.x + Math.sin(player.yaw) * 0.52 + Math.cos(player.yaw) * 0.34;
      const sz = player.z + Math.cos(player.yaw) * 0.52 - Math.sin(player.yaw) * 0.34;
      spawnBurst(sx, 1.50, sz, 28, 6.0, 1.0, 0.84, 0.42, 0.048, -9.0);
      combatLight = 0.85;
      combatLightPos[0] = sx; combatLightPos[1] = 1.50; combatLightPos[2] = sz;
      combatLightCol[0] = 1.0; combatLightCol[1] = 0.85; combatLightCol[2] = 0.45;
      const d = dist || 1;
      player.vx += (dx / d) * 4.0; player.vz += (dz / d) * 4.0;

      if (player.sp <= 0) {
        player.blocking = false; player.state = 'stagger'; player.stateTimer = 0.75;
        audio.guardBreak(); input.rumble(0.9, 0.8, 250); showCallout('GUARDA QUEBRADA!', '#ff6248');
      } else {
        audio.shieldBlock(); input.rumble(0.55, 0.35, 130); showCallout('BLOQUEADO!', '#9ad2ff');
      }
      return;
    }

    player.hp = Math.max(0, player.hp - dmg);
    player.hitFlash = 1.0; damagePulse = 1.0; hitstop = 0.075; shakeMag = 0.22;
    audio.playerHurt(); input.rumble(0.85, 0.65, 220);
    const d = dist || 1;
    player.vx += (dx / d) * 4.8; player.vz += (dz / d) * 4.8;
    // The body gives way in the very frame of the blow, sparks fly off the plate, dust jumps from the floor
    const t = enemy.wepTipWorld, b = enemy.wepBaseWorld, hx = lerp(player.x, lerp(b[0], t[0], 0.8), 0.4), hz = lerp(player.z, lerp(b[2], t[2], 0.8), 0.4), side = Math.sign(Math.sin(enemy.yaw - player.yaw)) || 1;
    player.rig.fp -= atk.heavy ? 0.34 : 0.20; player.rig.fy += side * (atk.heavy ? 0.42 : 0.28);
    spawnBurst(hx, clamp(t[1], 0.8, 1.7), hz, 26, 4.6, 3.2, 1.5, 0.5, 0.020, -9);
    puff(player.x, player.z, 9, 0.4, 1.1);
    combatLight = 0.7; combatLightPos[0] = hx; combatLightPos[1] = 1.4; combatLightPos[2] = hz; combatLightCol[0] = 1; combatLightCol[1] = 0.62; combatLightCol[2] = 0.32;

    if (player.hp <= 0) {
      player.state = 'dead'; player.stateTimer = 0; player.blocking = false; lockedOn = false;
      audio.playerDeath();
      setTimeout(() => { if (player.state === 'dead') openScreen('dead'); }, 1150);
    } else if (atk.heavy) {
      player.state = 'stagger'; player.stateTimer = 0.42; player.blocking = false;
    }
  }

  function stepParticles(dt) {
    for (let i = 0; i < MAX_P; i++) {
      if (!pActive[i]) continue;
      pLife[i] -= dt;
      if (pLife[i] <= 0) { pActive[i] = 0; continue; }
      pvy[i] += pGrav[i] * dt;
      px[i] += pvx[i] * dt; py[i] += pvy[i] * dt; pz[i] += pvz[i] * dt;
      if (py[i] < 0.05) { py[i] = 0.05; pvy[i] *= -0.25; pvx[i] *= 0.6; pvz[i] *= 0.6; }
    }
  }

  function stepSim(dt, inp) {
    time += dt;
    // Freeze slash showcase FX (ribbon, sparks, hitFlash, combatLight) so rAF frames never decay them!
    if (fixedPose === 8) return;

    if (transition === 1) {
      fadeVal = Math.min(1, fadeVal + dt * 2.2);
      if (fadeVal >= 1) { loadRoom(roomIndex + 1, true); transition = 2; }
      return;
    } else if (transition === 2) {
      fadeVal = Math.max(0, fadeVal - dt * 2.0);
      if (fadeVal <= 0) transition = 0;
    }

    if (hitstop > 0) {
      hitstop = Math.max(0, hitstop - dt);
      stepParticles(dt * 0.6);
      shakeMag = Math.max(0, shakeMag - dt * 0.4);
      return;
    }

    shakeMag = Math.max(0, shakeMag - dt * 1.1);
    damagePulse = Math.max(0, damagePulse - dt * 2.1);
    combatLight = Math.max(0, combatLight - dt * 4.5);
    player.hitFlash = Math.max(0, player.hitFlash - dt * 5.2);
    if (enemy) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 5.2);
    if (trailAlpha > 0) {
      trailAlpha = Math.max(0, trailAlpha - dt * 7.5);
      if (trailAlpha <= 0) trailCount = 0;
    }
    if (eTrailAlpha > 0) {
      eTrailAlpha = Math.max(0, eTrailAlpha - dt * 7.5);
      if (eTrailAlpha <= 0) eTrailCount = 0;
    }
    if (ringLife > 0) {
      ringLife = Math.max(0, ringLife - dt);
      ringRad = lerp(ringMaxRad, 0.35, ringLife / ringMaxLife);
    }

    if (calloutTimer > 0) {
      calloutTimer -= dt;
      if (calloutTimer <= 0) ui.callout.classList.remove('show');
    }
    if (!room.doorUnlocked && doorBannerTimer > 0 && screen === 'play') {
      doorBannerTimer -= dt;
      if (doorBannerTimer <= 0) ui.doorBanner.style.opacity = '0';
    }

    if (room.doorUnlocked) {
      room.sealAlpha = Math.max(0, room.sealAlpha - dt * 3.5);
      room.doorOpen = Math.min(1, room.doorOpen + dt * 0.62);
    }
    if (pendingCardDraft > 0 && screen === 'play') {
      pendingCardDraft -= dt;
      if (pendingCardDraft <= 0) openCardDraft();
    }

    const lowGfxMode = renderer.isLowGfx();
    // Rising incandescent ember sparks & gentle ambient ash motes from braziers & wall torches
    for (let i = 0; i < room.torches.length; i++) {
      const t = room.torches[i];
      const spawnProb = lowGfxMode ? 0.08 : (t.isBrazier ? 0.42 : 0.20);
      if (fxRng.next() < spawnProb) {
        spawnParticle(
          t.x + fxRng.range(-0.18, 0.18), t.y - 0.04, t.z + fxRng.range(-0.18, 0.18),
          fxRng.range(-0.45, 0.45), fxRng.range(1.6, 3.0), fxRng.range(-0.45, 0.45),
          t.col[0] * 3, t.col[1] * 1.6, t.col[2] * 1.6, fxRng.range(0.40, 0.88), fxRng.range(0.014, 0.026), 0.12, 0.92
        );
      }
    }
    if (!lowGfxMode && fxRng.next() < 0.12) {
      spawnParticle(
        fxRng.range(-room.halfW + 1, room.halfW - 1),
        fxRng.range(0.4, room.ceilH - 1),
        fxRng.range(-room.halfD + 1, room.halfD - 1),
        fxRng.range(-0.07, 0.07), fxRng.range(0.04, 0.13), fxRng.range(-0.07, 0.07),
        room.biome.torch[0] * 0.6, room.biome.torch[1] * 0.55, room.biome.torch[2] * 0.5,
        fxRng.range(3.0, 5.5), fxRng.range(0.018, 0.030), 0, 0.28
      );
    }
    if (!lowGfxMode && fxRng.next() < 0.09) {
      // Drifting skylight dust motes catching moonlight inside the central oculus beam
      spawnParticle(
        fxRng.range(-2.35, 2.35), fxRng.range(1.2, room.ceilH - 0.65), fxRng.range(-2.35, 2.35),
        fxRng.range(-0.05, 0.05), fxRng.range(-0.07, 0.03), fxRng.range(-0.05, 0.05),
        room.biome.sun[0] * 0.95, room.biome.sun[1] * 1.0, room.biome.sun[2] * 1.05,
        fxRng.range(3.2, 6.2), fxRng.range(0.014, 0.024), 0, 0.26
      );
    }

    // Update active magic orbs & arrows
    for (let i = 0; i < MAX_PROJ; i++) {
      if (!pjActive[i]) continue;
      pjLife[i] -= dt;
      if (pjLife[i] <= 0) { pjActive[i] = 0; continue; }
      const pw = pjWep[i];
      if (lockedOn && enemy && enemy.state !== 'dead') {
        const tx = enemy.x - pjX[i], ty = 1.15 * enemy.sy - pjY[i], tz = enemy.z - pjZ[i];
        const td = Math.hypot(tx, ty, tz) || 1;
        const spd = Math.hypot(pjVx[i], pjVy[i], pjVz[i]) || 18;
        const steer = clamp(dt * (pw && pw.kind === 'magic' ? 5.2 : 3.2), 0, 1);
        pjVx[i] = lerp(pjVx[i], (tx / td) * spd, steer);
        pjVy[i] = lerp(pjVy[i], (ty / td) * spd, steer);
        pjVz[i] = lerp(pjVz[i], (tz / td) * spd, steer);
      }
      pjX[i] += pjVx[i] * dt; pjY[i] += pjVy[i] * dt; pjZ[i] += pjVz[i] * dt;
      if (!lowGfxMode && pw && fxRng.next() < (pw.kind === 'magic' ? 0.85 : 0.45)) {
        const c = pw.col || [1, 0.8, 0.4];
        spawnParticle(pjX[i], pjY[i], pjZ[i], fxRng.range(-0.4,0.4), fxRng.range(-0.3,0.5), fxRng.range(-0.4,0.4),
          c[0] * 1.3, c[1] * 1.3, c[2] * 1.3, 0.22, pw.kind === 'magic' ? 0.055 : 0.025, 0, 0.90);
      }
      if (Math.abs(pjX[i]) > room.halfW || Math.abs(pjZ[i]) > room.halfD || pjY[i] < 0.1) {
        pjActive[i] = 0; continue;
      }
      let hitWall = false;
      for (let c = 0; c < room.colliders.length; c++) {
        const cl = room.colliders[c];
        if (Math.hypot(pjX[i] - cl.x, pjZ[i] - cl.z) < cl.r) { hitWall = true; break; }
      }
      if (hitWall) { pjActive[i] = 0; continue; }
      if (enemy && enemy.state !== 'dead' && Math.hypot(pjX[i] - enemy.x, pjZ[i] - enemy.z) <= enemy.radius + 0.65 && pjY[i] <= 2.35 * enemy.sy) {
        pjActive[i] = 0;
        damageEnemy(pjDmg[i], pjPost[i], !!pjHeavy[i], pw, pjX[i], pjZ[i]);
      }
    }

    stepParticles(dt);

    // Editorial Asymmetric Title Composition (hero framed comfortably in left third with generous sword-hilt margin, lit gothic gate center, menu panel right!)
    if (screen !== 'play') {
      if (screen === 'title') {
        const sway = Math.sin(time * 0.24) * 0.22;
        camCurX = 0.52 + sway * 0.35;
        camCurY = 1.98 + Math.sin(time * 0.36) * 0.035;
        camCurZ = room.halfD - 3.05;
        camLookX = -0.22; camLookY = 1.38; camLookZ = -room.halfD + 3.0;
      }
      return;
    }
    if (fixedPose !== 0) {
      damagePulse = 0; hitstop = 0; shakeMag = 0;
      player.hitFlash = 0; if (enemy) enemy.hitFlash = 0;
      return;
    }

    // --- PLAYER UPDATE ---
    if (player.iframes > 0) player.iframes = Math.max(0, player.iframes - dt);
    if (player.forceBlockTimer > 0) player.forceBlockTimer = Math.max(0, player.forceBlockTimer - dt);
    if (player.comboWindow > 0) player.comboWindow = Math.max(0, player.comboWindow - dt);

    if (inp.lockToggle) {
      if (lockedOn) { lockedOn = false; audio.lockOn(false); }
      else if (enemy && enemy.state !== 'dead') { lockedOn = true; audio.lockOn(true); }
    }
    if (lockedOn && (!enemy || enemy.state === 'dead')) lockedOn = false;

    if (!lockedOn) {
      camYaw -= inp.camX;
      camPitch = clamp(camPitch + inp.camY, 0.14, 0.76);
    } else if (enemy) {
      const dx = enemy.x - player.x, dz = enemy.z - player.z;
      const targetYaw = Math.atan2(-dx, -dz);
      camYaw = lerpAngle(camYaw, targetYaw, clamp(dt * 7.5, 0, 1));
      camPitch = lerp(camPitch, 0.24, clamp(dt * 5.0, 0, 1));
    }

    if (player.state === 'dead') {
      player.stateTimer += dt; player.vx *= 0.85; player.vz *= 0.85;
    } else if (player.state === 'roll') {
      player.stateTimer -= dt;
      player.vx = player.rollDx * 8.4; player.vz = player.rollDz * 8.4;
      if (player.stateTimer <= 0) player.state = 'idle';
    } else if (player.state === 'parry' || player.state === 'heal' || player.state === 'stagger') {
      player.stateTimer -= dt; player.vx *= 0.82; player.vz *= 0.82;
      if (player.stateTimer <= 0) player.state = 'idle';
    } else if (player.state === 'attack') {
      player.stateTimer -= dt;
      const t = clamp(1 - player.stateTimer / player.atkDur, 0, 1);
      if (inp.lightAtk && t > 0.35) player.comboQueued = true;
      if (inp.roll && t > 0.68) startPlayerRoll(inp.moveX, inp.moveZ);

      const w = player.weapon;
      if (w.kind !== 'melee') {
        player.vx *= 0.82; player.vz *= 0.82;
        const relT = w.kind === 'bow' ? 0.42 : 0.34;
        if (!player.projFired && t >= relT) {
          player.projFired = true;
          spawnPlayerProjectile(player.atkHeavy);
        }
      } else {
        const lunge = (t > 0.24 && t < 0.56) ? (player.atkHeavy ? 4.4 : (w.grip === 'dual' ? 3.8 : 3.2)) : 0;
        player.vx = lerp(player.vx, Math.sin(player.yaw) * lunge, dt * 14);
        player.vz = lerp(player.vz, Math.cos(player.yaw) * lunge, dt * 14);

        const actStart = player.atkHeavy ? 0.34 : 0.26;
        const actEnd = player.atkHeavy ? 0.70 : 0.64;
        if (t >= actStart && t <= actEnd) {
          // Three samples per step: the arc stays round however fast the blade moves
          for (let j = 2; j >= 0; j--) {
            const q = dt * j / 3, ox = player.x, oz = player.z;
            player.stateTimer += q; player.x -= player.vx * q; player.z -= player.vz * q;
            animateCharacter(player, true, time, 0);
            player.stateTimer -= q; player.x = ox; player.z = oz;
            trailCount = pushTrailSampleTo(
              tBx, tBy, tBz, tTx, tTy, tTz, trailCount,
              player.wepBaseWorld[0], player.wepBaseWorld[1], player.wepBaseWorld[2],
              player.wepTipWorld[0], player.wepTipWorld[1], player.wepTipWorld[2]
            );
          }
          trailAlpha = 1.0;
          trailHeavy = player.atkHeavy || player.comboStep === 2;

          if (!player.atkHitDone && enemy && enemy.state !== 'dead' && (player.rig.hit || touches(player, enemy))) {
            const dx = enemy.x - player.x, dz = enemy.z - player.z;
            const dist = Math.hypot(dx, dz);
            const reach = (w.range || 2.50) + (player.atkHeavy ? 0.35 : 0) + enemy.radius;
            const ang = Math.abs(wrapAngle(Math.atan2(dx, dz) - player.yaw));
            if (dist <= reach && ang < 1.38) {
              player.atkHitDone = true;
              const baseDmg = player.atkHeavy ? w.heavyDmg : (player.comboStep === 2 ? Math.round(w.dmg * 1.35) : w.dmg);
              const postDmg = player.atkHeavy ? Math.round(w.post * 1.75) : (player.comboStep === 2 ? Math.round(w.post * 1.3) : w.post);
              damageEnemy(baseDmg, postDmg, player.atkHeavy || player.comboStep === 2, w);
            }
          }
        }
      }

      if (player.stateTimer <= 0) {
        player.state = 'idle'; player.comboWindow = 0.44;
        if (player.comboQueued) startPlayerAttack(false);
      }
    } else {
      if (inp.parryPressed && player.weapon.canParry && player.sp >= 10) {
        player.sp -= 10; player.spRegenDelay = 0.55;
        player.state = 'parry'; player.stateTimer = 0.34; player.blocking = false;
        audio.swordSwing(false);
      } else if (inp.roll) startPlayerRoll(inp.moveX, inp.moveZ);
      else if (inp.heal) startPlayerHeal();
      else if (inp.heavyAtk) startPlayerAttack(true);
      else if (inp.lightAtk) startPlayerAttack(false);
      else {
        if (inp.blockPressed && player.weapon.canBlock) player.blockStartTime = time;
        player.blocking = !!(player.weapon.canBlock && (inp.block || player.forceBlockTimer > 0) && player.sp > 1);

        const fX = -Math.sin(camYaw), fZ = -Math.cos(camYaw);
        const rX = Math.cos(camYaw), rZ = -Math.sin(camYaw);
        const moveX = rX * inp.moveX + fX * inp.moveZ;
        const moveZ = rZ * inp.moveX + fZ * inp.moveZ;
        const baseSpd = CLASSES[player.classId].speed;
        const spd = player.blocking ? 2.75 : baseSpd;
        player.vx = lerp(player.vx, moveX * spd, clamp(dt * 12, 0, 1));
        player.vz = lerp(player.vz, moveZ * spd, clamp(dt * 12, 0, 1));

        if (lockedOn && enemy && enemy.state !== 'dead') {
          player.yaw = lerpAngle(player.yaw, Math.atan2(enemy.x - player.x, enemy.z - player.z), clamp(dt * 15, 0, 1));
        } else if (Math.hypot(moveX, moveZ) > 0.08) {
          player.yaw = lerpAngle(player.yaw, Math.atan2(moveX, moveZ), clamp(dt * 13, 0, 1));
        }
      }
    }

    if (player.spRegenDelay > 0) player.spRegenDelay -= dt;
    else if (player.state === 'idle') player.sp = Math.min(player.maxSp, player.sp + (player.blocking ? 10 : 34) * dt);

    player.x += player.vx * dt;
    player.z += player.vz * dt;
    room.resolveCollision(player, player.radius);

    const pSpd = Math.hypot(player.vx, player.vz);
    if (player.state === 'idle' && pSpd > 0.45) {
      if (player.rig && player.rig.landed) { player.rig.landed = 0; audio.footstep(false); }
    }

    if (room.doorUnlocked && room.doorOpen > 0.72 && player.z < -room.halfD - 0.75 && transition === 0) {
      transition = 1; audio.uiClick();
    }

    // --- ENEMY AI ---
    if (enemy && enemy.state !== 'dead') {
      if (enemy.freezeTimer > 0) enemy.freezeTimer = Math.max(0, enemy.freezeTimer - dt);
      if (enemy.vineTimer > 0) enemy.vineTimer = Math.max(0, enemy.vineTimer - dt);
      if (enemy.slowTimer > 0) enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
      if (enemy.shockTimer > 0) enemy.shockTimer = Math.max(0, enemy.shockTimer - dt);

      const dx = player.x - enemy.x, dz = player.z - enemy.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const toPlayer = Math.atan2(dx, dz);
      const enraged = enemy.isBoss && enemy.hp < enemy.maxHp * 0.5;
      const spdMul = (enraged ? 1.22 : 1.0) * (enemy.slowTimer > 0 ? 0.55 : 1.0);
      enemy.jumpY = 0;

      if (enemy.state !== 'stagger') enemy.posture = Math.min(enemy.maxPosture, enemy.posture + 7 * dt);

      const startEnemyWindup = (atk) => {
        enemy.atk = atk;
        enemy.lastAtk = atk.name;
        enemy.attackCount = (enemy.attackCount || 0) + 1;
        enemy.state = 'windup';
        enemy.stateTimer = atk.wind;
        enemy.atkHitDone = false;
        audio.enemyTelegraph(atk.heavy);
      };

      if (enemy.freezeTimer > 0 || enemy.vineTimer > 0) {
        enemy.vx *= 0.68; enemy.vz *= 0.68;
      } else if (enemy.shockTimer > 0) {
        enemy.vx *= 0.30; enemy.vz *= 0.30;
      } else if (enemy.state === 'idle') {
        enemy.stateTimer -= dt; enemy.yaw = lerpAngle(enemy.yaw, toPlayer, dt * 4);
        enemy.vx *= 0.85; enemy.vz *= 0.85;
        if (enemy.stateTimer <= 0 || dist < 11.5) enemy.state = 'stalk';
      } else if (enemy.state === 'stagger') {
        enemy.stateTimer -= dt; enemy.vx *= 0.85; enemy.vz *= 0.85;
        if (enemy.stateTimer <= 0) { enemy.state = 'stalk'; enemy.posture = enemy.maxPosture; }
      } else if (enemy.state === 'backstep') {
        enemy.stateTimer -= dt;
        const bt = clamp(1 - enemy.stateTimer / 0.36, 0, 1);
        enemy.yaw = lerpAngle(enemy.yaw, toPlayer, dt * 8.0);
        const dirX = dx / dist, dirZ = dz / dist;
        enemy.vx = -dirX * 6.4; enemy.vz = -dirZ * 6.4;
        enemy.jumpY = Math.sin(bt * PI) * 0.28;
        if (enemy.stateTimer <= 0) { enemy.jumpY = 0; enemy.state = 'stalk'; enemy.stateTimer = 0.22; }
      } else if (enemy.state === 'windup') {
        enemy.stateTimer -= dt * spdMul;
        enemy.yaw = lerpAngle(enemy.yaw, toPlayer, dt * 6.5);
        enemy.vx *= 0.82; enemy.vz *= 0.82;
        if (fxRng.next() < 0.55) {
          spawnParticle(
            enemy.wepTipWorld[0], enemy.wepTipWorld[1], enemy.wepTipWorld[2],
            fxRng.range(-1.2, 1.2), fxRng.range(0.6, 1.9), fxRng.range(-1.2, 1.2),
            enemy.glowCol[0] * 1.4, enemy.glowCol[1] * 1.4, enemy.glowCol[2] * 1.4,
            0.22, 0.016, -3, 0.88
          );
        }
        if (enemy.stateTimer <= 0) {
          enemy.state = 'active'; enemy.stateTimer = enemy.atk.act;
          enemy.atkHitDone = false; audio.swordSwing(enemy.atk.heavy);
        }
      } else if (enemy.state === 'active') {
        // Steel meeting steel: the blade drags for an instant while the hero is thrown back
        if (enemy.hold > 0) enemy.hold -= dt;
        enemy.stateTimer -= dt * spdMul * (enemy.hold > 0 ? 0.12 : 1);
        const t = clamp(1 - enemy.stateTimer / enemy.atk.act, 0, 1);
        enemy.vx = lerp(enemy.vx, Math.sin(enemy.yaw) * enemy.atk.lunge, dt * 14);
        enemy.vz = lerp(enemy.vz, Math.cos(enemy.yaw) * enemy.atk.lunge, dt * 14);
        if (enemy.atk.name === 'leap') enemy.jumpY = Math.sin(t * PI) * 0.95;
        for (let j = 2; j >= 0; j--) {
          enemy.stateTimer += dt * j / 3; animateCharacter(enemy, false, time, 0); enemy.stateTimer -= dt * j / 3;
          const B = enemy.wepBaseWorld, T = enemy.wepTipWorld, k = enemy.archetype.weapon === 'twinblades' ? 0.78 : 0.94;
          eTrailCount = pushTrailSampleTo(
            eTBx, eTBy, eTBz, eTTx, eTTy, eTTz, eTrailCount,
            B[0], B[1], B[2], lerp(B[0], T[0], k), lerp(B[1], T[1], k), lerp(B[2], T[2], k)
          );
        }
        eTrailAlpha = 1.0; eTrailHeavy = !!enemy.atk.heavy;
        if (!enemy.atkHitDone && player.state !== 'dead' && (enemy.rig.hit || touches(enemy, player))) {
          enemy.atkHitDone = true; enemy.hold = 0.13;
          resolveEnemyStrike(enemy.atk);
          if (enemy.atk.shockwave) {
            const sx = enemy.atk.name === 'quake' ? enemy.x : enemy.wepTipWorld[0];
            const sz = enemy.atk.name === 'quake' ? enemy.z : enemy.wepTipWorld[2];
            spawnBurst(sx, 0.18, sz, 28, 5.6, enemy.glowCol[0], enemy.glowCol[1], enemy.glowCol[2], 0.06, -6.5);
            spawnShockRing(sx, sz, enemy.atk.range * 1.05, enemy.glowCol);
            shakeMag = Math.max(shakeMag, 0.24);
          }
        }
        if (enemy.stateTimer <= 0) { enemy.jumpY = 0; enemy.state = 'recover'; enemy.stateTimer = enemy.atk.rec; }
      } else if (enemy.state === 'recover') {
        enemy.stateTimer -= dt * spdMul; enemy.vx *= 0.84; enemy.vz *= 0.84;
        if (enemy.stateTimer <= 0) {
          const atks = enemy.archetype.attacks;
          const comboName = enemy.atk && enemy.atk.combo;
          if (comboName && dist <= 3.6 && player.state !== 'dead' && fxRng.next() < (enraged ? 0.85 : 0.65)) {
            const nxt = atks.find((a) => a.name === comboName);
            if (nxt) { startEnemyWindup(nxt); }
            else { enemy.state = 'stalk'; enemy.stateTimer = fxRng.range(0.30, 0.72); }
          } else if (dist < 1.9 && fxRng.next() < 0.35) {
            enemy.state = 'backstep'; enemy.stateTimer = 0.36;
          } else {
            enemy.state = 'stalk'; enemy.stateTimer = fxRng.range(0.32, 0.78);
          }
        }
      } else {
        enemy.yaw = lerpAngle(enemy.yaw, toPlayer, dt * 7.5);
        enemy.strafeTimer -= dt;
        if (enemy.strafeTimer <= 0) { enemy.strafeDir = -enemy.strafeDir; enemy.strafeTimer = fxRng.range(1.2, 2.5); }
        if (enemy.stateTimer > 0) enemy.stateTimer -= dt;

        const ideal = enemy.archetype.reach * 0.86;
        let moveF = 0, moveS = 0;
        if (dist > ideal + 0.35) { moveF = 1.0; moveS = enemy.strafeDir * 0.32; }
        else if (dist < ideal * 0.55) { moveF = -0.5; moveS = enemy.strafeDir * 0.85; }
        else { moveS = enemy.strafeDir * 0.72; }

        const dirX = dx / dist, dirZ = dz / dist;
        const sp = enemy.speed * spdMul;
        enemy.vx = lerp(enemy.vx, (dirX * moveF - dirZ * moveS) * sp, dt * 7);
        enemy.vz = lerp(enemy.vz, (dirZ * moveF + dirX * moveS) * sp, dt * 7);

        if (dist <= enemy.archetype.reach + 1.15 && enemy.stateTimer <= 0 && player.state !== 'dead') {
          const atks = enemy.archetype.attacks;
          let pool = atks.filter((a) => {
            if (dist < 2.2) return a.range <= 3.1;
            if (dist > 3.1) return a.range >= 2.95 || a.lunge >= 5.0;
            return true;
          });
          if (!pool.length) pool = atks;
          const fresh = pool.filter((a) => a.name !== enemy.lastAtk);
          const pickFrom = fresh.length ? fresh : pool;
          startEnemyWindup(pickFrom[Math.floor(fxRng.next() * pickFrom.length)]);
        }
      }

      enemy.x += enemy.vx * dt; enemy.z += enemy.vz * dt;
      room.resolveCollision(enemy, enemy.radius);
      // Giants are felt through the floor
      if (enemy.rig && enemy.rig.landed && enemy.sy > 1.4) { enemy.rig.landed = 0; shakeMag = Math.max(shakeMag, 0.045); audio.footstep(true); }

      const ox = player.x - enemy.x, oz = player.z - enemy.z;
      const minSep = (player.radius + enemy.radius) * 1.18;
      const d2 = ox * ox + oz * oz;
      if (d2 < minSep * minSep && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = (minSep - d) * 0.5 / d;
        player.x += ox * push; player.z += oz * push;
        enemy.x -= ox * push; enemy.z -= oz * push;
      }
    } else if (enemy && enemy.state === 'dead') {
      enemy.deadTimer += dt;
    }

    player.displayHp = lerp(player.displayHp, player.hp, clamp(dt * 4.5, 0, 1));
    player.displaySp = lerp(player.displaySp, player.sp, clamp(dt * 6.0, 0, 1));
    if (enemy && enemy.state !== 'dead') enemy.displayHp = lerp(enemy.displayHp, enemy.hp, clamp(dt * 4.5, 0, 1));

    // Over-the-right-shoulder Souls camera (cleanly separates Warrior & Enemy silhouettes with breathing room above HUD!)
    const camDist = lockedOn ? 5.65 : 5.0;
    const rightOff = lockedOn ? 1.62 : 0.60;
    const cRightX = Math.cos(camYaw), cRightZ = -Math.sin(camYaw);
    const desiredX = player.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist + cRightX * rightOff;
    const desiredY = 1.98 + Math.sin(camPitch) * camDist;
    const desiredZ = player.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist + cRightZ * rightOff;

    camArr[0] = desiredX; camArr[1] = desiredY; camArr[2] = desiredZ;
    room.clampCamera(camArr, player.x, player.z);
    camCurX = lerp(camCurX, camArr[0], clamp(dt * 11, 0, 1));
    camCurY = lerp(camCurY, camArr[1], clamp(dt * 11, 0, 1));
    camCurZ = lerp(camCurZ, camArr[2], clamp(dt * 11, 0, 1));

    let targetLX = player.x - Math.sin(camYaw) * 1.6;
    let targetLY = 1.56;
    let targetLZ = player.z - Math.cos(camYaw) * 1.6;
    if (lockedOn && enemy && enemy.state !== 'dead') {
      // A far target pulls the view less, so the hero never slides under the interface
      const k = Math.min(0.56, 2.3 / (Math.hypot(enemy.x - player.x, enemy.z - player.z) + 0.1));
      targetLX = lerp(player.x, enemy.x, k);
      targetLY = lerp(1.36, 1.38 * enemy.sy, 0.50);
      targetLZ = lerp(player.z, enemy.z, k);
    }
    camLookX = lerp(camLookX, targetLX, clamp(dt * 12, 0, 1));
    camLookY = lerp(camLookY, targetLY, clamp(dt * 12, 0, 1));
    camLookZ = lerp(camLookZ, targetLZ, clamp(dt * 12, 0, 1));
  }

  function applyFixedPose(pose) {
    if (pose === 1) {
      // Unobstructed heroic establishing shot strictly inside central nave: frames full warrior head-to-boots above HUD + lock seal past boss!
      envObj.camX = 1.38; envObj.camY = 2.48; envObj.camZ = room.halfD - 0.72;
      envObj.lookX = -0.10; envObj.lookY = 0.82; envObj.lookZ = -1.0;
    } else if (pose === 2) {
      envObj.camX = player.x + 1.48; envObj.camY = 1.56; envObj.camZ = player.z - 2.84;
      envObj.lookX = player.x; envObj.lookY = 1.12; envObj.lookZ = player.z;
    } else if (pose === 3) {
      const mx = (player.x + (enemy ? enemy.x : 0)) * 0.5, mz = (player.z + (enemy ? enemy.z : 0)) * 0.5;
      envObj.camX = mx + 4.2; envObj.camY = 1.95; envObj.camZ = mz + 2.6;
      envObj.lookX = mx; envObj.lookY = 1.38; envObj.lookZ = mz;
    } else if (pose === 4) {
      const ex = enemy ? enemy.x : 0, ez = enemy ? enemy.z : -3;
      const esy = enemy ? enemy.sy : 1.0;
      envObj.camX = ex + 1.75 * esy; envObj.camY = 1.50 * esy; envObj.camZ = ez + 2.95 * esy;
      envObj.lookX = ex - 0.1; envObj.lookY = 1.08 * esy; envObj.lookZ = ez;
    } else if (pose === 5) {
      envObj.camX = 0.65; envObj.camY = 2.30; envObj.camZ = -room.halfD + 6.4;
      envObj.lookX = 0.0; envObj.lookY = 1.95; envObj.lookZ = -room.halfD - 1.5;
    } else if (pose === 6) {
      envObj.camX = -room.halfW + 1.4; envObj.camY = room.ceilH - 1.6; envObj.camZ = room.halfD - 1.8;
      envObj.lookX = 0.8; envObj.lookY = 1.3; envObj.lookZ = -2.2;
    }
  }

  // World-space Blade-Anchored Slash Ribbon + Floor Shockwave Ring (shared ribbon builder)
  function submitRibbon(arrBx, arrBy, arrBz, arrTx, arrTy, arrTz, n, alpha, ent, isActive, cr, cg, cb) {
    if (alpha <= 0.02 || n < 2) return;
    for (let i = 0; i < n - 1; i++) {
      const rawBx0 = arrBx[i], rawBy0 = arrBy[i], rawBz0 = arrBz[i];
      const tx0 = arrTx[i], ty0 = arrTy[i], tz0 = arrTz[i];
      const rawBx1 = (i === n - 2 && isActive) ? ent.wepBaseWorld[0] : arrBx[i + 1];
      const rawBy1 = (i === n - 2 && isActive) ? ent.wepBaseWorld[1] : arrBy[i + 1];
      const rawBz1 = (i === n - 2 && isActive) ? ent.wepBaseWorld[2] : arrBz[i + 1];
      const tx1 = (i === n - 2 && isActive) ? ent.wepTipWorld[0]  : arrTx[i + 1];
      const ty1 = (i === n - 2 && isActive) ? ent.wepTipWorld[1]  : arrTy[i + 1];
      const tz1 = (i === n - 2 && isActive) ? ent.wepTipWorld[2]  : arrTz[i + 1];
      const tP = i > 0 ? arrTx[i - 1] : tx0, tPy = i > 0 ? arrTy[i - 1] : ty0, tPz = i > 0 ? arrTz[i - 1] : tz0;
      const tN = i + 2 < n ? arrTx[i + 2] : tx1, tNy = i + 2 < n ? arrTy[i + 2] : ty1, tNz = i + 2 < n ? arrTz[i + 2] : tz1;

      for (let sub = 0; sub < 2; sub++) {
        const s0 = sub * 0.5, s1 = s0 + 0.5;
        const f0 = (i + s0) / (n - 1), f1 = (i + s1) / (n - 1);
        const al0 = f0 * f0 * alpha * 0.20;
        const al1 = f1 * f1 * alpha * 0.20;
        const w0 = 0.60 + 0.34 * (1 - f0);
        const w1 = 0.60 + 0.34 * (1 - f1);
        const ax0 = lerp(rawBx0, rawBx1, s0), ay0 = lerp(rawBy0, rawBy1, s0), az0 = lerp(rawBz0, rawBz1, s0);
        const ax1 = lerp(rawBx0, rawBx1, s1), ay1 = lerp(rawBy0, rawBy1, s1), az1 = lerp(rawBz0, rawBz1, s1);
        const c0x = tx0 + (tx1 - tP) / 6, c0y = ty0 + (ty1 - tPy) / 6, c0z = tz0 + (tz1 - tPz) / 6;
        const c1x = tx1 - (tN - tx0) / 6, c1y = ty1 - (tNy - ty0) / 6, c1z = tz1 - (tNz - tz0) / 6;
        const u0 = 1 - s0, u1 = 1 - s1;
        const px0 = u0*u0*u0*tx0 + 3*u0*u0*s0*c0x + 3*u0*s0*s0*c1x + s0*s0*s0*tx1;
        const py0 = u0*u0*u0*ty0 + 3*u0*u0*s0*c0y + 3*u0*s0*s0*c1y + s0*s0*s0*ty1;
        const pz0 = u0*u0*u0*tz0 + 3*u0*u0*s0*c0z + 3*u0*s0*s0*c1z + s0*s0*s0*tz1;
        const px1 = u1*u1*u1*tx0 + 3*u1*u1*s1*c0x + 3*u1*s1*s1*c1x + s1*s1*s1*tx1;
        const py1 = u1*u1*u1*ty0 + 3*u1*u1*s1*c0y + 3*u1*s1*s1*c1y + s1*s1*s1*ty1;
        const pz1 = u1*u1*u1*tz0 + 3*u1*u1*s1*c0z + 3*u1*s1*s1*c1z + s1*s1*s1*tz1;
        const b0x = lerp(ax0, px0, w0), b0y = lerp(ay0, py0, w0), b0z = lerp(az0, pz0, w0);
        const b1x = lerp(ax1, px1, w1), b1y = lerp(ay1, py1, w1), b1z = lerp(az1, pz1, w1);
        renderer.pushQuadFx(b0x, b0y, b0z, px0, py0, pz0, px1, py1, pz1, b1x, b1y, b1z, cr, cg, cb, al0, al1, -1);
      }
    }
  }

  function submitSlashRibbon() {
    submitRibbon(
      tBx, tBy, tBz, tTx, tTy, tTz, trailCount, trailAlpha, player, false,
      trailHeavy ? 1.72 : 1.15, trailHeavy ? 1.04 : 1.22, trailHeavy ? 0.36 : 1.48
    );
    if (enemy && eTrailCount >= 2 && eTrailAlpha > 0.02) {
      submitRibbon(
        eTBx, eTBy, eTBz, eTTx, eTTy, eTTz, eTrailCount, eTrailAlpha, enemy, false,
        enemy.glowCol[0] * 1.45, enemy.glowCol[1] * 1.45, enemy.glowCol[2] * 1.45
      );
    }
    if (ringLife > 0.01) {
      const f = ringLife / ringMaxLife;
      const rOut = ringRad, rIn = Math.max(0.15, ringRad - 0.42);
      const segs = 16;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        renderer.pushQuadFx(
          ringX + c0 * rIn,  0.07, ringZ + s0 * rIn,
          ringX + c0 * rOut, 0.07, ringZ + s0 * rOut,
          ringX + c1 * rOut, 0.07, ringZ + s1 * rOut,
          ringX + c1 * rIn,  0.07, ringZ + s1 * rIn,
          ringCol[0] * 1.5, ringCol[1] * 1.5, ringCol[2] * 1.5, f * 0.12, f * 0.72, -1
        );
      }
    }
  }

  let freeCam = null;
  // Advances both rigs by the simulated time since the last call; hitstop and frozen showcases hold every joint
  function animateAll() {
    const d = hitstop > 0 || fixedPose === 8 ? 0 : Math.min(0.05, Math.max(0, time - lastAnimTime));
    lastAnimTime = time;
    const foe = enemy && enemy.state !== 'dead' && screen !== 'title';
    if (screen === 'title') {
      // Heroic title staging in the left third of the frame
      const x = player.x, z = player.z, y = player.yaw;
      player.x = -1.18; player.z = 3.25; player.yaw = 0.44; player.lookOn = false;
      animateCharacter(player, true, time, d);
      player.x = x; player.z = z; player.yaw = y;
      return;
    }
    player.guarded = lockedOn;
    player.lookOn = foe && Math.hypot(enemy.x - player.x, enemy.z - player.z) < 9;
    if (foe) { player.lookX = enemy.x; player.lookZ = enemy.z; }
    animateCharacter(player, true, time, d);
    if (enemy && enemy.deadTimer < 2.6) {
      enemy.lookOn = foe && player.state !== 'dead'; enemy.lookX = player.x; enemy.lookZ = player.z;
      animateCharacter(enemy, false, time, d);
    }
  }

  function renderScene() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.resize(window.innerWidth, window.innerHeight, dpr);
    if (screen === 'cards' && artN < 3) drawArt(artN++);
    renderer.beginFrame();

    renderer.submitMesh(room.staticMesh, matStatic, 0, 1, 1, 1, true);
    // The vault blocks the moon: light only enters through the oculus, as a real pool with a soft penumbra
    renderer.submitMesh(room.ceilingMesh, matStatic, 0, 1, 1, 1, true);

    m4Identity(matDoor);
    m4Translate(matDoor, matDoor, 0, room.doorOpen * (room.doorH + 0.14), -room.halfD + 0.04);
    renderer.submitMesh(room.doorMesh, matDoor, 0, 1, 1, 1, true);

    if (room.sealAlpha > 0.02) {
      m4Identity(matSeal);
      m4Translate(matSeal, matSeal, 0, 0, -room.halfD + 0.14);
      const sc = 0.85 + 0.15 * room.sealAlpha;
      m4Scale(matSeal, matSeal, sc, sc, sc);
      renderer.submitMesh(room.sealMesh, matSeal, 0, room.sealAlpha, room.sealAlpha, room.sealAlpha, false);
    }

    animateAll();
    const aa = renderer.actorsArr;
    if (screen === 'title') {
      // Heroic Title Staging: Warrior comfortably framed in left third with clear breathing margin around right gauntlet & sword hilt!
      drawCharacter(renderer, player, true, heroMeshes);
      aa[0] = -1.18; aa[1] = 1.9; aa[2] = 3.25; aa[3] = player.radius * 1.15;
      aa[7] = 0;
    } else {
      if (fixedPose !== 4) drawCharacter(renderer, player, true, heroMeshes);
      if (fixedPose !== 2 && enemy && enemy.deadTimer < 2.6) drawCharacter(renderer, enemy, false, heroMeshes);
      aa[0] = fixedPose === 4 ? 999 : player.x; aa[1] = player.state === 'roll' || player.state === 'dead' ? 0.8 : 1.9; aa[2] = player.z; aa[3] = player.radius * 1.22;
      if (fixedPose !== 2 && enemy && enemy.deadTimer < 2.2) {
        aa[4] = enemy.x; aa[5] = enemy.state === 'dead' ? 0.5 : 1.95 * enemy.sy; aa[6] = enemy.z; aa[7] = enemy.radius * 1.55;
      } else { aa[7] = 0; }
    }

    // Active 3D Arrows & Magic Projectile Meshes/Sprites
    for (let i = 0; i < MAX_PROJ; i++) {
      if (!pjActive[i]) continue;
      const pw = pjWep[i];
      const c = (pw && pw.col) || [1, 0.85, 0.45];
      if (pw && pw.kind === 'bow') {
        const yawP = Math.atan2(pjVx[i], pjVz[i]);
        const hSpd = Math.hypot(pjVx[i], pjVz[i]) || 1;
        const pitchP = -Math.atan2(pjVy[i], hSpd);
        m4Identity(matProjW);
        m4Translate(matProjW, matProjW, pjX[i], pjY[i], pjZ[i]);
        m4RotY(matProjW, matProjW, yawP);
        m4RotX(matProjW, matProjW, pitchP);
        renderer.submitMesh(heroMeshes.arrow, matProjW, 0, c[0], c[1], c[2], false);
        renderer.pushStreak(pjX[i], pjY[i], pjZ[i], pjVx[i], pjVy[i], pjVz[i], 0.032, 0.48, c[0] * 1.3, c[1] * 1.3, c[2] * 1.3, 0.85);
      } else {
        renderer.pushSprite(pjX[i], pjY[i], pjZ[i], 0.34, c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 0.95);
        renderer.pushStreak(pjX[i], pjY[i], pjZ[i], pjVx[i], pjVy[i], pjVz[i], 0.075, 0.85, c[0] * 2.4, c[1] * 2.4, c[2] * 2.4, 0.9);
        renderer.pushSprite(pjX[i], pjY[i], pjZ[i], 0.065, 1 + c[0] * 3, 1 + c[1] * 3, 1 + c[2] * 3, 0.9);
      }
    }

    const lp = renderer.lightPosArr, lc = renderer.lightColArr;
    let nL = 0;
    for (let i = 0; i < room.torches.length && nL < 8; i++) {
      const t = room.torches[i];
      // Multi-harmonic organic firelight flicker (intensity + subtle micro-position shimmer, zero allocations)
      const ph = time + i * 1.93;
      const flick = 0.85
        + 0.08 * Math.sin(ph * 7.4)
        + 0.05 * Math.sin(ph * 13.7 + 1.3)
        + 0.035 * Math.cos(ph * 23.1 + i * 2.7);
      const jit = t.isBrazier ? 0.045 : 0.025;
      const o = nL * 4;
      lp[o] = t.x + Math.sin(ph * 11.3) * jit;
      lp[o + 1] = t.ly + Math.cos(ph * 14.9 + 0.7) * jit * 0.85;
      lp[o + 2] = t.z + Math.cos(ph * 9.7 + 1.9) * jit;
      lp[o + 3] = t.radius;
      lc[o] = t.col[0]; lc[o + 1] = t.col[1]; lc[o + 2] = t.col[2]; lc[o + 3] = t.intensity * flick;
      nL++;
    }

    envObj.numShadow = nL;

    // North Exit Gate Beacon (strictly crimson glow when locked, ethereal silver-blue mist only once unlocked!)
    {
      const o = nL * 4;
      lp[o] = 0; lp[o + 1] = 2.15; lp[o + 2] = -room.halfD + (room.doorUnlocked ? -2.2 : 0.65);
      lp[o + 3] = room.doorUnlocked ? 13.5 : 7.5;
      if (room.doorUnlocked) {
        lc[o] = 0.36; lc[o + 1] = 0.56; lc[o + 2] = 0.78; lc[o + 3] = 2.4 + room.doorOpen * 3.4;
      } else {
        const p = 0.82 + 0.18 * Math.sin(time * 4.2);
        lc[o] = 0.95; lc[o + 1] = 0.14; lc[o + 2] = 0.08; lc[o + 3] = 2.2 * p;
      }
      nL++;
    }

    if (fixedPose === 2) {
      // Dramatic warm amber firelight key/rim sculpting forged steel armor against cool crypt shadow
      const o = nL * 4;
      lp[o] = player.x - 2.4; lp[o + 1] = 2.35; lp[o + 2] = player.z - 1.7; lp[o + 3] = 10.5;
      lc[o] = 1.0; lc[o + 1] = 0.52; lc[o + 2] = 0.16; lc[o + 3] = 8.0;
      nL++;
    } else if (fixedPose === 4 && enemy) {
      const o = nL * 4;
      lp[o] = enemy.x + 2.4; lp[o + 1] = 2.35; lp[o + 2] = enemy.z + 1.8; lp[o + 3] = 10.5;
      lc[o] = 1.0; lc[o + 1] = 0.54; lc[o + 2] = 0.18; lc[o + 3] = 7.6;
      nL++;
    } else if (screen === 'title') {
      // Dedicated warm key & low rim light sculpting knight head-to-sabatons cleanly
      const o = nL * 4;
      lp[o] = -2.85; lp[o + 1] = 2.05; lp[o + 2] = 5.15; lp[o + 3] = 15.5;
      lc[o] = 1.0; lc[o + 1] = 0.60; lc[o + 2] = 0.24; lc[o + 3] = 7.8;
      nL++;
    } else if (fixedPose === 7) {
      // Dedicated warm key sculpting Archer's drawn Vine Bow, taut V-bowstring, nocked arrow & vine-wrapped enemy
      const o = nL * 4;
      lp[o] = -2.35; lp[o + 1] = 2.45; lp[o + 2] = 2.85; lp[o + 3] = 14.5;
      lc[o] = 1.0; lc[o + 1] = 0.64; lc[o + 2] = 0.28; lc[o + 3] = 7.0;
      nL++;
    } else if (combatLight > 0.02) {
      const o = nL * 4;
      lp[o] = combatLightPos[0]; lp[o + 1] = combatLightPos[1]; lp[o + 2] = combatLightPos[2]; lp[o + 3] = 9.0;
      lc[o] = combatLightCol[0]; lc[o + 1] = combatLightCol[1]; lc[o + 2] = combatLightCol[2]; lc[o + 3] = combatLight * 1.7;
      nL++;
    } else if (enemy && enemy.state === 'windup') {
      const o = nL * 4;
      lp[o] = enemy.wepTipWorld[0]; lp[o + 1] = enemy.wepTipWorld[1]; lp[o + 2] = enemy.wepTipWorld[2]; lp[o + 3] = 5.5;
      lc[o] = enemy.glowCol[0]; lc[o + 1] = enemy.glowCol[1]; lc[o + 2] = enemy.glowCol[2]; lc[o + 3] = 3.0;
      nL++;
    } else if (enemy && enemy.state !== 'dead') {
      const o = nL * 4;
      lp[o] = enemy.x; lp[o + 1] = 1.45 * enemy.sy; lp[o + 2] = enemy.z; lp[o + 3] = 5.5;
      lc[o] = enemy.glowCol[0]; lc[o + 1] = enemy.glowCol[1]; lc[o + 2] = enemy.glowCol[2]; lc[o + 3] = 1.15;
      nL++;
    }

    // The fire that dominates the fighters casts their detailed shadow; the frustum hugs both of them
    const f = envObj.focus;
    const near = enemy && fixedPose !== 2 && screen !== 'title' && enemy.deadTimer < 2.6 && Math.hypot(enemy.x - player.x, enemy.z - player.z) < 7 ? 0.5 : 0;
    if (fixedPose === 4) { f[0] = enemy.x; f[2] = enemy.z; } else {
      const hx = aa[0], hz = aa[2];
      f[0] = near ? lerp(hx, enemy.x, near) : hx; f[2] = near ? lerp(hz, enemy.z, near) : hz;
    }
    f[1] = 1.15; f[3] = near ? 1.75 + Math.hypot(enemy.x - player.x, enemy.z - player.z) * 0.5 : 1.75;
    let best = 0;
    envObj.key = -1;
    for (let i = 0; i < nL; i++) {
      const o = i * 4, dx = lp[o] - f[0], dy = lp[o + 1] - 1.2, dz = lp[o + 2] - f[2], d2 = dx * dx + dy * dy + dz * dz;
      const e = lc[o + 3] * (i === envObj.key ? 1.15 : 1) / (1 + 0.25 * d2);
      if (d2 > 2.4 && lc[o + 3] > 4 && e > best) { best = e; envObj.key = i; }
    }

    const shX = shakeMag > 0.001 ? Math.sin(time * 62) * shakeMag : 0;
    const shY = shakeMag > 0.001 ? Math.cos(time * 53) * shakeMag * 0.7 : 0;
    envObj.camX = camCurX + shX; envObj.camY = camCurY + shY; envObj.camZ = camCurZ;
    envObj.lookX = camLookX; envObj.lookY = camLookY; envObj.lookZ = camLookZ;
    if (fixedPose >= 1 && fixedPose <= 6) applyFixedPose(fixedPose);
    if (freeCam) { envObj.camX = freeCam[0]; envObj.camY = freeCam[1]; envObj.camZ = freeCam[2]; envObj.lookX = freeCam[3]; envObj.lookY = freeCam[4]; envObj.lookZ = freeCam[5]; }

    const b = room.biome;
    envObj.time = time;
    for (let i = 0; i < 3; i++) { envObj.sunCol[i] = b.sun[i] * SUN_K; envObj.stone[i] = b.stone[i]; }
    const gs = (b.sky[0] + b.sky[1] + b.sky[2]) / 3, gm = (b.sun[0] + b.sun[1] + b.sun[2]) / 3 * SUN_K;
    for (let i = 0; i < 3; i++) { envObj.skyCol[i] = lerp(gs, b.sky[i], 0.6); envObj.sunCol[i] = lerp(gm, envObj.sunCol[i], 0.62); }
    envObj.groundCol[0] = b.ground[0]; envObj.groundCol[1] = b.ground[1]; envObj.groundCol[2] = b.ground[2];
    envObj.fogCol[0] = b.fog[0]; envObj.fogCol[1] = b.fog[1]; envObj.fogCol[2] = b.fog[2];
    envObj.fogDens = b.fogDens;
    envObj.room[0] = room.halfW; envObj.room[1] = room.ceilH; envObj.room[2] = room.halfD;
    envObj.wetness = b.wetness; envObj.doorOpen = room.doorOpen;
    envObj.numLights = nL; envObj.damagePulse = damagePulse; envObj.fade = fadeVal;
    envObj.exposure = EXPO * Math.pow(0.125 / (b.stone[0] * 0.3 + b.stone[1] * 0.6 + b.stone[2] * 0.1 + 0.055), 0.5);

    const f0 = envObj.lookX - envObj.camX, f1 = envObj.lookY - envObj.camY, f2 = envObj.lookZ - envObj.camZ;
    const fl = Math.hypot(f0, f1, f2) || 1;
    const fx = f0 / fl, fy = f1 / fl, fz = f2 / fl;
    let rx = -fz, rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    renderer.setCameraBasis(rx, 0, rz, ux, uy, uz, envObj.camX, envObj.camY, envObj.camZ);

    submitSlashRibbon();

    // Low-lying atmospheric mist puffs spilling smoothly down the stone steps out of the Dark Souls Fog Gate
    if (!renderer.isLowGfx() && room.doorOpen > 0.25) {
      for (let m = 0; m < 14; m++) {
        const ph = (time * 0.16 + m * 0.19) % 1.0;
        const mx = Math.sin(m * 2.7 + time * 0.32) * 0.88;
        const my = (m < 8 ? 0.32 + (m % 3) * 0.18 : 0.95 + (m % 3) * 0.52) + Math.sin(time + m) * 0.08;
        const mz = -room.halfD - 1.35 + ph * 1.9;
        const fa = Math.sin(ph * PI) * 0.070 * room.doorOpen;
        renderer.pushSprite(mx, my, mz, 1.25 + (m % 2) * 0.45, 0.24, 0.36, 0.48, fa);
      }
    }

    // Organic flickering pointed flame tongues cleanly seated atop coals & wall sconces + rising smoke wisps & alcove candles
    const lowGfxFx = renderer.isLowGfx();
    for (let i = 0; i < room.torches.length; i++) {
      const t = room.torches[i];
      if (t.isBrazier) {
        renderer.pushFlame(t.x, t.y - 0.26, t.z, 0.27, 0.68, t.col[0], t.col[1], t.col[2], time + i * 1.7);
        renderer.pushFlame(t.x - 0.10, t.y - 0.26, t.z + 0.04, 0.20, 0.52, t.col[0], t.col[1] * 0.9, t.col[2] * 0.8, time * 1.15 + i * 3.1 + 1.2);
        renderer.pushFlame(t.x + 0.10, t.y - 0.26, t.z - 0.04, 0.19, 0.48, t.col[0], t.col[1] * 0.85, t.col[2] * 0.7, time * 0.92 + i * 2.3 + 2.4);
        if (!lowGfxFx) {
          for (let w = 0; w < 3; w++) {
            const ph = (time * 0.24 + i * 0.37 + w * 0.333) % 1.0;
            const swX = Math.sin(ph * 5.2 + i + w * 2.1) * (0.08 + ph * 0.18);
            const swZ = Math.cos(ph * 4.4 + i * 1.7 + w) * (0.08 + ph * 0.16);
            const wa = Math.sin(ph * PI) * 0.052;
            renderer.pushSprite(t.x + swX, t.y + 0.42 + ph * 1.85, t.z + swZ, 0.28 + ph * 0.42, 0.08, 0.072, 0.082, wa);
          }
        }
      } else {
        renderer.pushFlame(t.x, t.y - 0.02, t.z, 0.11, 0.32, t.col[0], t.col[1], t.col[2], time + i * 2.1);
      }
    }
    if (!lowGfxFx && room.candles) {
      for (let i = 0; i < room.candles.length; i++) {
        const c = room.candles[i];
        renderer.pushFlame(c.x, c.y, c.z, 0.036, 0.105, c.col[0], c.col[1] * 0.90, c.col[2] * 0.60, time * 1.15 + i * 2.37);
      }
    }

    // Velocity-stretched molten streaks for fast combat sparks & embers (ZERO + pixel crosses!)
    for (let i = 0; i < MAX_P; i++) {
      if (!pActive[i]) continue;
      const frac = pLife[i] / pMaxLife[i];
      const spd = Math.hypot(pvx[i], pvy[i], pvz[i]);
      if (spd > 1.35 && pSize[i] < 0.075) {
        const w = Math.max(0.0045, pSize[i] * 0.36 * (0.5 + 0.5 * frac));
        const len = clamp(spd * 0.045, 0.06, 0.34) * (0.4 + 0.6 * frac);
        renderer.pushStreak(px[i], py[i], pz[i], pvx[i], pvy[i], pvz[i], w, len, pr[i], pg[i], pb[i], frac * pAlpha[i]);
      } else {
        renderer.pushSprite(px[i], py[i], pz[i], pSize[i] * (0.4 + 0.6 * frac), pr[i], pg[i], pb[i], frac * pAlpha[i]);
      }
    }

    renderer.renderFrame(envObj);
  }

  // HUD writes only what changed: no per-frame strings, no style recalculation while nothing moves
  let hudFlask = -1, hudFlaskM = -1, hudPad = null;
  function setBar(el, v) { const k = Math.round(v * 1000); if (el.bar !== k) { el.bar = k; el.style.transform = `scaleX(${k / 1000})`; } }
  function setShow(el, v) { if (el.shw !== v) { el.shw = v; el.style.display = v; } }
  function setText(el, v) { if (el.txt !== v) { el.txt = v; el.textContent = v; } }

  function updateHud() {
    // Hide HUD on menus AND on pure close-up model inspection poses (2 & 4)
    const showHud = screen === 'play' && fixedPose !== 2 && fixedPose !== 4;
    setShow(ui.hud, showHud ? 'block' : 'none');
    if (!showHud) { setShow(ui.reticle, 'none'); return; }

    setBar(ui.hpFill, player.hp / player.maxHp);
    setBar(ui.hpTrail, player.displayHp / player.maxHp);
    setBar(ui.spFill, player.sp / player.maxSp);
    setBar(ui.spTrail, player.displaySp / player.maxSp);
    if (player.flasks !== hudFlask || player.maxFlasks !== hudFlaskM) ui.flaskCount.textContent = `${hudFlask = player.flasks}/${hudFlaskM = player.maxFlasks}`;

    if (enemy && enemy.state !== 'dead' && enemy.hp > 0) {
      setShow(ui.enemyHud, 'block');
      setBar(ui.enemyHp, enemy.hp / enemy.maxHp);
      setBar(ui.enemyTrail, enemy.displayHp / enemy.maxHp);
      setBar(ui.enemyPosture, enemy.posture / enemy.maxPosture);
    } else {
      setShow(ui.enemyHud, 'none');
      setBar(ui.enemyHp, 0);
      setBar(ui.enemyTrail, 0);
    }

    if (lockedOn && enemy && enemy.state !== 'dead') {
      const ok = projectPoint(projOut, renderer.matVP, enemy.tm[12] + enemy.tm[4] * 0.36, enemy.tm[13] + enemy.tm[5] * 0.36, enemy.tm[14] + enemy.tm[6] * 0.36);
      if (ok && projOut[2] < 1.0 && Math.abs(projOut[0]) <= 1.05 && Math.abs(projOut[1]) <= 1.05) {
        const sx = (projOut[0] * 0.5 + 0.5) * window.innerWidth;
        const sy = (1 - (projOut[1] * 0.5 + 0.5)) * window.innerHeight;
        setShow(ui.reticle, 'block');
        ui.reticle.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      } else setShow(ui.reticle, 'none');
    } else setShow(ui.reticle, 'none');

    // The key list steps aside after the first victory
    ui.hints.style.opacity = kills ? 0 : '';
    if (input.state.mode === 'gp') {
      setText(ui.hints, 'RB Ataque · RT Pesado · LB Escudo · LT Parry · B Rolar · R3 Alvo · X Cura · Start Menu');
    } else {
      setText(ui.hints, 'WASD Mover · Esq/J Ataque · Q/K Pesado · Dir/L Escudo · Espaço Rolar · Tab/F Alvo · R Cura · Esc Menu');
    }
    setShow(ui.gpToast, input.state.gamepadConnected ? 'inline-block' : 'none');
    const pad = input.state.gamepadConnected ? input.state.gamepadName : '';
    if (hudPad !== pad) { hudPad = pad; ui.gpStatus.textContent = hudPad ? `Conectado: ${hudPad.slice(0, 34)}` : 'Nenhum controle detectado (conecte e aperte um botão)'; }
  }

  function openScreen(next) {
    if (next === 'controls' || next === 'options') prevMenuScreen = screen;
    screen = next;
    ui.menuTitle.style.display = next === 'title' ? 'flex' : 'none';
    ui.menuPause.style.display = next === 'pause' ? 'flex' : 'none';
    ui.menuControls.style.display = next === 'controls' ? 'flex' : 'none';
    ui.menuOptions.style.display = next === 'options' ? 'flex' : 'none';
    ui.menuCards.style.display = next === 'cards' ? 'flex' : 'none';
    ui.menuDead.style.display = next === 'dead' ? 'flex' : 'none';
    if (next === 'play') fixedPose = 0;
    else input.releaseLock();
    if (next === 'dead') {
      ui.deadStats.textContent = `Sala alcançada: ${roomIndex + 1} · Inimigos derrotados: ${kills} · Parries perfeitos: ${parries} · Semente #${runSeed}`;
    }
    updateHud();
  }

  function bindBtn(id, fn) {
    const el = $(id);
    if (el) el.addEventListener('click', () => { audio.unlock(); audio.uiClick(); fn(); });
  }
  bindBtn('cls-warrior', () => applyPlayerClass('warrior', true));
  bindBtn('cls-mage', () => applyPlayerClass('mage', true));
  bindBtn('cls-archer', () => applyPlayerClass('archer', true));
  for (let i = 0; i < 3; i++) {
    ui.cardBtns[i].addEventListener('click', () => pickCard(i));
    ui.cardBtns[i].addEventListener('mouseenter', () => { if (cardPick < 0) focusCard(i); });
  }
  bindBtn('btn-play', () => { openScreen('play'); input.requestLock(); });
  bindBtn('btn-new-seed', () => { runSeed = ((Date.now() ^ (Math.random() * 999999)) >>> 0) & 0xFFFFF; loadRoom(0, false); openScreen('play'); input.requestLock(); });
  bindBtn('btn-controls', () => openScreen('controls'));
  bindBtn('btn-options', () => openScreen('options'));
  bindBtn('btn-resume', () => { openScreen('play'); input.requestLock(); });
  bindBtn('btn-restart', () => { loadRoom(0, false); openScreen('play'); input.requestLock(); });
  bindBtn('btn-p-controls', () => openScreen('controls'));
  bindBtn('btn-p-options', () => openScreen('options'));
  bindBtn('btn-to-title', () => { loadRoom(0, false); openScreen('title'); });
  bindBtn('btn-back-ctrl', () => openScreen(prevMenuScreen));
  bindBtn('btn-back-opt', () => openScreen(prevMenuScreen));
  bindBtn('btn-retry', () => { loadRoom(0, false); openScreen('play'); input.requestLock(); });
  bindBtn('btn-retry-seed', () => { runSeed = ((Date.now() ^ (Math.random() * 999999)) >>> 0) & 0xFFFFF; loadRoom(0, false); openScreen('play'); input.requestLock(); });

  ui.optVol.addEventListener('input', () => { audio.unlock(); audio.setVolume(parseFloat(ui.optVol.value)); });
  ui.optSens.addEventListener('input', () => { input.setSensitivity(parseFloat(ui.optSens.value)); });
  ui.optQual.addEventListener('change', () => { renderer.setQuality(parseInt(ui.optQual.value, 10)); });
  ui.optPerf.addEventListener('change', () => { showPerf = ui.optPerf.checked; ui.perf.style.display = showPerf ? 'block' : 'none'; });

  canvas.addEventListener('click', () => {
    if (screen === 'play') { audio.unlock(); if (!input.isPointerLocked()) input.requestLock(); }
  });

  function handleMenuGamepad(inp) {
    if (screen === 'play') return;
    if (screen === 'cards') {
      if (cardPick >= 0) {
        if (time - cardT > 0.36) { chooseCard(cardPick); cardPick = -1; input.requestLock(); }
        return;
      }
      if (inp.pickCard) { pickCard(inp.pickCard - 1); return; }
      let cIdx = 0;
      for (let i = 0; i < 3; i++) if (ui.cardBtns[i].classList.contains('focus')) cIdx = i;
      if (inp.navRight) cIdx = (cIdx + 1) % 3;
      if (inp.navLeft) cIdx = (cIdx + 2) % 3;
      focusCard(cIdx);
      if (inp.navConfirm) pickCard(cIdx);
      return;
    }
    const panel = screen === 'title' ? ui.menuTitle :
                  screen === 'pause' ? ui.menuPause :
                  screen === 'controls' ? ui.menuControls :
                  screen === 'options' ? ui.menuOptions : ui.menuDead;
    const btns = panel.querySelectorAll('.btn-list button, .card > button');
    if (!btns.length) return;
    if (screen === 'title' && (inp.navLeft || inp.navRight)) {
      const order = ['warrior', 'mage', 'archer'];
      const cur = order.indexOf(player.classId);
      const nxt = order[(cur + (inp.navRight ? 1 : 2)) % 3];
      audio.uiClick(); applyPlayerClass(nxt, true);
      return;
    }
    let idx = 0;
    for (let i = 0; i < btns.length; i++) if (btns[i].classList.contains('focus')) idx = i;
    if (inp.navDown) idx = (idx + 1) % btns.length;
    if (inp.navUp) idx = (idx - 1 + btns.length) % btns.length;
    for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('focus', i === idx);
    if (inp.navConfirm) { audio.unlock(); audio.uiClick(); btns[idx].click(); }
    else if (inp.navBack) {
      if (screen === 'pause') openScreen('play');
      else if (screen === 'controls' || screen === 'options') openScreen(prevMenuScreen);
    }
  }

  // One scale for the whole interface, so it reads the same at 720p and at 1440p
  const fitUi = () => document.documentElement.style.setProperty('--z', Math.max(1, Math.min(window.innerHeight / 860, window.innerWidth / 1450)).toFixed(3));
  window.addEventListener('resize', fitUi); fitUi();

  loadRoom(0, false);
  openScreen('title');

  let lastTs = performance.now();
  let accum = 0;
  const FIXED_DT = 1 / 60;
  let perfUpdateAccum = 0;
  let qLock = false, qLight = false, qHeavy = false, qRoll = false, qHeal = false, qParry = false, qBlock = false;

  function loop(now) {
    requestAnimationFrame(loop);
    const frameMs = Math.min(100, Math.max(0.1, now - lastTs));
    lastTs = now;

    frameTimes[frameIdx] = frameMs;
    frameIdx = (frameIdx + 1) % PERF_N;
    if (frameSamples < PERF_N) frameSamples++;

    const dt = frameMs * 0.001;
    const inp = input.poll(dt, screen === 'play');
    if (inp.lockToggle) qLock = true;
    if (inp.lightAtk) qLight = true;
    if (inp.heavyAtk) qHeavy = true;
    if (inp.roll) qRoll = true;
    if (inp.heal) qHeal = true;
    if (inp.parryPressed) qParry = true;
    if (inp.blockPressed) qBlock = true;

    if (inp.mute) { const m = audio.toggleMute(); showCallout(m ? 'SOM DESLIGADO' : 'SOM LIGADO', '#d8d0c0'); }
    if (inp.perfToggle) { showPerf = !showPerf; ui.optPerf.checked = showPerf; ui.perf.style.display = showPerf ? 'block' : 'none'; }
    if (inp.camPose !== 0 && screen === 'play') {
      fixedPose = inp.camPose < 0 ? 0 : (fixedPose === inp.camPose ? 0 : inp.camPose);
    }
    if (inp.pause) {
      if (screen === 'play') openScreen('pause');
      else if (screen === 'pause') openScreen('play');
      else if (screen === 'controls' || screen === 'options') openScreen(prevMenuScreen);
    } else if (screen !== 'play') {
      handleMenuGamepad(inp);
    }

    // Fixed-timestep simulation with latched edge triggers (prevents dropped presses at >60 FPS!)
    accum = Math.min(accum + dt, 0.1);
    while (accum >= FIXED_DT) {
      inp.lockToggle = qLock; inp.lightAtk = qLight; inp.heavyAtk = qHeavy;
      inp.roll = qRoll; inp.heal = qHeal; inp.parryPressed = qParry; inp.blockPressed = qBlock;
      // A press made during hitstop stays latched until a step that really reads it, and is read only once
      const held = hitstop > 0;
      stepSim(FIXED_DT, inp); animateAll();
      if (!held) qLock = qLight = qHeavy = qRoll = qHeal = qParry = qBlock = false;
      inp.lockToggle = inp.lightAtk = inp.heavyAtk = inp.roll = inp.heal = inp.parryPressed = inp.blockPressed = false;
      accum -= FIXED_DT;
    }

    renderScene();
    updateHud();

    perfUpdateAccum += dt;
    if (showPerf && perfUpdateAccum > 0.35 && frameSamples > 0) {
      perfUpdateAccum = 0;
      let sum = 0, mx = 0;
      for (let i = 0; i < frameSamples; i++) { sum += frameTimes[i]; if (frameTimes[i] > mx) mx = frameTimes[i]; }
      const avg = sum / frameSamples;
      const [rw, rh] = renderer.getSize();
      ui.perf.textContent = `${(1000 / avg).toFixed(0)} FPS | avg ${avg.toFixed(1)} ms | max ${mx.toFixed(1)} ms | ${rw}×${rh}`;
    }
  }
  requestAnimationFrame(loop);

  window.__GAME__ = {
    start(seed) { if (seed !== undefined) runSeed = seed >>> 0; loadRoom(0, false); openScreen('play'); },
    openMenu(name) { openScreen(name); },
    setClass(clsId) { applyPlayerClass(clsId, true); renderScene(); updateHud(); },
    equipWeapon(wepId) { equipWeapon(wepId); renderScene(); updateHud(); },
    setQuality(q) { renderer.setQuality(q); renderScene(); },
    openCards() { openCardDraft(); renderScene(); updateHud(); },
    pickCard(idx) { chooseCard(idx); renderScene(); updateHud(); },
    setPose(p) {
      fixedPose = p;
      damagePulse = 0; hitstop = 0; shakeMag = 0;
      player.hitFlash = 0; player.snapPose = true;
      if (enemy) { enemy.hitFlash = 0; enemy.snapPose = true; }
      if (p === 2) {
        trailAlpha = 0; trailCount = 0; eTrailAlpha = 0; eTrailCount = 0; ringLife = 0;
        player.x = 0; player.z = room.halfD - 5.95; player.yaw = PI;
        player.vx = 0; player.vz = 0; player.state = 'idle'; player.blocking = false;
      } else if (p === 4 && enemy) {
        trailAlpha = 0; trailCount = 0; eTrailAlpha = 0; eTrailCount = 0; ringLife = 0;
        enemy.x = 0; enemy.z = -room.halfD * 0.16; enemy.yaw = 0;
        enemy.vx = 0; enemy.vz = 0; enemy.state = 'idle';
      }
      renderScene(); updateHud();
    },
    setCombatShowcase() {
      openScreen('play');
      fixedPose = 0; damagePulse = 0; hitstop = 0; shakeMag = 0;
      calloutTimer = 0; ui.callout.classList.remove('show');
      doorBannerTimer = 0; ui.doorBanner.style.opacity = '0';
      player.x = -0.55; player.z = 1.50; player.yaw = Math.atan2(0.93, -2.5);
      player.vx = 0; player.vz = 0; player.state = 'idle'; player.stateTimer = 0; player.snapPose = true;
      player.hp = player.maxHp; player.displayHp = player.maxHp; player.sp = player.maxSp; player.hitFlash = 0;
      enemy.x = 0.38; enemy.z = -1.00; enemy.yaw = Math.atan2(-0.93, 2.5);
      enemy.vx = 0; enemy.vz = 0; enemy.hitFlash = 0; enemy.snapPose = true;
      lockedOn = true;
      player.forceBlockTimer = 0.95;
      player.blocking = player.weapon.canBlock;
      enemy.state = 'windup';
      enemy.atk = enemy.archetype.attacks[2] || enemy.archetype.attacks[0];
      enemy.stateTimer = enemy.atk.wind * 0.96;
      const dx = enemy.x - player.x, dz = enemy.z - player.z;
      camYaw = Math.atan2(-dx, -dz); camPitch = 0.35;
      camCurX = player.x + Math.sin(camYaw) * Math.cos(camPitch) * 5.65 + Math.cos(camYaw) * 1.55;
      camCurY = 2.08 + Math.sin(camPitch) * 5.65;
      camCurZ = player.z + Math.cos(camYaw) * Math.cos(camPitch) * 5.65 - Math.sin(camYaw) * 1.55;
      camLookX = lerp(player.x, enemy.x, 0.56);
      camLookY = 1.34;
      camLookZ = lerp(player.z, enemy.z, 0.56);
      renderScene();
      updateHud();
    },
    triggerSlashShowcase() {
      openScreen('play');
      fixedPose = 0; damagePulse = 0; hitstop = 0; shakeMag = 0;
      calloutTimer = 0; ui.callout.classList.remove('show');
      doorBannerTimer = 0; ui.doorBanner.style.opacity = '0';
      player.x = -0.78; player.z = 1.85; player.yaw = Math.atan2(1.26, -3.0);
      player.vx = 0; player.vz = 0; player.snapPose = true;
      enemy.x = 0.48; enemy.z = -1.15; enemy.yaw = Math.atan2(-1.26, 3.0);
      enemy.vx = 0; enemy.vz = 0; enemy.snapPose = true;
      lockedOn = true;
      startPlayerAttack(true);
      // Clear hitstop inside loop so 11-12 dense live blade-anchored trail points populate cleanly to peak mid-swing!
      enemy.state = 'idle'; enemy.stateTimer = 9; ringLife = 0; eTrailCount = 0;
      for (let k = 0; k < 22; k++) { hitstop = 0; stepSim(FIXED_DT, input.state); animateAll(); }
      // Visible stagger reaction + dense blazing golden-white 3D slash ribbon + molten impact sparks + frozen 3/4 lateral camera!
      enemy.hitFlash = 0.85; enemy.state = 'stagger'; enemy.stateTimer = 1.8;
      trailAlpha = 1.0; trailHeavy = true;
      for (let i = 0; i < MAX_P; i++) if (pActive[i] && pGrav[i] < -1.0) pActive[i] = 0;
      animateCharacter(player, true, time, 0); enemy.snapPose = true;
      const bw = player.wepBaseWorld, tw = player.wepTipWorld, ix = lerp(bw[0], tw[0], 0.8);
      const iy = lerp(bw[1], tw[1], 0.8);
      const iz = lerp(bw[2], tw[2], 0.8);
      for (let i = 0; i < 38; i++) {
        const sp = fxRng.range(2.4, 4.8);
        const svx = fxRng.range(-0.55, 1.25) * sp;
        const svy = fxRng.range(0.15, 0.95) * sp;
        const svz = fxRng.range(-0.95, 0.40) * sp;
        spawnParticle(
          ix + fxRng.range(-0.09, 0.09), iy + fxRng.range(-0.09, 0.09), iz + fxRng.range(-0.09, 0.09),
          svx, svy, svz, 1.90, 1.18, 0.42,
          fxRng.range(0.22, 0.38), fxRng.range(0.030, 0.044), -8.5, 0.98
        );
      }
      combatLight = 1.55;
      combatLightPos[0] = ix; combatLightPos[1] = 1.35; combatLightPos[2] = iz;
      combatLightCol[0] = 1.0; combatLightCol[1] = 0.78; combatLightCol[2] = 0.32;
      hitstop = 0; shakeMag = 0;
      fixedPose = 8;
      const mx = (player.x + enemy.x) * 0.5, mz = (player.z + enemy.z) * 0.5;
      camCurX = mx + 2.85; camCurY = 2.08; camCurZ = mz + 3.22;
      camLookX = mx; camLookY = 1.24; camLookZ = mz;
      renderScene();
      updateHud();
    },
    setupMageShowcase() {
      openScreen('play'); fixedPose = 0; damagePulse = 0; hitstop = 0;
      applyPlayerClass('mage', true); equipWeapon('staff_ice');
      player.x = -0.8; player.z = 2.6; player.yaw = Math.atan2(1.2, -4.1); player.snapPose = true;
      enemy.x = 0.4; enemy.z = -1.5; enemy.yaw = Math.atan2(-1.2, 4.1);
      enemy.vineTimer = 0; enemy.slowTimer = 0; enemy.shockTimer = 0;
      enemy.freezeTimer = 2.5; enemy.hitFlash = 0; enemy.snapPose = true;
      lockedOn = true; startPlayerAttack(false);
      for (let k = 0; k < 14; k++) { stepSim(FIXED_DT, input.state); animateAll(); }
      camCurX = 2.3; camCurY = 2.15; camCurZ = 3.9;
      camLookX = -0.15; camLookY = 1.25; camLookZ = 0.4;
      renderScene(); updateHud();
    },
    setupArcherVineShowcase() {
      openScreen('play'); fixedPose = 0; damagePulse = 0; hitstop = 0;
      calloutTimer = 0; ui.callout.classList.remove('show');
      doorBannerTimer = 0; ui.doorBanner.style.opacity = '0';
      applyPlayerClass('archer', true); equipWeapon('bow_vine');
      player.x = -0.35; player.z = 2.05;
      enemy.x = 0.65; enemy.z = -1.35;
      player.yaw = Math.atan2(enemy.x - player.x, enemy.z - player.z);
      enemy.yaw = Math.atan2(player.x - enemy.x, player.z - enemy.z);
      player.vx = 0; player.vz = 0; enemy.vx = 0; enemy.vz = 0;
      enemy.freezeTimer = 0; enemy.slowTimer = 0; enemy.shockTimer = 0;
      enemy.vineTimer = 2.6; enemy.hitFlash = 0; enemy.snapPose = true;
      lockedOn = true; startPlayerAttack(false);
      // Advance to exact 98% peak bow draw (bowDrawing === true, just before arrow release at t=0.42)
      for (let k = 0; k < 11; k++) { stepSim(FIXED_DT, input.state); animateAll(); }
      player.snapPose = true; enemy.snapPose = true;
      fixedPose = 7;
      // Pulled back cleanly so Draven's full giant war-mace + horned helm AND Archer's full boots/bow/arrow fit 1920x1080!
      camCurX = -5.05; camCurY = 2.12; camCurZ = 3.20;
      camLookX = 0.08; camLookY = 1.42; camLookZ = 0.25;
      renderScene(); updateHud();
    },
    defeatEnemyNow(openCardsFlag) {
      if (enemy && enemy.state !== 'dead') {
        enemy.hp = 0; killEnemy(!!openCardsFlag);
        for (let k = 0; k < 120; k++) { stepSim(FIXED_DT, input.state); animateAll(); }
        renderScene(); updateHud();
      }
    },
    alignToDoor() {
      player.x = 0; player.z = -room.halfD + 2.8; player.yaw = PI;
      camYaw = 0; camPitch = 0.34;
      renderScene();
    },
    advanceRoom() {
      loadRoom(roomIndex + 1, true); openScreen('play');
      for (let k = 0; k < 15; k++) { stepSim(FIXED_DT, input.state); animateAll(); }
      renderScene(); updateHud();
    },
    step(n) {
      for (let i = 0; i < (n || 1); i++) { stepSim(FIXED_DT, input.state); animateAll(); }
      renderScene(); updateHud();
    },
    // Re-render the frozen instant so temporal passes converge (used by captures)
    settle(n) { for (let i = 0; i < (n || 1); i++) renderScene(); },
    gfx: renderer,
    // Free inspection camera [eye xyz, target xyz] or null, and the live actors (animation sheets, perf run)
    view(v) { freeCam = v; },
    actors: () => [player, enemy],
    getState() {
      let sum = 0, mx = 0;
      const sorted = [];
      for (let i = 0; i < frameSamples; i++) {
        sum += frameTimes[i];
        if (frameTimes[i] > mx) mx = frameTimes[i];
        sorted.push(frameTimes[i]);
      }
      sorted.sort((a, b) => a - b);
      const p99 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))] : 0;
      return {
        screen, roomIndex, biome: room.biome.name, layoutType: room.layoutType, seed: runSeed, kills, parries,
        lockedOn, doorUnlocked: room.doorUnlocked, doorOpen: room.doorOpen, roomHalfD: room.halfD,
        lowGfx: renderer.isLowGfx(),
        colliders: room.colliders.map((c) => ({ x: c.x, z: c.z, r: c.r })),
        cards: activeCards.map((c) => ({ kind: c.kind, title: c.title, id: c.kind === 'wep' ? c.wep.id : c.id })),
        player: {
          x: player.x, z: player.z, hp: player.hp, maxHp: player.maxHp, sp: player.sp,
          classId: player.classId, weaponId: player.weaponId, canBlock: player.weapon.canBlock, atkDur: player.atkDur,
          state: player.state, blocking: player.blocking, flasks: player.flasks
        },
        enemy: enemy ? {
          name: enemy.name, archetype: enemy.archetype.id,
          x: enemy.x, z: enemy.z, hp: enemy.hp, maxHp: enemy.maxHp, state: enemy.state,
          attackCount: enemy.attackCount || 0, atkName: enemy.atk ? enemy.atk.name : '',
          freezeTimer: enemy.freezeTimer, slowTimer: enemy.slowTimer, shockTimer: enemy.shockTimer, vineTimer: enemy.vineTimer
        } : null,
        perf: { avgMs: frameSamples ? sum / frameSamples : 0, p99Ms: p99, maxMs: mx }
      };
    }
  };
})();
