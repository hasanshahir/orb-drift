// ============================================================================
// PAN-ONLY PIXEL-CRISP CAMERA
// - Smooth exponential follow with velocity look-ahead and vertical climb lead.
// - NO fractional zoom (keeps pixel art razor sharp at integer upscale).
// - Toggleable screen shake (rounded to whole logical pixels).
// ============================================================================

import { TUNING } from './tuning.js';

export function createCamera() {
  const cam = {
    x: 0,
    y: 0,
    shakeMag: 0,
    shakeX: 0,
    shakeY: 0
  };

  function snapTo(shipX, shipY, logicalW, logicalH) {
    cam.x = shipX - logicalW * TUNING.cameraShipScreenX;
    cam.y = shipY - logicalH * (1 - TUNING.cameraShipScreenY);
    cam.shakeMag = 0;
    cam.shakeX = 0;
    cam.shakeY = 0;
  }

  function addShake(amount) {
    if (!TUNING.enableScreenShake) return;
    cam.shakeMag = Math.min(8, Math.max(cam.shakeMag, amount * TUNING.shakeIntensity));
  }

  function update(dt, shipX, shipY, shipVx, shipVy, logicalW, logicalH) {
    const lookX = shipVx * TUNING.cameraLookAheadX;
    const lookY = shipVy * TUNING.cameraLookAheadY;

    const targetX = (shipX + lookX) - logicalW * TUNING.cameraShipScreenX;
    const targetY = (shipY + lookY) - logicalH * (1 - TUNING.cameraShipScreenY);

    const alphaX = 1 - Math.exp(-TUNING.cameraSmoothX * dt);
    const alphaY = 1 - Math.exp(-TUNING.cameraSmoothY * dt);
    cam.x += (targetX - cam.x) * alphaX;
    cam.y += (targetY - cam.y) * alphaY;

    if (cam.shakeMag > 0.08 && TUNING.enableScreenShake) {
      cam.shakeX = Math.round((Math.random() * 2 - 1) * cam.shakeMag);
      cam.shakeY = Math.round((Math.random() * 2 - 1) * cam.shakeMag);
      cam.shakeMag = Math.max(0, cam.shakeMag - dt * 16);
    } else {
      cam.shakeMag = 0;
      cam.shakeX = 0;
      cam.shakeY = 0;
    }
  }

  return {
    cam,
    snapTo,
    addShake,
    update
  };
}
