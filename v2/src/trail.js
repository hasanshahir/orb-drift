// ============================================================================
// POOLED PIXEL SHARD TRAIL & PURPLE SMOKE SYSTEM (Reference Image 1)
// - World-space translucent skewed parallelogram shards (cyan / magenta / yellow)
//   with a white-hot 1px core + soft expanding purple pixelated smoke puffs.
// - Hard pool caps (300 shards + 60 smoke + 64 sparkles) — ZERO per-frame allocs.
// - Drawn BEHIND obstacles and pickups with alpha <= TUNING.trailAlphaCap.
// - Data-driven palettes via TRAIL_PALETTES (unlockable cosmetics ready).
// ============================================================================

import { TUNING, TRAIL_PALETTES, RAINBOW_COLORS } from './tuning.js';

export function createTrailSystem() {
  const MAX_SHARDS = TUNING.trailMaxShards;
  const MAX_SMOKE = TUNING.trailMaxSmoke;
  const MAX_SPARKLES = 64;

  // Pre-allocated flat pools (never allocated in update/render!)
  const shards = new Array(MAX_SHARDS);
  for (let i = 0; i < MAX_SHARDS; i++) {
    shards[i] = {
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      angle: 0,
      skew: 0,
      len: 5,
      thick: 2,
      age: 0,
      life: 0.75,
      color: '#2ef2ff',
      coreColor: '#ffffff',
      alpha: 0.7,
      hasCore: true
    };
  }

  const smoke = new Array(MAX_SMOKE);
  for (let i = 0; i < MAX_SMOKE; i++) {
    smoke[i] = {
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      radius: 2.5,
      growRate: 5.5,
      age: 0,
      life: 0.85,
      color: '#7a2ee6',
      alpha: 0.35
    };
  }

  const sparkles = new Array(MAX_SPARKLES);
  for (let i = 0; i < MAX_SPARKLES; i++) {
    sparkles[i] = {
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      age: 0,
      life: 0.55,
      color: '#ffe84d',
      size: 1
    };
  }

  let shardCursor = 0;
  let smokeCursor = 0;
  let sparkleCursor = 0;
  let paletteIdx = 0;
  let colorCycleIdx = 0;
  let shardEmitAccum = 0;
  let smokeEmitAccum = 0;
  let rainbowTimer = 0;

  function reset() {
    for (let i = 0; i < MAX_SHARDS; i++) shards[i].active = false;
    for (let i = 0; i < MAX_SMOKE; i++) smoke[i].active = false;
    for (let i = 0; i < MAX_SPARKLES; i++) sparkles[i].active = false;
    shardCursor = 0;
    smokeCursor = 0;
    sparkleCursor = 0;
    shardEmitAccum = 0;
    smokeEmitAccum = 0;
    rainbowTimer = 0;
  }

  function setPalette(index) {
    paletteIdx = ((index % TRAIL_PALETTES.length) + TRAIL_PALETTES.length) % TRAIL_PALETTES.length;
  }

  function triggerRainbowBurst(durationSec = 0.52) {
    rainbowTimer = Math.max(rainbowTimer, durationSec);
  }

  function spawnShard(x, y, vx, vy, angle, len, thick, life, color, coreColor, alpha, hasCore) {
    const s = shards[shardCursor];
    shardCursor = (shardCursor + 1) % MAX_SHARDS;
    s.active = true;
    s.x = x;
    s.y = y;
    s.vx = vx;
    s.vy = vy;
    s.angle = angle;
    s.skew = (Math.random() - 0.5) * 0.72;
    s.len = len;
    s.thick = thick;
    s.age = 0;
    s.life = life;
    s.color = color;
    s.coreColor = coreColor;
    s.alpha = alpha;
    s.hasCore = hasCore;
  }

  function spawnSmoke(x, y, vx, vy, radius, life, color, alpha) {
    const p = smoke[smokeCursor];
    smokeCursor = (smokeCursor + 1) % MAX_SMOKE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.radius = radius;
    p.growRate = 4.2 + Math.random() * 3.4;
    p.age = 0;
    p.life = life;
    p.color = color;
    p.alpha = alpha;
  }

  function emitSparkleBurst(x, y, count, speedMax, colors) {
    for (let i = 0; i < count; i++) {
      const sp = sparkles[sparkleCursor];
      sparkleCursor = (sparkleCursor + 1) % MAX_SPARKLES;
      const a = Math.random() * Math.PI * 2;
      const spd = 16 + Math.random() * speedMax;
      sp.active = true;
      sp.x = x;
      sp.y = y;
      sp.vx = Math.cos(a) * spd;
      sp.vy = Math.sin(a) * spd + 10;
      sp.age = 0;
      sp.life = 0.35 + Math.random() * 0.38;
      sp.color = colors[i % colors.length];
      sp.size = Math.random() < 0.35 ? 2 : 1;
    }
  }

  function emitCrashBurst(x, y) {
    const pal = TRAIL_PALETTES[paletteIdx];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 30 + Math.random() * 90;
      const col = i % 3 === 0 ? '#ff385c' : (i % 3 === 1 ? '#ffe84d' : pal.shards[i % pal.shards.length]);
      spawnShard(
        x, y,
        Math.cos(a) * spd, Math.sin(a) * spd,
        a,
        4 + Math.random() * 5,
        2 + Math.random() * 1.4,
        0.55 + Math.random() * 0.4,
        col,
        '#ffffff',
        TUNING.trailAlphaCap,
        true
      );
    }
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * 38;
      spawnSmoke(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 3.2, 0.9, pal.smoke, 0.42);
    }
    emitSparkleBurst(x, y, 22, 95, ['#ffffff', '#ff385c', '#ffe84d', '#2ef2ff']);
  }

  function emitShipTrail(dt, ship) {
    if (ship.crashed) return;

    const pal = TRAIL_PALETTES[paletteIdx];
    const cosA = Math.cos(ship.angle);
    const sinA = Math.sin(ship.angle);

    // Nozzle world position behind ship tail
    const nozzleX = ship.x - cosA * 6.5;
    const nozzleY = ship.y - sinA * 6.5;
    const perpX = -sinA;
    const perpY = cosA;

    const speedRatio = Math.min(1.4, ship.speed / Math.max(1, TUNING.cruiseSpeed));
    const energyVis = 0.25 + 0.75 * ship.energy;
    const isRainbow = rainbowTimer > 0;

    // Emission rates scale cleanly with thrust & speed:
    // - Full thrust: rich scattered neon shards + purple smoke puffs!
    // - Falling / sliding: gentle dim embers so motion still reads.
    const shardRate = ship.isThrusting
      ? (52 + speedRatio * 34) * (0.45 + 0.55 * energyVis)
      : (10 + speedRatio * 7);

    shardEmitAccum += shardRate * dt;
    while (shardEmitAccum >= 1.0) {
      shardEmitAccum -= 1.0;

      const lateral = (Math.random() - 0.5) * (ship.isThrusting ? 7.5 : 3.2);
      const backJitter = Math.random() * 4.5;
      const sx = nozzleX - cosA * backJitter + perpX * lateral;
      const sy = nozzleY - sinA * backJitter + perpY * lateral;

      // Tiny world-space scatter velocity (shards mostly stay anchored where emitted!)
      const kick = ship.isThrusting ? (10 + Math.random() * 20) : (4 + Math.random() * 8);
      const vx = -cosA * kick + perpX * (Math.random() - 0.5) * 14;
      const vy = -sinA * kick + perpY * (Math.random() - 0.5) * 14;

      const len = ship.isThrusting
        ? (4.0 + Math.random() * 5.0) * (0.72 + 0.35 * speedRatio) * (0.65 + 0.35 * energyVis)
        : (2.8 + Math.random() * 2.2);
      const thick = ship.isThrusting ? (1.7 + Math.random() * 1.5) : 1.3;
      const life = ship.isThrusting ? (0.62 + Math.random() * 0.36) : (0.42 + Math.random() * 0.24);

      let col;
      if (isRainbow) {
        col = RAINBOW_COLORS[colorCycleIdx % RAINBOW_COLORS.length];
      } else if (ship.isThrusting) {
        col = pal.shards[colorCycleIdx % pal.shards.length];
      } else {
        col = pal.ember;
      }
      colorCycleIdx = (colorCycleIdx + 1) % 60;

      const alpha = ship.isThrusting
        ? Math.min(TUNING.trailAlphaCap, (0.48 + 0.26 * energyVis))
        : 0.34;

      const shardAngle = ship.angle + (Math.random() - 0.5) * 0.38;
      spawnShard(sx, sy, vx, vy, shardAngle, len, thick, life, col, pal.core, alpha, ship.isThrusting);
    }

    // Soft purple pixelated smoke puffs behind the shards while thrusting (or rainbow burst)
    const smokeRate = (ship.isThrusting || isRainbow) ? (14 + speedRatio * 8) : 2.5;
    smokeEmitAccum += smokeRate * dt;
    while (smokeEmitAccum >= 1.0) {
      smokeEmitAccum -= 1.0;
      const lateral = (Math.random() - 0.5) * 6.5;
      const sx = nozzleX - cosA * 3 + perpX * lateral;
      const sy = nozzleY - sinA * 3 + perpY * lateral;
      spawnSmoke(
        sx, sy,
        -cosA * (6 + Math.random() * 8),
        -sinA * (6 + Math.random() * 8) + 3.5,
        ship.isThrusting ? (2.2 + Math.random() * 1.6) : 1.5,
        0.65 + Math.random() * 0.35,
        pal.smoke,
        ship.isThrusting ? (0.24 + 0.14 * energyVis) : 0.14
      );
    }
  }

  function update(dt, ship) {
    if (rainbowTimer > 0) rainbowTimer = Math.max(0, rainbowTimer - dt);

    if (ship) emitShipTrail(dt, ship);

    // Update shards
    for (let i = 0; i < MAX_SHARDS; i++) {
      const s = shards[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      // Gentle velocity damping so shards hang visibly in world space
      const d = Math.max(0, 1 - 3.6 * dt);
      s.vx *= d;
      s.vy *= d;
    }

    // Update smoke puffs
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = smoke[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.radius += p.growRate * dt;
      p.vx *= Math.max(0, 1 - 2.4 * dt);
      p.vy *= Math.max(0, 1 - 2.4 * dt);
    }

    // Update sparkles
    for (let i = 0; i < MAX_SPARKLES; i++) {
      const sp = sparkles[i];
      if (!sp.active) continue;
      sp.age += dt;
      if (sp.age >= sp.life) {
        sp.active = false;
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy -= 70 * dt;
    }
  }

  // Render smoke puffs + angular neon shards BEHIND obstacles and pickups!
  function renderTrail(ctx, camX, camY, logicalW, logicalH) {
    // 1. Soft pixelated purple smoke puffs (first, behind shards)
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = smoke[i];
      if (!p.active) continue;
      const sx = Math.round(p.x - camX);
      const sy = Math.round(logicalH - (p.y - camY));
      if (sx < -14 || sx > logicalW + 14 || sy < -14 || sy > logicalH + 14) continue;

      const t = p.age / p.life;
      const a = p.alpha * (1 - t) * (1 - t);
      if (a <= 0.02) continue;

      const r = Math.max(1, Math.round(p.radius));
      ctx.globalAlpha = Math.min(0.45, a);
      ctx.fillStyle = p.color;
      // Pixelated octagonal puff (crossed rects — crisp hard pixel silhouette, zero smooth blur!)
      ctx.fillRect(sx - r, sy - Math.max(1, r - 1), r * 2, Math.max(2, (r - 1) * 2));
      ctx.fillRect(sx - Math.max(1, r - 1), sy - r, Math.max(2, (r - 1) * 2), r * 2);
    }

    // 2. Angular translucent neon shards (skewed parallelograms + white-hot 1px core!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < MAX_SHARDS; i++) {
      const s = shards[i];
      if (!s.active) continue;
      const sx = s.x - camX;
      const sy = logicalH - (s.y - camY);
      if (sx < -14 || sx > logicalW + 14 || sy < -14 || sy > logicalH + 14) continue;

      const t = s.age / s.life;
      const shrink = 1 - t * 0.62;
      const alpha = Math.min(TUNING.trailAlphaCap, s.alpha * (1 - t));
      if (alpha <= 0.03) continue;

      const halfL = Math.max(1.2, s.len * 0.5 * shrink);
      const halfT = Math.max(0.7, s.thick * 0.5 * shrink);
      const skewOff = s.skew * halfL;

      // World angle (+y up) -> canvas angle (+y down) is -angle
      const c = Math.cos(-s.angle);
      const sn = Math.sin(-s.angle);

      // 4 corners of skewed parallelogram in local space, rotated into pixel space
      const lx0 = -halfL + skewOff, ly0 = -halfT;
      const lx1 =  halfL + skewOff, ly1 = -halfT;
      const lx2 =  halfL - skewOff, ly2 =  halfT;
      const lx3 = -halfL - skewOff, ly3 =  halfT;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(Math.round(sx + lx0 * c - ly0 * sn), Math.round(sy + lx0 * sn + ly0 * c));
      ctx.lineTo(Math.round(sx + lx1 * c - ly1 * sn), Math.round(sy + lx1 * sn + ly1 * c));
      ctx.lineTo(Math.round(sx + lx2 * c - ly2 * sn), Math.round(sy + lx2 * sn + ly2 * c));
      ctx.lineTo(Math.round(sx + lx3 * c - ly3 * sn), Math.round(sy + lx3 * sn + ly3 * c));
      ctx.closePath();
      ctx.fill();

      // White-hot 1px inner core along the shard spine while fresh!
      if (s.hasCore && t < 0.65) {
        ctx.globalAlpha = Math.min(TUNING.trailAlphaCap, alpha * 1.15);
        ctx.strokeStyle = s.coreColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(sx - halfL * 0.65 * c), Math.round(sy - halfL * 0.65 * sn));
        ctx.lineTo(Math.round(sx + halfL * 0.65 * c), Math.round(sy + halfL * 0.65 * sn));
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1.0;
  }

  // Render crisp burst sparkles in front of the ship
  function renderSparkles(ctx, camX, camY, logicalW, logicalH) {
    for (let i = 0; i < MAX_SPARKLES; i++) {
      const sp = sparkles[i];
      if (!sp.active) continue;
      const sx = Math.round(sp.x - camX);
      const sy = Math.round(logicalH - (sp.y - camY));
      if (sx < -4 || sx > logicalW + 4 || sy < -4 || sy > logicalH + 4) continue;
      const t = sp.age / sp.life;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.fillStyle = sp.color;
      ctx.fillRect(sx, sy, sp.size, sp.size);
    }
    ctx.globalAlpha = 1.0;
  }

  return {
    reset,
    setPalette,
    triggerRainbowBurst,
    emitSparkleBurst,
    emitCrashBurst,
    update,
    renderTrail,
    renderSparkles
  };
}
