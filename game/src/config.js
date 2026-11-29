// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 636 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the fighter with more health when it hits zero takes the round. */
export const ROUND_TIME = 60;
/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 64,
  height: 148,
  crouchHeight: 104,
  walkSpeed: 330,
  jumpSpeed: 980,
  gravity: 2600,
  maxHp: 100,
  maxMeter: 100,
  /** Meter gained for landing a hit, taking a hit, and blocking one. */
  meterOnHit: 14,
  meterOnHurt: 8,
  meterOnBlock: 6,
  /** Seconds of hit-stop (both fighters freeze) on a clean hit, and on a blocked one. */
  hitStop: 0.075,
  blockStop: 0.04,
};

/**
 * Attack frames are counted in 1/60 s steps: startup frames before the hitbox turns on,
 * active frames while it can hit, recovery frames after it turns off. Ranges are measured
 * from the attacker's front edge. Damage is health points; chip is what a block still takes.
 */
export const ATTACKS = {
  punch: { startup: 5, active: 4, recovery: 9, range: 92, damage: 6, chip: 1, hitstun: 13, blockstun: 8, knockback: 150, meter: 14 },
  kick: { startup: 10, active: 5, recovery: 15, range: 128, damage: 11, chip: 2, hitstun: 17, blockstun: 11, knockback: 300, meter: 14 },
  special: { startup: 14, active: 3, recovery: 20, range: 0, damage: 0, chip: 0, hitstun: 0, blockstun: 0, knockback: 0, meter: 0, cost: 100 },
};

export const FIREBALL = {
  speed: 560,
  radius: 16,
  damage: 9,
  chip: 2,
  hitstun: 15,
  blockstun: 10,
  knockback: 240,
};

export const PALETTE = {
  backdrop: '#0d0a14',
  skyTop: '#241a3d',
  skyMid: '#4b2a52',
  skyLow: '#8a3b4a',
  moon: '#f5d98b',
  cityFar: '#1c1428',
  cityNear: '#241a33',
  ground: '#2c2138',
  groundLine: '#4a3560',
  torch: '#ff9a3c',
  text: '#f5efe0',
  muted: '#b9a8c9',
  panel: 'rgba(12, 8, 20, 0.72)',
  p1: '#35c4ff',
  p1Dark: '#0e6ea8',
  p1Glow: '#9fe4ff',
  p2: '#ff5a4e',
  p2Dark: '#a8231a',
  p2Glow: '#ffb3a6',
  hpFull: '#7ee081',
  hpMid: '#f2c94c',
  hpLow: '#e5534b',
  meter: '#c77dff',
  gold: '#f2c94c',
};

/** The two fighters: name, colours, and the key labels the title screen shows. */
export const FIGHTERS = [
  { name: 'RAKA', color: PALETTE.p1, dark: PALETTE.p1Dark, glow: PALETTE.p1Glow, keys: 'A D move · W jump · S block · F punch · G kick · H fireball' },
  { name: 'SINTA', color: PALETTE.p2, dark: PALETTE.p2Dark, glow: PALETTE.p2Glow, keys: '← → move · ↑ jump · ↓ block · K punch · L kick · ; fireball' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
