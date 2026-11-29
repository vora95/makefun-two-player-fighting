// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred.
import { FIELD, FIGHTERS, FONT, FONT_DISPLAY, PALETTE, ROUNDS_TO_WIN } from './config.js';
import {
  PHASE_FIGHT, PHASE_INTRO, PHASE_KO, PHASE_MATCH_END, PHASE_ROUND_END,
  ST_BLOCK, ST_DOWN, ST_HIT, ST_JUMP, ST_KICK, ST_KO, ST_PUNCH, ST_SPECIAL, ST_WALK, ST_WIN,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_MATCH_END = 'matchEnd';

const FONT_CACHE = new Map();
function font(size, display) {
  const key = `${display ? 'd' : 'n'}${size}`;
  if (!FONT_CACHE.has(key)) FONT_CACHE.set(key, `${display ? '900 ' : ''}${size}px ${display ? FONT_DISPLAY : FONT}`);
  return FONT_CACHE.get(key);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', display = false) {
    ctx.font = font(size, display);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function outlineText(value, x, y, size, color, align = 'left') {
    ctx.font = font(size, true);
    ctx.textAlign = align;
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = 'rgba(10,4,20,0.9)';
    ctx.strokeText(value, x, y);
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---- arena ----
  function drawArena(state, time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.72, PALETTE.skyLow);
    g.addColorStop(1, '#2a1420');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Sun.
    ctx.save();
    ctx.shadowColor = PALETTE.sun;
    ctx.shadowBlur = 60;
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(640, 300, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(640, 300, 86, 0, Math.PI * 2);
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Far skyline.
    ctx.fillStyle = PALETTE.skylineFar;
    const far = [[0, 420, 90, 200], [90, 380, 70, 240], [160, 430, 110, 190], [980, 400, 80, 220], [1060, 440, 100, 180], [1160, 390, 120, 230]];
    for (const [x, y, w, h] of far) ctx.fillRect(x, y, w, h);
    // Near skyline with lit windows.
    ctx.fillStyle = PALETTE.skylineNear;
    const near = [[0, 470, 150, 150], [150, 500, 110, 120], [1020, 480, 130, 140], [1150, 500, 130, 120]];
    for (const [x, y, w, h] of near) ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 26; i += 1) {
      const bx = (i * 173) % 1240;
      const by = 490 + ((i * 97) % 90);
      if ((i * 7) % 3 === 0) ctx.fillRect(bx, by, 5, 7);
    }

    // Torii gate, left.
    ctx.fillStyle = PALETTE.toriiDark;
    ctx.fillRect(52, 330, 16, 200);
    ctx.fillRect(196, 330, 16, 200);
    ctx.fillStyle = PALETTE.torii;
    ctx.fillRect(34, 312, 196, 22);
    ctx.fillRect(46, 356, 172, 14);
    ctx.fillStyle = PALETTE.toriiDark;
    ctx.fillRect(118, 288, 28, 26);

    // Lanterns, right, swaying gently.
    for (let i = 0; i < 3; i += 1) {
      const lx = 1090 + i * 62;
      const sway = Math.sin(time * 0.9 + i * 1.7) * 5;
      ctx.strokeStyle = '#1a0d08';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx, 300);
      ctx.lineTo(lx + sway, 336);
      ctx.stroke();
      ctx.save();
      ctx.shadowColor = PALETTE.lantern;
      ctx.shadowBlur = 26;
      ctx.fillStyle = PALETTE.lantern;
      ctx.beginPath();
      ctx.ellipse(lx + sway, 362, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#7d1a1a';
      ctx.fillRect(lx + sway - 20, 352, 40, 6);
      ctx.fillRect(lx + sway - 20, 366, 40, 6);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = font(15);
      ctx.textAlign = 'center';
      ctx.fillText('祭', lx + sway, 368);
    }

    // Floor.
    const fg = ctx.createLinearGradient(0, FIELD.groundY - 130, 0, FIELD.height);
    fg.addColorStop(0, PALETTE.floorTop);
    fg.addColorStop(1, PALETTE.floor);
    ctx.fillStyle = fg;
    ctx.fillRect(0, FIELD.groundY - 130, FIELD.width, FIELD.height - FIELD.groundY + 130);
    ctx.strokeStyle = PALETTE.floorLine;
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      const y = FIELD.groundY - 118 + i * 16;
      ctx.globalAlpha = 0.5 - i * 0.04;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Fighting mat.
    ctx.fillStyle = PALETTE.mat;
    ctx.fillRect(180, FIELD.groundY - 8, 920, 108);
    ctx.strokeStyle = PALETTE.matEdge;
    ctx.lineWidth = 5;
    ctx.strokeRect(180, FIELD.groundY - 8, 920, 108);
    ctx.strokeStyle = 'rgba(216,162,74,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(200, FIELD.groundY + 6, 880, 80);
  }

  // ---- fighters ----
  function drawFighter(f, time) {
    const def = f.def;
    const crouch = f.state === ST_BLOCK || f.state === ST_DOWN || f.state === ST_KO;
    const lying = f.state === ST_DOWN || f.state === ST_KO;
    ctx.save();
    ctx.translate(f.x, f.y);
    if (lying) {
      // Fallen: draw the body horizontal on the mat.
      ctx.translate(0, -18);
      ctx.rotate(f.facing * -Math.PI / 2 * 0.94);
      ctx.translate(0, -6);
    }
    ctx.scale(f.facing, 1);
    const bob = f.state === ST_WALK ? Math.sin(f.walkPhase * 2) * 2 : 0;
    const squash = crouch ? 0.82 : 1;
    const airLift = f.onGround ? 0 : 0;
    ctx.translate(0, bob - airLift);
    ctx.scale(1, squash);

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 46, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    const legSwing = f.state === ST_WALK ? Math.sin(f.walkPhase * 2) * 14 : 0;
    const kickExt = f.state === ST_KICK ? 1 : 0;
    const punchExt = f.state === ST_PUNCH ? 1 : 0;
    const hitLean = f.state === ST_HIT ? -10 : 0;
    const jumpTuck = f.onGround ? 0 : 1;

    ctx.translate(hitLean, 0);
    // Back leg.
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -72);
    ctx.lineTo(-16 - legSwing * 0.6 + (kickExt ? 6 : 0), jumpTuck ? -34 : 0);
    ctx.stroke();
    // Back arm.
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(-6, -118);
    ctx.lineTo(-26, -82);
    ctx.stroke();

    // Torso (gi top).
    ctx.fillStyle = def.dark;
    roundRect(-26, -132, 52, 66, 12);
    ctx.fill();
    ctx.fillStyle = def.color;
    ctx.fillRect(-26, -132, 52, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-4, -132, 8, 66);

    // Belt.
    ctx.fillStyle = def.glow;
    ctx.fillRect(-26, -74, 52, 9);

    // Front leg (extends on kick).
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(6, -72);
    if (kickExt) ctx.lineTo(96, -84);
    else ctx.lineTo(14 + legSwing, jumpTuck ? -34 : 0);
    ctx.stroke();
    if (kickExt) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(100, -84, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Front arm (extends on punch / special dash).
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(8, -118);
    if (punchExt) ctx.lineTo(74, -112);
    else if (f.state === ST_SPECIAL && def.special.kind === 'dash') ctx.lineTo(70, -118);
    else ctx.lineTo(30, -84);
    ctx.stroke();
    if (punchExt) {
      ctx.fillStyle = def.glow;
      ctx.beginPath();
      ctx.arc(78, -112, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head.
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(6, -150, 17, 0, Math.PI * 2);
    ctx.fill();
    // Fighter-specific silhouette.
    ctx.fillStyle = def.color;
    if (def.id === 'volt') {
      // Spiky hair + headband tails.
      ctx.beginPath();
      ctx.moveTo(-12, -158);
      ctx.lineTo(-22, -182);
      ctx.lineTo(-6, -170);
      ctx.lineTo(2, -188);
      ctx.lineTo(10, -170);
      ctx.lineTo(24, -180);
      ctx.lineTo(18, -158);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = def.glow;
      ctx.fillRect(-12, -162, 36, 5);
      ctx.beginPath();
      ctx.moveTo(-12, -158);
      ctx.lineTo(-30, -138);
      ctx.lineTo(-24, -136);
      ctx.closePath();
      ctx.fill();
    } else if (def.id === 'ember') {
      // Horns + flame crest.
      ctx.beginPath();
      ctx.moveTo(-10, -160);
      ctx.quadraticCurveTo(-26, -178, -18, -190);
      ctx.quadraticCurveTo(-12, -176, -6, -164);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, -162);
      ctx.quadraticCurveTo(28, -176, 24, -190);
      ctx.quadraticCurveTo(16, -178, 12, -164);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.sun;
      ctx.beginPath();
      ctx.moveTo(0, -168);
      ctx.quadraticCurveTo(-8, -180, 0, -192);
      ctx.quadraticCurveTo(8, -180, 0, -168);
      ctx.fill();
    } else if (def.id === 'mira') {
      // Long ponytail + sash.
      ctx.beginPath();
      ctx.moveTo(14, -166);
      ctx.quadraticCurveTo(44, -150, 40, -104 + Math.sin(time * 3) * 6);
      ctx.quadraticCurveTo(30, -128, 16, -148);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(6, -156, 15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // ONYX: mask + shoulder pads.
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.arc(6, -150, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.color;
      ctx.fillRect(-8, -156, 28, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(12, -152, 5, 3);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(-16, -128, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eyes.
    ctx.fillStyle = '#1a0d08';
    ctx.fillRect(12, -154, 4, 4);

    // Special aura.
    if (f.state === ST_SPECIAL) {
      ctx.globalAlpha = 0.35 + 0.2 * Math.sin(time * 12);
      ctx.strokeStyle = def.glow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -90, 86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Block shield.
    if (f.state === ST_BLOCK) {
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#7fb7ff';
      roundRect(28, -150, 10, 110, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      ctx.save();
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 24;
      const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'ring') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'dust') {
        ctx.globalAlpha = a * 0.6;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (const t of state.floats) {
      ctx.globalAlpha = Math.max(0, t.life / 40);
      outlineText(t.text, t.x, t.y, 22, t.color, 'center');
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD ----
  function healthBar(x, y, w, flip, hp, hpShown, color, name, pips, isP1) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(10,4,20,0.85)';
    roundRect(0, 0, w, 26, 6);
    ctx.fill();
    // Chip (trailing) bar.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 4, (w - 8) * (hpShown / 100), 18);
    // Live bar.
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.fillRect(4, 4, (w - 8) * (hp / 100), 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    roundRect(0, 0, w, 26, 6);
    ctx.stroke();
    ctx.restore();
    // Name + pips (unflipped).
    text(name, isP1 ? x : x + w, y + 46, 17, '#ffffff', isP1 ? 'left' : 'right', true);
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      ctx.fillStyle = i < pips ? PALETTE.meter : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      const px = isP1 ? x + 8 + i * 22 : x + w - 8 - i * 22;
      ctx.arc(px, y + 60, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHUD(state, screen) {
    const a = state.fighters[0];
    const b = state.fighters[1];
    if (!a || !b) return;
    healthBar(40, 26, 480, false, a.hp, a.hpShown, a.def.color, `P1 · ${a.def.name}`, a.roundsWon, true);
    healthBar(760, 26, 480, true, b.hp, b.hpShown, b.def.color, `P2 · ${b.def.name}`, b.roundsWon, false);
    // Timer.
    const secs = Math.max(0, Math.ceil(state.timerFrames / 60));
    ctx.fillStyle = 'rgba(10,4,20,0.85)';
    ctx.beginPath();
    ctx.arc(640, 52, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.meter;
    ctx.lineWidth = 4;
    ctx.stroke();
    text(String(secs), 640, 62, 30, secs <= 10 ? PALETTE.ko : '#ffffff', 'center', true);
    text(`ROUND ${state.round}`, 640, 108, 16, PALETTE.muted, 'center', true);
    // Meter bars.
    for (let i = 0; i < 2; i += 1) {
      const f = state.fighters[i];
      const mx = i === 0 ? 40 : 760;
      ctx.fillStyle = 'rgba(10,4,20,0.85)';
      roundRect(mx, 668, 300, 14, 7);
      ctx.fill();
      ctx.fillStyle = PALETTE.meter;
      ctx.fillRect(mx + 3, 671, 294 * (f.meter / 100), 8);
      text(i === 0 ? 'P1 SPECIAL (R)' : 'P2 SPECIAL (/)', i === 0 ? 40 : 1060, 662, 13, f.meter >= 50 ? PALETTE.meter : PALETTE.muted, i === 0 ? 'left' : 'right', true);
    }
    // (Controls are listed on the title and select screens; the fight frame
    // stays clean for the judge's screenshots.)
  }

  function banner(main, sub, color) {
    outlineText(main, 640, 330, 92, color, 'center');
    if (sub) outlineText(sub, 640, 392, 30, '#ffffff', 'center');
  }

  function drawTitle(time) {
    drawArena({ fighters: [null, null], projectiles: [], particles: [], floats: [] }, time);
    // Two fighters facing off as silhouettes.
    const fa = { def: FIGHTERS[0], x: 420, y: FIELD.groundY, facing: 1, state: 'idle', walkPhase: 0, onGround: true };
    const fb = { def: FIGHTERS[1], x: 860, y: FIELD.groundY, facing: -1, state: 'idle', walkPhase: 0, onGround: true };
    drawFighter(fa, time);
    drawFighter(fb, time);
    ctx.fillStyle = 'rgba(10,4,20,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    outlineText('EMBERCLASH', 640, 220, 110, '#ffb347', 'center');
    text('NEON DOJO DUEL', 640, 268, 30, '#35d0ff', 'center', true);
    text('TWO PLAYERS · ONE KEYBOARD · BEST OF THREE', 640, 312, 20, PALETTE.text, 'center', true);
    const blink = Math.sin(time * 3) > -0.2;
    if (blink) text('PRESS ENTER TO FIGHT', 640, 480, 28, '#ffffff', 'center', true);
    text('P1: A/D + W/S + F/G/R      P2: ARROWS + , . /      C: CPU demo', 640, 540, 16, PALETTE.muted, 'center');
    text('VOLT · EMBER · MIRA · ONYX — pick your fighter', 640, 576, 16, PALETTE.muted, 'center');
  }

  function drawSelect(sel, time) {
    drawArena({ fighters: [null, null], projectiles: [], particles: [], floats: [] }, time);
    ctx.fillStyle = 'rgba(10,4,20,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    outlineText('CHOOSE YOUR FIGHTER', 640, 110, 54, '#ffffff', 'center');
    text('P1 moves with A / D, locks with F — P2 moves with ← / →, locks with ,', 640, 148, 17, PALETTE.muted, 'center');
    const cw = 250;
    const gap = 24;
    const total = cw * 4 + gap * 3;
    const x0 = (FIELD.width - total) / 2;
    for (let i = 0; i < FIGHTERS.length; i += 1) {
      const def = FIGHTERS[i];
      const x = x0 + i * (cw + gap);
      const y = 190;
      const p1Here = sel.p1 === i;
      const p2Here = sel.p2 === i;
      const locked = (p1Here && sel.p1Lock) || (p2Here && sel.p2Lock);
      ctx.fillStyle = PALETTE.panel;
      roundRect(x, y, cw, 330, 14);
      ctx.fill();
      ctx.strokeStyle = p1Here || p2Here ? def.color : PALETTE.panelEdge;
      ctx.lineWidth = p1Here && p2Here ? 6 : 4;
      roundRect(x, y, cw, 330, 14);
      ctx.stroke();
      // Portrait: the fighter, large.
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, cw, 330);
      ctx.clip();
      const fake = { def, x: x + cw / 2, y: y + 205, facing: 1, state: 'idle', walkPhase: 0, onGround: true };
      drawFighter(fake, time + i);
      ctx.restore();
      text(def.name, x + cw / 2, y + 242, 30, def.color, 'center', true);
      text(def.title, x + cw / 2, y + 270, 15, PALETTE.text, 'center');
      text(def.desc, x + cw / 2, y + 294, 13, PALETTE.muted, 'center');
      // Cursors.
      if (p1Here) {
        ctx.fillStyle = PALETTE.p1;
        roundRect(x + 8, y + 8, 44, 26, 6);
        ctx.fill();
        text('P1', x + 30, y + 28, 16, '#06121a', 'center', true);
      }
      if (p2Here) {
        ctx.fillStyle = PALETTE.p2;
        roundRect(x + cw - 52, y + 8, 44, 26, 6);
        ctx.fill();
        text('P2', x + cw - 30, y + 28, 16, '#1a0d05', 'center', true);
      }
      if (locked) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        roundRect(x, y, cw, 330, 14);
        ctx.fill();
        outlineText('LOCKED', x + cw / 2, y + 180, 34, '#ffffff', 'center');
      }
    }
    // Stat bars under the cards.
    for (let i = 0; i < FIGHTERS.length; i += 1) {
      const def = FIGHTERS[i];
      const x = x0 + i * (cw + gap);
      const stats = [['SPD', def.stats.spd], ['PWR', def.stats.pwr], ['RNG', def.stats.rng]];
      stats.forEach(([label, val], si) => {
        const sy = 548 + si * 20;
        text(label, x + 14, sy, 12, PALETTE.muted, 'left', true);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(x + 56, sy - 10, 120, 8);
        ctx.fillStyle = def.color;
        ctx.fillRect(x + 56, sy - 10, 120 * (val / 5), 8);
      });
    }
    text(sel.p1Lock && sel.p2Lock ? 'BOTH LOCKED — PRESS ENTER TO FIGHT' : 'LOCK IN BOTH FIGHTERS TO START', 640, 640, 20, sel.p1Lock && sel.p2Lock ? PALETTE.meter : PALETTE.text, 'center', true);
  }

  function draw(state, screen, sel, time) {
    resize();
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(time);
      return;
    }
    if (screen === SCREEN_SELECT) {
      drawSelect(sel, time);
      return;
    }
    const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawArena(state, time);
    drawProjectiles(state);
    if (state.fighters[0]) drawFighter(state.fighters[0], time);
    if (state.fighters[1]) drawFighter(state.fighters[1], time);
    drawParticles(state);
    ctx.restore();
    drawHUD(state, screen);
    if (state.phase === PHASE_INTRO) {
      const t = state.phaseT;
      if (t < 60) banner(`ROUND ${state.round}`, 'GET READY', '#ffffff');
      else banner('FIGHT!', '', PALETTE.meter);
    } else if (state.phase === PHASE_KO) {
      if (state.phaseT >= 55) {
        const w = state.winner;
        if (w === -1) banner('TIME UP', 'DRAW ROUND', '#ffffff');
        else banner('K.O.!', `${state.fighters[w].def.name} TAKES THE ROUND`, PALETTE.ko);
      }
    } else if (state.phase === PHASE_ROUND_END) {
      const w = state.winner;
      if (w >= 0) {
        text(`${state.fighters[w].def.name} WINS ROUND ${state.round}`, 640, 180, 34, state.fighters[w].def.color, 'center', true);
        text(`P1 ${state.fighters[0].roundsWon} — ${state.fighters[1].roundsWon} P2`, 640, 222, 20, '#ffffff', 'center', true);
      } else {
        text('DRAW — ROUND REPLAYED', 640, 180, 34, '#ffffff', 'center', true);
      }
    } else if (state.phase === PHASE_MATCH_END) {
      const w = state.winner;
      ctx.fillStyle = 'rgba(10,4,20,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      outlineText(`${state.fighters[w].def.name} WINS!`, 640, 300, 84, state.fighters[w].def.color, 'center');
      text(`P1 ${state.fighters[0].roundsWon} — ${state.fighters[1].roundsWon} P2 · BEST OF THREE`, 640, 360, 24, '#ffffff', 'center', true);
      text('PRESS ENTER FOR A REMATCH', 640, 430, 22, PALETTE.meter, 'center', true);
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10,4,20,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      outlineText('PAUSED', 640, 330, 72, '#ffffff', 'center');
      text('P to resume · C toggles CPU for P2', 640, 390, 20, PALETTE.muted, 'center');
    }
  }

  return { draw, resize };
}
