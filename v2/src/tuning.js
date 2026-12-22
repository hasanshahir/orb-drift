// ============================================================================
// TUNING & CONFIG — Single source of truth for ASCENT (v2)
// Frozen in normal play; exposed on window.TUNING ONLY when ?debug=1 is set.
// ============================================================================

export const GAME_TITLE = 'ASCENT';

const urlParams = new URLSearchParams(window.location.search);
export const IS_DEBUG = urlParams.get('debug') === '1';
export const URL_SEED = urlParams.get('seed');

// All gameplay, physics, trail, backdrop, and camera numbers in one object.
const _TUNING_DEFAULTS = {
  // --- Fixed-Timestep Simulation ---
  fixedDt:               1 / 120, // 120 Hz deterministic physics step
  maxFrameDt:            0.05,    // Clamp frame dt (s) to prevent spiral of death
  maxSubsteps:           8,       // Max physics substeps per render frame

  // --- Gravity & Altitude Scaling ---
  gravity:               310,     // Base downward acceleration (world px/s^2)
  altitudeKmPerUnit:     0.004,   // World Y pixels -> km (250 px = 1.0 km)
  gravityAltitudeFalloff:0.032,   // Gentle gravity reduction per km climbed
  minGravityScale:       0.58,    // Floor on gravity scaling in deep space

  // --- Thrust, Torque & Flip Feel ---
  thrustAccel:           430,     // Main engine thrust acceleration along nose (px/s^2)
  thrustLiftBias:        0.34,    // Blend upward world-Y lift so taps give crisp hops
  takeoffKick:           92,      // Extra upward kick when initiating thrust on/near ground
  noseUpTorque:          10.5,    // Initial gentle nose-up angular accel while holding (rad/s^2)
  flipThresholdSec:      0.52,    // Continuous airborne thrust time before committing to backflip
  flipTorque:            26.0,    // Strong backflip angular acceleration past flip threshold (rad/s^2)
  maxAngularVel:         8.6,     // Max rotation speed during flips (rad/s)
  flipCompleteDeg:       320,     // Cumulative CCW rotation (deg) to count as a completed flip

  // --- Attitude Stabilizer (active when thrust released or post-flip) ---
  stabilizerStiffness:   14.5,    // Spring stiffness aligning nose toward velocity vector
  stabilizerDamping:     5.4,     // Angular damping to prevent oscillation
  airDrag:               0.065,   // Mild aerodynamic drag in air (1/s)

  // --- Ground Contact, Slopes & Cruise Assist ---
  skidHalfSpan:          6.5,     // Half-distance between front and rear skid contact points (px)
  skidClearance:         4.0,     // Ship center height above ground skids (px)
  rollingFriction:       0.14,    // Gentle rolling drag along terrain tangent (1/s)
  slopeGravityMult:      1.25,    // Extra downhill acceleration thrill on steep slopes
  cruiseSpeed:           136,     // Target baseline forward speed so uphill climbs never stall (px/s)
  cruiseAssist:          115,     // Gentle forward push force toward cruiseSpeed on ground (px/s^2)
  minGroundSpeed:        72,      // Hard minimum forward speed while grounded (px/s)
  maxSpeed:              330,     // Terminal velocity cap (px/s)
  takeoffMinNormalVel:   18,      // Upward normal velocity needed to cleanly lift off crests

  // --- Coyote Time & Input Buffering ---
  coyoteTimeMs:          100,     // Grace window after leaving ridge to still get take-off kick
  jumpBufferMs:          100,     // Early press before touchdown remembered on landing

  // --- Energy Reserve (shown via trail brightness + ship ring, NOT HUD bar) ---
  energyDrainRate:       0.46,    // Reserve drained per second of thrust (0..1)
  energyGroundRecharge:  0.82,    // Reserve recharged per second while grounded/sliding
  energyAirRecharge:     0.06,    // Tiny passive trickling recharge while coasting in air
  energyPickupBoost:     0.22,    // Instant energy refill from Stardust / Star pickup
  energyPerfectRefill:   0.35,    // Bonus energy on Perfect Landing
  minThrustEnergy:       0.04,    // Minimum energy needed to ignite thrust

  // --- Landings: Perfect, Normal & Wipeout ---
  minAirTimeForEval:     0.24,    // Minimum airtime (s) before evaluating Perfect/Wipeout/Flips
  perfectAngleDeg:       15,      // Max angle delta vs terrain slope for PERFECT LANDING
  wipeoutAngleDeg:       50,      // Angle delta above which landing causes WIPEOUT
  perfectSpeedBoost:     58,      // Tangent speed boost on PERFECT LANDING (px/s)
  perfectBonusScore:     50,      // Base points for PERFECT LANDING (scaled by multiplier)
  flipBonusScore:        100,     // Base points per completed flip on clean landing
  wipeoutSpeedFactor:    0.58,    // Velocity multiplier kept after a wipeout (NOT death)
  wipeoutDurationSec:    0.62,    // Short tumble/recovery duration after wipeout

  // --- Terrain Generation (Net Upward Climb + Downhill Swoops & Ramps) ---
  terrainChunkSpan:      640,     // Horizontal span of each terrain chunk (px)
  terrainStepX:          40,      // Control point spacing (px)
  terrainNetClimbSlope:  0.155,   // Average upward slope across chunks (climbs into space!)
  terrainMaxUpSlope:     0.66,    // Bounded max uphill ramp slope
  terrainMaxDownSlope:  -0.48,    // Bounded downhill swoop slope (gives juicy downhill speed!)

  // --- Collectibles, Multiplier & Hazards ---
  stardustScore:         10,      // Base points per Stardust coin
  stardustRadius:        5.5,     // Pickup collection radius for Stardust (px)
  starRadius:            8.0,     // Pickup collection radius for Multiplier Star (px)
  maxMultiplier:         8,       // Max multiplier cap (x8)
  multiplierDecaySec:    8.0,     // Seconds before multiplier decays by 1 without star/charge
  hitboxScale:           0.80,    // Forgiving 80% collision hitbox on hazards
  shipHitRadius:         5.0,     // Base ship collision radius before hitboxScale (px)
  safeStartDistance:     560,     // No hazards during initial launch stretch (px)

  // --- Camera (Pan-Only — ZERO Fractional Zoom!) ---
  cameraSmoothX:         7.5,     // Horizontal follow responsiveness
  cameraSmoothY:         5.8,     // Vertical follow responsiveness
  cameraLookAheadX:      0.34,    // Horizontal velocity look-ahead (s)
  cameraLookAheadY:      0.24,    // Vertical velocity climb lead (s)
  cameraShipScreenX:     0.27,    // Ship resting horizontal screen fraction (left third)
  cameraShipScreenY:     0.62,    // Ship resting vertical screen fraction from top

  // --- Visuals, Backdrop Declutter & Accessibility ---
  logicalHeight:         216,     // Fixed low-res vertical resolution (px)
  bgActivity:            0.55,    // Scales distant comets, twinkle & ambient sparkles (0..1)
  bgSaturation:          0.68,    // Keeps backdrop dark & low-contrast so gameplay pops
  trailMaxShards:        300,     // Hard pool cap for angular neon shards
  trailMaxSmoke:         60,      // Hard pool cap for soft purple smoke puffs
  trailAlphaCap:         0.74,    // Max shard alpha so trail stays behind & separate from hazards
  enableScreenShake:     true,    // Accessibility toggle for screen shake
  shakeIntensity:        1.0,     // Screen shake multiplier
  flashIntensity:        0.8,     // Flash opacity scale (0 = off, 0.4 = low, 0.8 = high)

  // --- UI Safety ---
  uiInputLockMs:         400      // Prevent mash-through on Start / Pause / Game Over menus
};

