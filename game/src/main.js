// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and match over.
//
// ?seed=N fixes the CPU's decisions. ?shot=start|play|special|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. On the title screen, 1 picks two players and 2 picks a CPU opponent.

import { FIGHTERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BELL, EVENT_BLOCK, EVENT_FIREBALL, EVENT_HIT, EVENT_JUMP, EVENT_KO } from './world.js';
import { cpuInput } from './cpu.js';
import { ACTION_CONFIRM, ACTION_MODE_2P, ACTION_MODE_CPU, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { setMuted, sfx, unlockAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world, seed);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, FIGHTERS, '2p');
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let mode = '2p';
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each KO.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_HIT) sfx.punch();
    if (events & EVENT_BLOCK) sfx.block();
    if (events & EVENT_FIREBALL) sfx.fireball();
    if (events & EVENT_JUMP) sfx.jump();
    if (events & EVENT_BELL) sfx.bell();
    if (events & EVENT_KO) {
      sfx.ko();
      const winner = world.state.winner;
      if (winner >= 0) announce(`${FIGHTERS[winner].name} takes round ${world.state.round}.`);
      else announce('Round drawn.');
    }
  }

  function startMatch() {
    unlockAudio();
    world.reset(mode);
    screen = SCREEN_PLAY;
    announce(`Fight! ${FIGHTERS[0].name} versus ${FIGHTERS[1].name}. First to two rounds.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = !muted;
      setMuted(muted);
    }
    if (actions & ACTION_MODE_2P && screen === SCREEN_TITLE) mode = '2p';
    if (actions & ACTION_MODE_CPU && screen === SCREEN_TITLE) mode = 'cpu';
    if (actions & ACTION_CONFIRM) {
      unlockAudio();
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }

    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const keys = input.read();
        const p2 = mode === 'cpu' ? cpuInput(world.state, 1, random, STEP) : keys.p2;
        playEvents(world.step(STEP, keys.p1, p2));
        accumulator -= STEP;
        if (world.state.phase === 'matchEnd') {
          screen = SCREEN_OVER;
          const winner = world.state.winner;
          announce(winner >= 0 ? `${FIGHTERS[winner].name} wins the match!` : 'The match is a draw.');
          break;
        }
      }
    } else {
      accumulator = 0;
      // The title screen leaves the world alone: the fighters stand ready behind the cards
      // and the round timer does not run until the match starts.
    }
    renderer.draw(world.state, screen, FIGHTERS, mode);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  world.reset(mode);
  announce('DUEL ARENA. Press 1 for two players, 2 for a CPU opponent, then Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
