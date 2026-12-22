// ============================================================================
// ASCENT (v2) — MAIN LOOP & GAME CONTROLLER (Phase 1: Feel Sandbox)
// - 120 Hz fixed-timestep simulation with accumulator, dt clamp, max substeps,
//   and smooth render interpolation.
// - Auto-pause on visibilitychange / window blur / pagehide / portrait mode
//   (requires an explicit tap on RESUME; never auto-resumes).
// ============================================================================

import { IS_DEBUG, URL_SEED, TUNING } from './tuning.js';
import { createInput } from './input.js';
import { createTerrain } from './terrain.js';
import { createPhysics, wrapAngle } from './physics.js';
import { createCamera } from './camera.js';
import { createTrailSystem } from './trail.js';
import { createRenderer, LANDSCAPES, getLandscapeIndex } from './render.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';

const displayCanvas = document.getElementById('game-canvas');
const renderer = createRenderer(displayCanvas);
const audio = createAudio();

const parsedUrlSeed = URL_SEED !== null ? (parseInt(URL_SEED, 10) || 1337) : null;
let runSeed = parsedUrlSeed !== null ? parsedUrlSeed : 1337;

const terrain = createTerrain(runSeed, 48);
const physics = createPhysics(terrain);
const camera = createCamera();
const trail = createTrailSystem();

let phase = 'start'; // 'start' | 'playing' | 'paused' | 'gameover'
let simTimeSec = 0;
let accumulator = 0;
let lastFrameMs = performance.now();
let fpsSmooth = 60;
let lastLandscapeIdx = -1;

// Runtime accessibility preference mirror (works even when TUNING is frozen in prod!)
let runtimeShakeEnabled = TUNING.enableScreenShake;
let runtimeFlashScale = TUNING.flashIntensity;

const ui = createUI({
  onStart: () => startRun(false),
  onRestart: () => startRun(true),
  onResume: () => resumeRun(),
  onPause: () => pauseRun(),
  onToggleMute: () => {
    const m = audio.toggleMute();
    ui.syncMuteIcon(m);
  },
  onPortraitEnter: () => {
    if (phase === 'playing') pauseRun();
  },
  onPrefsChange: (p) => {
    runtimeShakeEnabled = p.enableScreenShake;
    runtimeFlashScale = p.flashIntensity;
  },
  onTeleportAlt: (km) => {
    if (phase !== 'playing') startRun(false);
    physics.teleportToAltitudeKm(km);
    camera.snapTo(physics.ship.x, physics.ship.y, renderer.logicalW, renderer.logicalH);
    renderer.spawnPopup(physics.ship.x, physics.ship.y + 14, `ALT ${km} KM`, '#4ef2ff');
  },
  onPaletteChange: (idx) => {
    trail.setPalette(idx);
  }
});

ui.syncMuteIcon(audio.muted);

const input = createInput(displayCanvas, {
  onFirstGesture: () => audio.unlock(),
  onAnyGesture: () => audio.unlock(),
  canThrust: () => phase === 'playing' && !ui.portraitBlocked,
  onToggleMute: () => {
    const m = audio.toggleMute();
    ui.syncMuteIcon(m);
  },
  onTogglePause: () => {
    if (phase === 'playing') pauseRun();
    else if (phase === 'paused' && !ui.isUiLocked()) resumeRun();
  },
  onMenuConfirm: () => {
    if (ui.portraitBlocked || ui.isUiLocked()) return false;
    if (phase === 'start') { startRun(false); return true; }
    if (phase === 'gameover') { startRun(true); return true; }
    return false;
  }
});

