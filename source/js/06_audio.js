// 06_audio.js - 100% Procedural Web Audio API synthesizer (Souls combat SFX + dungeon ambience)
'use strict';

function createAudioEngine() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let ambGain = null;
  let muted = false;
  let volume = 0.72;
  let started = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ctx.destination);

      // Pre-generate 2 seconds of white noise once (zero runtime allocations!)
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let s = 1234567;
      for (let i = 0; i < len; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        data[i] = (s / 2147483648) - 1;
      }
      startAmbience();
    }
    if (ctx.state === 'suspended') ctx.resume();
    started = true;
    return true;
  }

  function startAmbience() {
    // Deep crypt cavern drone + soft crackling torch air
    ambGain = ctx.createGain();
    ambGain.gain.value = 0.14;
    ambGain.connect(master);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 46;
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 69.3; // Fifth drone
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 135;

    const g1 = ctx.createGain(); g1.gain.value = 0.55;
    const g2 = ctx.createGain(); g2.gain.value = 0.22;
    osc1.connect(g1); g1.connect(lp);
    osc2.connect(g2); g2.connect(lp);
    lp.connect(ambGain);
    osc1.start();
    osc2.start();

    // Subtle looping filtered air/fire hiss
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.value = 0.18;
    n.connect(bp); bp.connect(ng); ng.connect(ambGain);
    n.start();
  }

  function playNoise(dur, freqStart, freqEnd, filterType, q, gainVal, delay) {
    if (!ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType || 'bandpass';
    flt.frequency.setValueAtTime(freqStart, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t + dur);
    flt.Q.value = q || 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  function playTone(type, f0, f1, dur, gainVal, delay) {
    if (!ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + Math.min(0.012, dur * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  return {
    unlock: ensure,
    setVolume(v) {
      volume = clamp(v, 0, 1);
      if (master) master.gain.value = muted ? 0 : volume;
    },
    getVolume: () => volume,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : volume;
      return muted;
    },
    isMuted: () => muted,
    isStarted: () => started,

    footstep(heavy) {
      playNoise(0.08, heavy ? 220 : 340, 85, 'lowpass', 0.9, heavy ? 0.18 : 0.10);
      playTone('sine', heavy ? 85 : 115, 42, 0.07, heavy ? 0.14 : 0.07);
    },
    swordSwing(heavy) {
      playNoise(heavy ? 0.30 : 0.19, heavy ? 680 : 1200, heavy ? 140 : 280, 'bandpass', 2.0, heavy ? 0.36 : 0.25);
      playTone('triangle', heavy ? 220 : 360, heavy ? 75 : 120, heavy ? 0.24 : 0.15, 0.14);
    },
    hitEnemy(heavy) {
      // Meat/armor crunch + metallic steel ring
      playTone('sawtooth', heavy ? 135 : 175, 42, 0.18, heavy ? 0.34 : 0.24);
      playNoise(0.14, 1800, 320, 'bandpass', 1.4, heavy ? 0.38 : 0.26);
      playTone('sine', heavy ? 1120 : 1480, 620, 0.16, 0.11);
    },
    shieldBlock() {
      // Heavy forged steel shield clang!
      playTone('square', 420, 180, 0.18, 0.24);
      playTone('triangle', 920, 480, 0.26, 0.20);
      playTone('sine', 1640, 1220, 0.32, 0.13);
      playNoise(0.15, 2400, 500, 'bandpass', 2.5, 0.30);
    },
    parry() {
      // Iconic Souls resonant golden bell + metallic shockwave!
      playTone('sine', 1318, 1280, 0.72, 0.28);
      playTone('sine', 1975, 1940, 0.65, 0.22);
      playTone('triangle', 659, 640, 0.55, 0.24);
      playTone('sawtooth', 160, 48, 0.32, 0.30);
      playNoise(0.20, 3400, 900, 'highpass', 1.5, 0.25);
    },
    guardBreak() {
      playTone('sawtooth', 240, 52, 0.38, 0.34);
      playNoise(0.32, 950, 120, 'bandpass', 1.0, 0.36);
    },
    playerHurt() {
      playTone('sawtooth', 130, 38, 0.28, 0.38);
      playNoise(0.20, 680, 110, 'lowpass', 1.2, 0.34);
    },
    roll() {
      playNoise(0.26, 520, 140, 'bandpass', 1.1, 0.22);
      playTone('sine', 110, 52, 0.18, 0.12);
    },
    lockOn(on) {
      playTone('sine', on ? 680 : 480, on ? 960 : 320, 0.09, 0.14);
    },
    enemyTelegraph(heavy) {
      playTone('sawtooth', heavy ? 110 : 155, heavy ? 78 : 118, heavy ? 0.34 : 0.22, 0.18);
      playNoise(0.24, 900, 340, 'bandpass', 2.2, 0.14);
    },
    heal() {
      playTone('sine', 440, 880, 0.45, 0.18, 0);
      playTone('sine', 659, 1318, 0.50, 0.14, 0.08);
      playNoise(0.45, 1400, 2800, 'bandpass', 3.0, 0.12, 0.02);
    },
    enemyDeath() {
      playTone('sawtooth', 140, 34, 0.85, 0.32);
      playTone('triangle', 220, 55, 0.90, 0.22, 0.08);
      playNoise(0.95, 1100, 140, 'bandpass', 1.1, 0.32);
    },
    doorUnlock() {
      // Seal shattering + heavy iron portcullis grinding open + sanctuary chord!
      playTone('sine', 880, 1760, 0.45, 0.20, 0);
      playNoise(1.25, 360, 110, 'bandpass', 1.8, 0.28, 0.12);
      playTone('sawtooth', 82, 58, 1.15, 0.18, 0.15);
      // Ethereal triumph triad (D minor -> D major / fifth)
      playTone('triangle', 293.6, 293.6, 1.35, 0.16, 0.28);
      playTone('triangle', 440.0, 440.0, 1.35, 0.13, 0.36);
      playTone('sine', 587.3, 587.3, 1.45, 0.12, 0.44);
    },
    playerDeath() {
      playTone('sawtooth', 110, 36, 1.4, 0.34);
      playTone('sine', 164.8, 123.5, 1.5, 0.24, 0.1);
      playNoise(1.1, 480, 90, 'lowpass', 1.0, 0.26);
    },
    uiClick() {
      playTone('triangle', 520, 740, 0.07, 0.14);
    },
    bowRelease(heavy) {
      playTone('triangle', heavy ? 190 : 280, heavy ? 85 : 130, 0.18, heavy ? 0.24 : 0.16);
      playNoise(0.14, heavy ? 1600 : 2400, 520, 'bandpass', 2.2, 0.20);
    },
    magicCast(elem) {
      if (elem === 'lightning') {
        playTone('sawtooth', 880, 240, 0.16, 0.18);
        playNoise(0.12, 3200, 900, 'highpass', 1.6, 0.20);
      } else if (elem === 'ice') {
        playTone('sine', 1240, 1760, 0.22, 0.14);
        playNoise(0.16, 2600, 1100, 'bandpass', 3.0, 0.14);
      } else if (elem === 'water') {
        playNoise(0.24, 900, 280, 'bandpass', 1.8, 0.20);
        playTone('sine', 420, 220, 0.18, 0.12);
      } else {
        playTone('sawtooth', 160, 70, 0.26, 0.22);
        playNoise(0.24, 720, 160, 'lowpass', 1.2, 0.26);
      }
    },
    statusProc(kind) {
      if (kind === 'ice') { playTone('sine', 1480, 920, 0.35, 0.20); playTone('sine', 2100, 1850, 0.28, 0.14, 0.04); }
      else if (kind === 'vine') { playNoise(0.28, 840, 240, 'bandpass', 1.6, 0.22); playTone('triangle', 220, 110, 0.26, 0.16); }
      else { playTone('square', 960, 340, 0.10, 0.16); }
    },
    cardSelect() {
      playTone('triangle', 440, 660, 0.28, 0.18, 0);
      playTone('sine', 660, 990, 0.32, 0.16, 0.06);
    }
  };
}
