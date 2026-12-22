// ============================================================================
// NATIVE HIGH-DPI VECTOR RENDERER — ALTO'S ADVENTURE INSPIRED ASCENT
// - Renders directly at native device pixel ratio (full edge-to-edge HD/4K).
// - Preserves logical world height (TUNING.logicalHeight) so physics, camera,
//   and hitboxes remain 100% consistent across all screen sizes.
// - 6 seamlessly cross-fading altitude landscapes as you climb higher:
//     0. Alpine Dusk        (0.0 – 1.6 km) — Sunset peaks, pines, village lights
//     1. Ancient Highlands  (1.6 – 3.6 km) — Misty teal ridges, arches, moon
//     2. Aurora Peaks       (3.6 – 6.2 km) — Glacial spires, aurora, snow flurries
//     3. Cloud Sea          (6.2 – 9.2 km) — Billowing sunlit cloud banks
//     4. Orbital Edge       (9.2 – 12.6 km) — Curved Earth, crimson planet, monoliths
//     5. Deep Cosmos        (12.6+ km)      — Ringed gas giant, nebula, crystal arcs
// ============================================================================

import { TUNING } from './tuning.js';

export const LANDSCAPES = [
  {
    id: 'alpine-dusk',
    name: 'ALPINE DUSK',
    altStart: 0.0,
    skyTop: [22, 18, 54],
    skyMid: [112, 52, 92],
    skyHor: [242, 146, 98],
    mFar:   [138, 72, 98],
    mMid:   [74, 40, 78],
    mNear:  [38, 24, 58],
    haze:   [245, 160, 120],
    tTop:   [26, 18, 46],
    tBot:   [11, 8, 24],
    tRim:   [255, 196, 152],
    tSub:   [98, 54, 92]
  },
  {
    id: 'ancient-highlands',
    name: 'ANCIENT HIGHLANDS',
    altStart: 1.6,
    skyTop: [12, 28, 56],
    skyMid: [28, 78, 102],
    skyHor: [104, 178, 174],
    mFar:   [56, 118, 126],
    mMid:   [30, 68, 84],
    mNear:  [18, 40, 56],
    haze:   [138, 212, 206],
    tTop:   [16, 34, 48],
    tBot:   [7, 16, 26],
    tRim:   [152, 242, 226],
    tSub:   [38, 86, 98]
  },
  {
    id: 'aurora-peaks',
    name: 'AURORA PEAKS',
    altStart: 3.6,
    skyTop: [7, 12, 28],
    skyMid: [18, 38, 74],
    skyHor: [64, 104, 152],
    mFar:   [52, 86, 132],
    mMid:   [28, 52, 92],
    mNear:  [15, 29, 58],
    haze:   [128, 224, 232],
    tTop:   [18, 32, 60],
    tBot:   [8, 14, 30],
    tRim:   [188, 244, 255],
    tSub:   [48, 84, 132]
  },
  {
    id: 'cloud-sea',
    name: 'CLOUD SEA',
    altStart: 6.2,
    skyTop: [10, 10, 34],
    skyMid: [54, 34, 98],
    skyHor: [218, 134, 158],
    mFar:   [182, 122, 162],
    mMid:   [116, 76, 142],
    mNear:  [62, 42, 102],
    haze:   [245, 178, 202],
    tTop:   [26, 20, 56],
    tBot:   [11, 8, 28],
    tRim:   [252, 204, 248],
    tSub:   [88, 56, 132]
  },
  {
    id: 'orbital-edge',
    name: 'ORBITAL EDGE',
    altStart: 9.2,
    skyTop: [4, 5, 15],
    skyMid: [10, 18, 46],
    skyHor: [32, 54, 104],
    mFar:   [32, 46, 86],
    mMid:   [20, 28, 58],
    mNear:  [12, 16, 38],
    haze:   [84, 156, 238],
    tTop:   [15, 19, 42],
    tBot:   [6, 8, 20],
    tRim:   [132, 208, 255],
    tSub:   [38, 56, 108]
  },
  {
    id: 'deep-cosmos',
    name: 'DEEP COSMOS',
    altStart: 12.6,
    skyTop: [2, 2, 8],
    skyMid: [12, 7, 30],
    skyHor: [34, 16, 62],
    mFar:   [44, 22, 76],
    mMid:   [24, 14, 48],
    mNear:  [14, 9, 30],
    haze:   [158, 92, 240],
    tTop:   [16, 11, 34],
    tBot:   [6, 4, 16],
    tRim:   [176, 240, 255],
    tSub:   [72, 38, 118]
  }
];