// Deep-copy into runtime config; freeze in production, keep live-mutable in ?debug=1.
export const TUNING = IS_DEBUG
  ? { ..._TUNING_DEFAULTS }
  : Object.freeze({ ..._TUNING_DEFAULTS });

if (IS_DEBUG) {
  window.TUNING = TUNING;
}

// Data-driven trail palettes (ready for unlockable cosmetics in later phases).
export const TRAIL_PALETTES = Object.freeze([
  Object.freeze({
    id: 'prism-boost',
    name: 'PRISM BOOST',
    shards: Object.freeze(['#2ef2ff', '#ff3df0', '#ffe84d']),
    core: '#ffffff',
    smoke: '#7a2ee6',
    ember: '#a84cff'
  }),
  Object.freeze({
    id: 'solar-flare',
    name: 'SOLAR FLARE',
    shards: Object.freeze(['#ffe84d', '#ff7b3d', '#ff3d8b']),
    core: '#fffbe6',
    smoke: '#6b1d45',
    ember: '#ff9248'
  }),
  Object.freeze({
    id: 'aurora-veil',
    name: 'AURORA VEIL',
    shards: Object.freeze(['#3dffb8', '#2ef2ff', '#9c6bff']),
    core: '#f0ffff',
    smoke: '#332266',
    ember: '#4ef2ff'
  })
]);

