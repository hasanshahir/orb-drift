// ============================================================================
// UI, MINIMAL HUD, PORTRAIT GUARD, 400ms INPUT LOCK & ?debug=1 TUNING PANEL
// - Minimal HUD shows ONLY Altitude (km), Score, and Multiplier (NO clutter!).
// - 400ms UI input lock on Start / Pause / Game Over menus prevents mash-through.
// - Accessibility toggles: Screen Shake & Flash Intensity (stored in try/catch).
// - Debug drawer built ONLY when ?debug=1 is present: live sliders for every
//   physics constant, physics overlay toggle, time-scale slider (0.25x-1x),
//   teleport-to-altitude buttons, trail palette picker, FPS counter, Copy JSON.
// ============================================================================

import {
  GAME_TITLE,
  IS_DEBUG,
  TUNING,
  DEBUG_SLIDERS,
  TRAIL_PALETTES,
  loadStorage,
  saveStorage
} from './tuning.js';

export function createUI(callbacks) {
  // Apply GAME_TITLE everywhere from single constant
  document.title = GAME_TITLE;
  const titleEl = document.getElementById('game-title-el');
  if (titleEl) titleEl.textContent = GAME_TITLE;

  const hudEl = document.getElementById('hud');
  const hudAltEl = document.getElementById('hud-alt');
  const hudScoreEl = document.getElementById('hud-score');
  const hudMultEl = document.getElementById('hud-mult');
  const biomeToastEl = document.getElementById('biome-toast');

  const startOverlay = document.getElementById('start-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const gameoverOverlay = document.getElementById('gameover-overlay');
  const portraitOverlay = document.getElementById('portrait-overlay');

  const startBtn = document.getElementById('start-btn');
  const resumeBtn = document.getElementById('resume-btn');
  const pauseRestartBtn = document.getElementById('pause-restart-btn');
  const retryBtn = document.getElementById('retry-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const muteBtn = document.getElementById('mute-btn');
  const iconSndOn = document.getElementById('icon-snd-on');
  const iconSndOff = document.getElementById('icon-snd-off');

  const goScoreEl = document.getElementById('go-score');
  const goAltEl = document.getElementById('go-alt');
  const goBestEl = document.getElementById('go-best');
  const goMultEl = document.getElementById('go-mult');
  const goFlipsEl = document.getElementById('go-flips');
  const goPerfectsEl = document.getElementById('go-perfects');

  const shakeToggles = [
    document.getElementById('shake-toggle-start'),
    document.getElementById('shake-toggle-pause')
  ].filter(Boolean);
  const flashToggles = [
    document.getElementById('flash-toggle-start'),
    document.getElementById('flash-toggle-pause')
  ].filter(Boolean);

  // Accessibility state (mirrors into mutable prefs object so frozen TUNING works seamlessly)
  const prefs = {
    enableScreenShake: loadStorage('shake', true),
    flashMode: loadStorage('flash', 2) // 0=OFF, 1=LOW (0.35), 2=HIGH (0.8)
  };
  const FLASH_LEVELS = [0, 0.35, 0.8];
  const FLASH_LABELS = ['FLASH: OFF', 'FLASH: LOW', 'FLASH: HIGH'];

  let uiLockUntilMs = 0;
  let scorePopHandle = null;
  let multPopHandle = null;
  let biomeToastHandle = null;
  let portraitBlocked = false;
  let bestScore = loadStorage('bestScore', 0) || 0;

  // Debug state (active ONLY when IS_DEBUG === true)
  const debugState = {
    showPhysicsOverlay: false,
    timeScale: 1.0,
    paletteIdx: 0
  };
  let debugFpsEl = null;
  let debugStateEl = null;

  function syncPrefsUI() {
    for (const btn of shakeToggles) {
      btn.textContent = prefs.enableScreenShake ? 'SHAKE: ON' : 'SHAKE: OFF';
      btn.classList.toggle('on', prefs.enableScreenShake);
    }
    const fm = Math.max(0, Math.min(2, prefs.flashMode | 0));
    for (const btn of flashToggles) {
      btn.textContent = FLASH_LABELS[fm];
      btn.classList.toggle('on', fm > 0);
    }
    if (IS_DEBUG) {
      TUNING.enableScreenShake = prefs.enableScreenShake;
      TUNING.flashIntensity = FLASH_LEVELS[fm];
    }
    if (callbacks.onPrefsChange) {
      callbacks.onPrefsChange({
        enableScreenShake: prefs.enableScreenShake,
        flashIntensity: FLASH_LEVELS[fm]
      });
    }
  }

  for (const btn of shakeToggles) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      prefs.enableScreenShake = !prefs.enableScreenShake;
      saveStorage('shake', prefs.enableScreenShake);
      syncPrefsUI();
    });
  }
  for (const btn of flashToggles) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      prefs.flashMode = (prefs.flashMode + 1) % 3;
      saveStorage('flash', prefs.flashMode);
      syncPrefsUI();
    });
  }
  syncPrefsUI();

  function lockUi() {
    uiLockUntilMs = performance.now() + TUNING.uiInputLockMs;
    updateLockVisuals();
  }

  function isUiLocked() {
    return performance.now() < uiLockUntilMs;
  }

  function updateLockVisuals() {
    const locked = isUiLocked();
    startBtn.classList.toggle('ui-locked', locked && startOverlay.classList.contains('visible'));
    resumeBtn.classList.toggle('ui-locked', locked && pauseOverlay.classList.contains('visible'));
    pauseRestartBtn.classList.toggle('ui-locked', locked && pauseOverlay.classList.contains('visible'));
    retryBtn.classList.toggle('ui-locked', locked && gameoverOverlay.classList.contains('visible'));
  }

  function syncMuteIcon(isMuted) {
    iconSndOn.style.display = isMuted ? 'none' : 'block';
    iconSndOff.style.display = isMuted ? 'block' : 'none';
    muteBtn.classList.toggle('muted', isMuted);
  }

  function checkOrientation() {
    const isPort = window.innerHeight > window.innerWidth * 1.05;
    portraitBlocked = isPort;
    portraitOverlay.classList.toggle('visible', isPort);
    if (isPort && callbacks.onPortraitEnter) {
      callbacks.onPortraitEnter();
    }
    return isPort;
  }

  function showPhase(phase, stats) {
    startOverlay.classList.toggle('visible', phase === 'start');
    pauseOverlay.classList.toggle('visible', phase === 'paused');
    gameoverOverlay.classList.toggle('visible', phase === 'gameover');
    hudEl.classList.toggle('visible', phase === 'playing' || phase === 'paused');
    pauseBtn.classList.toggle('hidden', phase !== 'playing');

    if (phase === 'gameover' && stats) {
      if (stats.score > bestScore) {
        bestScore = stats.score;
        saveStorage('bestScore', bestScore);
      }
      goScoreEl.textContent = String(Math.round(stats.score));
      goAltEl.textContent = `${stats.maxAltitudeKm.toFixed(1)} km`;
      goBestEl.textContent = String(Math.round(bestScore));
      goMultEl.textContent = `x${stats.bestMultiplier}`;
      goFlipsEl.textContent = String(stats.totalFlips);
      goPerfectsEl.textContent = String(stats.totalPerfects);
    }

    if (phase === 'start' || phase === 'paused' || phase === 'gameover') {
      lockUi();
    }
  }

  function updateHud(altKm, score, mult) {
    hudAltEl.textContent = `${altKm.toFixed(1)} km`;
    hudScoreEl.textContent = String(Math.round(score));
    hudMultEl.textContent = `x${mult}`;
  }

  function popScore() {
    hudScoreEl.classList.remove('pop');
    void hudScoreEl.offsetWidth;
    hudScoreEl.classList.add('pop');
    clearTimeout(scorePopHandle);
    scorePopHandle = setTimeout(() => hudScoreEl.classList.remove('pop'), 140);
  }

  function showBiomeToast(name) {
    if (!biomeToastEl || !name) return;
    biomeToastEl.textContent = name;
    biomeToastEl.classList.add('visible');
    clearTimeout(biomeToastHandle);
    biomeToastHandle = setTimeout(() => {
      biomeToastEl.classList.remove('visible');
    }, 2600);
  }

  function hideBiomeToast() {
    if (!biomeToastEl) return;
    clearTimeout(biomeToastHandle);
    biomeToastEl.classList.remove('visible');
  }

  function popMultiplier() {
    hudMultEl.classList.remove('pop');
    void hudMultEl.offsetWidth;
    hudMultEl.classList.add('pop');
    clearTimeout(multPopHandle);
    multPopHandle = setTimeout(() => hudMultEl.classList.remove('pop'), 160);
  }

  // Button wiring (all gated by 400ms UI input lock!)
  startBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isUiLocked() && callbacks.onStart) callbacks.onStart();
  });
  resumeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isUiLocked() && callbacks.onResume) callbacks.onResume();
  });
  pauseRestartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isUiLocked() && callbacks.onRestart) callbacks.onRestart();
  });
  retryBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isUiLocked() && callbacks.onRestart) callbacks.onRestart();
  });
  pauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (callbacks.onPause) callbacks.onPause();
  });
  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (callbacks.onToggleMute) callbacks.onToggleMute();
  });

  // ==========================================================================
  // LIVE DEBUG TUNING PANEL (?debug=1 ONLY!)
  // ==========================================================================
  if (IS_DEBUG) {
    const debugRoot = document.getElementById('debug-root');
    const debugDrawer = document.getElementById('debug-drawer');
    const debugToggleBtn = document.getElementById('debug-toggle-btn');
    debugFpsEl = document.getElementById('debug-fps');
    debugStateEl = document.getElementById('debug-state');
    debugRoot.classList.add('enabled');

    debugToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = debugDrawer.classList.toggle('open');
      debugToggleBtn.textContent = open ? 'DEBUG ▼' : 'DEBUG ▲';
    });

    // Quick Tools Section: Overlay, Time-Scale, Teleport, Palette, Copy JSON
    const toolsTitle = document.createElement('div');
    toolsTitle.className = 'dbg-section';
    toolsTitle.textContent = 'Inspector & Tools';
    debugDrawer.appendChild(toolsTitle);

    // Physics Overlay checkbox
    const ovLabel = document.createElement('label');
    ovLabel.className = 'dbg-check';
    const ovCheck = document.createElement('input');
    ovCheck.type = 'checkbox';
    ovCheck.addEventListener('change', () => { debugState.showPhysicsOverlay = ovCheck.checked; });
    ovLabel.appendChild(ovCheck);
    ovLabel.appendChild(document.createTextNode('Physics Overlay (vel, normal, skids, hitboxes)'));
    debugDrawer.appendChild(ovLabel);

    // Time-Scale slider (0.25x - 1.0x)
    const tsRow = document.createElement('div');
    tsRow.className = 'dbg-row';
    const tsLab = document.createElement('label'); tsLab.textContent = 'Time Scale';
    const tsInput = document.createElement('input');
    tsInput.type = 'range'; tsInput.min = '0.25'; tsInput.max = '1'; tsInput.step = '0.05'; tsInput.value = '1';
    const tsVal = document.createElement('span'); tsVal.className = 'dbg-val'; tsVal.textContent = '1.00x';
    tsInput.addEventListener('input', () => {
      debugState.timeScale = parseFloat(tsInput.value);
      tsVal.textContent = `${debugState.timeScale.toFixed(2)}x`;
    });
    tsRow.append(tsLab, tsInput, tsVal);
    debugDrawer.appendChild(tsRow);

    // Teleport-to-Altitude buttons (all 6 landscapes!)
    const tpRow = document.createElement('div');
    tpRow.className = 'dbg-actions';
    const tpTargets = [0, 2, 4.5, 7, 10, 14];
    for (const km of tpTargets) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dbg-btn';
      b.textContent = `TP ${km}km`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (callbacks.onTeleportAlt) callbacks.onTeleportAlt(km);
      });
      tpRow.appendChild(b);
    }
    debugDrawer.appendChild(tpRow);

    // Palette cycle + Copy TUNING JSON
    const utilRow = document.createElement('div');
    utilRow.className = 'dbg-actions';

    const palBtn = document.createElement('button');
    palBtn.type = 'button';
    palBtn.className = 'dbg-btn';
    palBtn.textContent = `Trail: ${TRAIL_PALETTES[0].name}`;
    palBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      debugState.paletteIdx = (debugState.paletteIdx + 1) % TRAIL_PALETTES.length;
      palBtn.textContent = `Trail: ${TRAIL_PALETTES[debugState.paletteIdx].name}`;
      if (callbacks.onPaletteChange) callbacks.onPaletteChange(debugState.paletteIdx);
    });
    utilRow.appendChild(palBtn);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'dbg-btn';
    copyBtn.textContent = 'Copy TUNING JSON';
    copyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const json = JSON.stringify(TUNING, null, 2);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(json).then(() => {
          copyBtn.textContent = 'COPIED!';
          setTimeout(() => { copyBtn.textContent = 'Copy TUNING JSON'; }, 1200);
        }).catch(() => {
          console.log('[ASCENT TUNING JSON]\n' + json);
          copyBtn.textContent = 'LOGGED!';
          setTimeout(() => { copyBtn.textContent = 'Copy TUNING JSON'; }, 1200);
        });
      } else {
        console.log('[ASCENT TUNING JSON]\n' + json);
        copyBtn.textContent = 'LOGGED!';
        setTimeout(() => { copyBtn.textContent = 'Copy TUNING JSON'; }, 1200);
      }
    });
    utilRow.appendChild(copyBtn);
    debugDrawer.appendChild(utilRow);

    // Live sliders for every physics & feel constant in DEBUG_SLIDERS
    let currentGroup = '';
    for (const item of DEBUG_SLIDERS) {
      if (item.group !== currentGroup) {
        currentGroup = item.group;
        const sec = document.createElement('div');
        sec.className = 'dbg-section';
        sec.textContent = currentGroup;
        debugDrawer.appendChild(sec);
      }
      const row = document.createElement('div');
      row.className = 'dbg-row';
      const lab = document.createElement('label');
      lab.textContent = item.label;
      lab.title = item.key;

      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(item.min);
      inp.max = String(item.max);
      inp.step = String(item.step);
      inp.value = String(TUNING[item.key]);

      const valEl = document.createElement('span');
      valEl.className = 'dbg-val';
      valEl.textContent = formatSliderVal(TUNING[item.key], item.step);

      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        TUNING[item.key] = v;
        valEl.textContent = formatSliderVal(v, item.step);
      });

      row.append(lab, inp, valEl);
      debugDrawer.appendChild(row);
    }
  }

  function formatSliderVal(v, step) {
    if (step >= 1) return String(Math.round(v));
    if (step >= 0.1) return v.toFixed(1);
    if (step >= 0.01) return v.toFixed(2);
    return v.toFixed(3);
  }

  function updateDebugBar(fps, altKm, speed) {
    if (!IS_DEBUG || !debugFpsEl) return;
    debugFpsEl.textContent = `${Math.round(fps)} FPS`;
    debugStateEl.textContent = `ALT ${altKm.toFixed(2)}km · SPD ${Math.round(speed)}`;
  }

  return {
    get portraitBlocked() { return portraitBlocked; },
    get debugState() { return debugState; },
    get activePrefs() {
      return {
        enableScreenShake: prefs.enableScreenShake,
        flashIntensity: FLASH_LEVELS[Math.max(0, Math.min(2, prefs.flashMode | 0))]
      };
    },
    lockUi,
    isUiLocked,
    updateLockVisuals,
    syncMuteIcon,
    checkOrientation,
    showPhase,
    updateHud,
    popScore,
    popMultiplier,
    showBiomeToast,
    hideBiomeToast,
    updateDebugBar
  };
}