// Physics event callbacks (audio, particles, screen shake, popups, HUD pops)
const physicsEvents = {
  onTakeoff(x, y) {
    audio.takeoff();
    trail.emitSparkleBurst(x, y - 3, 6, 42, ['#2ef2ff', '#ffffff', '#ffe84d']);
  },

  onFlipComplete(flipCount, x, y) {
    audio.flipWhoosh(flipCount);
    trail.triggerRainbowBurst(0.55);
    trail.emitSparkleBurst(x, y, 12, 65, ['#2ef2ff', '#ff3df0', '#ffe84d', '#ffffff']);
    renderer.spawnPopup(x, y + 14, flipCount > 1 ? `FLIP X${flipCount}!` : 'FLIP!', '#ff4de8');
  },

  onPerfectLanding(x, y, flipsLanded, bonus) {
    audio.perfectChime();
    trail.triggerRainbowBurst(0.6);
    trail.emitSparkleBurst(x, y, 16, 76, ['#ffe84d', '#ffffff', '#2ef2ff', '#ff3df0']);
    if (runtimeShakeEnabled) camera.addShake(2.2);
    if (runtimeFlashScale > 0) renderer.triggerFlash('#fff6cc', 0.22 * (runtimeFlashScale / 0.8));
    const label = flipsLanded > 0 ? `PERFECT FLIP +${bonus}` : `PERFECT +${bonus}`;
    renderer.spawnPopup(x, y + 15, label, '#ffe57a');
    ui.popScore();
    ui.popMultiplier();
  },

  onNormalLanding(x, y, flipsLanded, bonus) {
    audio.landingThud();
    trail.emitSparkleBurst(x, y - 2, 6, 36, ['#cfc6f5', '#ffe84d']);
    if (flipsLanded > 0) {
      renderer.spawnPopup(x, y + 14, `FLIP X${flipsLanded} +${bonus}`, '#4ef2ff');
      ui.popScore();
      ui.popMultiplier();
    }
  },

  onWipeout(x, y) {
    audio.wipeout();
    if (runtimeShakeEnabled) camera.addShake(4.2);
    if (runtimeFlashScale > 0) renderer.triggerFlash('#ff385c', 0.24 * (runtimeFlashScale / 0.8));
    trail.emitSparkleBurst(x, y, 12, 60, ['#ff385c', '#ffa3b5', '#ffffff']);
    renderer.spawnPopup(x, y + 15, 'WIPEOUT', '#ff6b85');
  },

  onStardust(x, y, pts, ladder) {
    audio.stardust(ladder);
    trail.emitSparkleBurst(x, y, 6, 40, ['#ffe57a', '#ffffff']);
    renderer.spawnPopup(x, y + 9, `+${pts}`, '#ffe57a');
    ui.popScore();
  },

  onStar(x, y, mult) {
    audio.starPickup(mult);
    trail.triggerRainbowBurst(0.45);
    trail.emitSparkleBurst(x, y, 14, 70, ['#ffe57a', '#ffffff', '#4ef2ff']);
    renderer.spawnPopup(x, y + 12, `X${mult} STAR!`, '#ffffff');
    ui.popMultiplier();
    ui.popScore();
  },

  onCrash(x, y) {
    audio.crash();
    trail.emitCrashBurst(x, y);
    if (runtimeShakeEnabled) camera.addShake(6.5);
    if (runtimeFlashScale > 0) renderer.triggerFlash('#ff385c', 0.42 * (runtimeFlashScale / 0.8));
    endRun();
  }
};

function initSceneForRun(newSeed) {
  runSeed = newSeed >>> 0;
  terrain.reset(runSeed);
  physics.resetShip(42);
  trail.reset();
  renderer.clearEffects();
  camera.snapTo(physics.ship.x, physics.ship.y, renderer.logicalW, renderer.logicalH);
  accumulator = 0;
  simTimeSec = 0;
}

function startRun(isRetry) {
  audio.unlock();
  // Deterministic if ?seed=... was specified; fresh deterministic-capable seed on retries
  const nextSeed = parsedUrlSeed !== null
    ? parsedUrlSeed
    : (isRetry ? ((runSeed * 1664525 + 1013904223) >>> 0) : runSeed);

  initSceneForRun(nextSeed);
  lastLandscapeIdx = 0;
  input.clearAll();
  phase = 'playing';
  audio.setPaused(false);
  ui.showPhase('playing');
  ui.showBiomeToast(LANDSCAPES[0].name);
  ui.updateHud(physics.ship.altitudeKm, physics.ship.score, physics.ship.multiplier);
  lastFrameMs = performance.now();
}

function pauseRun() {
  if (phase !== 'playing') return;
  phase = 'paused';
  input.clearAll();
  audio.setPaused(true);
  ui.showPhase('paused');
}

function resumeRun() {
  if (phase !== 'paused' || ui.portraitBlocked) return;
  phase = 'playing';
  audio.setPaused(false);
  ui.showPhase('playing');
  lastFrameMs = performance.now();
  accumulator = 0;
}

function endRun() {
  phase = 'gameover';
  input.clearAll();
  ui.hideBiomeToast();
  ui.showPhase('gameover', {
    score: physics.ship.score,
    maxAltitudeKm: physics.ship.maxAltitudeKm,
    bestMultiplier: physics.ship.bestMultiplier,
    totalFlips: physics.ship.totalFlips,
    totalPerfects: physics.ship.totalPerfects
  });
}

// Auto-pause on visibilitychange / window blur / pagehide (never auto-resume!)
function handleAutoPause() {
  input.clearAll();
  if (phase === 'playing') {
    pauseRun();
  } else {
    audio.setPaused(true);
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) handleAutoPause();
});
window.addEventListener('blur', handleAutoPause);
window.addEventListener('pagehide', handleAutoPause);

