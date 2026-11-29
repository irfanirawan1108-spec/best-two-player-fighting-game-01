// The fight itself: two fighters, fixed-step physics, attacks with startup/active/recovery
// frames, blocking with chip damage, fireball projectiles, hit-stop, rounds and a timer.
// Nothing here touches the screen or the keyboard: step() takes two input objects
// {left, right, jump, block, punch, kick, special} and returns an event bitmask the loop
// turns into sounds, shake and announcements.

import { ATTACKS, FIELD, FIREBALL, FIGHTER, ROUNDS_TO_WIN, ROUND_TIME, STEP } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_FIREBALL = 4;
export const EVENT_KO = 8;
export const EVENT_ROUND = 16;
export const EVENT_BELL = 32;
export const EVENT_JUMP = 64;

const PHASE_INTRO = 'intro';
const PHASE_FIGHT = 'fight';
const PHASE_ROUND_END = 'roundEnd';
const PHASE_MATCH_END = 'matchEnd';

function makeFighter(x, facing) {
  return {
    x, y: FIELD.groundY, vx: 0, vy: 0, facing,
    hp: FIGHTER.maxHp, meter: 0, wins: 0,
    state: 'idle', stateT: 0,
    attack: null, blocking: false, grounded: true,
    prev: { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false },
    cpuT: 0, cpuPlan: 'approach',
  };
}

/** The attack hitbox while the move is in its active frames, or null outside them. */
function attackBox(fighter, attack) {
  if (!attack) return null;
  const data = ATTACKS[attack.kind];
  const t = attack.t;
  if (t < data.startup || t >= data.startup + data.active) return null;
  const front = fighter.x + fighter.facing * (FIGHTER.width / 2);
  return {
    x: fighter.facing === 1 ? front : front - data.range,
    y: fighter.y - FIGHTER.height,
    width: data.range,
    height: FIGHTER.height,
  };
}

