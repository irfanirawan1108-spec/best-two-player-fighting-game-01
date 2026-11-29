// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to the window, so the fight looks the same on any screen. Fighters are drawn from
// simple shapes (no image assets): a stylised body with a headband, guard arms that extend on a
// punch, a leg that extends on a kick, a crouch on block, and a fall on KO.

import { FIELD, FIGHTER, FIREBALL, FONT, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Deterministic skyline silhouettes: the same buildings every game, lit windows and all.
const FAR_BUILDINGS = [
  [0, 420, 90, 220], [80, 380, 70, 260], [150, 440, 110, 200], [250, 360, 80, 280],
  [330, 430, 100, 210], [430, 390, 70, 250], [500, 450, 120, 190], [620, 370, 80, 270],
  [700, 430, 100, 210], [800, 380, 70, 260], [870, 440, 110, 200], [980, 360, 80, 280],
  [1060, 430, 100, 210], [1160, 390, 120, 250],
];
const NEAR_BUILDINGS = [
  [0, 500, 150, 140], [140, 470, 120, 170], [260, 510, 170, 130], [430, 480, 130, 160],
  [560, 510, 160, 130], [720, 475, 130, 165], [850, 505, 170, 135], [1020, 480, 130, 160],
  [1150, 505, 130, 135],
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);

  // Low moon with a soft halo.
  ctx.fillStyle = PALETTE.moon;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(1050, 130, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(1050, 130, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skyTop;
  ctx.beginPath();
  ctx.arc(1032, 118, 46, 0, Math.PI * 2);
  ctx.fill();

  // City silhouettes, far then near, with a few lit windows.
  ctx.fillStyle = PALETTE.cityFar;
  for (const [x, y, w, h] of FAR_BUILDINGS) ctx.fillRect(x, y, w, FIELD.groundY - y);
  ctx.fillStyle = 'rgba(245, 217, 139, 0.5)';
  for (let i = 0; i < FAR_BUILDINGS.length; i += 1) {
    const [x, y, w] = FAR_BUILDINGS[i];
    ctx.fillRect(x + 12 + ((i * 37) % 40), y + 24 + ((i * 53) % 60), 6, 8);
    ctx.fillRect(x + 30 + ((i * 29) % 50), y + 60 + ((i * 41) % 70), 6, 8);
  }
  ctx.fillStyle = PALETTE.cityNear;
  for (const [x, y, w, h] of NEAR_BUILDINGS) ctx.fillRect(x, y, w, FIELD.groundY - y);
  ctx.fillStyle = 'rgba(245, 217, 139, 0.65)';
  for (let i = 0; i < NEAR_BUILDINGS.length; i += 1) {
    const [x, y, w] = NEAR_BUILDINGS[i];
    ctx.fillRect(x + 18 + ((i * 43) % 60), y + 20 + ((i * 31) % 50), 7, 9);
  }

  // Stage floor with a centre line and a soft reflection of the sky.
  const floor = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
  floor.addColorStop(0, PALETTE.groundLine);
  floor.addColorStop(1, PALETTE.ground);
  ctx.fillStyle = floor;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = 'rgba(245, 239, 224, 0.14)';
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 3);
  ctx.fillStyle = 'rgba(245, 239, 224, 0.08)';
  ctx.fillRect(FIELD.width / 2 - 2, FIELD.groundY, 4, FIELD.height - FIELD.groundY);

  // Braziers at both ends, flames swaying with the fight's own clock.
  for (const bx of [90, FIELD.width - 90]) {
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(bx - 16, FIELD.groundY - 26, 32, 26);
    const flick = Math.sin(time * 9 + bx) * 4;
    ctx.fillStyle = PALETTE.torch;
    ctx.beginPath();
    ctx.moveTo(bx - 12, FIELD.groundY - 26);
    ctx.quadraticCurveTo(bx + flick, FIELD.groundY - 62, bx + 12, FIELD.groundY - 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(bx - 6, FIELD.groundY - 26);
    ctx.quadraticCurveTo(bx - flick, FIELD.groundY - 46, bx + 6, FIELD.groundY - 26);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFighter(ctx, fighter, def, time) {
  const { x, y, facing, state, stateT, attack } = fighter;
  const color = def.color;
  const dark = def.dark;
  const glow = def.glow;
  const h = fighter.blocking ? FIGHTER.crouchHeight : FIGHTER.height;
  const w = FIGHTER.width;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);

  // Ground shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state === 'ko') {
    // Lying flat, head to the left of the body.
    ctx.fillStyle = dark;
    roundRect(ctx, -70, -22, 110, 22, 10);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-78, -14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.fillRect(-92, -18, 22, 5);
    ctx.restore();
    return;
  }

  const walkSwing = state === 'walk' ? Math.sin(stateT * 14) * 10 : 0;
  const hitLean = state === 'hit' ? -0.22 : 0;
  const crouch = fighter.blocking ? 1 : 0;
  ctx.rotate(hitLean);

  // Legs: guard stance, swinging while walking, folded while blocking.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -58 + crouch * 22);
  ctx.lineTo(-16 + walkSwing, 0);
  ctx.moveTo(8, -58 + crouch * 22);
  ctx.lineTo(20 - walkSwing, 0);
  ctx.stroke();

  // Torso.
  ctx.fillStyle = color;
  roundRect(ctx, -20, -118 + crouch * 26, 42, 64 - crouch * 22, 12);
  ctx.fill();
  // Belt.
  ctx.fillStyle = glow;
  ctx.fillRect(-20, -62 + crouch * 26, 42, 8);
  // Chest emblem.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(2, -96 + crouch * 26, 7, 0, Math.PI * 2);
  ctx.fill();

  // Head with headband and trailing ribbons.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(4, -138 + crouch * 26, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(-11, -150 + crouch * 26, 30, 7);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-11, -146 + crouch * 26);
  ctx.quadraticCurveTo(-26 - walkSwing * 0.4, -140 + crouch * 26 + Math.sin(time * 6) * 3, -34, -128 + crouch * 26);
  ctx.stroke();

  // Arms: guard by default, extended on a punch, raised on a win, crossed on block.
  ctx.strokeStyle = '#f2c9a0';
  ctx.lineWidth = 9;
  const punching = attack && attack.kind === 'punch' && attack.t >= 5 && attack.t < 9;
  const kicking = attack && attack.kind === 'kick' && attack.t >= 10 && attack.t < 15;
  const casting = attack && attack.kind === 'special' && attack.t >= 14 && attack.t < 17;
  if (state === 'win') {
    ctx.beginPath();
    ctx.moveTo(10, -104);
    ctx.lineTo(26, -150);
    ctx.moveTo(-8, -104);
    ctx.lineTo(-24, -122);
    ctx.stroke();
  } else if (punching) {
    ctx.beginPath();
    ctx.moveTo(10, -104);
    ctx.lineTo(58, -104);
    ctx.moveTo(-8, -104);
    ctx.lineTo(-20, -92);
    ctx.stroke();
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(62, -104, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (casting) {
    ctx.beginPath();
    ctx.moveTo(10, -104);
    ctx.lineTo(44, -108);
    ctx.moveTo(-8, -104);
    ctx.lineTo(40, -96);
    ctx.stroke();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(50, -102, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (fighter.blocking) {
    ctx.beginPath();
    ctx.moveTo(10, -104);
    ctx.lineTo(30, -84);
    ctx.moveTo(-8, -104);
    ctx.lineTo(28, -104);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(10, -104);
    ctx.lineTo(26, -88);
    ctx.moveTo(-8, -104);
    ctx.lineTo(-22, -90);
    ctx.stroke();
  }

  // Kick: the front leg extends straight out.
  if (kicking) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(8, -58 + crouch * 22);
    ctx.lineTo(72, -72);
    ctx.stroke();
  }
  ctx.restore();

  // Name tag above the fighter.
  ctx.fillStyle = 'rgba(12, 8, 20, 0.6)';
  const labelW = ctx.measureText(def.name).width + 18;
  roundRect(ctx, x - labelW / 2, y - h - 34, labelW, 22, 6);
  ctx.fill();
  ctx.fillStyle = glow;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.name, x, y - h - 23);
}

function drawFireball(ctx, p, time) {
  const flick = Math.sin(time * 20) * 3;
  ctx.fillStyle = 'rgba(255, 154, 60, 0.35)';
  ctx.beginPath();
  ctx.arc(p.x, p.y, FIREBALL.radius * 2 + flick, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.arc(p.x, p.y, FIREBALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.arc(p.x, p.y, FIREBALL.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawBar(ctx, x, y, w, h, frac, color, bg, flip) {
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  ctx.fillStyle = color;
  if (fw > 0) {
    if (flip) roundRect(ctx, x + w - fw, y, fw, h, 5);
    else roundRect(ctx, x, y, fw, h, 5);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(245, 239, 224, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
}

function hpColor(frac) {
  if (frac > 0.5) return PALETTE.hpFull;
  if (frac > 0.25) return PALETTE.hpMid;
  return PALETTE.hpLow;
}

function drawHud(ctx, state, defs) {
  const [f1, f2] = state.fighters;
  const barW = 470;
  const barH = 24;
  const y = 26;

  // Player 1: bar drains toward the centre; name and meter underneath.
  drawBar(ctx, 40, y, barW, barH, f1.hp / FIGHTER.maxHp, hpColor(f1.hp / FIGHTER.maxHp), 'rgba(12, 8, 20, 0.8)', true);
  drawBar(ctx, 40, y + barH + 8, barW * 0.7, 10, f1.meter / FIGHTER.maxMeter, PALETTE.meter, 'rgba(12, 8, 20, 0.8)', false);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 20px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(defs[0].name, 40, y + barH + 40);

  // Player 2, mirrored.
  drawBar(ctx, FIELD.width - 40 - barW, y, barW, barH, f2.hp / FIGHTER.maxHp, hpColor(f2.hp / FIGHTER.maxHp), 'rgba(12, 8, 20, 0.8)', false);
  drawBar(ctx, FIELD.width - 40 - barW * 0.7, y + barH + 8, barW * 0.7, 10, f2.meter / FIGHTER.maxMeter, PALETTE.meter, 'rgba(12, 8, 20, 0.8)', false);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 20px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(defs[1].name, FIELD.width - 40, y + barH + 40);

  // Round pips under each name.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < state.wins[0] ? PALETTE.gold : 'rgba(245, 239, 224, 0.25)';
    ctx.beginPath();
    ctx.arc(52 + i * 22, y + barH + 58, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < state.wins[1] ? PALETTE.gold : 'rgba(245, 239, 224, 0.25)';
    ctx.beginPath();
    ctx.arc(FIELD.width - 52 - i * 22, y + barH + 58, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Timer in a circle between the bars.
  const cx = FIELD.width / 2;
  ctx.fillStyle = 'rgba(12, 8, 20, 0.8)';
  ctx.beginPath();
  ctx.arc(cx, y + barH / 2, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, y + barH / 2, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = state.timer <= 10 ? PALETTE.hpLow : PALETTE.text;
  ctx.font = `800 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(state.timer)), cx, y + barH / 2 + 1);

  // Round label under the timer.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(`ROUND ${state.round}`, cx, y + barH + 46);
}

function centerText(ctx, text, y, size, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(text, FIELD.width / 2, y);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, defs, mode) {
  ctx.fillStyle = 'rgba(13, 10, 20, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  centerText(ctx, 'DUEL ARENA', 150, 96, PALETTE.gold);
  centerText(ctx, 'TWO FIGHTERS · ONE KEYBOARD · BEST OF THREE', 218, 22, PALETTE.text);

  // Fighter cards with their controls.
  const cardW = 430;
  const cardH = 240;
  const cardY = 280;
  for (let i = 0; i < 2; i += 1) {
    const x = i === 0 ? FIELD.width / 2 - cardW - 30 : FIELD.width / 2 + 30;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.strokeStyle = defs[i].color;
    ctx.lineWidth = 3;
    roundRect(ctx, x, cardY, cardW, cardH, 16);
    ctx.stroke();
    ctx.fillStyle = defs[i].color;
    ctx.font = `900 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(defs[i].name, x + cardW / 2, cardY + 58);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 17px ${FONT}`;
    const parts = defs[i].keys.split(' · ');
    parts.forEach((part, j) => {
      ctx.fillText(part, x + cardW / 2, cardY + 96 + j * 24);
    });
  }
  const modeText = mode === 'cpu' ? 'MODE: VS CPU  (1: 2 players · 2: vs CPU)' : 'MODE: 2 PLAYERS  (1: 2 players · 2: vs CPU)';
  centerText(ctx, modeText, 566, 20, PALETTE.muted);
  centerText(ctx, 'Press 1 or 2 to choose, then ENTER to fight', 610, 24, PALETTE.text);
  centerText(ctx, 'P pause · M mute · First to 2 rounds wins the match', 660, 16, PALETTE.muted);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(13, 10, 20, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  centerText(ctx, 'PAUSED', 330, 72, PALETTE.text);
  centerText(ctx, 'Press P or Enter to keep fighting', 410, 22, PALETTE.muted);
}

function drawOver(ctx, state, defs) {
  ctx.fillStyle = 'rgba(13, 10, 20, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  if (state.winner >= 0) {
    centerText(ctx, `${defs[state.winner].name} WINS!`, 300, 84, PALETTE.gold);
    centerText(ctx, `Rounds ${state.wins[0]} – ${state.wins[1]}`, 380, 26, PALETTE.text);
  } else {
    centerText(ctx, 'DRAW', 300, 84, PALETTE.text);
  }
  centerText(ctx, 'Press Enter for a rematch', 440, 24, PALETTE.muted);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(w * ratio);
    canvas.height = Math.floor(h * ratio);
    scale = Math.min(w / FIELD.width, h / FIELD.height);
    offsetX = (w - FIELD.width * scale) / 2;
    offsetY = (h - FIELD.height * scale) / 2;
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * offsetX, ratio * offsetY);
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    draw(state, screen, defs, mode) {
      const time = state.time || 0;
      ctx.save();
      // Screen shake on heavy hits: a small random-looking offset from the fight clock.
      if (state.shake > 0) {
        const mag = state.shake;
        ctx.translate((Math.sin(time * 91) * mag) | 0, (Math.cos(time * 113) * mag) | 0);
      }
      drawBackground(ctx, time);
      for (const p of state.projectiles) drawFireball(ctx, p, time);
      for (let i = 0; i < 2; i += 1) drawFighter(ctx, state.fighters[i], defs[i], time);
      drawParticles(ctx, state.particles);
      ctx.restore();

      if (screen === SCREEN_TITLE) {
        drawTitle(ctx, defs, mode);
        return;
      }
      drawHud(ctx, state, defs);
      if (state.phase === 'intro') {
        const t = state.phaseT;
        if (t < 0.9) centerText(ctx, `ROUND ${state.round}`, 300, 64, PALETTE.text, Math.min(1, t * 4));
        else centerText(ctx, 'FIGHT!', 300, 88, PALETTE.gold, Math.min(1, (t - 0.9) * 6));
      } else if (state.phase === 'roundEnd') {
        if (state.reason === 'KO') centerText(ctx, 'K.O.!', 300, 110, PALETTE.hpLow);
        else if (state.reason === 'TIME UP') centerText(ctx, 'TIME UP', 300, 88, PALETTE.gold);
        if (state.winner >= 0 && state.phaseT > 0.7) {
          centerText(ctx, `${defs[state.winner].name} TAKES ROUND ${state.round}`, 390, 30, PALETTE.text);
        }
      } else if (screen === SCREEN_PAUSED) {
        drawPaused(ctx);
      } else if (screen === SCREEN_OVER) {
        drawOver(ctx, state, defs);
      }
    },
  };
}
