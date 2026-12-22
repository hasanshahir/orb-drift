// ============================================================================
// 100% SYNTHESIZED WEB AUDIO ENGINE (Zero Audio Files — Zero License Risk)
// - First-gesture unlock (never swallowed by UI locks).
// - Continuous filtered-noise thrust whoosh following thrust, energy & speed.
// - Generative altitude-reactive ambient pad (opens filter + upper harmonics
//   smoothly as you ascend from Earth dusk into deep space).
// - Full SFX suite: takeoff, landing thud, perfect chime, wipeout, flip whoosh,
//   stardust pentatonic pitch ladder, multiplier star chord, crash.
// - All audio cleanly muted by M / on-screen mute button.
// ============================================================================

import { loadStorage, saveStorage } from './tuning.js';

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;

  // Continuous thrust voice
  let thrustFilter = null;
  let thrustGain = null;

  // Generative altitude-reactive ambient pad
  let padFilter = null;
  let padBaseGain = null;
  let padShimmerGain = null;

  let muted = Boolean(loadStorage('muted', false));
  let started = false;
  let paused = false;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(muted ? 0.0001 : 0.72, ctx.currentTime);
    masterGain.connect(ctx.destination);

    // 2-second reusable white-noise buffer
    const len = ctx.sampleRate * 2;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    setupThrustVoice();
    setupAmbientPad();
    started = true;
    return ctx;
  }

  function setupThrustVoice() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    thrustFilter = ctx.createBiquadFilter();
    thrustFilter.type = 'bandpass';
    thrustFilter.frequency.setValueAtTime(340, ctx.currentTime);
    thrustFilter.Q.setValueAtTime(1.4, ctx.currentTime);

    thrustGain = ctx.createGain();
    thrustGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    src.connect(thrustFilter);
    thrustFilter.connect(thrustGain);
    thrustGain.connect(masterGain);
    src.start();
  }

  function setupAmbientPad() {
    padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(280, ctx.currentTime);
    padFilter.Q.setValueAtTime(0.9, ctx.currentTime);

    padBaseGain = ctx.createGain();
    padBaseGain.gain.setValueAtTime(0.06, ctx.currentTime);
    padBaseGain.connect(padFilter);

    // Warm base chord (D2, A2, E3) with gentle detune for lush Alto-like drift
    const baseFreqs = [73.42, 110.0, 164.81];
    for (let i = 0; i < baseFreqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseFreqs[i], ctx.currentTime);
      osc.detune.setValueAtTime((i - 1) * 5, ctx.currentTime);
      osc.connect(padBaseGain);
      osc.start();
    }

    // Upper shimmer harmonics (F#4, A4) fade in cleanly as altitude climbs into space!
    padShimmerGain = ctx.createGain();
    padShimmerGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    padShimmerGain.connect(padFilter);

    const shimmerFreqs = [369.99, 440.0];
    for (let i = 0; i < shimmerFreqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(shimmerFreqs[i], ctx.currentTime);
      osc.detune.setValueAtTime(i === 0 ? -4 : 6, ctx.currentTime);
      osc.connect(padShimmerGain);
      osc.start();
    }

    padFilter.connect(masterGain);
  }

  function tone(type, fStart, fEnd, dur, vol, delay = 0) {
    if (muted || !ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, now);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, fEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur, fStart, fEnd, vol, delay = 0) {
    if (muted || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(fStart, now);
    flt.frequency.exponentialRampToValueAtTime(Math.max(80, fEnd), now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    saveStorage('muted', muted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.72, ctx.currentTime, 0.03);
    }
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  function setPaused(isPaused) {
    paused = Boolean(isPaused);
    if (!ctx || !thrustGain || !padBaseGain) return;
    const now = ctx.currentTime;
    if (paused) {
      thrustGain.gain.setTargetAtTime(0.0001, now, 0.04);
      padBaseGain.gain.setTargetAtTime(0.015, now, 0.08);
    } else {
      padBaseGain.gain.setTargetAtTime(0.06, now, 0.12);
    }
  }

  // Smoothly modulate continuous thrust whoosh + altitude-reactive generative pad
  function updateContinuous(isPlaying, isThrusting, speedRatio, energy, altKm) {
    if (!started || !ctx || !thrustGain || !padFilter) return;
    const now = ctx.currentTime;

    if (!isPlaying || paused || muted) {
      thrustGain.gain.setTargetAtTime(0.0001, now, 0.04);
    } else if (isThrusting) {
      const targetFreq = 320 + Math.min(1.5, speedRatio) * 560 + energy * 240;
      const targetGain = 0.07 + energy * 0.095 + Math.min(0.05, speedRatio * 0.035);
      thrustFilter.frequency.setTargetAtTime(targetFreq, now, 0.05);
      thrustGain.gain.setTargetAtTime(targetGain, now, 0.04);
    } else {
      // Subtle airy glide whisper when speeding downhill/airborne
      const whisper = Math.min(0.018, speedRatio * 0.01);
      thrustFilter.frequency.setTargetAtTime(220 + speedRatio * 180, now, 0.09);
      thrustGain.gain.setTargetAtTime(Math.max(0.0001, whisper), now, 0.08);
    }

    // Generative ambient pad opens brighter filter + upper space harmonics with altitude!
    const altNorm = Math.max(0, Math.min(1, altKm / 9.5));
    const padCutoff = 260 + altNorm * 1300;
    const shimmerVol = paused || muted ? 0.0001 : (0.0001 + Math.max(0, altNorm - 0.18) * 0.045);
    padFilter.frequency.setTargetAtTime(padCutoff, now, 0.35);
    padShimmerGain.gain.setTargetAtTime(shimmerVol, now, 0.4);
  }

  return {
    get muted() { return muted; },
    unlock,
    setMuted,
    toggleMute,
    setPaused,
    updateContinuous,

    takeoff() {
      tone('triangle', 190, 410, 0.11, 0.12);
      noiseBurst(0.09, 1400, 400, 0.08);
    },

    landingThud() {
      tone('sine', 120, 46, 0.12, 0.22);
      noiseBurst(0.09, 700, 140, 0.12);
    },

    perfectChime() {
      tone('triangle', 587.33, 587.33, 0.12, 0.16, 0.00);
      tone('triangle', 880.00, 880.00, 0.15, 0.18, 0.055);
      tone('sine', 1174.66, 1318.51, 0.24, 0.18, 0.11);
    },

    wipeout() {
      tone('sawtooth', 210, 72, 0.24, 0.18);
      noiseBurst(0.22, 1100, 160, 0.18);
    },

    flipWhoosh(flipCount) {
      const fBase = 440 + Math.min(4, flipCount - 1) * 110;
      noiseBurst(0.20, 2200, 520, 0.14);
      tone('sine', fBase, fBase * 1.5, 0.18, 0.16);
      tone('triangle', fBase * 1.5, fBase * 2.0, 0.16, 0.12, 0.05);
    },

    stardust(ladderStep) {
      const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, ladderStep - 1));
      const f = PENTATONIC_HZ[idx];
      tone('triangle', f, f * 1.04, 0.09, 0.14);
      tone('sine', f * 1.5, f * 1.5, 0.07, 0.08, 0.03);
    },

    starPickup(mult) {
      const root = 523.25 * (1 + Math.min(5, mult - 1) * 0.06);
      tone('triangle', root, root, 0.12, 0.16, 0.0);
      tone('triangle', root * 1.25, root * 1.25, 0.14, 0.16, 0.05);
      tone('sine', root * 1.5, root * 2.0, 0.24, 0.18, 0.10);
    },

    crash() {
      tone('sawtooth', 190, 36, 0.42, 0.28);
      tone('square', 115, 32, 0.34, 0.22, 0.03);
      noiseBurst(0.45, 2200, 110, 0.32);
    }
  };
}
