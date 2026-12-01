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
  const MAX_TRAIL = 16;
  const tBx = new Float32Array(MAX_TRAIL), tBy = new Float32Array(MAX_TRAIL), tBz = new Float32Array(MAX_TRAIL);
  const tTx = new Float32Array(MAX_TRAIL), tTy = new Float32Array(MAX_TRAIL), tTz = new Float32Array(MAX_TRAIL);
  let trailCount = 0, trailAlpha = 0, trailHeavy = false;
  const nullRenderer = { submitMesh() {} };

  function pushTrailSample(bx, by, bz, tx, ty, tz) {
    if (trailCount < MAX_TRAIL) {
      tBx[trailCount] = bx; tBy[trailCount] = by; tBz[trailCount] = bz;
      tTx[trailCount] = tx; tTy[trailCount] = ty; tTz[trailCount] = tz;
      trailCount++;
    } else {
      for (let i = 0; i < MAX_TRAIL - 1; i++) {
        tBx[i] = tBx[i + 1]; tBy[i] = tBy[i + 1]; tBz[i] = tBz[i + 1];
        tTx[i] = tTx[i + 1]; tTy[i] = tTy[i + 1]; tTz[i] = tTz[i + 1];
      }
      const k = MAX_TRAIL - 1;
      tBx[k] = bx; tBy[k] = by; tBz[k] = bz;
      tTx[k] = tx; tTy[k] = ty; tTz[k] = tz;
    }
  }

  const fxRng = createRng(99173);
  const projOut = new Float32Array(3);
  const camArr = new Float32Array(3);
  const matStatic = m4Create();
  const matDoor = m4Create();
  const matSeal = m4Create();
  const envObj = {
    camX: 0, camY: 3, camZ: 8, lookX: 0, lookY: 1.4, lookZ: 0,
    fov: 52 * DEG2RAD, time: 0,
    sunDir: new Float32Array([0.22, 0.94, 0.24]),
    sunCol: new Float32Array(3),
    skyCol: new Float32Array(3),
    groundCol: new Float32Array(3),
    fogCol: new Float32Array(3),
    fogDens: 0.036, roomHalfW: 9, roomHalfD: 11, wetness: 0.3, doorOpen: 0,
    numLights: 0, exposure: 1.24, bloomStrength: 0.42, damagePulse: 0, fade: 0
  };

  const warriorMeshes = createWarriorMeshes(gl);

  let screen = 'title';
  let prevMenuScreen = 'title';
  let runSeed = 42137;
  let roomIndex = 0;
  let kills = 0;
  let parries = 0;
  let room = null;
  let enemy = null;
  let lockedOn = false;
  let time = 0;
  let hitstop = 0;
  let shakeMag = 0;
  let damagePulse = 0;
  let combatLight = 0;
  const combatLightPos = new Float32Array(3);
  const combatLightCol = new Float32Array([1.0, 0.82, 0.4]);
  let transition = 0, fadeVal = 0;
  let calloutTimer = 0;
  let doorBannerTimer = 0;

  function showCallout(text, colHex) {
    ui.callout.textContent = text;
    ui.callout.style.color = colHex || '#f2d394';
    ui.callout.classList.add('show');
    calloutTimer = 1.65;
  }

  const player = {
    x: 0, z: 6, vx: 0, vz: 0, yaw: PI,
    radius: 0.56,
    hp: 100, maxHp: 100, displayHp: 100,
    sp: 100, maxSp: 100, displaySp: 100,
    spRegenDelay: 0,
    flasks: 3, maxFlasks: 3,
    state: 'idle', stateTimer: 0,
    atkDur: 0.5, rollDur: 0.46,
    comboStep: 0, comboWindow: 0, comboQueued: false,
    atkHeavy: false, atkHitDone: false,
    blocking: false, blockStartTime: -10,
    iframes: 0, rollDx: 0, rollDz: -1,
    walkPhase: 0, stepAccum: 0, hitFlash: 0,
    meshes: warriorMeshes,
    wepTipWorld: new Float32Array(3),
    wepBaseWorld: new Float32Array(3)
  };

  let camYaw = 0, camPitch = 0.34;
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
    lockedOn = false;
    pActive.fill(0);
    trailCount = 0; trailAlpha = 0;

    player.x = 0;
    player.z = room.halfD - 5.95;
    player.vx = 0; player.vz = 0;
    player.yaw = PI;
    player.state = 'idle'; player.stateTimer = 0;
    player.blocking = false; player.iframes = 0; player.hitFlash = 0;

    if (!keepPlayerStats) {
      player.hp = player.maxHp; player.displayHp = player.maxHp;
      player.sp = player.maxSp; player.displaySp = player.maxSp;
      player.flasks = player.maxFlasks;
      kills = 0; parries = 0;
    } else {
      player.hp = Math.min(player.maxHp, player.hp + 25);
      player.sp = player.maxSp;
      player.flasks = (idx % 5 === 0) ? player.maxFlasks : Math.min(player.maxFlasks, player.flasks + 1);
    }

    camYaw = 0; camPitch = 0.34;
    camCurX = player.x + 0.55; camCurY = 3.2; camCurZ = player.z + 4.8;
    camLookX = player.x; camLookY = 1.55; camLookZ = player.z - 2.4;

    // Fine delicate floating crypt ash/dust motes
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

    ui.roomBadge.textContent = `SALA ${roomIndex + 1}`;
    ui.biomeBadge.textContent = room.biome.name;
    ui.killsBadge.textContent = `DERROTADOS: ${kills}`;
    ui.doorStatus.className = 'locked';
    ui.doorStatus.textContent = '● PORTA SELADA';
    ui.seedLabel.textContent = `SEMENTE #${runSeed}`;
    ui.enemyName.textContent = enemy.name;
    ui.enemyHud.style.display = 'block';
    ui.enemyHud.style.opacity = '1';
    ui.doorBanner.className = 'door-banner locked';
    ui.doorBanner.textContent = 'PORTA SELADA — DERROTE O GUARDIÃO DA SALA';
    ui.doorBanner.style.opacity = '1';
    doorBannerTimer = 3.2;
  }

  function startPlayerAttack(heavy) {
    const cost = heavy ? 28 : 15;
    if (player.sp < 8) return;
    player.sp = Math.max(0, player.sp - cost);
    player.spRegenDelay = 0.65;
    player.blocking = false;
    player.state = 'attack';
    player.atkHeavy = heavy;
    player.atkHitDone = false;
    player.comboQueued = false;
    trailCount = 0;
    trailAlpha = 0;
    trailHeavy = heavy || player.comboStep === 2;

    if (heavy) {
      player.comboStep = 2; player.atkDur = 0.72;
    } else {
      player.comboStep = (player.comboWindow > 0) ? ((player.comboStep + 1) % 3) : 0;
      player.atkDur = player.comboStep === 2 ? 0.64 : 0.46;
    }
    player.stateTimer = player.atkDur;
    player.comboWindow = 0;

    if (lockedOn && enemy && enemy.state !== 'dead') {
      player.yaw = Math.atan2(enemy.x - player.x, enemy.z - player.z);
    }
    audio.swordSwing(heavy || player.comboStep === 2);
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
    spawnBurst(player.x, 0.15, player.z, 12, 2.0, 0.45, 0.42, 0.38, 0.06, -2.5);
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

  function damageEnemy(rawDmg, postureDmg, isHeavy) {
    if (!enemy || enemy.state === 'dead') return;
    const isRiposte = enemy.state === 'stagger';
    const dmg = Math.round(rawDmg * (isRiposte ? 2.0 : 1.0));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.posture = Math.max(0, enemy.posture - postureDmg);
    enemy.hitFlash = 1.0;
    hitstop = isRiposte ? 0.095 : (isHeavy ? 0.060 : 0.036);
    shakeMag = isRiposte ? 0.22 : (isHeavy ? 0.14 : 0.08);

    const dx = enemy.x - player.x, dz = enemy.z - player.z;
    const d = Math.hypot(dx, dz) || 1;
    enemy.vx += (dx / d) * (isHeavy ? 4.4 : 2.4);
    enemy.vz += (dz / d) * (isHeavy ? 4.4 : 2.4);

    audio.hitEnemy(isHeavy || isRiposte);
    input.rumble(isHeavy ? 0.7 : 0.35, 0.4, 120);

    const hx = lerp(player.x, enemy.x, 0.65);
    const hz = lerp(player.z, enemy.z, 0.65);
    // Crisp localized forged-steel impact sparks biased along glancing strike tangent!
    const nx = dx / d, nz = dz / d;
    const cnt = isHeavy ? 18 : 12;
    for (let i = 0; i < cnt; i++) {
      const sp = fxRng.range(1.8, 3.8);
      const spread = fxRng.range(-0.75, 0.75);
      const svx = (nx * 0.45 - nz * 0.85 + spread * 0.45) * sp;
      const svy = fxRng.range(0.55, 2.35);
      const svz = (nz * 0.45 + nx * 0.85 + spread * 0.45) * sp;
      spawnParticle(
        hx + fxRng.range(-0.10, 0.10), 1.24 + fxRng.range(-0.10, 0.12), hz + fxRng.range(-0.10, 0.10),
        svx, svy, svz, 1.45, 0.88, 0.30,
        fxRng.range(0.18, 0.34), fxRng.range(0.028, 0.040), -9.0, 0.96
      );
    }
    combatLight = 0.85;
    combatLightPos[0] = hx; combatLightPos[1] = 1.3; combatLightPos[2] = hz;
    combatLightCol[0] = 1.0; combatLightCol[1] = 0.60; combatLightCol[2] = 0.20;

    if (isRiposte) {
      showCallout(`GOLPE CRÍTICO! -${dmg}`, '#ff9440');
      enemy.stateTimer = Math.min(enemy.stateTimer, 0.35);
    } else if (enemy.posture <= 0 && enemy.hp > 0 && enemy.state !== 'stagger') {
      enemy.state = 'stagger'; enemy.stateTimer = 2.0; enemy.posture = enemy.maxPosture;
      showCallout('POSTURA QUEBRADA!', '#ffd26a');
    }
    if (enemy.hp <= 0) killEnemy();
  }

  function killEnemy() {
    enemy.hp = 0; enemy.displayHp = 0;
    enemy.state = 'dead'; enemy.deadTimer = 0;
    lockedOn = false;
    kills++;
    hitstop = 0.11; shakeMag = 0.26;
    audio.enemyDeath();
    input.rumble(1.0, 0.7, 350);

    spawnBurst(enemy.x, 1.15, enemy.z, 52, 4.6, enemy.glowCol[0], enemy.glowCol[1], enemy.glowCol[2], 0.065, 1.6);
    spawnBurst(enemy.x, 0.90, enemy.z, 34, 2.8, 0.45, 0.42, 0.40, 0.08, 0.8);

    // Unlock North Dungeon Gate & clear Enemy HUD cleanly!
    room.doorUnlocked = true;
    audio.doorUnlock();
    spawnBurst(0, 2.1, -room.halfD + 0.35, 38, 4.8, 0.42, 0.85, 1.0, 0.065, -2.5);
    ui.killsBadge.textContent = `DERROTADOS: ${kills}`;
    ui.doorStatus.className = 'unlocked';
    ui.doorStatus.textContent = '✦ PORTA DESTRANCADA';
    ui.enemyHud.style.display = 'none';
    ui.enemyHp.style.width = '0%';
    ui.enemyTrail.style.width = '0%';
    ui.doorBanner.className = 'door-banner unlocked';
    ui.doorBanner.textContent = 'PORTA DESTRANCADA — AVANCE PARA A PRÓXIMA SALA';
    ui.doorBanner.style.opacity = '1';
    doorBannerTimer = 999;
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
      shakeMag = 0.14;
      const sx = player.x + Math.sin(player.yaw) * 0.55, sz = player.z + Math.cos(player.yaw) * 0.55;
      spawnBurst(sx, 1.25, sz, 28, 6.0, 1.0, 0.84, 0.42, 0.048, -9.0);
      combatLight = 0.85;
      combatLightPos[0] = sx; combatLightPos[1] = 1.3; combatLightPos[2] = sz;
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
    player.hitFlash = 1.0; damagePulse = 1.0; hitstop = 0.055; shakeMag = 0.22;
    audio.playerHurt(); input.rumble(0.85, 0.65, 220);
    const d = dist || 1;
    player.vx += (dx / d) * 4.8; player.vz += (dz / d) * 4.8;
    spawnBurst(player.x, 1.2, player.z, 24, 4.8, 0.95, 0.16, 0.12, 0.055, -8.5);

    if (player.hp <= 0) {
      player.state = 'dead'; player.stateTimer = 0; player.blocking = false; lockedOn = false;
      audio.playerDeath();
      setTimeout(() => { if (player.state === 'dead') openScreen('dead'); }, 1150);
    } else if (atk.heavy) {
      player.state = 'stagger'; player.stateTimer = 0.42; player.blocking = false;
    }
  }

  function stepSim(dt, inp) {
    time += dt;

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
      shakeMag = Math.max(0, shakeMag - dt * 0.4);
      return;
    }

    shakeMag = Math.max(0, shakeMag - dt * 1.1);
    damagePulse = Math.max(0, damagePulse - dt * 2.1);
    combatLight = Math.max(0, combatLight - dt * 4.5);
    player.hitFlash = Math.max(0, player.hitFlash - dt * 5.2);
    if (enemy) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 5.2);
    if (trailAlpha > 0) {
      trailAlpha = Math.max(0, trailAlpha - dt * 4.2);
      if (trailAlpha <= 0) trailCount = 0;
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

    // Rising incandescent ember sparks & gentle ambient ash motes from braziers & wall torches
    for (let i = 0; i < room.torches.length; i++) {
      const t = room.torches[i];
      if (fxRng.next() < (t.isBrazier ? 0.42 : 0.20)) {
        spawnParticle(
          t.x + fxRng.range(-0.18, 0.18), t.y - 0.04, t.z + fxRng.range(-0.18, 0.18),
          fxRng.range(-0.45, 0.45), fxRng.range(1.6, 3.0), fxRng.range(-0.45, 0.45),
          1.6, 0.72, 0.16, fxRng.range(0.40, 0.88), fxRng.range(0.022, 0.036), 0.12, 0.92
        );
      }
    }
    if (fxRng.next() < 0.12) {
      spawnParticle(
        fxRng.range(-room.halfW + 1, room.halfW - 1),
        fxRng.range(0.4, room.ceilH - 1),
        fxRng.range(-room.halfD + 1, room.halfD - 1),
        fxRng.range(-0.07, 0.07), fxRng.range(0.04, 0.13), fxRng.range(-0.07, 0.07),
        room.biome.torch[0] * 0.6, room.biome.torch[1] * 0.55, room.biome.torch[2] * 0.5,
        fxRng.range(3.0, 5.5), fxRng.range(0.018, 0.030), 0, 0.28
      );
    }

    for (let i = 0; i < MAX_P; i++) {
      if (!pActive[i]) continue;
      pLife[i] -= dt;
      if (pLife[i] <= 0) { pActive[i] = 0; continue; }
      pvy[i] += pGrav[i] * dt;
      px[i] += pvx[i] * dt; py[i] += pvy[i] * dt; pz[i] += pvz[i] * dt;
      if (py[i] < 0.05) { py[i] = 0.05; pvy[i] *= -0.25; pvx[i] *= 0.6; pvz[i] *= 0.6; }
    }

    // Clean Gothic Nave Title Composition (warrior framed cleanly in far-left third, ZERO objects behind buttons or blocking corners!)
    if (screen !== 'play') {
      if (screen === 'title') {
        const sway = Math.sin(time * 0.24) * 0.35;
        camCurX = 1.65 + sway;
        camCurY = 2.55 + Math.sin(time * 0.36) * 0.08;
        camCurZ = room.halfD - 3.6;
        camLookX = -0.35; camLookY = 1.95; camLookZ = -room.halfD + 0.5;
      }
      return;
    }

    // --- PLAYER UPDATE ---
    if (player.iframes > 0) player.iframes = Math.max(0, player.iframes - dt);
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
      camPitch = lerp(camPitch, 0.34, clamp(dt * 5.0, 0, 1));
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

      const lunge = (t > 0.24 && t < 0.56) ? (player.atkHeavy ? 4.4 : 3.2) : 0;
      player.vx = lerp(player.vx, Math.sin(player.yaw) * lunge, dt * 14);
      player.vz = lerp(player.vz, Math.cos(player.yaw) * lunge, dt * 14);

      const actStart = player.atkHeavy ? 0.34 : 0.28;
      const actEnd = player.atkHeavy ? 0.68 : 0.62;
      if (t >= actStart && t <= actEnd) {
        // Record EXACT world-space steel blade crossguard & tip positions for 100% locked sword trail!
        drawCharacter(nullRenderer, player, true, time);
        pushTrailSample(
          player.wepBaseWorld[0], player.wepBaseWorld[1], player.wepBaseWorld[2],
          player.wepTipWorld[0], player.wepTipWorld[1], player.wepTipWorld[2]
        );
        trailAlpha = 1.0;
        trailHeavy = player.atkHeavy || player.comboStep === 2;

        if (!player.atkHitDone && enemy && enemy.state !== 'dead') {
          const dx = enemy.x - player.x, dz = enemy.z - player.z;
          const dist = Math.hypot(dx, dz);
          const reach = (player.atkHeavy ? 2.80 : 2.50) + enemy.radius;
          const ang = Math.abs(wrapAngle(Math.atan2(dx, dz) - player.yaw));
          if (dist <= reach && ang < 1.35) {
            player.atkHitDone = true;
            const baseDmg = player.atkHeavy ? 42 : (player.comboStep === 2 ? 30 : 22);
            const postDmg = player.atkHeavy ? 48 : (player.comboStep === 2 ? 26 : 16);
            damageEnemy(baseDmg, postDmg, player.atkHeavy || player.comboStep === 2);
          }
        }
      }

      if (player.stateTimer <= 0) {
        player.state = 'idle'; player.comboWindow = 0.42;
        if (player.comboQueued) startPlayerAttack(false);
      }
    } else {
      if (inp.parryPressed && player.sp >= 10) {
        player.sp -= 10; player.spRegenDelay = 0.55;
        player.state = 'parry'; player.stateTimer = 0.34; player.blocking = false;
        audio.swordSwing(false);
      } else if (inp.roll) startPlayerRoll(inp.moveX, inp.moveZ);
      else if (inp.heal) startPlayerHeal();
      else if (inp.heavyAtk) startPlayerAttack(true);
      else if (inp.lightAtk) startPlayerAttack(false);
      else {
        if (inp.blockPressed) player.blockStartTime = time;
        player.blocking = inp.block && player.sp > 1;

        const fX = -Math.sin(camYaw), fZ = -Math.cos(camYaw);
        const rX = Math.cos(camYaw), rZ = -Math.sin(camYaw);
        const moveX = rX * inp.moveX + fX * inp.moveZ;
        const moveZ = rZ * inp.moveX + fZ * inp.moveZ;
        const spd = player.blocking ? 2.75 : 5.05;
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
      player.walkPhase += pSpd * dt * 2.25;
      player.stepAccum += pSpd * dt;
      if (player.stepAccum > 1.85) { player.stepAccum = 0; audio.footstep(false); }
    }

    if (room.doorUnlocked && room.doorOpen > 0.72 && player.z < -room.halfD - 0.75 && transition === 0) {
      transition = 1; audio.uiClick();
    }

    // --- ENEMY AI ---
    if (enemy && enemy.state !== 'dead') {
      const dx = player.x - enemy.x, dz = player.z - enemy.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const toPlayer = Math.atan2(dx, dz);
      const enraged = enemy.isBoss && enemy.hp < enemy.maxHp * 0.5;
      const spdMul = enraged ? 1.22 : 1.0;

      if (enemy.state !== 'stagger') enemy.posture = Math.min(enemy.maxPosture, enemy.posture + 7 * dt);

      if (enemy.state === 'idle') {
        enemy.stateTimer -= dt; enemy.yaw = lerpAngle(enemy.yaw, toPlayer, dt * 4);
        enemy.vx *= 0.85; enemy.vz *= 0.85;
        if (enemy.stateTimer <= 0 || dist < 11.5) enemy.state = 'stalk';
      } else if (enemy.state === 'stagger') {
        enemy.stateTimer -= dt; enemy.vx *= 0.85; enemy.vz *= 0.85;
        if (enemy.stateTimer <= 0) { enemy.state = 'stalk'; enemy.posture = enemy.maxPosture; }
      } else if (enemy.state === 'windup') {
        enemy.stateTimer -= dt * spdMul;
        enemy.yaw = lerpAngle(enemy.yaw, toPlayer, dt * 6.5);
        enemy.vx *= 0.82; enemy.vz *= 0.82;
        if (fxRng.next() < 0.55) {
          spawnParticle(
            enemy.wepTipWorld[0], enemy.wepTipWorld[1], enemy.wepTipWorld[2],
            fxRng.range(-0.6, 0.6), fxRng.range(0.3, 1.0), fxRng.range(-0.6, 0.6),
            enemy.glowCol[0] * 1.4, enemy.glowCol[1] * 1.4, enemy.glowCol[2] * 1.4,
            0.18, 0.048, 0, 0.88
          );
        }
        if (enemy.stateTimer <= 0) {
          enemy.state = 'active'; enemy.stateTimer = enemy.atk.act;
          enemy.atkHitDone = false; audio.swordSwing(enemy.atk.heavy);
        }
      } else if (enemy.state === 'active') {
        enemy.stateTimer -= dt * spdMul;
        enemy.vx = lerp(enemy.vx, Math.sin(enemy.yaw) * enemy.atk.lunge, dt * 14);
        enemy.vz = lerp(enemy.vz, Math.cos(enemy.yaw) * enemy.atk.lunge, dt * 14);
        if (!enemy.atkHitDone && player.state !== 'dead') {
          enemy.atkHitDone = true;
          resolveEnemyStrike(enemy.atk);
          if (enemy.atk.name === 'slam') {
            spawnBurst(enemy.wepTipWorld[0], 0.18, enemy.wepTipWorld[2], 26, 5.4, enemy.glowCol[0], enemy.glowCol[1], enemy.glowCol[2], 0.055, -6.5);
          }
        }
        if (enemy.stateTimer <= 0) { enemy.state = 'recover'; enemy.stateTimer = enemy.atk.rec; }
      } else if (enemy.state === 'recover') {
        enemy.stateTimer -= dt * spdMul; enemy.vx *= 0.84; enemy.vz *= 0.84;
        if (enemy.stateTimer <= 0) { enemy.state = 'stalk'; enemy.stateTimer = fxRng.range(0.35, 0.85); }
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

        if (dist <= enemy.archetype.reach + 0.65 && enemy.stateTimer <= 0 && player.state !== 'dead') {
          const atks = enemy.archetype.attacks;
          enemy.atk = atks[Math.floor(fxRng.next() * atks.length)];
          enemy.state = 'windup'; enemy.stateTimer = enemy.atk.wind;
          audio.enemyTelegraph(enemy.atk.heavy);
        }
      }

      enemy.x += enemy.vx * dt; enemy.z += enemy.vz * dt;
      room.resolveCollision(enemy, enemy.radius);
      const eSpd = Math.hypot(enemy.vx, enemy.vz);
      if (eSpd > 0.35) enemy.walkPhase += eSpd * dt * 2.0;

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
    const rightOff = lockedOn ? 1.32 : 0.35;
    const cRightX = Math.cos(camYaw), cRightZ = -Math.sin(camYaw);
    const desiredX = player.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist + cRightX * rightOff;
    const desiredY = 2.08 + Math.sin(camPitch) * camDist;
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
      targetLX = lerp(player.x, enemy.x, 0.56);
      targetLY = lerp(1.36, 1.38 * enemy.sy, 0.50);
      targetLZ = lerp(player.z, enemy.z, 0.56);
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
      envObj.camX = player.x + 1.56; envObj.camY = 1.68; envObj.camZ = player.z - 2.38;
      envObj.lookX = player.x; envObj.lookY = 1.15; envObj.lookZ = player.z;
    } else if (pose === 3) {
      const mx = (player.x + (enemy ? enemy.x : 0)) * 0.5, mz = (player.z + (enemy ? enemy.z : 0)) * 0.5;
      envObj.camX = mx + 4.2; envObj.camY = 1.95; envObj.camZ = mz + 2.6;
      envObj.lookX = mx; envObj.lookY = 1.38; envObj.lookZ = mz;
    } else if (pose === 4) {
      const ex = enemy ? enemy.x : 0, ez = enemy ? enemy.z : -3;
      const esy = enemy ? enemy.sy : 1.0;
      envObj.camX = ex - 1.88; envObj.camY = 1.72 * Math.min(esy, 1.25); envObj.camZ = ez + 2.95;
      envObj.lookX = ex; envObj.lookY = 1.28 * Math.min(esy, 1.25); envObj.lookZ = ez;
    } else if (pose === 5) {
      envObj.camX = 0.65; envObj.camY = 2.30; envObj.camZ = -room.halfD + 6.4;
      envObj.lookX = 0.0; envObj.lookY = 1.95; envObj.lookZ = -room.halfD - 1.5;
    } else if (pose === 6) {
      envObj.camX = -room.halfW + 1.4; envObj.camY = room.ceilH - 1.6; envObj.camZ = room.halfD - 1.8;
      envObj.lookX = 0.8; envObj.lookY = 1.3; envObj.lookZ = -2.2;
    }
  }

  // World-space Blade-Anchored Slash Ribbon: bell-peaked crescent feathered softly at BOTH tail and leading blade edge!
  function submitSlashRibbon() {
    if (trailAlpha <= 0.02 || trailCount < 2) return;
    const cr = trailHeavy ? 1.42 : 1.08;
    const cg = trailHeavy ? 0.84 : 1.14;
    const cb = trailHeavy ? 0.26 : 1.38;
    const n = trailCount;
    for (let i = 0; i < n - 1; i++) {
      const f0 = i / (n - 1), f1 = (i + 1) / (n - 1);
      const al0 = Math.pow(f0, 1.55) * (1.0 - Math.pow(f0, 6.0) * 0.78) * trailAlpha * 0.74;
      const al1 = Math.pow(f1, 1.55) * (1.0 - Math.pow(f1, 6.0) * 0.78) * trailAlpha * 0.74;
      const b0x = lerp(tBx[i], tTx[i], 0.24), b0y = lerp(tBy[i], tTy[i], 0.24), b0z = lerp(tBz[i], tTz[i], 0.24);
      const rawBx1 = (i === n - 2 && player.state === 'attack') ? player.wepBaseWorld[0] : tBx[i + 1];
      const rawBy1 = (i === n - 2 && player.state === 'attack') ? player.wepBaseWorld[1] : tBy[i + 1];
      const rawBz1 = (i === n - 2 && player.state === 'attack') ? player.wepBaseWorld[2] : tBz[i + 1];
      const tx1 = (i === n - 2 && player.state === 'attack') ? player.wepTipWorld[0]  : tTx[i + 1];
      const ty1 = (i === n - 2 && player.state === 'attack') ? player.wepTipWorld[1]  : tTy[i + 1];
      const tz1 = (i === n - 2 && player.state === 'attack') ? player.wepTipWorld[2]  : tTz[i + 1];
      const b1x = lerp(rawBx1, tx1, 0.24), b1y = lerp(rawBy1, ty1, 0.24), b1z = lerp(rawBz1, tz1, 0.24);
      renderer.pushQuadFx(
        b0x,    b0y,    b0z,
        tTx[i], tTy[i], tTz[i],
        tx1,    ty1,    tz1,
        b1x,    b1y,    b1z,
        cr, cg, cb, al0, al1, -1
      );
    }
  }

  function renderScene() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.resize(window.innerWidth, window.innerHeight, dpr);
    renderer.beginFrame();

    renderer.submitMesh(room.staticMesh, matStatic, 0, 1, 1, 1, true);
    renderer.submitMesh(room.ceilingMesh, matStatic, 0, 1, 1, 1, false);

    m4Identity(matDoor);
    m4Translate(matDoor, matDoor, 0, room.doorOpen * (room.doorH - 0.34), -room.halfD + 0.04);
    renderer.submitMesh(room.doorMesh, matDoor, 0, 1, 1, 1, true);

    if (room.sealAlpha > 0.02) {
      m4Identity(matSeal);
      m4Translate(matSeal, matSeal, 0, 0, -room.halfD + 0.14);
      const sc = 0.85 + 0.15 * room.sealAlpha;
      m4Scale(matSeal, matSeal, sc, sc, sc);
      renderer.submitMesh(room.sealMesh, matSeal, 0, room.sealAlpha, room.sealAlpha, room.sealAlpha, false);
    }

    const aa = renderer.actorsArr;
    if (screen === 'title') {
      // Heroic Title Staging: Warrior stands guard cleanly in far-left third (zero overlap with center menu buttons!)
      const sx0 = player.x, sz0 = player.z, sy0 = player.yaw;
      player.x = -2.55; player.z = 2.0; player.yaw = PI - 0.32;
      drawCharacter(renderer, player, true, time);
      aa[0] = player.x; aa[1] = 0; aa[2] = player.z; aa[3] = player.radius * 1.15;
      aa[7] = 0;
      player.x = sx0; player.z = sz0; player.yaw = sy0;
    } else {
      drawCharacter(renderer, player, true, time);
      if (enemy && enemy.deadTimer < 2.6) drawCharacter(renderer, enemy, false, time);
      aa[0] = player.x; aa[1] = 0; aa[2] = player.z; aa[3] = player.radius * 1.22;
      if (enemy && enemy.deadTimer < 2.2) {
        aa[4] = enemy.x; aa[5] = 0; aa[6] = enemy.z; aa[7] = enemy.radius * 1.35;
      } else { aa[7] = 0; }
    }

    const lp = renderer.lightPosArr, lc = renderer.lightColArr;
    let nL = 0;
    for (let i = 0; i < room.torches.length && nL < 6; i++) {
      const t = room.torches[i];
      const flick = 0.86 + 0.14 * Math.sin(time * 9.3 + i * 2.1) * Math.cos(time * 15.7 + i);
      const o = nL * 4;
      lp[o] = t.x; lp[o + 1] = t.y; lp[o + 2] = t.z; lp[o + 3] = t.radius;
      lc[o] = t.col[0]; lc[o + 1] = t.col[1]; lc[o + 2] = t.col[2]; lc[o + 3] = t.intensity * flick;
      nL++;
    }

    // Light #7: North Exit Gate Beacon (strictly crimson glow when locked, ethereal silver-blue mist only once unlocked!)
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
    } else if (screen === 'title') {
      // Balanced warm dungeon torchlight across right-hand gothic pillar & stonework on Title Screen
      const o = nL * 4;
      lp[o] = 5.4; lp[o + 1] = 2.6; lp[o + 2] = 2.2; lp[o + 3] = 12.5;
      lc[o] = 1.0; lc[o + 1] = 0.55; lc[o + 2] = 0.18; lc[o + 3] = 5.2;
      nL++;
    } else if (combatLight > 0.02) {
      const o = nL * 4;
      lp[o] = combatLightPos[0]; lp[o + 1] = combatLightPos[1]; lp[o + 2] = combatLightPos[2]; lp[o + 3] = 9.0;
      lc[o] = combatLightCol[0]; lc[o + 1] = combatLightCol[1]; lc[o + 2] = combatLightCol[2]; lc[o + 3] = combatLight * 4.8;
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

    const shX = shakeMag > 0.001 ? Math.sin(time * 62) * shakeMag : 0;
    const shY = shakeMag > 0.001 ? Math.cos(time * 53) * shakeMag * 0.7 : 0;
    envObj.camX = camCurX + shX; envObj.camY = camCurY + shY; envObj.camZ = camCurZ;
    envObj.lookX = camLookX; envObj.lookY = camLookY; envObj.lookZ = camLookZ;
    if (fixedPose >= 1 && fixedPose <= 6) applyFixedPose(fixedPose);

    const b = room.biome;
    envObj.time = time;
    envObj.sunCol[0] = b.sun[0]; envObj.sunCol[1] = b.sun[1]; envObj.sunCol[2] = b.sun[2];
    envObj.skyCol[0] = b.sky[0]; envObj.skyCol[1] = b.sky[1]; envObj.skyCol[2] = b.sky[2];
    envObj.groundCol[0] = b.ground[0]; envObj.groundCol[1] = b.ground[1]; envObj.groundCol[2] = b.ground[2];
    envObj.fogCol[0] = b.fog[0]; envObj.fogCol[1] = b.fog[1]; envObj.fogCol[2] = b.fog[2];
    envObj.fogDens = b.fogDens;
    envObj.roomHalfW = room.halfW; envObj.roomHalfD = room.halfD;
    envObj.wetness = b.wetness; envObj.doorOpen = room.doorOpen;
    envObj.numLights = nL; envObj.damagePulse = damagePulse; envObj.fade = fadeVal;

    const f0 = envObj.lookX - envObj.camX, f1 = envObj.lookY - envObj.camY, f2 = envObj.lookZ - envObj.camZ;
    const fl = Math.hypot(f0, f1, f2) || 1;
    const fx = f0 / fl, fy = f1 / fl, fz = f2 / fl;
    let rx = -fz, rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    renderer.setCameraBasis(rx, 0, rz, ux, uy, uz, envObj.camX, envObj.camY, envObj.camZ);

    // Subtle volumetric moonlight shaft strictly under the central grated skylight oculus
    for (let i = 0; i < room.lightShafts.length; i++) {
      const s = room.lightShafts[i];
      const segs = 12;
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * TAU, a1 = ((k + 1) / segs) * TAU;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        renderer.pushQuadFx(
          s.x + c0 * s.rBot, s.y + 0.05, s.z + s0 * s.rBot,
          s.x + c1 * s.rBot, s.y + 0.05, s.z + s1 * s.rBot,
          s.x + c1 * s.rTop, s.y + s.h,  s.z + s1 * s.rTop,
          s.x + c0 * s.rTop, s.y + s.h,  s.z + s0 * s.rTop,
          s.col[0], s.col[1], s.col[2], 0.004, 0.020, -2
        );
      }
    }
    if (room.doorOpen > 0.15) {
      const a = room.doorOpen * 0.068;
      renderer.pushQuadFx(
        -1.60, 0.06, -room.halfD + 2.4,  1.60, 0.06, -room.halfD + 2.4,
         1.20, 3.1,  -room.halfD - 1.2, -1.20, 3.1,  -room.halfD - 1.2,
        0.34, 0.48, 0.62, 0.0, a, -2
      );
    }

    submitSlashRibbon();

    // Low-lying atmospheric mist puffs spilling smoothly down the stone steps out of the Dark Souls Fog Gate
    if (room.doorOpen > 0.25) {
      for (let m = 0; m < 10; m++) {
        const ph = (time * 0.16 + m * 0.23) % 1.0;
        const mx = Math.sin(m * 2.7 + time * 0.32) * 0.72;
        const my = (m < 5 ? 0.38 : 1.05 + (m % 3) * 0.65) + Math.sin(time + m) * 0.10;
        const mz = -room.halfD - 4.8 + ph * 4.4;
        const fa = Math.sin(ph * PI) * 0.105 * room.doorOpen;
        renderer.pushSprite(mx, my, mz, 1.15 + (m % 2) * 0.40, 0.24, 0.36, 0.48, fa);
      }
    }

    // Organic flickering pointed flame tongues cleanly seated atop coals & wall sconces
    for (let i = 0; i < room.torches.length; i++) {
      const t = room.torches[i];
      if (t.isBrazier) {
        renderer.pushFlame(t.x, t.y - 0.26, t.z, 0.27, 0.68, t.col[0], t.col[1], t.col[2], time + i * 1.7);
        renderer.pushFlame(t.x - 0.10, t.y - 0.26, t.z + 0.04, 0.20, 0.52, t.col[0], t.col[1] * 0.9, t.col[2] * 0.8, time * 1.15 + i * 3.1 + 1.2);
        renderer.pushFlame(t.x + 0.10, t.y - 0.26, t.z - 0.04, 0.19, 0.48, t.col[0], t.col[1] * 0.85, t.col[2] * 0.7, time * 0.92 + i * 2.3 + 2.4);
      } else {
        renderer.pushFlame(t.x, t.y - 0.02, t.z, 0.11, 0.32, t.col[0], t.col[1], t.col[2], time + i * 2.1);
      }
    }

    // Velocity-stretched molten streaks for fast combat sparks & embers (ZERO + pixel crosses!)
    for (let i = 0; i < MAX_P; i++) {
      if (!pActive[i]) continue;
      const frac = pLife[i] / pMaxLife[i];
      const spd = Math.hypot(pvx[i], pvy[i], pvz[i]);
      if (spd > 1.35 && pSize[i] < 0.075) {
        const w = Math.max(0.014, pSize[i] * 0.45 * (0.5 + 0.5 * frac));
        const len = clamp(spd * 0.055, 0.09, 0.42) * (0.4 + 0.6 * frac);
        renderer.pushStreak(px[i], py[i], pz[i], pvx[i], pvy[i], pvz[i], w, len, pr[i], pg[i], pb[i], frac * pAlpha[i]);
      } else {
        renderer.pushSprite(px[i], py[i], pz[i], pSize[i] * (0.4 + 0.6 * frac), pr[i], pg[i], pb[i], frac * pAlpha[i]);
      }
    }

    renderer.renderFrame(envObj);
  }

  function updateHud() {
    // Hide HUD on menus AND on pure close-up model inspection poses (2 & 4)
    const showHud = screen === 'play' && fixedPose !== 2 && fixedPose !== 4;
    ui.hud.style.display = showHud ? 'block' : 'none';
    if (!showHud) { ui.reticle.style.display = 'none'; return; }

    ui.hpFill.style.width = (player.hp / player.maxHp * 100).toFixed(1) + '%';
    ui.hpTrail.style.width = (player.displayHp / player.maxHp * 100).toFixed(1) + '%';
    ui.spFill.style.width = (player.sp / player.maxSp * 100).toFixed(1) + '%';
    ui.spTrail.style.width = (player.displaySp / player.maxSp * 100).toFixed(1) + '%';
    ui.flaskCount.textContent = `${player.flasks}/${player.maxFlasks}`;

    if (enemy && enemy.state !== 'dead' && enemy.hp > 0) {
      ui.enemyHud.style.display = 'block';
      ui.enemyHud.style.opacity = '1';
      ui.enemyHp.style.width = (enemy.hp / enemy.maxHp * 100).toFixed(1) + '%';
      ui.enemyTrail.style.width = (enemy.displayHp / enemy.maxHp * 100).toFixed(1) + '%';
      ui.enemyPosture.style.width = (enemy.posture / enemy.maxPosture * 100).toFixed(1) + '%';
    } else {
      ui.enemyHud.style.display = 'none';
      ui.enemyHp.style.width = '0%';
      ui.enemyTrail.style.width = '0%';
    }

    if (lockedOn && enemy && enemy.state !== 'dead') {
      const ok = projectPoint(projOut, renderer.matVP, enemy.x, 1.38 * enemy.sy, enemy.z);
      if (ok && projOut[2] < 1.0 && Math.abs(projOut[0]) <= 1.05 && Math.abs(projOut[1]) <= 1.05) {
        const sx = (projOut[0] * 0.5 + 0.5) * window.innerWidth;
        const sy = (1 - (projOut[1] * 0.5 + 0.5)) * window.innerHeight;
        ui.reticle.style.display = 'block';
        ui.reticle.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      } else ui.reticle.style.display = 'none';
    } else ui.reticle.style.display = 'none';

    if (input.state.mode === 'gp') {
      ui.hints.textContent = 'RB Ataque · RT Pesado · LB Escudo · LT Parry · B Rolar · R3 Alvo · X Cura · Start Menu';
    } else {
      ui.hints.textContent = 'WASD Mover · Esq/J Ataque · Q/K Pesado · Dir/L Escudo · Espaço Rolar · Tab/F Alvo · R Cura · Esc Menu';
    }
    ui.gpToast.style.display = input.state.gamepadConnected ? 'inline-block' : 'none';
    ui.gpStatus.textContent = input.state.gamepadConnected ? `Conectado: ${input.state.gamepadName.slice(0, 34)}` : 'Nenhum controle detectado (conecte e aperte um botão)';
  }

  function openScreen(next) {
    if (next === 'controls' || next === 'options') prevMenuScreen = screen;
    screen = next;
    ui.menuTitle.style.display = next === 'title' ? 'flex' : 'none';
    ui.menuPause.style.display = next === 'pause' ? 'flex' : 'none';
    ui.menuControls.style.display = next === 'controls' ? 'flex' : 'none';
    ui.menuOptions.style.display = next === 'options' ? 'flex' : 'none';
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
    const panel = screen === 'title' ? ui.menuTitle :
                  screen === 'pause' ? ui.menuPause :
                  screen === 'controls' ? ui.menuControls :
                  screen === 'options' ? ui.menuOptions : ui.menuDead;
    const btns = panel.querySelectorAll('button');
    if (!btns.length) return;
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

  loadRoom(0, false);
  openScreen('title');

  let lastTs = performance.now();
  let accum = 0;
  const FIXED_DT = 1 / 60;
  let perfUpdateAccum = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const frameMs = Math.min(100, Math.max(0.1, now - lastTs));
    lastTs = now;

    frameTimes[frameIdx] = frameMs;
    frameIdx = (frameIdx + 1) % PERF_N;
    if (frameSamples < PERF_N) frameSamples++;

    const dt = frameMs * 0.001;
    const inp = input.poll(dt, screen === 'play');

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

    // Fixed-timestep simulation with single-shot edge trigger consumption (prevents double-toggle at low FPS!)
    accum = Math.min(accum + dt, 0.1);
    while (accum >= FIXED_DT) {
      stepSim(FIXED_DT, inp);
      inp.lockToggle = false;
      inp.lightAtk = false;
      inp.heavyAtk = false;
      inp.roll = false;
      inp.heal = false;
      inp.parryPressed = false;
      inp.blockPressed = false;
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
    setPose(p) { fixedPose = p; renderScene(); updateHud(); },
    setCombatShowcase() {
      openScreen('play');
      doorBannerTimer = 0; ui.doorBanner.style.opacity = '0';
      player.x = -0.55; player.z = 1.75; player.yaw = Math.atan2(0.95, -3.0);
      enemy.x = 0.40; enemy.z = -1.25; enemy.yaw = Math.atan2(-0.95, 3.0);
      lockedOn = true;
      player.blocking = true;
      enemy.state = 'windup';
      enemy.atk = enemy.archetype.attacks[0];
      enemy.stateTimer = enemy.atk.wind * 0.42;
      const dx = enemy.x - player.x, dz = enemy.z - player.z;
      camYaw = Math.atan2(-dx, -dz); camPitch = 0.36;
      camCurX = player.x + Math.sin(camYaw) * Math.cos(camPitch) * 5.65 + Math.cos(camYaw) * 1.32;
      camCurY = 2.08 + Math.sin(camPitch) * 5.65;
      camCurZ = player.z + Math.cos(camYaw) * Math.cos(camPitch) * 5.65 - Math.sin(camYaw) * 1.32;
      camLookX = lerp(player.x, enemy.x, 0.56);
      camLookY = 1.34;
      camLookZ = lerp(player.z, enemy.z, 0.56);
      renderScene();
      updateHud();
    },
    triggerSlashShowcase() {
      openScreen('play');
      doorBannerTimer = 0; ui.doorBanner.style.opacity = '0';
      player.x = -0.62; player.z = 1.85; player.yaw = Math.atan2(1.10, -3.0);
      enemy.x = 0.48; enemy.z = -1.15; enemy.yaw = Math.atan2(-1.10, 3.0);
      lockedOn = true;
      startPlayerAttack(true);
      for (let k = 0; k < 26; k++) stepSim(FIXED_DT, input.state);
      // Clear stray ballistic particles, then emit a tight directional cone of molten sparks strictly off the steel blade edge!
      for (let i = 0; i < MAX_P; i++) if (pActive[i] && pGrav[i] < -1.0) pActive[i] = 0;
      drawCharacter(nullRenderer, player, true, time);
      const ix = lerp(player.wepBaseWorld[0], player.wepTipWorld[0], 0.72);
      const iy = lerp(player.wepBaseWorld[1], player.wepTipWorld[1], 0.72);
      const iz = lerp(player.wepBaseWorld[2], player.wepTipWorld[2], 0.72);
      for (let i = 0; i < 20; i++) {
        const sp = fxRng.range(2.2, 4.0);
        const svx = fxRng.range(0.35, 1.05) * sp;
        const svy = fxRng.range(0.20, 0.78) * sp;
        const svz = fxRng.range(-0.78, -0.15) * sp;
        spawnParticle(
          ix + fxRng.range(-0.08, 0.08), iy + fxRng.range(-0.08, 0.08), iz + fxRng.range(-0.08, 0.08),
          svx, svy, svz, 1.65, 1.02, 0.34,
          fxRng.range(0.18, 0.30), fxRng.range(0.028, 0.038), -8.5, 0.96
        );
      }
      hitstop = 0;
      stepSim(FIXED_DT, input.state);
      const dx = enemy.x - player.x, dz = enemy.z - player.z;
      camYaw = Math.atan2(-dx, -dz); camPitch = 0.36;
      camCurX = player.x + Math.sin(camYaw) * Math.cos(camPitch) * 5.55 + Math.cos(camYaw) * 1.35;
      camCurY = 2.08 + Math.sin(camPitch) * 5.55;
      camCurZ = player.z + Math.cos(camYaw) * Math.cos(camPitch) * 5.55 - Math.sin(camYaw) * 1.35;
      camLookX = lerp(player.x, enemy.x, 0.52); camLookY = 1.32; camLookZ = lerp(player.z, enemy.z, 0.52);
      renderScene();
      updateHud();
    },
    defeatEnemyNow() {
      if (enemy && enemy.state !== 'dead') {
        enemy.hp = 0; killEnemy();
        for (let k = 0; k < 120; k++) stepSim(FIXED_DT, input.state);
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
      for (let k = 0; k < 15; k++) stepSim(FIXED_DT, input.state);
      renderScene(); updateHud();
    },
    step(n) {
      for (let i = 0; i < (n || 1); i++) stepSim(FIXED_DT, input.state);
      renderScene(); updateHud();
    },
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
        player: {
          x: player.x, z: player.z, hp: player.hp, sp: player.sp,
          state: player.state, blocking: player.blocking, flasks: player.flasks
        },
        enemy: enemy ? {
          name: enemy.name, archetype: enemy.archetype.id,
          x: enemy.x, z: enemy.z, hp: enemy.hp, maxHp: enemy.maxHp, state: enemy.state
        } : null,
        perf: { avgMs: frameSamples ? sum / frameSamples : 0, p99Ms: p99, maxMs: mx }
      };
    }
  };
})();
