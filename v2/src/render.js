// ============================================================================
// LOW-RES PIXEL-ART CANVAS 2D RENDERER (Fixed 216px Height, Integer Upscale)
// Mood References:
// - Ref 2: Minimal pure-black deep-space starfield (varied crisp white dots)
// - Ref 3: Faint diagonal purple Milky Way dust band + crescent corner planet
// - Ref 4: Huge dim crimson planet, small moon, flat indigo/maroon silhouettes
// - Ref 5: Alto's Adventure atmospheric parallax depth & hazy dusk sun
// Layer order (back to front):
//   Sky gradient + Dusk sun -> Starfield -> Milky Way dust band -> Dim planets
//   & curved Earth horizon -> Sparse comets & shooting stars -> Layered flat
//   dusk silhouettes -> Pixel-dithered ridge terrain -> Trail (shards+smoke)
//   -> Pickups & telegraphed hazards -> Ship + energy ring -> Foreground
//   sparkles & crisp bitmap popups -> Optional ?debug=1 physics overlay.
// ============================================================================

import { TUNING } from './tuning.js';

// Tiny crisp 3x5 pixel bitmap font for in-world popups (zero external fonts!)
const FONT_3X5 = {
  '0': [0b111, 0b101, 0b101, 0b101, 0b111],
  '1': [0b010, 0b110, 0b010, 0b010, 0b111],
  '2': [0b111, 0b001, 0b111, 0b100, 0b111],
  '3': [0b111, 0b001, 0b111, 0b001, 0b111],
  '4': [0b101, 0b101, 0b111, 0b001, 0b001],
  '5': [0b111, 0b100, 0b111, 0b001, 0b111],
  '6': [0b111, 0b100, 0b111, 0b101, 0b111],
  '7': [0b111, 0b001, 0b001, 0b010, 0b010],
  '8': [0b111, 0b101, 0b111, 0b101, 0b111],
  '9': [0b111, 0b101, 0b111, 0b001, 0b111],
  'A': [0b010, 0b101, 0b111, 0b101, 0b101],
  'B': [0b110, 0b101, 0b110, 0b101, 0b110],
  'C': [0b111, 0b100, 0b100, 0b100, 0b111],
  'D': [0b110, 0b101, 0b101, 0b101, 0b110],
  'E': [0b111, 0b100, 0b110, 0b100, 0b111],
  'F': [0b111, 0b100, 0b110, 0b100, 0b100],
  'G': [0b111, 0b100, 0b101, 0b101, 0b111],
  'H': [0b101, 0b101, 0b111, 0b101, 0b101],
  'I': [0b111, 0b010, 0b010, 0b010, 0b111],
  'K': [0b101, 0b101, 0b110, 0b101, 0b101],
  'L': [0b100, 0b100, 0b100, 0b100, 0b111],
  'M': [0b101, 0b111, 0b111, 0b101, 0b101],
  'N': [0b111, 0b101, 0b101, 0b101, 0b101],
  'O': [0b111, 0b101, 0b101, 0b101, 0b111],
  'P': [0b111, 0b101, 0b111, 0b100, 0b100],
  'R': [0b110, 0b101, 0b110, 0b101, 0b101],
  'S': [0b111, 0b100, 0b111, 0b001, 0b111],
  'T': [0b111, 0b010, 0b010, 0b010, 0b010],
  'U': [0b101, 0b101, 0b101, 0b101, 0b111],
  'V': [0b101, 0b101, 0b101, 0b101, 0b010],
  'W': [0b101, 0b101, 0b111, 0b111, 0b101],
  'X': [0b101, 0b101, 0b010, 0b101, 0b101],
  'Y': [0b101, 0b101, 0b010, 0b010, 0b010],
  '+': [0b000, 0b010, 0b111, 0b010, 0b000],
  '!': [0b010, 0b010, 0b010, 0b000, 0b010],
  '.': [0b000, 0b000, 0b000, 0b000, 0b010],
  ' ': [0b000, 0b000, 0b000, 0b000, 0b000]
};