/** The fighter's body box: shorter while blocking (crouched behind the guard). */
function bodyBox(fighter) {
  const height = fighter.blocking ? FIGHTER.crouchHeight : FIGHTER.height;
  return { x: fighter.x - FIGHTER.width / 2, y: fighter.y - height, width: FIGHTER.width, height };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const state = {
    fighters: [makeFighter(FIELD.width * 0.32, 1), makeFighter(FIELD.width * 0.68, -1)],
    projectiles: [],
    particles: [],
    round: 1,
    wins: [0, 0],
    timer: ROUND_TIME,
    phase: PHASE_INTRO,
    phaseT: 0,
    winner: -1,
    reason: '',
    hitStop: 0,
    shake: 0,
    mode: '2p',
    time: 0,
  };

  function spawnParticles(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 120,
        life: 0.35 + random() * 0.25,
        maxLife: 0.6,
        color,
        size: 3 + random() * 5,
      });
    }
  }

  function startAttack(fighter, kind) {
    if (kind === 'special') {
      if (fighter.meter < ATTACKS.special.cost) return false;
      fighter.meter -= ATTACKS.special.cost;
    }
    fighter.state = 'attack';
    fighter.stateT = 0;
    fighter.attack = { kind, t: 0, hasHit: false, fired: false };
    return true;
  }

  /** Apply one hit to `defender` from `attacker`'s attack (or a fireball). Returns true on a hit. */
  function applyHit(attacker, defender, damage, chip, hitstun, blockstun, knockback, isFireball) {
    const blocked = defender.blocking && defender.grounded && defender.state !== 'hit' && defender.state !== 'attack';
    const midX = defender.x;
    const midY = defender.y - FIGHTER.height / 2;
    if (blocked) {
      defender.hp = Math.max(0, defender.hp - chip);
      defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterOnBlock);
      defender.state = 'hit';
      defender.stateT = blockstun * STEP;
      defender.vx = attacker.facing * knockback * 0.35;
      defender.blockedHit = true;
      spawnParticles(midX, midY, 5, '#cfe8ff', 260);
      return EVENT_BLOCK;
    }
    defender.hp = Math.max(0, defender.hp - damage);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + FIGHTER.meterOnHit);
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterOnHurt);
    defender.state = 'hit';
    defender.stateT = hitstun * STEP;
    defender.vx = attacker.facing * knockback;
    defender.vy = isFireball ? -160 : 0;
    if (isFireball) defender.grounded = false;
    defender.attack = null;
    defender.blockedHit = false;
    spawnParticles(midX, midY, 10, '#ffe08a', 420);
    state.hitStop = FIGHTER.hitStop;
    state.shake = Math.max(state.shake, 7);
    return EVENT_HIT;
  }

  function updateFighter(fighter, foe, input, dt) {
    const prev = fighter.prev;
    fighter.prev = { ...input };
    if (fighter.state === 'ko') return;
    if (fighter.state === 'hit') {
      fighter.stateT -= dt;
      fighter.x += fighter.vx * dt;
      fighter.vx *= 0.86;
      if (fighter.stateT <= 0) {
        fighter.state = 'idle';
        fighter.stateT = 0;
        fighter.vx = 0;
      }
      return;
    }
    if (fighter.state === 'attack') {
      const attack = fighter.attack;
      attack.t += 1;
      const data = ATTACKS[attack.kind];
      // Fireball leaves the hands once, at the start of the active frames.
      if (attack.kind === 'special' && !attack.fired && attack.t >= data.startup) {
        attack.fired = true;
        state.projectiles.push({
          x: fighter.x + fighter.facing * (FIGHTER.width / 2 + FIREBALL.radius),
          y: fighter.y - FIGHTER.height * 0.62,
          vx: fighter.facing * FIREBALL.speed,
          owner: fighter,
          hit: false,
        });
        state.events |= EVENT_FIREBALL;
      }
      if (attack.t >= data.startup + data.active + data.recovery) {
        fighter.state = 'idle';
        fighter.stateT = 0;
        fighter.attack = null;
      }
      return;
    }

    // Face the opponent whenever free to act.
    fighter.facing = foe.x >= fighter.x ? 1 : -1;

    // Fresh presses only: holding punch does not repeat the move.
    const pressed = {
      jump: input.jump && !prev.jump,
      punch: input.punch && !prev.punch,
      kick: input.kick && !prev.kick,
      special: input.special && !prev.special,
    };

    fighter.blocking = input.block && fighter.grounded;
    if (pressed.jump && fighter.grounded && !fighter.blocking) {
      fighter.vy = -FIGHTER.jumpSpeed;
      fighter.grounded = false;
      fighter.state = 'jump';
      state.events |= EVENT_JUMP;
    } else if (!fighter.grounded && (pressed.punch || pressed.kick)) {
      // Air attacks use the same buttons; they keep the fighter's momentum.
      startAttack(fighter, pressed.punch ? 'punch' : 'kick');
    } else if (pressed.punch && fighter.grounded) {
      startAttack(fighter, 'punch');
    } else if (pressed.kick && fighter.grounded) {
      startAttack(fighter, 'kick');
    } else if (pressed.special && fighter.grounded) {
      startAttack(fighter, 'special');
    }

    if (fighter.state === 'attack') return;

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0 && !fighter.blocking) {
      fighter.x += dir * FIGHTER.walkSpeed * dt;
      fighter.state = fighter.grounded ? 'walk' : 'jump';
    } else if (fighter.grounded) {
      fighter.state = fighter.blocking ? 'block' : 'idle';
    }
    fighter.stateT += dt;
  }

  function updatePhysics(fighter, dt) {
    if (!fighter.grounded) {
      fighter.vy += FIGHTER.gravity * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.grounded = true;
        if (fighter.state === 'jump') fighter.state = 'idle';
      }
    }
    fighter.x = Math.max(FIGHTER.width / 2, Math.min(FIELD.width - FIGHTER.width / 2, fighter.x));
  }

  function separate(f1, f2) {
    // Fighters cannot pass through each other on the ground.
    if (!f1.grounded || !f2.grounded) return;
    const overlap = FIGHTER.width - Math.abs(f1.x - f2.x);
    if (overlap > 0) {
      const push = overlap / 2;
      if (f1.x < f2.x) {
        f1.x -= push;
        f2.x += push;
      } else {
        f1.x += push;
        f2.x -= push;
      }
    }
  }

  function checkMelee(fighter, foe) {
    if (!fighter.attack || fighter.attack.hasHit) return 0;
    const box = attackBox(fighter, fighter.attack);
    if (!box) return 0;
    if (!boxesOverlap(box, bodyBox(foe))) return 0;
    const data = ATTACKS[fighter.attack.kind];
    fighter.attack.hasHit = true;
    return applyHit(fighter, foe, data.damage, data.chip, data.hitstun, data.blockstun, data.knockback, false);
  }

  function updateProjectiles(dt) {
    let events = 0;
    for (const p of state.projectiles) {
      p.x += p.vx * dt;
      const foe = p.owner === state.fighters[0] ? state.fighters[1] : state.fighters[0];
      if (!p.hit && foe.state !== 'ko' && boxesOverlap(
        { x: p.x - FIREBALL.radius, y: p.y - FIREBALL.radius, width: FIREBALL.radius * 2, height: FIREBALL.radius * 2 },
        bodyBox(foe),
      )) {
        p.hit = true;
        events |= applyHit(p.owner, foe, FIREBALL.damage, FIREBALL.chip, FIREBALL.hitstun, FIREBALL.blockstun, FIREBALL.knockback, true);
      }
    }
    state.projectiles = state.projectiles.filter((p) => !p.hit && p.x > -40 && p.x < FIELD.width + 40);
    return events;
  }

  function updateParticles(dt) {
    for (const p of state.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 900 * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
  }

  function endRound(winner, reason) {
    state.phase = PHASE_ROUND_END;
    state.phaseT = 0;
    state.winner = winner;
    state.reason = reason;
    if (winner >= 0) {
      state.wins[winner] += 1;
      state.fighters[winner].state = 'win';
      state.fighters[1 - winner].state = 'ko';
    } else {
      state.fighters[0].state = 'idle';
      state.fighters[1].state = 'idle';
    }
    spawnParticles(FIELD.width / 2, FIELD.groundY - 220, 26, '#ffe08a', 520);
    return EVENT_KO;
  }

  function nextRound() {
    state.round += 1;
    state.timer = ROUND_TIME;
    state.projectiles = [];
    state.particles = [];
    state.winner = -1;
    state.reason = '';
    for (let i = 0; i < 2; i += 1) {
      const f = state.fighters[i];
      f.x = i === 0 ? FIELD.width * 0.32 : FIELD.width * 0.68;
      f.y = FIELD.groundY;
      f.vx = 0;
      f.vy = 0;
      f.facing = i === 0 ? 1 : -1;
      f.hp = FIGHTER.maxHp;
      f.meter = 0;
      f.state = 'idle';
      f.stateT = 0;
      f.attack = null;
      f.blocking = false;
      f.grounded = true;
    }
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
  }

  function reset(mode) {
    state.mode = mode;
    state.round = 0; // nextRound() below counts up to round 1
    state.wins = [0, 0];
    state.projectiles = [];
    state.particles = [];
    state.hitStop = 0;
    state.shake = 0;
    nextRound();
  }

  function step(dt, input1, input2) {
    state.events = 0;
    state.time += dt;
    state.phaseT += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    updateParticles(dt);

    if (state.phase === PHASE_INTRO) {
      if (state.phaseT >= 1.4) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
        state.events |= EVENT_BELL;
      }
      return state.events;
    }

    if (state.phase === PHASE_ROUND_END) {
      if (state.phaseT >= 2.4) {
        if (state.wins[0] >= ROUNDS_TO_WIN || state.wins[1] >= ROUNDS_TO_WIN) {
          state.phase = PHASE_MATCH_END;
          state.phaseT = 0;
        } else {
          nextRound();
        }
      }
      return state.events;
    }

    if (state.phase === PHASE_MATCH_END) return state.events;

    // PHASE_FIGHT
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      return state.events;
    }
    state.timer -= dt;
    const [f1, f2] = state.fighters;
    updateFighter(f1, f2, input1, dt);
    updateFighter(f2, f1, input2, dt);
    updatePhysics(f1, dt);
    updatePhysics(f2, dt);
    separate(f1, f2);
    state.events |= checkMelee(f1, f2);
    state.events |= checkMelee(f2, f1);
    state.events |= updateProjectiles(dt);

    if (f1.hp <= 0 || f2.hp <= 0) {
      const winner = f1.hp <= 0 && f2.hp <= 0 ? -1 : f1.hp <= 0 ? 1 : 0;
      state.events |= endRound(winner, 'KO');
    } else if (state.timer <= 0) {
      state.timer = 0;
      const winner = f1.hp === f2.hp ? -1 : f1.hp > f2.hp ? 0 : 1;
      state.events |= endRound(winner, 'TIME UP');
    }
    return state.events;
  }

  return { state, step, reset, nextRound };
}
