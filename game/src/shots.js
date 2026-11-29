// The screenshot scenes behind ?shot=start|play|special|end. Each one plays the real rules
// forward from a fresh world, steered by the CPU driver (the same one the vs-CPU mode uses),
// so the frame is what a short game really looks like and the same seed always gives the
// same frame. The play scene stops the moment a late hit lands, so it shows the impact;
// the end scene lets Raka beat Sinta down until the KO.

import { FIGHTER, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_HIT } from './world.js';
import { cpuInput } from './cpu.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const IDLE = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };

function withInput(base, over) {
  return { ...base, ...over };
}

/** Sinta's passive script for the end scene: she holds her ground and guards when Raka swings. */
function passiveInput(world, frame) {
  const me = world.fighters[1];
  const foe = world.fighters[0];
  const input = { ...IDLE };
  if (foe.state === 'attack' && Math.abs(foe.x - me.x) < 220 && frame % 4 === 0) input.block = true;
  return input;
}

/**
 * Set `world` to the named scene (start, play, special or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world, seed) {
  const random = createRandom(seed || 1);
  world.reset('2p');
  const state = world.state;
  if (name !== 'play' && name !== 'special' && name !== 'end') {
    for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, IDLE, IDLE);
    return { screen: SCREEN_TITLE };
  }

  if (name === 'special') {
    // Sinta holds her ground at the far side, so the fireball has open stage to cross.
    state.fighters[0].meter = FIGHTER.maxMeter;
    for (let frame = 0; frame < 900; frame += 1) {
      const p1 = frame < 85 ? IDLE : frame < 110 ? withInput(IDLE, { right: true }) : frame === 115 ? withInput(IDLE, { special: true }) : IDLE;
      world.step(STEP, p1, IDLE);
      const ball = state.projectiles[0];
      if (ball && ball.x > 720) break;
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    for (let frame = 0; frame < 3600; frame += 1) {
      world.step(STEP, cpuInput(state, 0, random, STEP), passiveInput(state, frame));
      if (state.phase === 'roundEnd') {
        for (let i = 0; i < 45; i += 1) world.step(STEP, IDLE, IDLE);
        break;
      }
    }
    return { screen: state.phase === 'roundEnd' ? SCREEN_PLAY : SCREEN_OVER };
  }

  // play: both fighters drive themselves for eight seconds, stopping the moment a late hit
  // lands so the frame shows the impact — extended limb, particles, hit-stop — instead of
  // two idle poses.
  for (let frame = 0; frame < 480; frame += 1) {
    const events = world.step(STEP, cpuInput(state, 0, random, STEP), cpuInput(state, 1, random, STEP));
    if (frame > 300 && events & EVENT_HIT) {
      for (let i = 0; i < 2; i += 1) world.step(STEP, IDLE, IDLE);
      break;
    }
  }
  return { screen: SCREEN_PLAY };
}