export function getLandscapeIndex(altKm) {
  for (let i = LANDSCAPES.length - 1; i >= 0; i--) {
    if (altKm >= LANDSCAPES[i].altStart) return i;
  }
  return 0;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function rgbStr(r, g, b, alpha = 1) {
  if (alpha >= 0.999) {
    return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  }
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha.toFixed(3)})`;
}

function blendColor(cA, cB, t, satScale, alpha = 1) {
  let r = cA[0] + (cB[0] - cA[0]) * t;
  let g = cA[1] + (cB[1] - cA[1]) * t;
  let b = cA[2] + (cB[2] - cA[2]) * t;
  if (satScale < 0.999) {
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    r = lum + (r - lum) * satScale;
    g = lum + (g - lum) * satScale;
    b = lum + (b - lum) * satScale;
  }
  return rgbStr(r, g, b, alpha);
}

function hashInt(n) {
  let h = (n ^ 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function makeSeededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Compute current landscape blend (index A, index B, smooth t in [0,1])
function sampleLandscapeBlend(altKm, out) {
  const n = LANDSCAPES.length;
  let idx = 0;
  for (let i = n - 1; i >= 0; i--) {
    if (altKm >= LANDSCAPES[i].altStart) {
      idx = i;
      break;
    }
  }
  if (idx >= n - 1) {
    out.a = n - 1;
    out.b = n - 1;
    out.t = 0;
    return;
  }
  const start = LANDSCAPES[idx].altStart;
  const nextStart = LANDSCAPES[idx + 1].altStart;
  const span = Math.max(0.4, nextStart - start);
  // Hold biome identity cleanly, then cross-fade smoothly over the final 42% of the band
  const raw = (altKm - (start + span * 0.58)) / (span * 0.42);
  out.a = idx;
  out.b = idx + 1;
  out.t = smoothstep(0, 1, raw);
}

// Weight (0..1) for a specific biome feature to fade in and out smoothly
function biomeWeight(altKm, idx) {
  const cur = LANDSCAPES[idx].altStart;
  const prev = idx > 0 ? LANDSCAPES[idx - 1].altStart : -2;
  const next = idx < LANDSCAPES.length - 1 ? LANDSCAPES[idx + 1].altStart : 999;

  const fadeIn = idx === 0 ? 1 : smoothstep(prev + (cur - prev) * 0.55, cur + 0.15, altKm);
  const fadeOut = idx === LANDSCAPES.length - 1 ? 1 : (1 - smoothstep(cur + (next - cur) * 0.58, next + 0.25, altKm));
  return clamp(fadeIn * fadeOut, 0, 1);
}

export function createRenderer(displayCanvas) {
  const ctx = displayCanvas.getContext('2d', { alpha: false });

  const logicalH = TUNING.logicalHeight; // Fixed 216 world-unit height
  let logicalW = 384;
  let pxScale = 2;

  // Pre-allocated starfield (crisp HD stars of varied magnitude & warmth)
  const STAR_COUNT = 220;
  const stars = new Array(STAR_COUNT);
  {
    const rng = makeSeededRand(90210);
    for (let i = 0; i < STAR_COUNT; i++) {
      const tintRoll = rng();
      stars[i] = {
        x: rng() * 680,
        y: rng() * logicalH,
        r: rng() < 0.08 ? 0.95 : (rng() < 0.32 ? 0.55 : 0.32),
        baseAlpha: 0.32 + rng() * 0.68,
        phase: rng() * Math.PI * 2,
        parallax: 0.012 + rng() * 0.032,
        tint: tintRoll < 0.16 ? '#cde4ff' : (tintRoll < 0.28 ? '#ffe7c8' : '#ffffff'),
        flare: rng() < 0.06
      };
    }
  }

  // Pre-allocated sparse shooting stars / comets
  const BG_COMET_COUNT = 6;
  const bgComets = new Array(BG_COMET_COUNT);
  {
    const rng = makeSeededRand(4411);
    for (let i = 0; i < BG_COMET_COUNT; i++) {
      bgComets[i] = {
        x: rng() * 560,
        y: rng() * 130,
        vx: -(44 + rng() * 52),
        vy: 14 + rng() * 20,
        tailLen: 14 + rng() * 14,
        wait: rng() * 5.5
      };
    }
  }

  // Pre-allocated atmospheric motes / snow / wind particles
  const WEATHER_COUNT = 56;
  const weatherParticles = new Array(WEATHER_COUNT);
  {
    const rng = makeSeededRand(7722);
    for (let i = 0; i < WEATHER_COUNT; i++) {
      weatherParticles[i] = {
        x: rng() * 640,
        y: rng() * logicalH,
        phase: rng() * Math.PI * 2,
        speed: 0.6 + rng() * 1.1,
        size: 0.45 + rng() * 0.85,
        depth: 0.5 + rng() * 0.8
      };
    }
  }

  // Pre-allocated orbital monoliths / drifting asteroids for Orbital Edge & Deep Cosmos
  const MONOLITH_COUNT = 18;
  const monoliths = new Array(MONOLITH_COUNT);
  {
    const rng = makeSeededRand(31415);
    for (let i = 0; i < MONOLITH_COUNT; i++) {
      monoliths[i] = {
        x: rng() * 900,
        y: 35 + rng() * 150,
        w: 6 + rng() * 16,
        h: 12 + rng() * 34,
        parallax: 0.08 + rng() * 0.18,
        bobPhase: rng() * Math.PI * 2,
        tilt: (rng() - 0.5) * 0.45,
        kind: rng() < 0.48 ? 'monolith' : 'shard'
      };
    }
  }

  // Pooled in-world vector popups (zero per-frame allocations)
  const MAX_POPUPS = 12;
  const popups = new Array(MAX_POPUPS);
  for (let i = 0; i < MAX_POPUPS; i++) {
    popups[i] = { active: false, x: 0, y: 0, text: '', color: '#ffe57a', age: 0, life: 0.9 };
  }
  let popupCursor = 0;

  const drawSample = { y: 0, slope: 0, angle: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
  const blend = { a: 0, b: 0, t: 0 };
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
    p.life = 0.9;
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

  // Native High-DPI fullscreen resize (crisp Retina/1080p/4K, zero letterboxing!)
  function resize() {
    const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    const viewW = Math.max(1, window.innerWidth);
    const viewH = Math.max(1, window.innerHeight);

    displayCanvas.width = Math.round(viewW * dpr);
    displayCanvas.height = Math.round(viewH * dpr);
    displayCanvas.style.width = `${viewW}px`;
    displayCanvas.style.height = `${viewH}px`;

    pxScale = displayCanvas.height / logicalH;
    logicalW = displayCanvas.width / pxScale;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }

  resize();

  // ==========================================================================
  // SKY, CELESTIALS & MULTI-LANDSCAPE PARALLAX BACKDROP
  // ==========================================================================
  function drawSkyAndLandscapes(timeSec, camX, camY, altKm) {
    const sat = Math.min(1, TUNING.bgSaturation + 0.16);
    const bgAct = TUNING.bgActivity;

    sampleLandscapeBlend(altKm, blend);
    const bA = LANDSCAPES[blend.a];
    const bB = LANDSCAPES[blend.b];
    const bt = blend.t;

    // 1. Silky-smooth HD vertical sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, logicalH);
    skyGrad.addColorStop(0.0, blendColor(bA.skyTop, bB.skyTop, bt, sat));
    skyGrad.addColorStop(0.52, blendColor(bA.skyMid, bB.skyMid, bt, sat));
    skyGrad.addColorStop(1.0, blendColor(bA.skyHor, bB.skyHor, bt, sat));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Biome weights for distinct landmarks & celestials
    const wAlpine = biomeWeight(altKm, 0);
    const wHighland = biomeWeight(altKm, 1);
    const wAurora = biomeWeight(altKm, 2);
    const wClouds = biomeWeight(altKm, 3);
    const wOrbital = biomeWeight(altKm, 4);
    const wCosmos = biomeWeight(altKm, 5);

    // 2. Crisp HD Starfield (faint in upper dusk sky, dazzling in Aurora / Orbital / Cosmos)
    const starVis = clamp(0.22 + smoothstep(0.8, 4.5, altKm) * 0.52 + smoothstep(7.0, 12.0, altKm) * 0.26, 0, 1);
    const starCeilingY = logicalH * (0.42 + smoothstep(1.0, 8.5, altKm) * 0.58);
    for (let i = 0; i < STAR_COUNT; i++) {
      const st = stars[i];
      const sx = ((st.x - camX * st.parallax) % logicalW + logicalW) % logicalW;
      const sy = ((st.y + camY * st.parallax * 0.35) % logicalH + logicalH) % logicalH;
      if (sy > starCeilingY) continue;
      const fadeBottom = smoothstep(starCeilingY, starCeilingY - 38, sy);
      const tw = 0.72 + 0.28 * Math.sin(timeSec * (1.3 + bgAct * 1.4) + st.phase);
      const a = st.baseAlpha * starVis * fadeBottom * tw;
      if (a < 0.03) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = st.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
      ctx.fill();
      if (st.flare && starVis > 0.55) {
        ctx.globalAlpha = a * 0.45;
        ctx.fillRect(sx - st.r * 2.6, sy - 0.18, st.r * 5.2, 0.36);
        ctx.fillRect(sx - 0.18, sy - st.r * 2.6, 0.36, st.r * 5.2);
      }
    }
    ctx.globalAlpha = 1;

    // 3. Sweeping Cosmic Nebula & Diagonal Milky Way (Orbital Edge + Deep Cosmos)
    const cosmosGlow = clamp(wOrbital * 0.55 + wCosmos, 0, 1);
    if (cosmosGlow > 0.02) {
      drawCosmicNebula(timeSec, camX, cosmosGlow * sat);
    }

    // 4. Biome 0: Warm Alto Sunset Sun + Atmospheric Glow
    if (wAlpine > 0.02) {
      const sunX = logicalW * 0.26;
      const sunY = logicalH * 0.52 + (1 - wAlpine) * 28;
      const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 72);
      halo.addColorStop(0, `rgba(255, 245, 210, ${(0.88 * wAlpine).toFixed(3)})`);
      halo.addColorStop(0.22, `rgba(255, 192, 128, ${(0.42 * wAlpine).toFixed(3)})`);
      halo.addColorStop(0.55, `rgba(242, 126, 98, ${(0.16 * wAlpine).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(242, 126, 98, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.96 * wAlpine;
      ctx.fillStyle = '#fff7dc';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 5. Biome 1 & 2: Luminous Silver Crescent Moon (Highlands & Aurora)
    const moonVis = clamp(wHighland + wAurora * 0.75, 0, 1);
    if (moonVis > 0.02) {
      const mx = logicalW * 0.74;
      const my = logicalH * 0.28 + (1 - moonVis) * 14;
      const mGlow = ctx.createRadialGradient(mx, my, 4, mx, my, 42);
      mGlow.addColorStop(0, `rgba(216, 248, 255, ${(0.34 * moonVis).toFixed(3)})`);
      mGlow.addColorStop(0.5, `rgba(128, 214, 232, ${(0.12 * moonVis).toFixed(3)})`);
      mGlow.addColorStop(1, 'rgba(128, 214, 232, 0)');
      ctx.fillStyle = mGlow;
      ctx.beginPath();
      ctx.arc(mx, my, 42, 0, Math.PI * 2);
      ctx.fill();

      // Crisp crescent disc
      ctx.save();
      ctx.globalAlpha = 0.92 * moonVis;
      ctx.fillStyle = '#eefbff';
      ctx.beginPath();
      ctx.arc(mx, my, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = blendColor(bA.skyTop, bB.skyTop, bt, sat);
      ctx.beginPath();
      ctx.arc(mx + 4.2, my - 1.5, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Biome 2: Shimmering Aurora Borealis Ribbons (Aurora Peaks!)
    if (wAurora > 0.02) {
      drawAuroraCurtains(timeSec, camX, wAurora);
    }

    // 7. Biome 3: High Stratospheric Sun-Glint (Cloud Sea)
    if (wClouds > 0.02) {
      const sx = logicalW * 0.68;
      const sy = logicalH * 0.36;
      const sGlow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 68);
      sGlow.addColorStop(0, `rgba(255, 236, 224, ${(0.65 * wClouds).toFixed(3)})`);
      sGlow.addColorStop(0.3, `rgba(246, 158, 186, ${(0.26 * wClouds).toFixed(3)})`);
      sGlow.addColorStop(1, 'rgba(246, 158, 186, 0)');
      ctx.fillStyle = sGlow;
      ctx.beginPath();
      ctx.arc(sx, sy, 68, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Biome 4: Huge Dim Crimson Planet + Curved Blue Earth Horizon (Orbital Edge)
    if (wOrbital > 0.02) {
      // Huge crimson planet with crisp atmospheric rim
      const px = logicalW * 0.66 - ((camX * 0.004) % 90);
      const py = logicalH * 0.38;
      const pr = 46;
      const pGrad = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, 6, px, py, pr);
      pGrad.addColorStop(0, `rgba(128, 44, 68, ${(0.72 * wOrbital).toFixed(3)})`);
      pGrad.addColorStop(0.65, `rgba(48, 14, 34, ${(0.82 * wOrbital).toFixed(3)})`);
      pGrad.addColorStop(1, `rgba(14, 6, 22, ${(0.88 * wOrbital).toFixed(3)})`);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.45 * wOrbital;
      ctx.strokeStyle = '#d46284';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(px, py, pr, Math.PI * 1.05, Math.PI * 1.82);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Curved luminous Earth horizon arc below
      const arcR = 460;
      const arcX = logicalW * 0.48;
      const arcY = logicalH + arcR - (18 + wOrbital * 18);
      const eGlow = ctx.createRadialGradient(arcX, arcY, arcR - 14, arcX, arcY, arcR + 18);
      eGlow.addColorStop(0, `rgba(14, 46, 98, ${(0.78 * wOrbital).toFixed(3)})`);
      eGlow.addColorStop(0.45, `rgba(88, 198, 255, ${(0.52 * wOrbital).toFixed(3)})`);
      eGlow.addColorStop(1, 'rgba(88, 198, 255, 0)');
      ctx.fillStyle = eGlow;
      ctx.beginPath();
      ctx.arc(arcX, arcY, arcR + 18, Math.PI * 1.15, Math.PI * 1.85);
      ctx.fill();
    }

    // 9. Biome 5: Majestic Ringed Gas Giant (Deep Cosmos!)
    if (wCosmos > 0.02) {
      drawRingedPlanet(logicalW * 0.72, logicalH * 0.34, 24, wCosmos);
    }

    // 10. Sparse Shooting Stars & Distant Comets
    const activeComets = Math.round(BG_COMET_COUNT * Math.max(0.25, bgAct));
    for (let i = 0; i < activeComets; i++) {
      const c = bgComets[i];
      if (c.wait > 0) continue;
      const len = c.tailLen;
      const spd = Math.hypot(c.vx, c.vy) || 1;
      const nx = -c.vx / spd;
      const ny = -c.vy / spd;
      const tx = c.x + nx * len;
      const ty = c.y + ny * len;
      const cGrad = ctx.createLinearGradient(c.x, c.y, tx, ty);
      const vis = 0.65 * (0.35 + 0.65 * starVis);
      cGrad.addColorStop(0, `rgba(255, 252, 255, ${vis.toFixed(3)})`);
      cGrad.addColorStop(0.4, `rgba(156, 218, 255, ${(vis * 0.55).toFixed(3)})`);
      cGrad.addColorStop(1, 'rgba(130, 92, 224, 0)');
      ctx.strokeStyle = cGrad;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    // 11. Layered Alto Parallax Landscapes!
    const mFarCol = blendColor(bA.mFar, bB.mFar, bt, sat);
    const mMidCol = blendColor(bA.mMid, bB.mMid, bt, sat);
    const mNearCol = blendColor(bA.mNear, bB.mNear, bt, sat);
    const hazeRgbA = bA.haze;
    const hazeRgbB = bB.haze;
    const hR = lerp(hazeRgbA[0], hazeRgbB[0], bt);
    const hG = lerp(hazeRgbA[1], hazeRgbB[1], bt);
    const hB = lerp(hazeRgbA[2], hazeRgbB[2], bt);

    // Earth-bound mountain silhouettes (Biomes 0, 1, 2 — smoothly sink as we climb into Cloud Sea & Space!)
    const mountainVis = clamp(wAlpine + wHighland + wAurora, 0, 1);
    if (mountainVis > 0.02) {
      const drop = (1 - mountainVis) * 68;
      // Sharpness shifts from rolling alpine (0) -> craggy highlands (1) -> jagged glacial peaks (2)
      const jagged = clamp(wHighland * 0.5 + wAurora * 1.0, 0, 1);

      // Far range
      drawMountainRange(camX, 0.055, logicalH * 0.56 + drop * 0.65, 34, 0.0085, 1.2, jagged, mFarCol, mountainVis * 0.92, null);
      // Soft Alto atmospheric valley mist band between far and mid mountains!
      drawAtmosphericMist(logicalH * 0.58 + drop * 0.72, 34, hR, hG, hB, 0.24 * mountainVis);

      // Mid range (with biome-specific silhouette landmarks: pine forests, alpine villages, or temple arches!)
      drawMountainRange(camX, 0.13, logicalH * 0.67 + drop * 0.85, 27, 0.013, 3.7, jagged, mMidCol, mountainVis * 0.96, {
        wAlpine,
        wHighland,
        wAurora,
        timeSec
      });
      drawAtmosphericMist(logicalH * 0.70 + drop * 0.92, 26, hR, hG, hB, 0.16 * mountainVis);

      // Near range
      drawMountainRange(camX, 0.24, logicalH * 0.78 + drop * 1.08, 21, 0.019, 6.1, jagged, mNearCol, mountainVis, null);

      // Alto-style gliding bird flock in Alpine Dusk & Highlands
      const birdVis = clamp(wAlpine + wHighland * 0.6, 0, 1);
      if (birdVis > 0.12 && bgAct > 0.1) {
        drawBirdFlock(timeSec, camX, logicalH * 0.40 + drop * 0.4, birdVis);
      }
    }

    // Cloud Sea billowing layers (Biome 3 — rolls seamlessly in above Aurora Peaks and sinks into Orbital Edge)
    const cloudVis = clamp(wClouds + wAurora * 0.18 + wOrbital * 0.14, 0, 1);
    if (cloudVis > 0.02) {
      const cloudDrop = wOrbital > 0.01 ? wOrbital * 44 : 0;
      drawCloudSeaLayer(camX, timeSec, 0.06, logicalH * 0.60 + cloudDrop * 0.6, 18, mFarCol, rgbStr(hR, hG, hB, 0.55), cloudVis * 0.82);
      drawCloudSeaLayer(camX, timeSec, 0.14, logicalH * 0.71 + cloudDrop * 0.85, 22, mMidCol, rgbStr(hR, hG, hB, 0.42), cloudVis * 0.90);
      drawCloudSeaLayer(camX, timeSec, 0.25, logicalH * 0.83 + cloudDrop * 1.1, 24, mNearCol, rgbStr(hR, hG, hB, 0.30), cloudVis * 0.96);
    }

    // Orbital Monoliths & Space Crystal Silhouettes (Biomes 4 & 5)
    const spaceStructVis = clamp(wOrbital + wCosmos, 0, 1);
    if (spaceStructVis > 0.02) {
      drawOrbitalStructures(camX, timeSec, spaceStructVis, mMidCol, rgbStr(hR, hG, hB, 0.65));
    }
  }

  function drawAtmosphericMist(centerY, height, r, g, b, alpha) {
    if (alpha <= 0.01) return;
    const grad = ctx.createLinearGradient(0, centerY - height * 0.5, 0, centerY + height * 0.5);
    grad.addColorStop(0, rgbStr(r, g, b, 0));
    grad.addColorStop(0.5, rgbStr(r, g, b, alpha));
    grad.addColorStop(1, rgbStr(r, g, b, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, centerY - height * 0.5, logicalW, height);
  }

  function sampleMountainY(wx, baseY, amp, freq, phase, jagged) {
    const tri = Math.abs(((wx * freq * 0.31 + phase) % 2 + 2) % 2 - 1) * 2 - 1;
    const smoothWave = Math.sin(wx * freq + phase) * 0.58 + Math.cos(wx * freq * 2.1 - phase) * 0.24;
    const sharpPeak = (1 - Math.abs(Math.sin(wx * freq * 0.65 + phase))) * 1.45 - 0.65;
    const blended = lerp(smoothWave * 0.68 + tri * 0.32, sharpPeak * 0.65 + tri * 0.45, jagged);
    return baseY - blended * amp;
  }

  function drawMountainRange(camX, parallax, baseScreenY, amp, freq, phase, jagged, fillCol, alpha, landmarkOpts) {
    if (baseScreenY > logicalH + amp + 10 || alpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.moveTo(-2, logicalH + 4);
    const step = 3.5;
    for (let sx = -2; sx <= logicalW + step; sx += step) {
      const wx = sx + camX * parallax;
      const py = sampleMountainY(wx, baseScreenY, amp, freq, phase, jagged);
      ctx.lineTo(sx, py);
    }
    ctx.lineTo(logicalW + step, logicalH + 4);
    ctx.closePath();
    ctx.fill();

    // Biome-specific mid-range silhouette landmarks (Alto signature storytelling!)
    if (landmarkOpts) {
      const { wAlpine, wHighland, wAurora, timeSec } = landmarkOpts;
      const spacing = 54;
      const startSlot = Math.floor((camX * parallax - 40) / spacing);
      const endSlot = Math.ceil((camX * parallax + logicalW + 40) / spacing);

      for (let slot = startSlot; slot <= endSlot; slot++) {
        const r1 = hashInt(slot * 73 + 11);
        const r2 = hashInt(slot * 137 + 29);
        const wx = slot * spacing + r1 * (spacing * 0.65);
        const sx = wx - camX * parallax;
        const sy = sampleMountainY(wx, baseScreenY, amp, freq, phase, jagged);
        if (sy > logicalH + 10) continue;

        // Alpine Dusk: Pine clusters + tiny alpine village houses with warm glowing amber windows!
        if (wAlpine > 0.15) {
          ctx.globalAlpha = alpha * wAlpine;
          if (r2 < 0.58) {
            // Silhouette pine cluster
            const count = 2 + Math.floor(r1 * 3);
            ctx.fillStyle = fillCol;
            for (let t = 0; t < count; t++) {
              const tx = sx + (t - count * 0.5) * 4.5;
              const ty = sampleMountainY(wx + (t - count * 0.5) * 4.5, baseScreenY, amp, freq, phase, jagged);
              const th = 5.5 + hashInt(slot * 19 + t) * 4.5;
              ctx.beginPath();
              ctx.moveTo(tx, ty - th);
              ctx.lineTo(tx - th * 0.34, ty + 1.5);
              ctx.lineTo(tx + th * 0.34, ty + 1.5);
              ctx.closePath();
              ctx.fill();
            }
          } else if (r2 > 0.78) {
            // Tiny Alto alpine village chalet silhouette + warm glowing window!
            ctx.fillStyle = fillCol;
            ctx.beginPath();
            ctx.moveTo(sx - 5.5, sy + 2);
            ctx.lineTo(sx - 5.5, sy - 3.5);
            ctx.lineTo(sx, sy - 7.5);
            ctx.lineTo(sx + 5.5, sy - 3.5);
            ctx.lineTo(sx + 5.5, sy + 2);
            ctx.closePath();
            ctx.fill();
            // Warm glowing amber window dot
            const flicker = 0.75 + 0.25 * Math.sin(timeSec * 3.5 + slot);
            ctx.fillStyle = `rgba(255, 220, 130, ${(0.9 * flicker).toFixed(2)})`;
            ctx.fillRect(sx - 1.1, sy - 3.0, 2.2, 1.8);
          }
        }

        // Ancient Highlands: Stone temple arches & ruins on ridges!
        if (wHighland > 0.15 && r2 > 0.52) {
          ctx.globalAlpha = alpha * wHighland;
          ctx.fillStyle = fillCol;
          const archW = 10 + r1 * 8;
          const archH = 8 + r1 * 6;
          // Two pillars + lintel bridge
          ctx.fillRect(sx - archW * 0.5, sy - archH, 2.2, archH + 3);
          ctx.fillRect(sx + archW * 0.5 - 2.2, sy - archH, 2.2, archH + 3);
          ctx.fillRect(sx - archW * 0.5 - 1.5, sy - archH - 1.5, archW + 3, 2.2);
          // Subtle glowing turquoise lantern under the arch
          ctx.fillStyle = 'rgba(150, 255, 236, 0.65)';
          ctx.beginPath();
          ctx.arc(sx, sy - archH + 2.5, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }

        // Aurora Peaks: Faceted crystalline ice spires
        if (wAurora > 0.15 && r2 > 0.6) {
          ctx.globalAlpha = alpha * wAurora;
          const sh = 7 + r1 * 9;
          ctx.fillStyle = fillCol;
          ctx.beginPath();
          ctx.moveTo(sx - 2.5, sy + 2);
          ctx.lineTo(sx, sy - sh);
          ctx.lineTo(sx + 2.8, sy + 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(190, 245, 255, 0.45)';
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(sx, sy - sh);
          ctx.lineTo(sx - 1.2, sy + 1);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  function drawAuroraCurtains(timeSec, camX, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const ribbons = [
      { yBase: 36, amp: 14, freq: 0.012, speed: 0.7, colTop: 'rgba(64, 255, 198, 0)', colMid: 'rgba(64, 255, 198, 0.28)', colBot: 'rgba(120, 92, 255, 0)' },
      { yBase: 54, amp: 11, freq: 0.017, speed: -0.55, colTop: 'rgba(110, 224, 255, 0)', colMid: 'rgba(110, 224, 255, 0.22)', colBot: 'rgba(196, 84, 255, 0)' }
    ];
    for (let r = 0; r < ribbons.length; r++) {
      const rb = ribbons[r];
      const grad = ctx.createLinearGradient(0, rb.yBase - 26, 0, rb.yBase + 46);
      grad.addColorStop(0, rb.colTop);
      grad.addColorStop(0.45, rb.colMid);
      grad.addColorStop(1, rb.colBot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      const step = 8;
      for (let sx = 0; sx <= logicalW + step; sx += step) {
        const wx = sx + camX * 0.03;
        const y = rb.yBase + Math.sin(wx * rb.freq + timeSec * rb.speed) * rb.amp + Math.cos(wx * rb.freq * 0.5 - timeSec * 0.4) * 6;
        if (sx === 0) ctx.moveTo(sx, y - 24);
        else ctx.lineTo(sx, y - 24);
      }
      for (let sx = logicalW + step; sx >= 0; sx -= step) {
        const wx = sx + camX * 0.03;
        const y = rb.yBase + Math.sin(wx * rb.freq + timeSec * rb.speed) * rb.amp + Math.cos(wx * rb.freq * 0.5 - timeSec * 0.4) * 6;
        ctx.lineTo(sx, y + 36);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCloudSeaLayer(camX, timeSec, parallax, baseY, puffRad, fillCol, rimCol, alpha) {
    if (baseY > logicalH + puffRad * 2 || alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const spacing = puffRad * 1.45;
    const offset = (camX * parallax + timeSec * (3.5 + parallax * 16)) % spacing;

    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.moveTo(-puffRad, logicalH + 4);
    for (let sx = -puffRad - offset; sx <= logicalW + puffRad * 2; sx += spacing) {
      const idx = Math.floor((sx + camX * parallax + timeSec * (3.5 + parallax * 16)) / spacing);
      const rVar = puffRad * (0.78 + hashInt(idx * 41 + 7) * 0.48);
      const yOff = (hashInt(idx * 89 + 3) - 0.5) * 10;
      ctx.arc(sx, baseY + yOff, rVar, Math.PI, 0, false);
    }
    ctx.lineTo(logicalW + puffRad * 2, logicalH + 4);
    ctx.closePath();
    ctx.fill();

    // Soft glowing sunlit top edge on cloud crests
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawCosmicNebula(timeSec, camX, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const shift = ((camX * 0.012) % 160);

    // Sweeping violet-magenta nebula cloud
    const g1 = ctx.createRadialGradient(logicalW * 0.34 - shift * 0.3, logicalH * 0.36, 10, logicalW * 0.34 - shift * 0.3, logicalH * 0.36, 145);
    g1.addColorStop(0, `rgba(148, 72, 232, ${(0.28 * alpha).toFixed(3)})`);
    g1.addColorStop(0.5, `rgba(92, 42, 168, ${(0.14 * alpha).toFixed(3)})`);
    g1.addColorStop(1, 'rgba(92, 42, 168, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Secondary teal-cyan cosmic dust wisp
    const g2 = ctx.createRadialGradient(logicalW * 0.76 - shift * 0.2, logicalH * 0.62, 8, logicalW * 0.76 - shift * 0.2, logicalH * 0.62, 130);
    g2.addColorStop(0, `rgba(54, 184, 224, ${(0.22 * alpha).toFixed(3)})`);
    g2.addColorStop(0.55, `rgba(42, 92, 168, ${(0.10 * alpha).toFixed(3)})`);
    g2.addColorStop(1, 'rgba(42, 92, 168, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, logicalW, logicalH);

    ctx.restore();
  }

  function drawRingedPlanet(cx, cy, r, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // Back half of planetary rings
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(218, 198, 255, 0.42)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.15, r * 0.48, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Planet sphere with smooth cosmic gradient
    const pGrad = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.35, 3, cx, cy, r);
    pGrad.addColorStop(0, '#c8a8ff');
    pGrad.addColorStop(0.45, '#59369c');
    pGrad.addColorStop(1, '#120826');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Front half of planetary rings
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(232, 218, 255, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.15, r * 0.48, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(116, 232, 255, 0.45)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.72, r * 0.38, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawOrbitalStructures(camX, timeSec, alpha, fillCol, rimCol) {
    ctx.save();
    for (let i = 0; i < MONOLITH_COUNT; i++) {
      const m = monoliths[i];
      const sx = ((m.x - camX * m.parallax) % (logicalW + 80) + (logicalW + 80)) % (logicalW + 80) - 40;
      const sy = m.y + Math.sin(timeSec * 0.7 + m.bobPhase) * 4.5;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(m.tilt);
      ctx.globalAlpha = alpha * 0.65;
      ctx.fillStyle = fillCol;
      if (m.kind === 'monolith') {
        ctx.beginPath();
        ctx.moveTo(-m.w * 0.4, -m.h * 0.5);
        ctx.lineTo(m.w * 0.4, -m.h * 0.42);
        ctx.lineTo(m.w * 0.35, m.h * 0.5);
        ctx.lineTo(-m.w * 0.35, m.h * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -m.h * 0.45);
        ctx.lineTo(m.w * 0.5, 0);
        ctx.lineTo(0, m.h * 0.45);
        ctx.lineTo(-m.w * 0.5, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBirdFlock(timeSec, camX, baseY, alpha) {
    ctx.save();
    ctx.globalAlpha = 0.55 * alpha;
    ctx.strokeStyle = '#180e2e';
    ctx.lineWidth = 0.85;
    ctx.lineCap = 'round';
    for (let b = 0; b < 5; b++) {
      const bx = ((b * 18 + timeSec * 14 - camX * 0.12) % (logicalW + 60) + (logicalW + 60)) % (logicalW + 60) - 30;
      const by = baseY + b * 4.5 + Math.sin(timeSec * 2.3 + b * 1.1) * 3.5;
      const flap = Math.sin(timeSec * 7.5 + b * 1.5) * 2.0;
      ctx.beginPath();
      ctx.moveTo(bx - 3.2, by + flap);
      ctx.quadraticCurveTo(bx - 1.2, by - 1.2, bx, by);
      ctx.quadraticCurveTo(bx + 1.2, by - 1.2, bx + 3.2, by + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==========================================================================
  // FOREGROUND TERRAIN & BIOME-MATCHED RIDGE PROPS (Pines, Pillars, Crystals)
  // ==========================================================================
  function drawTerrain(terrain, camX, camY, altKm, timeSec) {
    sampleLandscapeBlend(altKm, blend);
    const bA = LANDSCAPES[blend.a];
    const bB = LANDSCAPES[blend.b];
    const bt = blend.t;

    const topCol = blendColor(bA.tTop, bB.tTop, bt, 1);
    const botCol = blendColor(bA.tBot, bB.tBot, bt, 1);
    const rimCol = blendColor(bA.tRim, bB.tRim, bt, 1);
    const subCol = blendColor(bA.tSub, bB.tSub, bt, 1);

    const wAlpine = biomeWeight(altKm, 0);
    const wHighland = biomeWeight(altKm, 1);
    const wAurora = biomeWeight(altKm, 2);

    // 0. Foreground environmental silhouette props seated neatly behind the rim line!
    drawTerrainProps(terrain, camX, camY, wAlpine, wHighland, wAurora, topCol, rimCol, timeSec);

    // 1. Smooth HD vector terrain body with rich vertical depth gradient
    const tGrad = ctx.createLinearGradient(0, logicalH * 0.25, 0, logicalH);
    tGrad.addColorStop(0, topCol);
    tGrad.addColorStop(1, botCol);

    const step = 2.0;
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.moveTo(-4, logicalH + 4);
    for (let sx = -4; sx <= logicalW + step; sx += step) {
      terrain.sampleInto(camX + sx, drawSample);
      const sy = logicalH - (drawSample.y - camY);
      ctx.lineTo(sx, sy);
    }
    ctx.lineTo(logicalW + step, logicalH + 4);
    ctx.closePath();
    ctx.fill();

    // 2. Soft Alto-style snow / subsurface contour band just below the surface
    ctx.strokeStyle = subCol;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let sx = -4; sx <= logicalW + step; sx += step) {
      terrain.sampleInto(camX + sx, drawSample);
      const sy = logicalH - (drawSample.y - camY) + 2.2;
      if (sx === -4) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // 3. Crisp glowing top rim highlight along the rideable slope
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.35;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let sx = -4; sx <= logicalW + step; sx += step) {
      terrain.sampleInto(camX + sx, drawSample);
      const sy = logicalH - (drawSample.y - camY);
      if (sx === -4) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  function drawTerrainProps(terrain, camX, camY, wAlpine, wHighland, wAurora, bodyCol, rimCol, timeSec) {
    const propVis = clamp(wAlpine + wHighland + wAurora, 0, 1);
    if (propVis <= 0.05) return;

    const spacing = 68;
    const startIdx = Math.floor((camX - 24) / spacing);
    const endIdx = Math.ceil((camX + logicalW + 24) / spacing);

    ctx.save();
    for (let idx = startIdx; idx <= endIdx; idx++) {
      if (idx < 2) continue; // Keep launch pad clean
      const r1 = hashInt(idx * 97 + 13);
      const r2 = hashInt(idx * 53 + 7);
      if (r2 < 0.36) continue;

      const wx = idx * spacing + r1 * 38;
      terrain.sampleInto(wx, drawSample);
      const sx = wx - camX;
      const sy = logicalH - (drawSample.y - camY);
      if (sy < -20 || sy > logicalH + 20) continue;

      if (wAlpine > 0.25) {
        ctx.globalAlpha = 0.78 * wAlpine;
        ctx.fillStyle = bodyCol;
        if (r2 > 0.82) {
          // Alto-style wooden pole with tiny fluttering pennant flag!
          ctx.fillRect(sx - 0.5, sy - 11, 1.0, 12);
          const wave = Math.sin(timeSec * 7 + idx) * 1.2;
          ctx.fillStyle = rimCol;
          ctx.beginPath();
          ctx.moveTo(sx + 0.5, sy - 10.5);
          ctx.lineTo(sx + 6.5, sy - 9.0 + wave);
          ctx.lineTo(sx + 0.5, sy - 7.2);
          ctx.closePath();
          ctx.fill();
        } else {
          // Layered Alto silhouette pine tree
          const h = 9 + r1 * 8;
          const w = h * 0.36;
          ctx.beginPath();
          ctx.moveTo(sx, sy - h);
          ctx.lineTo(sx - w * 0.72, sy - h * 0.45);
          ctx.lineTo(sx - w * 0.35, sy - h * 0.45);
          ctx.lineTo(sx - w, sy + 1);
          ctx.lineTo(sx + w, sy + 1);
          ctx.lineTo(sx + w * 0.35, sy - h * 0.45);
          ctx.lineTo(sx + w * 0.72, sy - h * 0.45);
          ctx.closePath();
          ctx.fill();
        }
      } else if (wHighland > 0.25) {
        // Weathered highland stone obelisk / broken column
        ctx.globalAlpha = 0.72 * wHighland;
        const h = 8 + r1 * 7;
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(sx - 2.0, sy + 1);
        ctx.lineTo(sx - 1.5, sy - h);
        ctx.lineTo(sx + 1.5, sy - h + 1.5);
        ctx.lineTo(sx + 2.0, sy + 1);
        ctx.closePath();
        ctx.fill();
      } else if (wAurora > 0.25) {
        // Gleaming glacial ice crystal cluster
        ctx.globalAlpha = 0.68 * wAurora;
        const h = 7 + r1 * 6;
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(sx - 2.4, sy + 1);
        ctx.lineTo(sx - 0.4, sy - h);
        ctx.lineTo(sx + 2.2, sy + 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ==========================================================================
  // COLLECTIBLES & HAZARDS (Crisp High-Contrast HD Vector Silhouettes)
  // ==========================================================================
  function drawCollectiblesAndHazards(terrain, camX, camY, timeSec) {
    const chunks = terrain.activeChunks;

    for (let c = 0; c < chunks.length; c++) {
      const ch = chunks[c];
      if (ch.endX < camX - 40 || ch.startX > camX + logicalW + 40) continue;

      // 1. Stardust Coins (luminous golden-white HD diamonds)
      const dusts = ch.stardust;
      for (let i = 0; i < dusts.length; i++) {
        const d = dusts[i];
        if (d.collected) continue;
        const sx = d.x - camX;
        const sy = logicalH - (d.y - camY) + Math.sin(timeSec * 4.2 + d.phase) * 1.6;
        if (sx < -8 || sx > logicalW + 8 || sy < -8 || sy > logicalH + 8) continue;

        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#ffe57a';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffe878';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 2.9);
        ctx.lineTo(sx + 2.2, sy);
        ctx.lineTo(sx, sy + 2.9);
        ctx.lineTo(sx - 2.2, sy);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Multiplier Stars (crisp glowing 5-point HD star)
      const mStars = ch.stars;
      for (let i = 0; i < mStars.length; i++) {
        const st = mStars[i];
        if (st.collected) continue;
        const sx = st.x - camX;
        const sy = logicalH - (st.y - camY) + Math.sin(timeSec * 3.4 + st.phase) * 2.2;
        if (sx < -14 || sx > logicalW + 14 || sy < -14 || sy > logicalH + 14) continue;

        const pulse = 1 + 0.12 * Math.sin(timeSec * 6.0 + st.phase);
        const outerR = 6.2 * pulse;
        const innerR = 2.6 * pulse;

        const aura = ctx.createRadialGradient(sx, sy, 1, sx, sy, 10.5);
        aura.addColorStop(0, 'rgba(255, 245, 190, 0.55)');
        aura.addColorStop(1, 'rgba(255, 229, 122, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(sx, sy, 10.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffe566';
        ctx.beginPath();
        for (let p = 0; p < 10; p++) {
          const r = (p & 1) === 0 ? outerR : innerR;
          const a = -Math.PI / 2 + (p * Math.PI) / 5;
          const px = sx + Math.cos(a) * r;
          const py = sy + Math.sin(a) * r;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Hazards (unmistakable dark silhouettes with glowing crimson rim & telegraph)
      const hazards = ch.hazards;
      for (let i = 0; i < hazards.length; i++) {
        const hz = hazards[i];
        if (hz.type === 'floatingAsteroid') {
          hz.y = hz.baseY + Math.sin(timeSec * 2.0 + hz.bobPhase) * 2.5;
          hz.rot = hz.baseRot + timeSec * hz.rotSpeed;
        }

        const sx = hz.x - camX;
        const sy = logicalH - (hz.y - camY);
        if (sx < -24 || sx > logicalW + 24 || sy < -24 || sy > logicalH + 24) continue;

        const r = hz.radius;
        const pulse = 0.5 + 0.5 * Math.sin(timeSec * 7.5 + i);

        if (hz.type === 'groundRock') {
          const glow = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r + 5.5);
          glow.addColorStop(0, `rgba(255, 56, 92, ${(0.22 + 0.16 * pulse).toFixed(3)})`);
          glow.addColorStop(1, 'rgba(255, 56, 92, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(sx, sy, r + 5.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#1b0818';
          ctx.beginPath();
          ctx.moveTo(sx - r, sy + r * 0.65);
          ctx.lineTo(sx - r * 0.65, sy - r * 0.45);
          ctx.lineTo(sx - r * 0.1, sy - r * 1.15);
          ctx.lineTo(sx + r * 0.55, sy - r * 0.55);
          ctx.lineTo(sx + r * 1.05, sy + r * 0.65);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#ff4468';
          ctx.lineWidth = 1.05;
          ctx.lineJoin = 'round';
          ctx.stroke();

          ctx.fillStyle = '#ffe2ea';
          ctx.beginPath();
          ctx.arc(sx - r * 0.1, sy - r * 1.12, 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = 0.28 + 0.26 * pulse;
          ctx.strokeStyle = '#ff4468';
          ctx.lineWidth = 0.75;
          ctx.setLineDash([2.2, 2.2]);
          ctx.beginPath();
          ctx.arc(sx, sy, r + 3.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;

          ctx.fillStyle = '#1e0a1b';
          ctx.beginPath();
          for (let v = 0; v < 7; v++) {
            const ang = hz.rot + (v / 7) * Math.PI * 2;
            const jag = 0.78 + (((hz.seed >> (v * 3)) & 7) / 7) * 0.36;
            const px = sx + Math.cos(ang) * r * jag;
            const py = sy + Math.sin(ang) * r * jag;
            if (v === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ff4468';
          ctx.lineWidth = 1.0;
          ctx.lineJoin = 'round';
          ctx.stroke();

          // Subtle recessed crater + bright rim glint
          ctx.fillStyle = '#0d040c';
          ctx.beginPath();
          ctx.arc(sx - 1.5, sy - 0.5, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe2ea';
          ctx.beginPath();
          ctx.arc(sx + 1.8, sy - 1.8, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // ==========================================================================
  // PLAYER SHIP (Sleek Crisp HD Vector Delta Craft + Energy Ring)
  // ==========================================================================
  function drawShip(ship, interpX, interpY, interpAngle, camX, camY, timeSec) {
    if (ship.crashed) return;
    const sx = interpX - camX;
    const sy = logicalH - (interpY - camY);

    // 1. Refined thin energy reserve ring around the ship
    const showRing = ship.energy < 0.96 || ship.isThrusting || !ship.grounded;
    if (showRing) {
      const ringAlpha = ship.isThrusting ? 0.62 : (ship.energy < 0.35 ? 0.7 : 0.32);
      ctx.globalAlpha = ringAlpha;
      ctx.strokeStyle = 'rgba(205, 200, 240, 0.24)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, 10.8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = ship.energy < 0.25 ? '#ff4de8' : (ship.perfectFlashTimer > 0 ? '#ffe84d' : '#4ef2ff');
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sx, sy, 10.8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(ship.energy, 0, 1));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 2. Crisp HD Vector Delta Ship
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-interpAngle);

    // Thrust glow + crisp nozzle plume
    if (ship.isThrusting) {
      const flick = 3.2 + Math.sin(timeSec * 52) * 1.4;
      const eGlow = ctx.createRadialGradient(-7, 0, 0.5, -7, 0, 9.5);
      eGlow.addColorStop(0, 'rgba(94, 245, 255, 0.72)');
      eGlow.addColorStop(1, 'rgba(94, 245, 255, 0)');
      ctx.fillStyle = eGlow;
      ctx.beginPath();
      ctx.arc(-7, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2ef2ff';
      ctx.beginPath();
      ctx.moveTo(-5.5, -2.2);
      ctx.lineTo(-7.5 - flick, 0);
      ctx.lineTo(-5.5, 2.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-5.5, -1.1);
      ctx.lineTo(-6.5 - flick * 0.65, 0);
      ctx.lineTo(-5.5, 1.1);
      ctx.closePath();
      ctx.fill();
    }

    // Swept delta wings (deep indigo-cobalt with subtle bevel)
    ctx.fillStyle = '#334894';
    ctx.beginPath();
    ctx.moveTo(7.4, 0);
    ctx.lineTo(-5.4, -5.4);
    ctx.lineTo(-4.0, 0);
    ctx.lineTo(-5.4, 5.4);
    ctx.closePath();
    ctx.fill();

    // Sleek bright ivory-white fuselage
    ctx.fillStyle = ship.wipeoutTimer > 0 && Math.floor(timeSec * 20) % 2 === 0 ? '#ff8ca4' : '#f8f6ff';
    ctx.beginPath();
    ctx.moveTo(8.5, 0);
    ctx.lineTo(0.4, -2.8);
    ctx.lineTo(-5.8, -2.0);
    ctx.lineTo(-5.2, 2.0);
    ctx.lineTo(0.4, 2.8);
    ctx.closePath();
    ctx.fill();

    // Cyan glass canopy
    ctx.fillStyle = '#38f2ff';
    ctx.beginPath();
    ctx.moveTo(4.4, 0);
    ctx.lineTo(1.2, -1.25);
    ctx.lineTo(0.4, 0);
    ctx.lineTo(1.2, 1.25);
    ctx.closePath();
    ctx.fill();

    // Gold nose highlight
    ctx.fillStyle = '#ffe866';
    ctx.beginPath();
    ctx.moveTo(8.5, 0);
    ctx.lineTo(5.6, -0.75);
    ctx.lineTo(5.6, 0.75);
    ctx.closePath();
    ctx.fill();

    // Tail thruster housing
    ctx.fillStyle = '#181430';
    ctx.fillRect(-6.0, -1.4, 1.6, 2.8);

    ctx.restore();
  }

  // ==========================================================================
  // BIOME-MATCHED ATMOSPHERIC WEATHER & CRISP VECTOR POPUPS
  // ==========================================================================
  function drawWeatherAndPopups(camX, camY, altKm, timeSec) {
    const wAlpine = biomeWeight(altKm, 0);
    const wHighland = biomeWeight(altKm, 1);
    const wAurora = biomeWeight(altKm, 2);
    const wClouds = biomeWeight(altKm, 3);
    const wSpace = clamp(biomeWeight(altKm, 4) + biomeWeight(altKm, 5), 0, 1);

    const count = Math.round(WEATHER_COUNT * Math.max(0.3, TUNING.bgActivity));
    for (let i = 0; i < count; i++) {
      const p = weatherParticles[i];
      if (wAurora > 0.25) {
        // Diagonal Alto snow flurries!
        const sx = ((p.x - camX * (0.9 + p.depth * 0.35) - timeSec * 42 * p.speed) % logicalW + logicalW) % logicalW;
        const sy = ((p.y + camY * 0.35 + timeSec * 24 * p.speed) % logicalH + logicalH) % logicalH;
        ctx.globalAlpha = (0.25 + 0.42 * p.depth) * wAurora;
        ctx.fillStyle = '#eefaff';
        ctx.beginPath();
        ctx.arc(sx, sy, p.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      } else if (wClouds > 0.25) {
        // High-speed stratospheric wind wisps
        const sx = ((p.x - camX * 1.15 - timeSec * 70 * p.speed) % logicalW + logicalW) % logicalW;
        const sy = ((p.y + camY * 0.4) % logicalH + logicalH) % logicalH;
        ctx.globalAlpha = 0.22 * wClouds;
        ctx.strokeStyle = '#ffe8f8';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 8 + p.size * 6, sy);
        ctx.stroke();
      } else {
        // Warm dusk motes (Alpine), cool fireflies (Highlands), or cosmic stardust (Space)
        const sx = ((p.x - camX * 1.08) % logicalW + logicalW) % logicalW;
        const sy = ((p.y + camY * 0.75 + Math.sin(timeSec * p.speed + p.phase) * 4) % logicalH + logicalH) % logicalH;
        const a = (0.14 + 0.20 * Math.sin(timeSec * p.speed * 2.4 + p.phase));
        if (a <= 0.02) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = wHighland > 0.4 ? '#9effec' : (wSpace > 0.4 ? '#c8e4ff' : '#fff0c8');
        ctx.beginPath();
        ctx.arc(sx, sy, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Clean HD vector typography for in-world popups (replaces blocky 3x5 bitmap font!)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 6.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    for (let i = 0; i < MAX_POPUPS; i++) {
      const p = popups[i];
      if (!p.active) continue;
      const sx = p.x - camX;
      const sy = logicalH - (p.y - camY) - p.age * 24;
      const t = p.age / p.life;
      const alpha = t > 0.65 ? Math.max(0, (1 - t) / 0.35) : 1;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(6, 4, 18, 0.82)';
      ctx.fillText(p.text, sx + 0.6, sy + 0.7);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, sx, sy);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawDebugOverlay(ship, terrain, camX, camY) {
    const sx = ship.x - camX;
    const sy = logicalH - (ship.y - camY);

    ctx.strokeStyle = '#2ef2ff';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + ship.vx * 0.22, sy - ship.vy * 0.22);
    ctx.stroke();

    ctx.strokeStyle = '#4dff9c';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + ship.debug.normalX * 18, sy - ship.debug.normalY * 18);
    ctx.stroke();

    const fx = ship.debug.frontX - camX;
    const fy = logicalH - (ship.debug.frontY - camY);
    const rx = ship.debug.rearX - camX;
    const ry = logicalH - (ship.debug.rearY - camY);
    ctx.fillStyle = ship.debug.frontHit ? '#ff385c' : '#ffe84d';
    ctx.beginPath(); ctx.arc(fx, fy, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ship.debug.rearHit ? '#ff385c' : '#ffe84d';
    ctx.beginPath(); ctx.arc(rx, ry, 1.5, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(255, 77, 232, 0.75)';
    ctx.beginPath();
    ctx.arc(sx, sy, TUNING.shipHitRadius * TUNING.hitboxScale, 0, Math.PI * 2);
    ctx.stroke();

    const chunks = terrain.activeChunks;
    for (let c = 0; c < chunks.length; c++) {
      const hzList = chunks[c].hazards;
      for (let i = 0; i < hzList.length; i++) {
        const hz = hzList[i];
        const hx = hz.x - camX;
        const hy = logicalH - (hz.y - camY);
        if (hx < -20 || hx > logicalW + 20) continue;
        ctx.beginPath();
        ctx.arc(hx, hy, hz.radius * TUNING.hitboxScale, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.font = '600 5.5px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#4ef2ff';
    ctx.fillText(`SLOPE ${Math.round(ship.debug.slopeDeg)}  ENG ${Math.round(ship.energy * 100)}`, logicalW - 8, logicalH - 14);
    ctx.fillStyle = '#ffe84d';
    ctx.fillText(`SPD ${Math.round(ship.speed)}  G ${ship.debug.gravScale.toFixed(2)}`, logicalW - 8, logicalH - 7);
    ctx.restore();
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
      if (c.x < -40 || c.y > logicalH + 30) {
        c.x = logicalW + 15 + Math.random() * 80;
        c.y = Math.random() * (logicalH * 0.5);
        c.wait = 1.8 + Math.random() * 4.8;
      }
    }
  }

  function renderFrame(state) {
    const { terrain, ship, interpX, interpY, interpAngle, cam, trail, timeSec, showPhysicsOverlay } = state;
    const camX = cam.x + cam.shakeX;
    const camY = cam.y + cam.shakeY;

    // Render directly to native HD/Retina canvas with smooth vector scaling!
    ctx.setTransform(pxScale, 0, 0, pxScale, 0, 0);

    // 1. Multi-landscape sky, celestials, aurora, clouds, nebulae & parallax silhouettes
    drawSkyAndLandscapes(timeSec, camX, camY, ship.altitudeKm);

    // 2. Smooth HD ridge terrain + biome-matched silhouette props
    drawTerrain(terrain, camX, camY, ship.altitudeKm, timeSec);

    // 3. Signature neon shard trail + soft atmospheric smoke (behind hazards & pickups)
    trail.renderTrail(ctx, camX, camY, logicalW, logicalH);

    // 4. Stardust, Multiplier Stars & Telegraphed Hazards
    drawCollectiblesAndHazards(terrain, camX, camY, timeSec);

    // 5. Sleek HD Vector Ship + energy reserve ring
    drawShip(ship, interpX, interpY, interpAngle, camX, camY, timeSec);

    // 6. Burst sparkles, biome weather (snow / wind / motes) & crisp HD popups
    trail.renderSparkles(ctx, camX, camY, logicalW, logicalH);
    drawWeatherAndPopups(camX, camY, ship.altitudeKm, timeSec);

    // 7. Brief flash tint on Perfect Landing / Crash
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
  }

  return {
    get logicalW() { return logicalW; },
    get logicalH() { return logicalH; },
    get pxScale() { return pxScale; },
    resize,
    spawnPopup,
    triggerFlash,
    clearEffects,
    updateVisualTimers,
    renderFrame
  };
}