export const RAINBOW_COLORS = Object.freeze([
  '#2ef2ff', '#4dff9c', '#ffe84d', '#ff7b3d', '#ff3df0', '#a96bff'
]);

// Slider metadata for ?debug=1 live tuning panel.
export const DEBUG_SLIDERS = [
  { group: 'Gravity & Thrust', key: 'gravity', label: 'Gravity', min: 140, max: 520, step: 5 },
  { group: 'Gravity & Thrust', key: 'minGravityScale', label: 'Min Grav Scale', min: 0.25, max: 1.0, step: 0.02 },
  { group: 'Gravity & Thrust', key: 'thrustAccel', label: 'Thrust Accel', min: 220, max: 700, step: 10 },
  { group: 'Gravity & Thrust', key: 'thrustLiftBias', label: 'Lift Bias', min: 0.0, max: 0.7, step: 0.02 },
  { group: 'Gravity & Thrust', key: 'takeoffKick', label: 'Takeoff Kick', min: 20, max: 180, step: 4 },
  { group: 'Torque & Flips', key: 'noseUpTorque', label: 'Nose-Up Torque', min: 3, max: 25, step: 0.5 },
  { group: 'Torque & Flips', key: 'flipThresholdSec', label: 'Flip Thresh (s)', min: 0.25, max: 1.0, step: 0.02 },
  { group: 'Torque & Flips', key: 'flipTorque', label: 'Flip Torque', min: 10, max: 45, step: 1 },
  { group: 'Torque & Flips', key: 'maxAngularVel', label: 'Max Ang Vel', min: 4, max: 14, step: 0.2 },
  { group: 'Torque & Flips', key: 'stabilizerStiffness', label: 'Stab Stiff', min: 4, max: 30, step: 0.5 },
  { group: 'Torque & Flips', key: 'stabilizerDamping', label: 'Stab Damp', min: 1, max: 14, step: 0.2 },
  { group: 'Ground & Slopes', key: 'airDrag', label: 'Air Drag', min: 0.0, max: 0.25, step: 0.005 },
  { group: 'Ground & Slopes', key: 'rollingFriction', label: 'Roll Friction', min: 0.02, max: 0.5, step: 0.01 },
  { group: 'Ground & Slopes', key: 'slopeGravityMult', label: 'Slope Grav Mult', min: 0.6, max: 2.2, step: 0.05 },
  { group: 'Ground & Slopes', key: 'cruiseSpeed', label: 'Cruise Speed', min: 80, max: 220, step: 4 },
  { group: 'Ground & Slopes', key: 'cruiseAssist', label: 'Cruise Assist', min: 20, max: 240, step: 5 },
  { group: 'Energy & Landings', key: 'energyDrainRate', label: 'Energy Drain', min: 0.1, max: 1.0, step: 0.02 },
  { group: 'Energy & Landings', key: 'energyGroundRecharge', label: 'Ground Rechg', min: 0.2, max: 1.6, step: 0.05 },
  { group: 'Energy & Landings', key: 'perfectAngleDeg', label: 'Perfect Deg', min: 6, max: 30, step: 1 },
  { group: 'Energy & Landings', key: 'wipeoutAngleDeg', label: 'Wipeout Deg', min: 30, max: 80, step: 1 },
  { group: 'Energy & Landings', key: 'perfectSpeedBoost', label: 'Perfect Boost', min: 15, max: 120, step: 5 },
  { group: 'Camera & Feel', key: 'hitboxScale', label: 'Hitbox Scale', min: 0.5, max: 1.1, step: 0.05 },
  { group: 'Camera & Feel', key: 'cameraSmoothX', label: 'Cam Smooth X', min: 2, max: 16, step: 0.5 },
  { group: 'Camera & Feel', key: 'cameraSmoothY', label: 'Cam Smooth Y', min: 2, max: 16, step: 0.5 },
  { group: 'Camera & Feel', key: 'bgActivity', label: 'BG Activity', min: 0.0, max: 1.0, step: 0.05 },
  { group: 'Camera & Feel', key: 'bgSaturation', label: 'BG Saturation', min: 0.2, max: 1.0, step: 0.05 }
];

// Guarded localStorage wrapper (game works seamlessly if storage throws).
const STORAGE_PREFIX = 'ascent_v2_';

export function loadStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveStorage(key, value) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota/privacy failures cleanly.
  }
}
