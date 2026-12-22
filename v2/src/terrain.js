// ============================================================================
// PROCEDURAL CHUNKED TERRAIN, COLLECTIBLES & PHASE-1 TEST HAZARDS
// - Deterministic for a given integer seed (mulberry32).
// - Smooth Catmull-Rom heightfield h(x) with bounded slopes, exhilarating
//   downhill swoops, launch ramps, and a steady net upward climb into space.
// - Generates chunks ahead, disposes chunks behind, zero per-frame allocations
//   on sampleInto(x, out).
// ============================================================================

import { TUNING } from './tuning.js';

function hashUint(a, b) {
  let h = (a ^ Math.imul(b, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth deterministic height offset at global control point index `idx`.
// Blends Alto-like sweeping downhill valleys, launch kickers, and rolling humps
// around the linear net climb baseline so any x >= 0 is O(1) deterministic.
function computeControlPointY(seed, idx, stepX, baseY) {
  const x = idx * stepX;
  const baseline = baseY + x * TUNING.terrainNetClimbSlope;

  // Opening launch runway (0..220 px): clean smooth deck dipping gently into
  // the very first downhill swoop -> launch ramp right away!
  if (idx <= 5) {
    const t = idx / 5;
    return baseY + x * 0.06 - Math.sin(t * Math.PI) * 4;
  }

  // Smooth fade-in of hills right after launch pad
  const introEnv = idx < 12 ? (idx - 5) / 7 : 1.0;

  // Deterministic chunk motif (16 points per chunk = 640 px)
  const ptsPerChunk = Math.round(TUNING.terrainChunkSpan / stepX);
  const chunkIdx = Math.floor(idx / ptsPerChunk);
  const localT = (idx - chunkIdx * ptsPerChunk) / ptsPerChunk; // 0..1 inside chunk

  const motifHash = hashUint(seed, chunkIdx);
  const motif = motifHash % 4;
  const ampScale = 0.85 + ((motifHash >>> 8) & 0xff) / 255 * 0.35;

  // Smooth cosine window vanishes at chunk boundaries (0 and 1) for seamless C1 continuity
  const win = 0.5 - 0.5 * Math.cos(localT * Math.PI * 2);

  let motifOffset = 0;
  if (motif === 0) {
    // Alto Signature: deep downhill swoop into a crisp sky launch kicker!
    const kicker = Math.exp(-Math.pow((localT - 0.66) * 10.5, 2)) * 28;
    motifOffset = (-Math.sin(localT * Math.PI * 2) * 38 + kicker) * win * ampScale;
  } else if (motif === 1) {
    // Rolling double humps (snappy tap-hop & natural crest airtime)
    motifOffset = (Math.sin(localT * Math.PI * 4) * 26 - Math.cos(localT * Math.PI * 2) * 14) * win * ampScale;
  } else if (motif === 2) {
    // High plateau crest plunging into a fast valley dive + exit lip
    const lip = Math.exp(-Math.pow((localT - 0.78) * 11.0, 2)) * 24;
    motifOffset = (Math.sin(localT * Math.PI * 2 + 0.65) * 34 + lip) * win * ampScale;
  } else {
    // Sweeping long bowl (big downhill speed build -> soaring ramp launch!)
    const launchLip = Math.exp(-Math.pow((localT - 0.72) * 10.0, 2)) * 30;
    motifOffset = (-Math.sin(localT * Math.PI) * 44 + launchLip) * ampScale;
  }

  // Secondary deterministic organic ridge variation
  const phaseA = ((seed & 0xff) / 255) * Math.PI * 2;
  const phaseB = (((seed >>> 8) & 0xff) / 255) * Math.PI * 2;
  const macro = Math.sin(x * 0.0042 + phaseA) * 18 + Math.cos(x * 0.0093 + phaseB) * 9;

  return baseline + (motifOffset + macro) * introEnv;
}

// Catmull-Rom value & first derivative with respect to t in [0, 1]
function catmullRomValue(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function catmullRomDeriv(p0, p1, p2, p3, t) {
  const t2 = t * t;
  return 0.5 * (
    (-p0 + p2) +
    2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t +
    3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t2
  );
}

export function createTerrain(seed = 1337, baseY = 48) {
  let currentSeed = seed >>> 0;
  const stepX = TUNING.terrainStepX;
  const chunkSpan = TUNING.terrainChunkSpan;
  const ptsPerChunk = Math.round(chunkSpan / stepX);

  // Active chunk map (keyed by integer chunkIdx)
  const chunks = new Map();
  const activeChunksList = [];
  const tempSample = { y: 0, slope: 0, angle: 0, tx: 1, ty: 0, nx: 0, ny: 1 };

  // Build control points for a chunk with bounded slope clamping & 3-point ghost padding
  function buildChunk(chunkIdx) {
    const startIdx = chunkIdx * ptsPerChunk;
    // Store indices [startIdx - 1 .. startIdx + ptsPerChunk + 2] for Catmull-Rom edges
    const pts = new Float32Array(ptsPerChunk + 4);
    for (let k = 0; k < pts.length; k++) {
      const gIdx = Math.max(0, startIdx - 1 + k);
      pts[k] = computeControlPointY(currentSeed, gIdx, stepX, baseY);
    }

    // Soft slope clamping inside the chunk so no impossible walls ever form
    const maxUpDelta = TUNING.terrainMaxUpSlope * stepX;
    const maxDownDelta = TUNING.terrainMaxDownSlope * stepX;
    for (let k = 1; k < pts.length; k++) {
      const d = pts[k] - pts[k - 1];
      if (d > maxUpDelta) pts[k] = pts[k - 1] + maxUpDelta;
      else if (d < maxDownDelta) pts[k] = pts[k - 1] + maxDownDelta;
    }

    const chunk = {
      index: chunkIdx,
      startX: startIdx * stepX,
      endX: (startIdx + ptsPerChunk) * stepX,
      pts,
      stardust: [],
      stars: [],
      hazards: []
    };

    populateChunkEntities(chunk);
    return chunk;
  }

  function sampleFromChunk(chunk, x, out) {
    const localF = (x - chunk.startX) / stepX;
    const seg = Math.max(0, Math.min(ptsPerChunk - 1, Math.floor(localF)));
    const t = Math.max(0, Math.min(1, localF - seg));
    const pts = chunk.pts;
    const p0 = pts[seg];
    const p1 = pts[seg + 1];
    const p2 = pts[seg + 2];
    const p3 = pts[seg + 3];

    const y = catmullRomValue(p0, p1, p2, p3, t);
    const dyDx = catmullRomDeriv(p0, p1, p2, p3, t) / stepX;
    const invLen = 1 / Math.hypot(1, dyDx);

    out.y = y;
    out.slope = dyDx;
    out.angle = Math.atan2(dyDx, 1);
    out.tx = invLen;
    out.ty = dyDx * invLen;
    out.nx = -out.ty;
    out.ny = out.tx;
    return out;
  }

  function populateChunkEntities(chunk) {
    const rng = makeRng(hashUint(currentSeed ^ 0x51a7f3, chunk.index));
    const cStart = chunk.startX;
    const cEnd = chunk.endX;

    // 1. Place Phase-1 Test Hazards (after safeStartDistance):
    //    - Ground Rock (jagged crimson-rimmed rock spire on the ridge)
    //    - Floating Tumbling Asteroid (hovering above slope, slow spin)
    let lastHazardX = -9999;
    if (cEnd > TUNING.safeStartDistance) {
      const hazardSlots = chunk.index < 2 ? 1 : (rng() < 0.72 ? 2 : 1);
      for (let h = 0; h < hazardSlots; h++) {
        const hx = cStart + 95 + h * 260 + rng() * 110;
        if (hx < TUNING.safeStartDistance || hx > cEnd - 65) continue;
        if (hx - lastHazardX < 195) continue;

        sampleFromChunk(chunk, hx, tempSample);
        const isFloating = (h % 2 === 1) || rng() < 0.45;
        if (isFloating) {
          const hoverH = 26 + rng() * 22;
          chunk.hazards.push({
            type: 'floatingAsteroid',
            x: hx,
            y: tempSample.y + hoverH,
            baseY: tempSample.y + hoverH,
            radius: 7.5 + rng() * 2.0,
            baseRot: rng() * Math.PI * 2,
            rot: 0,
            rotSpeed: (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 0.9),
            bobPhase: rng() * Math.PI * 2,
            seed: hashUint(currentSeed, Math.floor(hx))
          });
        } else {
          // Ground rock sits cleanly on terrain with crimson rim light
          const rad = 6.5 + rng() * 1.8;
          chunk.hazards.push({
            type: 'groundRock',
            x: hx,
            y: tempSample.y + rad * 0.55,
            radius: rad,
            slopeAngle: tempSample.angle,
            seed: hashUint(currentSeed, Math.floor(hx))
          });
        }
        lastHazardX = hx;
      }
    }

    // 2. Place Stardust arcs & lines that teach jump paths & swoop lines!
    //    First: draw guiding jump arcs directly over ground rocks!
    for (let h = 0; h < chunk.hazards.length; h++) {
      const hz = chunk.hazards[h];
      if (hz.type === 'groundRock') {
        const count = 5;
        for (let k = 0; k < count; k++) {
          const u = (k / (count - 1)) * 2 - 1; // -1..1
          const sx = hz.x + u * 44;
          if (sx < cStart + 10 || sx > cEnd - 10) continue;
          sampleFromChunk(chunk, sx, tempSample);
          const arcLift = 14 + (1 - u * u) * 26;
          chunk.stardust.push({
            x: sx,
            y: tempSample.y + arcLift,
            collected: false,
            phase: k * 0.65
          });
        }
      } else {
        // Risky high arc over or skimming line under a floating asteroid
        const skimLow = rng() < 0.5;
        const count = 4;
        for (let k = 0; k < count; k++) {
          const u = (k / (count - 1)) * 2 - 1;
          const sx = hz.x + u * 36;
          if (sx < cStart + 10 || sx > cEnd - 10) continue;
          sampleFromChunk(chunk, sx, tempSample);
          const sy = skimLow
            ? tempSample.y + 8
            : hz.y + 18 + (1 - u * u) * 14;
          chunk.stardust.push({
            x: sx,
            y: sy,
            collected: false,
            phase: k * 0.7
          });
        }
      }
    }

    // Second: graceful ridge-hugging or ramp-launch Stardust line in open space
    const lineCount = chunk.index === 0 ? 7 : (5 + Math.floor(rng() * 3));
    const lineStartX = chunk.index === 0 ? 150 : (cStart + 45 + rng() * 140);
    const highArc = chunk.index > 0 && rng() < 0.55;
    for (let k = 0; k < lineCount; k++) {
      const sx = lineStartX + k * 24;
      if (sx > cEnd - 24) break;
      // Skip if right on top of a hazard
      let overlap = false;
      for (let h = 0; h < chunk.hazards.length; h++) {
        if (Math.abs(sx - chunk.hazards[h].x) < 22) { overlap = true; break; }
      }
      if (overlap) continue;
      sampleFromChunk(chunk, sx, tempSample);
      const u = (k / Math.max(1, lineCount - 1)) * 2 - 1;
      const lift = highArc ? (12 + (1 - u * u) * 28) : 9;
      chunk.stardust.push({
        x: sx,
        y: tempSample.y + lift,
        collected: false,
        phase: k * 0.55
      });
    }

    // 3. Place Multiplier Star (bigger 5-point gold/white star) at a rewarding crest/arc peak
    if (chunk.index >= 0 && (chunk.index === 0 || rng() < 0.78)) {
      const starX = chunk.index === 0 ? 520 : (cStart + 140 + rng() * (chunkSpan - 260));
      sampleFromChunk(chunk, starX, tempSample);
      let starY = tempSample.y + (chunk.index === 0 ? 34 : (28 + rng() * 32));
      // Keep star cleanly separated from floating asteroids
      for (let h = 0; h < chunk.hazards.length; h++) {
        const hz = chunk.hazards[h];
        if (Math.hypot(starX - hz.x, starY - hz.y) < hz.radius + 16) {
          starY = hz.y + hz.radius + 18;
        }
      }
      chunk.stars.push({
        x: starX,
        y: starY,
        collected: false,
        phase: rng() * Math.PI * 2
      });
    }
  }

  function ensureChunk(chunkIdx) {
    const idx = Math.max(0, chunkIdx);
    let c = chunks.get(idx);
    if (!c) {
      c = buildChunk(idx);
      chunks.set(idx, c);
    }
    return c;
  }

  function updateWindow(viewMinX, viewMaxX) {
    const minChunk = Math.max(0, Math.floor((viewMinX - chunkSpan) / chunkSpan));
    const maxChunk = Math.max(minChunk + 2, Math.ceil((viewMaxX + chunkSpan * 1.6) / chunkSpan));

    for (let idx = minChunk; idx <= maxChunk; idx++) {
      ensureChunk(idx);
    }

    // Dispose old chunks behind the camera to keep memory tiny on mobile
    for (const key of chunks.keys()) {
      if (key < minChunk - 1 || key > maxChunk + 2) {
        chunks.delete(key);
      }
    }

    activeChunksList.length = 0;
    for (let idx = minChunk; idx <= maxChunk; idx++) {
      const c = chunks.get(idx);
      if (c) activeChunksList.push(c);
    }
  }

  function sampleInto(x, out) {
    const clampedX = Math.max(0, x);
    const chunkIdx = Math.floor(clampedX / chunkSpan);
    const chunk = ensureChunk(chunkIdx);
    return sampleFromChunk(chunk, clampedX, out);
  }

  function reset(newSeed) {
    if (typeof newSeed === 'number') currentSeed = newSeed >>> 0;
    chunks.clear();
    activeChunksList.length = 0;
    updateWindow(0, chunkSpan * 2);
  }

  // Find an x position near a target altitude in km (for ?debug=1 teleport-to-altitude)
  function xForAltitudeKm(km) {
    const targetDeltaY = Math.max(0, km) / TUNING.altitudeKmPerUnit;
    return Math.max(0, targetDeltaY / Math.max(0.05, TUNING.terrainNetClimbSlope));
  }

  reset(currentSeed);

  return {
    get seed() { return currentSeed; },
    get baseY() { return baseY; },
    get activeChunks() { return activeChunksList; },
    sampleInto,
    updateWindow,
    reset,
    xForAltitudeKm
  };
}
