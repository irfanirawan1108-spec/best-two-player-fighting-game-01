// The CPU opponent: a simple state machine that re-decides every few frames — approach,
// retreat, strike in range, guard against an incoming attack, jump in now and then, and throw
// a fireball when the meter is full. It only reads the world, so a recorded game against it
// replays exactly from the same seed.

import { FIELD, FIGHTER } from './config.js';

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}

/**
 * The input for fighter `index` (0 or 1) this frame, driven by the CPU. `dt` is the fixed
 * step; `random` is the world's seeded stream, so the same seed plays the same fight.
 */
export function cpuInput(world, index, random, dt) {
  const me = world.fighters[index];
  const foe = world.fighters[1 - index];
  const input = emptyInput();
  if (me.state === 'ko' || me.state === 'hit' || me.state === 'attack') return input;

  me.cpuT -= dt;
  if (me.cpuT <= 0) {
    me.cpuT = 0.18 + random() * 0.25;
    const gap = Math.abs(foe.x - me.x);
    const foeAttacking = foe.state === 'attack';
    const roll = random();
    if (foeAttacking && gap < 220 && roll < 0.55) me.cpuPlan = 'block';
    else if (me.meter >= 100 && gap > 260 && gap < 620 && roll < 0.6) me.cpuPlan = 'special';
    else if (gap < 120 && roll < 0.55) me.cpuPlan = 'punch';
    else if (gap < 190 && roll < 0.6) me.cpuPlan = 'kick';
    else if (gap > 200 && roll < 0.12) me.cpuPlan = 'jumpIn';
    else if (gap > 420) me.cpuPlan = 'approach';
    else if (roll < 0.2) me.cpuPlan = 'retreat';
    else me.cpuPlan = 'approach';
  }

  const toward = foe.x > me.x ? 1 : -1;
  switch (me.cpuPlan) {
    case 'approach':
      if (toward === 1) input.right = true;
      else input.left = true;
      break;
    case 'retreat':
      if (toward === 1) input.left = true;
      else input.right = true;
      break;
    case 'block':
      input.block = true;
      break;
    case 'punch':
      input.punch = true;
      if (toward === 1) input.right = true;
      else input.left = true;
      break;
    case 'kick':
      input.kick = true;
      if (toward === 1) input.right = true;
      else input.left = true;
      break;
    case 'special':
      input.special = true;
      break;
    case 'jumpIn':
      input.jump = true;
      if (toward === 1) input.right = true;
      else input.left = true;
      break;
    default:
      break;
  }
  // Never walk off the stage while chasing.
  if (me.x < FIGHTER.width && input.left) input.left = false;
  if (me.x > FIELD.width - FIGHTER.width && input.right) input.right = false;
  return input;
}
