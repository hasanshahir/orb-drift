// ============================================================================
// ONE-INPUT CONTROLLER (Multitouch-Safe Pointer + Keyboard + First-Gesture Hook)
// - Hold anywhere on screen / left mouse / Space / Up / W => thrust held.
// - Multitouch safety: lifting one finger while another remains down does NOT
//   release thrust.
// - First-gesture audio unlock runs unconditionally on ANY pointerdown/keydown,
//   even during the 400ms UI input lock.
// ============================================================================

const THRUST_CODES = new Set(['Space', 'ArrowUp', 'KeyW']);

export function createInput(canvasEl, callbacks) {
  const activePointers = new Set();
  const activeKeys = new Set();
  let wasHeld = false;
  let justPressed = false;
  let justReleased = false;
  let audioUnlockedNotified = false;

  function notifyGesture() {
    if (!audioUnlockedNotified && callbacks.onFirstGesture) {
      audioUnlockedNotified = true;
      callbacks.onFirstGesture();
    } else if (callbacks.onAnyGesture) {
      callbacks.onAnyGesture();
    }
  }

  function isHeldNow() {
    return activePointers.size > 0 || activeKeys.size > 0;
  }

  function syncEdgeState() {
    const held = isHeldNow();
    if (held && !wasHeld) {
      justPressed = true;
    } else if (!held && wasHeld) {
      justReleased = true;
    }
    wasHeld = held;
  }

  function isUiTarget(target) {
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(
      target.closest('button') ||
      target.closest('input') ||
      target.closest('#debug-root') ||
      target.closest('.overlay.visible')
    );
  }

  function onPointerDown(e) {
    notifyGesture();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isUiTarget(e.target)) return;
    if (callbacks.canThrust && !callbacks.canThrust()) return;

    e.preventDefault();
    activePointers.add(e.pointerId);
    syncEdgeState();
  }

  function onPointerUpOrCancel(e) {
    if (activePointers.delete(e.pointerId)) {
      syncEdgeState();
    }
  }

  function onKeyDown(e) {
    notifyGesture();
    if (e.code === 'KeyM') {
      if (callbacks.onToggleMute) callbacks.onToggleMute();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      if (callbacks.onTogglePause) callbacks.onTogglePause();
      return;
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      if (callbacks.onMenuConfirm && callbacks.onMenuConfirm()) {
        e.preventDefault();
        return;
      }
    }
    if (THRUST_CODES.has(e.code)) {
      if (callbacks.canThrust && !callbacks.canThrust()) return;
      e.preventDefault();
      if (!activeKeys.has(e.code)) {
        activeKeys.add(e.code);
        syncEdgeState();
      }
    }
  }

  function onKeyUp(e) {
    if (activeKeys.delete(e.code)) {
      syncEdgeState();
    }
  }

  function clearAll() {
    activePointers.clear();
    activeKeys.clear();
    wasHeld = false;
    justPressed = false;
    justReleased = false;
  }

  // Prevent browser context menu / long-press popup on game canvas.
  canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());

  // Capture-phase listeners ensure first-gesture audio unlock ALWAYS fires.
  window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: false });
  window.addEventListener('pointerup', onPointerUpOrCancel, { capture: true, passive: true });
  window.addEventListener('pointercancel', onPointerUpOrCancel, { capture: true, passive: true });
  window.addEventListener('keydown', onKeyDown, { capture: true, passive: false });
  window.addEventListener('keyup', onKeyUp, { capture: true, passive: true });

  return {
    get held() {
      return wasHeld;
    },
    consumeJustPressed() {
      const v = justPressed;
      justPressed = false;
      return v;
    },
    consumeJustReleased() {
      const v = justReleased;
      justReleased = false;
      return v;
    },
    clearAll
  };
}