function drawPixelText(ctx, text, cx, cy, color) {
  const str = String(text).toUpperCase();
  const totalW = str.length * 4 - 1;
  const startX = Math.round(cx - totalW * 0.5);
  const startY = Math.round(cy - 2);

  // 1px dark drop-shadow for crisp readability over any sky
  ctx.fillStyle = '#06040f';
  for (let i = 0; i < str.length; i++) {
    const g = FONT_3X5[str[i]];
    if (!g) continue;
    const gx = startX + i * 4;
    for (let r = 0; r < 5; r++) {
      const row = g[r];
      for (let c = 0; c < 3; c++) {
        if ((row >> (2 - c)) & 1) {
          ctx.fillRect(gx + c + 1, startY + r + 1, 1, 1);
        }
      }
    }
  }

  ctx.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    const g = FONT_3X5[str[i]];
    if (!g) continue;
    const gx = startX + i * 4;
    for (let r = 0; r < 5; r++) {
      const row = g[r];
      for (let c = 0; c < 3; c++) {
        if ((row >> (2 - c)) & 1) {
          ctx.fillRect(gx + c, startY + r, 1, 1);
        }
      }
    }
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function lerpRgb(c1, c2, t, satScale) {
  let r = lerp(c1[0], c2[0], t);
  let g = lerp(c1[1], c2[1], t);
  let b = lerp(c1[2], c2[2], t);
  if (satScale < 0.999) {
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    r = lum + (r - lum) * satScale;
    g = lum + (g - lum) * satScale;
    b = lum + (b - lum) * satScale;
  }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

// Deterministic seeded float helper for backdrop assets
function makeSeededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(displayCanvas) {
  const displayCtx = displayCanvas.getContext('2d', { alpha: false });
  const offCanvas = document.createElement('canvas');
  const ctx = offCanvas.getContext('2d', { alpha: false });

  let logicalW = 384;
  const logicalH = TUNING.logicalHeight; // Fixed 216px height!
  let integerScale = 2;

  // Pre-bake subtle Bayer-dithered purple diagonal Milky Way band (Ref 3)
  const milkyCanvas = document.createElement('canvas');
  milkyCanvas.width = 420;
  milkyCanvas.height = 216;
  (function bakeMilkyWay() {
    const mctx = milkyCanvas.getContext('2d');
    const bayer4 = [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5]
    ];
    for (let y = 0; y < 216; y++) {
      for (let x = 0; x < 420; x++) {
        // Diagonal cosmic band sweeping bottom-left to top-right (just like Ref 3!)
        const u = x / 420;
        const v = y / 216;
        const distFromBand = Math.abs((1 - v) - (u * 0.92 - 0.04));
        const core = Math.exp(-Math.pow(distFromBand * 9.0, 2));
        const wisp = 0.55 + 0.45 * Math.sin(u * 18 + Math.sin(v * 11) * 2.0) * Math.cos(v * 14 - u * 9);
        const density = core * wisp;
        const th = (bayer4[y & 3][x & 3] + 0.5) / 16;
        if (density > 0.36 + th * 0.52) {
          mctx.fillStyle = density > 0.72 ? 'rgba(130, 88, 212, 0.36)' : 'rgba(84, 48, 156, 0.28)';
          mctx.fillRect(x, y, 1, 1);
        }
      }
    }
  })();

  // Pre-bake tiny 4x4 checkerboard dither pattern for terrain subsurface shading
  const ditherPatternCanvas = document.createElement('canvas');
  ditherPatternCanvas.width = 4;
  ditherPatternCanvas.height = 4;
  (function bakeDitherPattern() {
    const dctx = ditherPatternCanvas.getContext('2d');
    dctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    dctx.fillRect(0, 0, 1, 1);
    dctx.fillRect(2, 2, 1, 1);
    dctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    dctx.fillRect(2, 0, 1, 1);
    dctx.fillRect(0, 2, 1, 1);
  })();
  const terrainDitherPat = ctx.createPattern(ditherPatternCanvas, 'repeat');

  // Pre-allocated minimal starfield (Ref 2 — varied tiny crisp white dots)
  const STAR_COUNT = 150;
  const stars = new Array(STAR_COUNT);
  {
    const rng = makeSeededRand(90210);
    for (let i = 0; i < STAR_COUNT; i++) {
      stars[i] = {
        x: rng() * 560,
        y: rng() * logicalH,
        size: rng() < 0.14 ? 2 : 1,
        baseAlpha: 0.35 + rng() * 0.65,
        phase: rng() * Math.PI * 2,
        parallax: 0.015 + rng() * 0.035,
        tint: rng() < 0.18 ? '#d6d4ff' : '#ffffff'
      };
    }
  }

  // Pre-allocated sparse background comets / shooting stars
  const BG_COMET_COUNT = 6;
  const bgComets = new Array(BG_COMET_COUNT);
  {
    const rng = makeSeededRand(4411);
    for (let i = 0; i < BG_COMET_COUNT; i++) {
      bgComets[i] = {
        x: rng() * 520,
        y: rng() * 140,
        vx: -(24 + rng() * 34),
        vy: 10 + rng() * 16,
        tailLen: 5 + Math.floor(rng() * 5),
        wait: rng() * 6
      };
    }
  }

  // Pre-allocated foreground subtle drifting sparkles
  const FG_SPARK_COUNT = 20;
  const fgSparks = new Array(FG_SPARK_COUNT);
  {
    const rng = makeSeededRand(7722);
    for (let i = 0; i < FG_SPARK_COUNT; i++) {
      fgSparks[i] = {
        x: rng() * 540,
        y: rng() * logicalH,
        phase: rng() * Math.PI * 2,
        speed: 0.7 + rng() * 0.9
      };
    }
  }

  // Pooled in-world crisp pixel popups (zero per-frame allocs)
  const MAX_POPUPS = 12;
  const popups = new Array(MAX_POPUPS);
  for (let i = 0; i < MAX_POPUPS; i++) {
    popups[i] = { active: false, x: 0, y: 0, text: '', color: '#ffe57a', age: 0, life: 0.85 };
  }
  let popupCursor = 0;

  // Scratch sample object for terrain drawing
  const drawSample = { y: 0, slope: 0, angle: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
  let flashAlpha = 0;
  let flashColor = '#ffffff';

  function spawnPopup(worldX, worldY, text, color = '#ffe57a') {
    const p = popups[popupCursor];
    popupCursor = (popupCursor + 1) % MAX_POPUPS;
    p.active = true;
    p.x = worldX;
    p.y = worldY;
    p.text = text;
    p.color = color;
    p.age = 0;
    p.life = 0.85;
  }

  function triggerFlash(color, strength) {
    if (TUNING.flashIntensity <= 0) return;
    flashColor = color;
    flashAlpha = Math.max(flashAlpha, strength * TUNING.flashIntensity);
  }

  function clearEffects() {
    for (let i = 0; i < MAX_POPUPS; i++) popups[i].active = false;
    flashAlpha = 0;
  }

  // Strict INTEGER upscaling from 216px logical height; letterboxes remainder cleanly
  function resize() {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const viewW = Math.max(1, window.innerWidth);
    const viewH = Math.max(1, window.innerHeight);

    const aspect = viewW / viewH;
    logicalW = clamp(Math.round(logicalH * aspect), 320, 520);

    offCanvas.width = logicalW;
    offCanvas.height = logicalH;

    // Largest integer scale fitting both width and height in physical pixels
    const scaleH = Math.floor((viewH * dpr) / logicalH);
    const scaleW = Math.floor((viewW * dpr) / logicalW);
    integerScale = Math.max(1, Math.min(scaleH, scaleW));

    displayCanvas.width = logicalW * integerScale;
    displayCanvas.height = logicalH * integerScale;
    displayCanvas.style.width = `${displayCanvas.width / dpr}px`;
    displayCanvas.style.height = `${displayCanvas.height / dpr}px`;

    displayCtx.imageSmoothingEnabled = false;
    ctx.imageSmoothingEnabled = false;
  }

  resize();

  // Sky color palettes for Altitude transition: Earth Dusk -> Upper Atmos -> Deep Space
  const SKY_EARTH_TOP = [14, 11, 34];
  const SKY_EARTH_MID = [56, 24, 68];
  const SKY_EARTH_HOR = [176, 82, 74];

  const SKY_ATMOS_TOP = [5, 5, 16];
  const SKY_ATMOS_MID = [19, 15, 48];
  const SKY_ATMOS_HOR = [44, 24, 72];

  const SKY_SPACE_TOP = [2, 2, 6];
  const SKY_SPACE_MID = [4, 4, 12];
  const SKY_SPACE_HOR = [9, 6, 24];

  function drawSkyAndSpace(timeSec, camX, camY, altKm) {
    const sat = TUNING.bgSaturation;
    const bgAct = TUNING.bgActivity;

    // 0..4 km: Earth Dusk -> Upper Atmosphere; 4..9 km: Upper Atmosphere -> Deep Space
    const tAtmos = clamp(altKm / 4.2, 0, 1);
    const tSpace = clamp((altKm - 3.6) / 5.4, 0, 1);

    const topCol = tSpace > 0
      ? lerpRgb(SKY_ATMOS_TOP, SKY_SPACE_TOP, tSpace, sat)
      : lerpRgb(SKY_EARTH_TOP, SKY_ATMOS_TOP, tAtmos, sat);
    const midCol = tSpace > 0
      ? lerpRgb(SKY_ATMOS_MID, SKY_SPACE_MID, tSpace, sat)
      : lerpRgb(SKY_EARTH_MID, SKY_ATMOS_MID, tAtmos, sat);
    const horCol = tSpace > 0
      ? lerpRgb(SKY_ATMOS_HOR, SKY_SPACE_HOR, tSpace, sat)
      : lerpRgb(SKY_EARTH_HOR, SKY_ATMOS_HOR, tAtmos, sat);

    // Pixel-stepped horizontal sky bands (authentic retro flat-band look!)
    const bands = 18;
    const bandH = Math.ceil(logicalH / bands);
    for (let b = 0; b < bands; b++) {
      const f = b / (bands - 1);
      if (f < 0.52) {
        const u = f / 0.52;
        const cA = tSpace > 0 ? SKY_ATMOS_TOP : SKY_EARTH_TOP;
        const cB = tSpace > 0 ? SKY_SPACE_TOP : SKY_ATMOS_TOP;
        const mA = tSpace > 0 ? SKY_ATMOS_MID : SKY_EARTH_MID;
        const mB = tSpace > 0 ? SKY_SPACE_MID : SKY_ATMOS_MID;
        const t = tSpace > 0 ? tSpace : tAtmos;
        const r0 = lerp(cA[0], cB[0], t), g0 = lerp(cA[1], cB[1], t), b0 = lerp(cA[2], cB[2], t);
        const r1 = lerp(mA[0], mB[0], t), g1 = lerp(mA[1], mB[1], t), b1 = lerp(mA[2], mB[2], t);
        ctx.fillStyle = lerpRgb([r0, g0, b0], [r1, g1, b1], u, sat);
      } else {
        const u = (f - 0.52) / 0.48;
        const mA = tSpace > 0 ? SKY_ATMOS_MID : SKY_EARTH_MID;
        const mB = tSpace > 0 ? SKY_SPACE_MID : SKY_ATMOS_MID;
        const hA = tSpace > 0 ? SKY_ATMOS_HOR : SKY_EARTH_HOR;
        const hB = tSpace > 0 ? SKY_SPACE_HOR : SKY_ATMOS_HOR;
        const t = tSpace > 0 ? tSpace : tAtmos;
        const r0 = lerp(mA[0], mB[0], t), g0 = lerp(mA[1], mB[1], t), b0 = lerp(mA[2], mB[2], t);
        const r1 = lerp(hA[0], hB[0], t), g1 = lerp(hA[1], hB[1], t), b1 = lerp(hA[2], hB[2], t);
        ctx.fillStyle = lerpRgb([r0, g0, b0], [r1, g1, b1], u, sat);
      }
      ctx.fillRect(0, b * bandH, logicalW, bandH);
    }

    // 1. Minimal Starfield (Ref 2) — faint at Earth dusk, crisp & bright in space!
    const starVis = clamp(0.18 + tAtmos * 0.48 + tSpace * 0.34, 0, 1);
    for (let i = 0; i < STAR_COUNT; i++) {
      const st = stars[i];
      const sx = Math.floor(((st.x - camX * st.parallax) % logicalW + logicalW) % logicalW);
      const sy = Math.floor(((st.y + camY * st.parallax * 0.5) % logicalH + logicalH) % logicalH);
      // At low altitude, only upper sky stars show above dusk haze
      if (tSpace < 0.25 && sy > logicalH * (0.48 + tAtmos * 0.45)) continue;
      const tw = 0.72 + 0.28 * Math.sin(timeSec * (1.2 + bgAct * 1.4) + st.phase);
      ctx.globalAlpha = st.baseAlpha * starVis * tw * (0.55 + 0.45 * bgAct);
      ctx.fillStyle = st.tint;
      ctx.fillRect(sx, sy, st.size, st.size);
    }
    ctx.globalAlpha = 1;

    // 2. Faint Diagonal Purple Milky Way Dust Band (Ref 3) — fades in above ~1.8 km
    const milkyVis = clamp((altKm - 1.8) / 4.2, 0, 1) * (0.45 + 0.55 * sat);
    if (milkyVis > 0.02) {
      ctx.globalAlpha = milkyVis * 0.82;
      const mx = Math.floor(-((camX * 0.018) % 60));
      ctx.drawImage(milkyCanvas, mx, 0, logicalW + 60, logicalH);
      ctx.globalAlpha = 1;
    }

    // 3. Hazy Glowing Dusk Sun (Alto Ref 5) — sinks softly below horizon as you climb
    const duskVis = clamp(1 - altKm / 4.6, 0, 1);
    if (duskVis > 0.02) {
      const sunX = Math.round(logicalW * 0.22);
      const sunY = Math.round(logicalH * 0.54 + altKm * 15);
      // Concentric flat-stepped warm dusk haze rings (no heavy gradients)
      ctx.globalAlpha = 0.14 * duskVis * sat;
      ctx.fillStyle = '#ff9d6c';
      ctx.beginPath(); ctx.arc(sunX, sunY, 38, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.20 * duskVis * sat;
      ctx.fillStyle = '#ffbf7d';
      ctx.beginPath(); ctx.arc(sunX, sunY, 22, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.85 * duskVis;
      ctx.fillStyle = '#fff1be';
      ctx.beginPath(); ctx.arc(sunX, sunY, 9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 4. Huge Dim Crimson Planet & Small Moon (Ref 4) — majestic low-contrast dusk backdrop
    const redPlanetVis = clamp(1 - Math.max(0, altKm - 2.0) / 5.5, 0, 1);
    if (redPlanetVis > 0.02) {
      const px = Math.round(logicalW * 0.62 - ((camX * 0.008) % 120));
      const py = Math.round(logicalH * 0.44 + altKm * 12);
      const pr = 56;
      ctx.globalAlpha = 0.42 * redPlanetVis * sat;
      ctx.fillStyle = '#2d0c1f';
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      // Subtle 1px dim crimson top-left rim light
      ctx.globalAlpha = 0.26 * redPlanetVis * sat;
      ctx.strokeStyle = '#75223d';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(px, py, pr, Math.PI * 1.08, Math.PI * 1.88); ctx.stroke();

      // Tiny shadowed moon upper-right (Ref 4)
      const mx = px + 68;
      const my = py - 34;
      ctx.globalAlpha = 0.55 * redPlanetVis;
      ctx.fillStyle = '#151226';
      ctx.beginPath(); ctx.arc(mx, my, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#474066';
      ctx.beginPath(); ctx.arc(mx - 2, my, 7, Math.PI * 0.65, Math.PI * 1.35); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 5. Crescent Space Planet in lower-right corner (Ref 3) — emerges above ~3.8 km!
    const crescentVis = clamp((altKm - 3.6) / 3.2, 0, 1);
    if (crescentVis > 0.02) {
      const cx = Math.round(logicalW * 0.82);
      const cy = Math.round(logicalH * 0.68 - Math.min(28, (altKm - 3.6) * 2.2));
      const cr = 24;
      ctx.globalAlpha = 0.92 * crescentVis;
      // Bright purple-white crescent highlight
      ctx.fillStyle = '#c8b8f5';
      ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
      // Soft lavender inner crescent
      ctx.fillStyle = '#5a3d9c';
      ctx.beginPath(); ctx.arc(cx + 1.5, cy + 1, cr - 1, 0, Math.PI * 2); ctx.fill();
      // Dark shadow disc overlapping to carve crisp crescent
      ctx.fillStyle = '#060512';
      ctx.beginPath(); ctx.arc(cx + 5, cy + 3, cr - 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 6. Small Curved Earth Horizon Visible Far Below Once High (above ~5.5 km!)
    const earthArcVis = clamp((altKm - 5.2) / 3.5, 0, 1);
    if (earthArcVis > 0.02) {
      const arcR = 320;
      const arcX = Math.round(logicalW * 0.48);
      const arcY = logicalH + arcR - Math.round(14 + earthArcVis * 14);
      ctx.globalAlpha = 0.58 * earthArcVis * sat;
      ctx.fillStyle = '#0e284f';
      ctx.beginPath(); ctx.arc(arcX, arcY, arcR, Math.PI * 1.15, Math.PI * 1.85); ctx.fill();
      // Thin luminous dusk-blue atmospheric limb
      ctx.globalAlpha = 0.52 * earthArcVis;
      ctx.strokeStyle = '#6ec8ff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(arcX, arcY, arcR, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 7. Sparse Distant Comets & Shooting Stars (dotted tails!)
    const activeComets = Math.round(BG_COMET_COUNT * bgAct);
    for (let i = 0; i < activeComets; i++) {
      const c = bgComets[i];
      if (c.wait > 0) continue;
      const sx = Math.round(c.x);
      const sy = Math.round(c.y);
      ctx.globalAlpha = 0.55 * (0.4 + 0.6 * starVis);
      ctx.fillStyle = '#e8e4ff';
      ctx.fillRect(sx, sy, 2, 1);
      for (let t = 1; t <= c.tailLen; t++) {
        ctx.globalAlpha = Math.max(0.05, (0.42 - t * 0.055) * (0.4 + 0.6 * starVis));
        ctx.fillStyle = t < 3 ? '#9cd8ff' : '#7a52cc';
        ctx.fillRect(Math.round(sx - c.vx * t * 0.055), Math.round(sy - c.vy * t * 0.055), 1, 1);
      }
    }
    ctx.globalAlpha = 1;

    // 8. Flat Layered Alto Parallax Silhouettes (Ref 4 & 5 — hills/dunes sinking as you climb!)
    const earthLayerDrop = Math.max(0, altKm * 22);
    if (earthLayerDrop < logicalH + 60) {
      drawMountainLayer(camX, 0.07, logicalH * 0.60 + earthLayerDrop * 0.65, 28, 0.011, 1.2, '#3b1c3c', '#693254', 0.85 * duskVis + 0.15);
      drawMountainLayer(camX, 0.16, logicalH * 0.70 + earthLayerDrop * 0.85, 24, 0.016, 3.7, '#261336', '#4a244f', 0.90);
      drawMountainLayer(camX, 0.30, logicalH * 0.80 + earthLayerDrop * 1.05, 19, 0.022, 6.1, '#160d29', '#311b4a', 0.96);

      // Subtle Alto-style distant bird silhouettes at low dusk altitude
      if (duskVis > 0.25 && bgAct > 0.15) {
        ctx.globalAlpha = 0.48 * duskVis;
        ctx.fillStyle = '#140b24';
        for (let b = 0; b < 4; b++) {
          const bx = Math.floor(((b * 92 + timeSec * 9 - camX * 0.14) % (logicalW + 30) + logicalW + 30) % (logicalW + 30)) - 15;
          const by = Math.round(logicalH * 0.44 + b * 7 + Math.sin(timeSec * 2.2 + b) * 4 + earthLayerDrop * 0.5);
          const wing = Math.sin(timeSec * 8 + b * 1.7) > 0 ? -1 : 1;
          ctx.fillRect(bx, by, 1, 1);
          ctx.fillRect(bx - 1, by + wing, 1, 1);
          ctx.fillRect(bx + 1, by + wing, 1, 1);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawMountainLayer(camX, parallax, baseScreenY, amp, freq, phase, fillCol, rimCol, alpha) {
    if (baseScreenY > logicalH + amp + 4) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.moveTo(0, logicalH + 2);
    const step = 4;
    for (let sx = 0; sx <= logicalW + step; sx += step) {
      const wx = sx + camX * parallax;
      // Crisp geometric-organic mountain peaks (Alto / Vector Ref 4 & 5 blend!)
      const tri = Math.abs(((wx * freq * 0.32 + phase) % 2 + 2) % 2 - 1) * 2 - 1;
      const wave = Math.sin(wx * freq + phase) * 0.55 + tri * 0.45 + Math.cos(wx * freq * 2.3 - phase) * 0.22;
      const py = Math.round(baseScreenY - wave * amp);
      ctx.lineTo(sx, py);
    }
    ctx.lineTo(logicalW + step, logicalH + 2);
    ctx.closePath();
    ctx.fill();

    // Subtle 1px rim highlight along the distant silhouette ridge
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let sx = 0; sx <= logicalW + step; sx += step) {
      const wx = sx + camX * parallax;
      const tri = Math.abs(((wx * freq * 0.32 + phase) % 2 + 2) % 2 - 1) * 2 - 1;
      const wave = Math.sin(wx * freq + phase) * 0.55 + tri * 0.45 + Math.cos(wx * freq * 2.3 - phase) * 0.22;
      const py = Math.round(baseScreenY - wave * amp);
      if (sx === 0) ctx.moveTo(sx, py);
      else ctx.lineTo(sx, py);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawTerrain(terrain, camX, camY, altKm) {
    const tSpace = clamp((altKm - 2.5) / 5.5, 0, 1);
    const bodyCol = lerpRgb([15, 10, 30], [10, 11, 24], tSpace, 1);
    const rimCol = lerpRgb([214, 124, 140], [138, 162, 224], tSpace, 1);
    const subRimCol = lerpRgb([72, 34, 72], [38, 42, 82], tSpace, 1);

    const step = 2;
    // 1. Solid dark silhouette fill
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(-2, logicalH + 2);
    for (let sx = -2; sx <= logicalW + step; sx += step) {
      terrain.sampleInto(camX + sx, drawSample);
      const sy = Math.round(logicalH - (drawSample.y - camY));
      ctx.lineTo(sx, sy);
    }
    ctx.lineTo(logicalW + step, logicalH + 2);
    ctx.closePath();
    ctx.fill();

    // 2. Dithered subsurface ridge texture band (no smooth gradients!)
    ctx.save();
    ctx.clip();
    ctx.translate(-Math.floor(camX) % 4, Math.floor(camY) % 4);
    ctx.fillStyle = terrainDitherPat;
    ctx.fillRect(-4, -4, logicalW + 8, logicalH + 8);
    ctx.restore();

    // 3. Sub-rim accent strip (3px below surface for pixel depth)
    ctx.strokeStyle = subRimCol;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let sx = -2; sx <= logicalW + step; sx += step) {
      terrain.sampleInto(camX + sx, drawSample);
      const sy = Math.round(logicalH - (drawSample.y - camY)) + 2;
      if (sx === -2) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // 4. Crisp 1px top rim light along the rideable surface!
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let sx = -2; sx <= logicalW + step; sx += step) {
      terrain.sampleInto(camX + sx, drawSample);
      const sy = Math.round(logicalH - (drawSample.y - camY));
      if (sx === -2) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  function drawCollectiblesAndHazards(terrain, camX, camY, timeSec) {
    const chunks = terrain.activeChunks;

    for (let c = 0; c < chunks.length; c++) {
      const ch = chunks[c];
      if (ch.endX < camX - 40 || ch.startX > camX + logicalW + 40) continue;

      // 1. Stardust (pale gold/white crisp pixel diamonds)
      const dusts = ch.stardust;
      for (let i = 0; i < dusts.length; i++) {
        const d = dusts[i];
        if (d.collected) continue;
        const sx = Math.round(d.x - camX);
        const sy = Math.round(logicalH - (d.y - camY) + Math.sin(timeSec * 4.2 + d.phase) * 1.6);
        if (sx < -6 || sx > logicalW + 6 || sy < -6 || sy > logicalH + 6) continue;

        // Soft gold outer cross + bright white pixel core (colorblind shape & brightness cue)
        ctx.fillStyle = '#ffe57a';
        ctx.fillRect(sx - 2, sy, 5, 1);
        ctx.fillRect(sx, sy - 2, 1, 5);
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, sy, 1, 1);
      }

      // 2. Multiplier Stars (bigger defined 5-point star, white core with gold glow!)
      const stars = ch.stars;
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        if (st.collected) continue;
        const sx = Math.round(st.x - camX);
        const sy = Math.round(logicalH - (st.y - camY) + Math.sin(timeSec * 3.4 + st.phase) * 2.2);
        if (sx < -12 || sx > logicalW + 12 || sy < -12 || sy > logicalH + 12) continue;

        const pulse = 1 + 0.14 * Math.sin(timeSec * 6.5 + st.phase);
        const outerR = 6.2 * pulse;
        const innerR = 2.6 * pulse;

        // Subtle gold aura ring
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = '#ffe57a';
        ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;

        // Crisp 5-point star polygon
        ctx.fillStyle = '#ffe566';
        ctx.beginPath();
        for (let p = 0; p < 10; p++) {
          const r = (p & 1) === 0 ? outerR : innerR;
          const a = -Math.PI / 2 + (p * Math.PI) / 5;
          const px = Math.round(sx + Math.cos(a) * r);
          const py = Math.round(sy + Math.sin(a) * r);
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        // White-hot core
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
      }

      // 3. Phase-1 Test Hazards (crimson/white-hot rim light + dark body + telegraph!)
      const hazards = ch.hazards;
      for (let i = 0; i < hazards.length; i++) {
        const hz = hazards[i];
        if (hz.type === 'floatingAsteroid') {
          hz.y = hz.baseY + Math.sin(timeSec * 2.0 + hz.bobPhase) * 2.5;
          hz.rot += hz.rotSpeed * (1 / 60);
        }

        const sx = Math.round(hz.x - camX);
        const sy = Math.round(logicalH - (hz.y - camY));
        if (sx < -24 || sx > logicalW + 24 || sy < -24 || sy > logicalH + 24) continue;

        const r = hz.radius;
        const blink = Math.floor(timeSec * 8 + i) % 2 === 0;

        if (hz.type === 'groundRock') {
          // Subtle crimson base warning telegraph glow
          ctx.globalAlpha = blink ? 0.34 : 0.16;
          ctx.fillStyle = '#ff385c';
          ctx.beginPath(); ctx.arc(sx, sy, r + 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;

          // Jagged dark crystalline ground rock spire
          ctx.fillStyle = '#1b0818';
          ctx.beginPath();
          ctx.moveTo(sx - r, sy + r * 0.65);
          ctx.lineTo(sx - r * 0.65, sy - r * 0.45);
          ctx.lineTo(sx - r * 0.1, sy - r * 1.15);
          ctx.lineTo(sx + r * 0.55, sy - r * 0.55);
          ctx.lineTo(sx + r * 1.05, sy + r * 0.65);
          ctx.closePath();
          ctx.fill();

          // Bright 1px crimson & white-hot top rim light (unmistakable hazard silhouette!)
          ctx.strokeStyle = '#ff385c';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#ffdce5';
          ctx.fillRect(Math.round(sx - r * 0.1), Math.round(sy - r * 1.15), 2, 2);
        } else {
          // Floating Tumbling Asteroid: dashed warning telegraph ring + cratered dark rock + crimson rim
          ctx.globalAlpha = blink ? 0.52 : 0.25;
          ctx.strokeStyle = '#ff385c';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath(); ctx.arc(sx, sy, r + 3.5, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;

          // Irregular 7-vertex rotating low-poly asteroid silhouette
          ctx.fillStyle = '#1e0a1b';
          ctx.beginPath();
          for (let v = 0; v < 7; v++) {
            const ang = hz.rot + (v / 7) * Math.PI * 2;
            const jag = 0.78 + (((hz.seed >> (v * 3)) & 7) / 7) * 0.36;
            const px = Math.round(sx + Math.cos(ang) * r * jag);
            const py = Math.round(sy + Math.sin(ang) * r * jag);
            if (v === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ff385c';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Recessed dark crater + white-hot crimson specular pixel
          ctx.fillStyle = '#0d040c';
          ctx.fillRect(sx - 2, sy - 1, 2, 2);
          ctx.fillStyle = '#ffe2ea';
          ctx.fillRect(sx + 1, sy - 2, 2, 1);
        }
      }
    }
  }

  function drawShip(ship, interpX, interpY, interpAngle, camX, camY, timeSec) {
    if (ship.crashed) return;
    const sx = Math.round(interpX - camX);
    const sy = Math.round(logicalH - (interpY - camY));

    // 1. Subtle energy reserve ring around the ship (NO HUD energy bar!)
    //    Fades gently out when full & grounded to keep the frame Zen; lights up while spending/recharging!
    const showRing = ship.energy < 0.96 || ship.isThrusting || !ship.grounded;
    if (showRing) {
      const ringAlpha = ship.isThrusting ? 0.58 : (ship.energy < 0.35 ? 0.65 : 0.32);
      ctx.globalAlpha = ringAlpha;
      // Faint background track
      ctx.strokeStyle = 'rgba(180, 175, 220, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, 10.5, 0, Math.PI * 2);
      ctx.stroke();
      // Active energy arc
      ctx.strokeStyle = ship.energy < 0.25 ? '#ff4de8' : (ship.perfectFlashTimer > 0 ? '#ffe84d' : '#4ef2ff');
      ctx.beginPath();
      ctx.arc(sx, sy, 10.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(ship.energy, 0, 1));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 2. Crisp Pixel Delta Rocket Ship (inspired by Ref 4 silhouette, unmistakable high contrast!)
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-interpAngle); // world +angle CCW -> canvas -angle

    // Nozzle flame flare when thrusting
    if (ship.isThrusting) {
      const flick = 3 + (Math.floor(timeSec * 36) % 3);
      ctx.fillStyle = '#2ef2ff';
      ctx.fillRect(-7 - flick, -2, flick + 1, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6 - Math.max(1, flick - 1), -1, flick, 3);
    }

    // Upper & lower swept delta wings (deep royal blue-indigo shadow + bright rim)
    ctx.fillStyle = '#33468f';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();

    // Bright ivory-white fuselage core (pops sharply off dark space & dusk ridges!)
    ctx.fillStyle = ship.wipeoutTimer > 0 && Math.floor(timeSec * 20) % 2 === 0 ? '#ff8ca4' : '#f6f4ff';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(0, -3);
    ctx.lineTo(-6, -2);
    ctx.lineTo(-5, 2);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();

    // 1px cyan cockpit canopy slit
    ctx.fillStyle = '#2ef2ff';
    ctx.fillRect(1, -1, 3, 2);
    // 1px gold nose tip highlight
    ctx.fillStyle = '#ffe84d';
    ctx.fillRect(6, 0, 2, 1);
    // Dark tail thruster cap
    ctx.fillStyle = '#181430';
    ctx.fillRect(-6, -1, 2, 3);

    ctx.restore();
  }

  function drawForegroundAndPopups(camX, camY, timeSec) {
    // Subtle foreground atmospheric sparkles (scaled by TUNING.bgActivity)
    const count = Math.round(FG_SPARK_COUNT * TUNING.bgActivity);
    for (let i = 0; i < count; i++) {
      const sp = fgSparks[i];
      const sx = Math.floor(((sp.x - camX * 1.15) % logicalW + logicalW) % logicalW);
      const sy = Math.floor(((sp.y + camY * 1.15) % logicalH + logicalH) % logicalH);
      const a = 0.14 + 0.18 * Math.sin(timeSec * sp.speed * 3 + sp.phase);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = '#fff5d6';
      ctx.fillRect(sx, sy, 1, 1);
    }
    ctx.globalAlpha = 1;

    // Crisp in-world bitmap popups
    for (let i = 0; i < MAX_POPUPS; i++) {
      const p = popups[i];
      if (!p.active) continue;
      const sx = Math.round(p.x - camX);
      const sy = Math.round(logicalH - (p.y - camY) - p.age * 24);
      const t = p.age / p.life;
      ctx.globalAlpha = t > 0.7 ? Math.max(0, (1 - t) / 0.3) : 1;
      drawPixelText(ctx, p.text, sx, sy, p.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawDebugOverlay(ship, terrain, camX, camY) {
    const sx = Math.round(ship.x - camX);
    const sy = Math.round(logicalH - (ship.y - camY));

    // Velocity vector (cyan)
    ctx.strokeStyle = '#2ef2ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(Math.round(sx + ship.vx * 0.22), Math.round(sy - ship.vy * 0.22));
    ctx.stroke();

    // Ground surface normal (lime green)
    ctx.strokeStyle = '#4dff9c';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(Math.round(sx + ship.debug.normalX * 18), Math.round(sy - ship.debug.normalY * 18));
    ctx.stroke();

    // Front & rear skid contact points (yellow / red when colliding)
    const fx = Math.round(ship.debug.frontX - camX);
    const fy = Math.round(logicalH - (ship.debug.frontY - camY));
    const rx = Math.round(ship.debug.rearX - camX);
    const ry = Math.round(logicalH - (ship.debug.rearY - camY));
    ctx.fillStyle = ship.debug.frontHit ? '#ff385c' : '#ffe84d';
    ctx.fillRect(fx - 1, fy - 1, 3, 3);
    ctx.fillStyle = ship.debug.rearHit ? '#ff385c' : '#ffe84d';
    ctx.fillRect(rx - 1, ry - 1, 3, 3);

    // 80% ship collision circle + hazard circles (magenta)
    ctx.strokeStyle = 'rgba(255, 77, 232, 0.75)';
    ctx.beginPath();
    ctx.arc(sx, sy, TUNING.shipHitRadius * TUNING.hitboxScale, 0, Math.PI * 2);
    ctx.stroke();

    const chunks = terrain.activeChunks;
    for (let c = 0; c < chunks.length; c++) {
      const hzList = chunks[c].hazards;
      for (let i = 0; i < hzList.length; i++) {
        const hz = hzList[i];
        const hx = Math.round(hz.x - camX);
        const hy = Math.round(logicalH - (hz.y - camY));
        if (hx < -20 || hx > logicalW + 20) continue;
        ctx.beginPath();
        ctx.arc(hx, hy, hz.radius * TUNING.hitboxScale, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Compact numeric readout on bottom-right of low-res canvas
    const line1 = `SLOPE ${Math.round(ship.debug.slopeDeg)}  ENG ${Math.round(ship.energy * 100)}`;
    const line2 = `SPD ${Math.round(ship.speed)}  G ${ship.debug.gravScale.toFixed(2)}`;
    drawPixelText(ctx, line1, logicalW - 64, logicalH - 16, '#4ef2ff');
    drawPixelText(ctx, line2, logicalW - 64, logicalH - 8, '#ffe84d');
  }

  function updateVisualTimers(dt) {
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 2.6);

    for (let i = 0; i < MAX_POPUPS; i++) {
      const p = popups[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) p.active = false;
    }

    for (let i = 0; i < BG_COMET_COUNT; i++) {
      const c = bgComets[i];
      if (c.wait > 0) {
        c.wait -= dt;
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x < -30 || c.y > logicalH + 20) {
        c.x = logicalW + 10 + Math.random() * 60;
        c.y = Math.random() * (logicalH * 0.55);
        c.wait = 2.0 + Math.random() * 5.0;
      }
    }
  }

  function renderFrame(state) {
    const { terrain, ship, interpX, interpY, interpAngle, cam, trail, timeSec, showPhysicsOverlay } = state;
    const camX = Math.round(cam.x) + cam.shakeX;
    const camY = Math.round(cam.y) + cam.shakeY;

    // 1. Sky, stars, Milky Way, planets, curved Earth arc, dusk silhouettes
    drawSkyAndSpace(timeSec, camX, camY, ship.altitudeKm);

    // 2. Procedural dithered ridge terrain
    drawTerrain(terrain, camX, camY, ship.altitudeKm);

    // 3. Signature pixel shard trail + purple smoke (strictly BEHIND hazards & pickups!)
    trail.renderTrail(ctx, camX, camY, logicalW, logicalH);

    // 4. Stardust, Multiplier Stars & Phase-1 Test Hazards
    drawCollectiblesAndHazards(terrain, camX, camY, timeSec);

    // 5. Ship + subtle energy reserve ring
    drawShip(ship, interpX, interpY, interpAngle, camX, camY, timeSec);

    // 6. Burst sparkles, subtle foreground dust & crisp pixel world popups
    trail.renderSparkles(ctx, camX, camY, logicalW, logicalH);
    drawForegroundAndPopups(camX, camY, timeSec);

    // 7. Brief flash tint on Perfect Landing / Crash (toggleable via flashIntensity)
    if (flashAlpha > 0.01) {
      ctx.globalAlpha = flashAlpha;
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, logicalW, logicalH);
      ctx.globalAlpha = 1;
    }

    // 8. Optional ?debug=1 physics vector overlay
    if (showPhysicsOverlay) {
      drawDebugOverlay(ship, terrain, camX, camY);
    }

    // Blit offscreen 216px canvas to display canvas at strict INTEGER scale!
    displayCtx.imageSmoothingEnabled = false;
    displayCtx.drawImage(offCanvas, 0, 0, displayCanvas.width, displayCanvas.height);
  }

  return {
    get logicalW() { return logicalW; },
    get logicalH() { return logicalH; },
    get integerScale() { return integerScale; },
    resize,
    spawnPopup,
    triggerFlash,
    clearEffects,
    updateVisualTimers,
    renderFrame
  };
}
