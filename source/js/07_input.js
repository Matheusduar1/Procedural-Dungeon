// 07_input.js - Unified Keyboard, Mouse (Pointer Lock + fallback) & Gamepad API with Rumble
'use strict';

function createInputManager(canvas) {
  const keys = Object.create(null);
  const taps = Object.create(null); // down-edges since the last poll, so taps shorter than a frame still count
  let mouseDx = 0, mouseDy = 0;
  let mouseDownL = false, mouseDownR = false, mouseClickL = false, mouseClickR = false;
  let mouseClickM = false;
  let dragging = false, lastMx = 0, lastMy = 0;
  let pointerLocked = false;
  let sensitivity = 1.0;

  // Gamepad state (preallocated button arrays - zero GC per frame)
  const gpPrev = new Uint8Array(20);
  const gpCurr = new Uint8Array(20);
  let gamepadConnected = false;
  let gamepadName = '';
  let lastInputMode = 'kb'; // 'kb' or 'gp'

  // Unified frame input state (mutated in place, zero allocation!)
  const state = {
    moveX: 0, moveZ: 0,
    camX: 0, camY: 0,
    lightAtk: false,
    heavyAtk: false,
    block: false,
    blockPressed: false,
    parryPressed: false,
    roll: false,
    lockToggle: false,
    heal: false,
    pause: false,
    mute: false,
    perfToggle: false,
    camPose: 0, // 1..6 fixed critic camera poses
    navUp: false, navDown: false, navLeft: false, navRight: false, navConfirm: false, navBack: false,
    pickCard: 0,
    gamepadConnected: false,
    gamepadName: '',
    mode: 'kb'
  };

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'Space' || code === 'Tab' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
      e.preventDefault();
    }
    if (!e.repeat) taps[code] = true;
    keys[code] = true;
    lastInputMode = 'kb';
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    mouseDownL = false; mouseDownR = false; dragging = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousedown', (e) => {
    lastInputMode = 'kb';
    if (e.button === 0) mouseDownL = mouseClickL = true;
    if (e.button === 2) mouseDownR = mouseClickR = true;
    if (e.button === 1) { e.preventDefault(); mouseClickM = true; }
    if (!pointerLocked) {
      dragging = true;
      lastMx = e.clientX;
      lastMy = e.clientY;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseDownL = false;
    if (e.button === 2) mouseDownR = false;
    dragging = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (pointerLocked) {
      mouseDx += e.movementX;
      mouseDy += e.movementY;
    } else if (dragging) {
      mouseDx += (e.clientX - lastMx) * 1.4;
      mouseDy += (e.clientY - lastMy) * 1.4;
      lastMx = e.clientX;
      lastMy = e.clientY;
    }
  });

  document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === canvas;
  });

  window.addEventListener('gamepadconnected', (e) => {
    gamepadConnected = true;
    gamepadName = (e.gamepad && e.gamepad.id) || 'Controle Padrão';
    lastInputMode = 'gp';
  });

  window.addEventListener('gamepaddisconnected', () => {
    gamepadConnected = false;
    gamepadName = '';
  });

  function keyPressed(code) {
    return !!taps[code];
  }

  function applyDeadzone(v, dz) {
    if (Math.abs(v) < dz) return 0;
    return (v - Math.sign(v) * dz) / (1 - dz);
  }

  let stickNavCooldown = 0;

  function poll(dt, allowPointerLock) {
    // 1. Keyboard + Mouse
    let mx = 0, mz = 0;
    if (keys['KeyW'] || keys['ArrowUp']) mz += 1;
    if (keys['KeyS'] || keys['ArrowDown']) mz -= 1;
    if (keys['KeyD']) mx += 1;
    if (keys['KeyA']) mx -= 1;

    let cx = mouseDx * 0.0032 * sensitivity;
    let cy = mouseDy * 0.0024 * sensitivity;
    mouseDx = 0; mouseDy = 0;

    if (keys['ArrowLeft']) cx -= 2.3 * dt * sensitivity;
    if (keys['ArrowRight']) cx += 2.3 * dt * sensitivity;

    const shift = !!(keys['ShiftLeft'] || keys['ShiftRight']);
    const lJust = mouseClickL;
    const rJust = mouseClickR;

    let lightAtk = (lJust && !shift) || keyPressed('KeyJ');
    let heavyAtk = (lJust && shift) || keyPressed('KeyK') || keyPressed('KeyQ');
    let block = mouseDownR || !!keys['KeyL'];
    let blockPressed = rJust || keyPressed('KeyL');
    let parryPressed = keyPressed('KeyP');
    let roll = keyPressed('Space');
    let lockToggle = keyPressed('Tab') || keyPressed('KeyF') || mouseClickM;
    let heal = keyPressed('KeyR') || keyPressed('KeyE');
    let pause = keyPressed('Escape');
    let mute = keyPressed('KeyM');
    let perfToggle = keyPressed('KeyH');

    let camPose = 0;
    if (keyPressed('Digit1')) camPose = 1;
    else if (keyPressed('Digit2')) camPose = 2;
    else if (keyPressed('Digit3')) camPose = 3;
    else if (keyPressed('Digit4')) camPose = 4;
    else if (keyPressed('Digit5')) camPose = 5;
    else if (keyPressed('Digit6')) camPose = 6;
    else if (keyPressed('Digit0')) camPose = -1;

    let navUp = keyPressed('ArrowUp') || keyPressed('KeyW');
    let navDown = keyPressed('ArrowDown') || keyPressed('KeyS');
    let navLeft = keyPressed('ArrowLeft') || keyPressed('KeyA');
    let navRight = keyPressed('ArrowRight') || keyPressed('KeyD');
    let navConfirm = keyPressed('Enter') || keyPressed('Space');
    let navBack = keyPressed('Escape');
    let pickCard = keyPressed('Digit1') ? 1 : (keyPressed('Digit2') ? 2 : (keyPressed('Digit3') ? 3 : 0));

    mouseClickM = false;

    // 2. Gamepad API (Standard Souls Mapping)
    // 0:A, 1:B, 2:X, 3:Y, 4:LB, 5:RB, 6:LT, 7:RT, 8:Select, 9:Start, 10:L3, 11:R3, 12-15:DPad
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    let pad = null;
    if (pads) {
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
      }
    }
    gamepadConnected = !!pad;
    if (pad) {
      gamepadName = pad.id || 'Controle Padrão';
      const ax0 = applyDeadzone(pad.axes[0] || 0, 0.18);
      const ax1 = applyDeadzone(pad.axes[1] || 0, 0.18);
      const ax2 = applyDeadzone(pad.axes[2] || 0, 0.18);
      const ax3 = applyDeadzone(pad.axes[3] || 0, 0.18);

      if (Math.abs(ax0) > 0 || Math.abs(ax1) > 0 || Math.abs(ax2) > 0 || Math.abs(ax3) > 0) {
        lastInputMode = 'gp';
      }
      mx += ax0;
      mz -= ax1;
      cx += ax2 * 2.8 * dt * sensitivity;
      cy += ax3 * 1.9 * dt * sensitivity;

      const btns = pad.buttons;
      const n = Math.min(20, btns.length);
      for (let i = 0; i < n; i++) {
        const val = btns[i] ? (btns[i].pressed || btns[i].value > 0.35) ? 1 : 0 : 0;
        gpCurr[i] = val;
        if (val && !gpPrev[i]) lastInputMode = 'gp';
      }
      const gpJust = (idx) => gpCurr[idx] === 1 && gpPrev[idx] === 0;

      // Souls layout: RB=Light, RT=Heavy, LB=Block, LT=Parry/Block, B/A=Roll, X=Heal, R3/Y=Lock, Start=Pause
      if (gpJust(5)) lightAtk = true;
      if (gpJust(7)) heavyAtk = true;
      if (gpCurr[4]) block = true;
      if (gpJust(4)) blockPressed = true;
      if (gpJust(6)) { parryPressed = true; blockPressed = true; }
      if (gpJust(1) || gpJust(0)) roll = true;
      if (gpJust(2)) heal = true;
      if (gpJust(11) || gpJust(3)) lockToggle = true;
      if (gpJust(9)) pause = true;

      // Menu navigation with D-Pad or Left Stick
      if (stickNavCooldown > 0) stickNavCooldown -= dt;
      if (gpJust(12) || (ax1 < -0.55 && stickNavCooldown <= 0)) { navUp = true; stickNavCooldown = 0.22; }
      if (gpJust(13) || (ax1 >  0.55 && stickNavCooldown <= 0)) { navDown = true; stickNavCooldown = 0.22; }
      if (gpJust(14) || (ax0 < -0.55 && stickNavCooldown <= 0)) { navLeft = true; stickNavCooldown = 0.22; }
      if (gpJust(15) || (ax0 >  0.55 && stickNavCooldown <= 0)) { navRight = true; stickNavCooldown = 0.22; }
      if (gpJust(0)) navConfirm = true;
      if (gpJust(1) || gpJust(9)) navBack = true;

      for (let i = 0; i < 20; i++) gpPrev[i] = gpCurr[i];
    }

    // Clamp movement vector magnitude to 1
    const mLen = Math.hypot(mx, mz);
    if (mLen > 1) { mx /= mLen; mz /= mLen; }

    state.moveX = mx; state.moveZ = mz;
    state.camX = cx; state.camY = cy;
    state.lightAtk = lightAtk;
    state.heavyAtk = heavyAtk;
    state.block = block;
    state.blockPressed = blockPressed;
    state.parryPressed = parryPressed;
    state.roll = roll;
    state.lockToggle = lockToggle;
    state.heal = heal;
    state.pause = pause;
    state.mute = mute;
    state.perfToggle = perfToggle;
    state.camPose = camPose;
    state.navUp = navUp; state.navDown = navDown; state.navLeft = navLeft; state.navRight = navRight;
    state.navConfirm = navConfirm; state.navBack = navBack; state.pickCard = pickCard;
    state.gamepadConnected = gamepadConnected;
    state.gamepadName = gamepadName;
    state.mode = lastInputMode;

    for (const k in taps) taps[k] = false;
    mouseClickL = mouseClickR = false;
    return state;
  }

  function rumble(strong, weak, durationMs) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    if (!pads) return;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected && p.vibrationActuator && p.vibrationActuator.playEffect) {
        try {
          p.vibrationActuator.playEffect('dual-rumble', {
            startDelay: 0,
            duration: durationMs || 140,
            weakMagnitude: clamp(weak || 0.3, 0, 1),
            strongMagnitude: clamp(strong || 0.5, 0, 1)
          });
        } catch (_) {}
      }
    }
  }

  function requestLock() {
    if (canvas.requestPointerLock && document.pointerLockElement !== canvas) {
      try {
        const p = canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      } catch (_) {}
    }
  }
  function releaseLock() {
    if (document.pointerLockElement === canvas && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
  }

  return {
    poll,
    rumble,
    requestLock,
    releaseLock,
    isPointerLocked: () => pointerLocked,
    setSensitivity: (v) => { sensitivity = clamp(v, 0.3, 2.5); },
    getSensitivity: () => sensitivity,
    state
  };
}