function handleResize() {
  renderer.resize();
  ui.checkOrientation();
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', handleResize);

// Initial setup for scenic Start screen backdrop
initSceneForRun(runSeed);
ui.checkOrientation();
ui.showPhase('start');

// Pre-allocated scratch & render state objects (zero per-frame allocations!)
const previewSample = { y: 0, slope: 0, angle: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
const renderState = {
  terrain,
  ship: physics.ship,
  interpX: physics.ship.x,
  interpY: physics.ship.y,
  interpAngle: physics.ship.angle,
  cam: camera.cam,
  trail,
  timeSec: 0,
  showPhysicsOverlay: false
};

function frame(nowMs) {
  requestAnimationFrame(frame);

  const rawDtSec = Math.max(0.0001, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;
  const clampedDt = Math.min(rawDtSec, TUNING.maxFrameDt);

  // Smooth FPS counter for ?debug=1
  const instFps = 1 / Math.max(0.001, rawDtSec);
  fpsSmooth += (instFps - fpsSmooth) * 0.1;

  ui.updateLockVisuals();

  const dtScale = IS_DEBUG ? ui.debugState.timeScale : 1.0;
  const scaledDt = clampedDt * dtScale;

  if (phase === 'start') {
    // Gentle scenic twilight drift over the Earth Dusk ridge behind the Start panel
    simTimeSec += clampedDt;
    const ship = physics.ship;
    const previewX = 42 + (simTimeSec * 42) % 900;
    terrain.updateWindow(previewX - 240, previewX + renderer.logicalW + 300);
    terrain.sampleInto(previewX, previewSample);
    ship.x = previewX;
    ship.y = previewSample.y + TUNING.skidClearance + 2;
    ship.angle = previewSample.angle;
    ship.prevX = ship.x;
    ship.prevY = ship.y;
    ship.prevAngle = ship.angle;
    ship.isThrusting = false;
    ship.speed = 64;
    ship.energy = 1;
    ship.altitudeKm = 0;

    camera.update(clampedDt, ship.x, ship.y, 42, 0, renderer.logicalW, renderer.logicalH);
    trail.update(clampedDt, ship);
    renderer.updateVisualTimers(clampedDt);
    audio.updateContinuous(false, false, 0, 1, 0);
  } else if (phase === 'playing') {
    simTimeSec += scaledDt;
    accumulator += scaledDt;

    // 120 Hz fixed-timestep simulation with maxSubsteps safety cap
    const fixedDt = TUNING.fixedDt;
    let steps = 0;
    let pressedThisFrame = input.consumeJustPressed();
    input.consumeJustReleased();

    while (accumulator >= fixedDt && steps < TUNING.maxSubsteps && phase === 'playing') {
      terrain.updateWindow(camera.cam.x - 160, camera.cam.x + renderer.logicalW + 360);
      physics.step(fixedDt, input.held, pressedThisFrame, physicsEvents);
      pressedThisFrame = false;
      accumulator -= fixedDt;
      steps++;
    }
    if (steps >= TUNING.maxSubsteps) {
      accumulator = 0;
    }

    const ship = physics.ship;
    const curLandscape = getLandscapeIndex(ship.altitudeKm);
    if (curLandscape !== lastLandscapeIdx) {
      lastLandscapeIdx = curLandscape;
      ui.showBiomeToast(LANDSCAPES[curLandscape].name);
    }
    camera.update(scaledDt, ship.x, ship.y, ship.vx, ship.vy, renderer.logicalW, renderer.logicalH);
    trail.update(scaledDt, ship);
    renderer.updateVisualTimers(scaledDt);
    audio.updateContinuous(true, ship.isThrusting, ship.speed / Math.max(1, TUNING.cruiseSpeed), ship.energy, ship.altitudeKm);
    ui.updateHud(ship.altitudeKm, ship.score, ship.multiplier);
  } else if (phase === 'gameover') {
    // Keep crash burst embers & smoke drifting dramatically on Game Over
    simTimeSec += clampedDt;
    camera.update(clampedDt, physics.ship.x, physics.ship.y, 0, 0, renderer.logicalW, renderer.logicalH);
    trail.update(clampedDt, null);
    renderer.updateVisualTimers(clampedDt);
    audio.updateContinuous(false, false, 0, 0, physics.ship.altitudeKm);
  } else if (phase === 'paused') {
    // Fully frozen world while paused
    audio.updateContinuous(false, false, 0, physics.ship.energy, physics.ship.altitudeKm);
  }

  // Smooth render interpolation between previous and current 120 Hz physics steps
  const ship = physics.ship;
  const alpha = phase === 'playing' ? Math.max(0, Math.min(1, accumulator / TUNING.fixedDt)) : 1;
  renderState.interpX = ship.prevX + (ship.x - ship.prevX) * alpha;
  renderState.interpY = ship.prevY + (ship.y - ship.prevY) * alpha;
  renderState.interpAngle = ship.prevAngle + wrapAngle(ship.angle - ship.prevAngle) * alpha;
  renderState.timeSec = simTimeSec;
  renderState.showPhysicsOverlay = IS_DEBUG && ui.debugState.showPhysicsOverlay;

  renderer.renderFrame(renderState);
  ui.updateDebugBar(fpsSmooth, ship.altitudeKm, ship.speed);
}

requestAnimationFrame(frame);
