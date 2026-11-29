// EMBERCLASH world: two fighters, one arena. Fixed-step simulation (60/s).
// A fighter is a small state machine: idle / walk / jump / block / punch / kick /
// special / hit / ko / down / win. Attacks have startup, active and recover
// frames; a hit lands once per swing, against the defender's body box, and a
// defender who blocks facing the attacker takes 1 chip damage instead.
import { FIELD, FIGHTERS, GRAVITY, HITSTOP, ROUNDS_TO_WIN, ROUND_TIME, STEP, WALK } from './config.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export const ST_IDLE = 'idle';
export const ST_WALK = 'walk';
export const ST_JUMP = 'jump';
export const ST_BLOCK = 'block';
export const ST_PUNCH = 'punch';
export const ST_KICK = 'kick';
export const ST_SPECIAL = 'special';
export const ST_HIT = 'hit';
export const ST_KO = 'ko';
export const ST_DOWN = 'down';
export const ST_WIN = 'win';

export const EV_HIT = 1;
export const EV_BLOCK = 2;
export const EV_KO = 4;
export const EV_SPECIAL = 8;
export const EV_ROUND = 16;
export const EV_SELECT = 32;

const BODY_W = 62;
const BODY_H = 148;
const CROUCH_H = 104;
const INTRO_FRAMES = 100;
const KO_SLOW_FRAMES = 55;
const KO_BANNER_FRAMES = 95;
const ROUND_END_FRAMES = 130;

function makeFighter(def, x, facing) {
  return {
    def, x, y: FIELD.groundY, vx: 0, vy: 0, facing,
    hp: 100, hpShown: 100, meter: 0,
    state: ST_IDLE, stateT: 0, attackHit: false, attackKind: null,
    roundsWon: 0, onGround: true, walkPhase: 0, specialTick: 0,
  };
}

export function createWorld(random) {
  const state = {
    fighters: [null, null],
    round: 1,
    phase: PHASE_INTRO,
    phaseT: 0,
    timerFrames: ROUND_TIME * 60,
    projectiles: [],
    particles: [],
    floats: [],
    shake: 0,
    hitstop: 0,
    slowmo: 0,
    winner: -1,
    events: 0,
    picks: [0, 1],
  };

  function resetPositions() {
    const a = state.fighters[0];
    const b = state.fighters[1];
    a.x = 420; b.x = 860;
    a.y = FIELD.groundY; b.y = FIELD.groundY;
    a.vx = 0; b.vx = 0; a.vy = 0; b.vy = 0;
    a.facing = 1; b.facing = -1;
    a.hp = 100; b.hp = 100;
    a.hpShown = 100; b.hpShown = 100;
    a.meter = 0; b.meter = 0;
    a.state = ST_IDLE; b.state = ST_IDLE;
    a.stateT = 0; b.stateT = 0;
    a.attackHit = false; b.attackHit = false;
    a.onGround = true; b.onGround = true;
    state.projectiles.length = 0;
    state.timerFrames = ROUND_TIME * 60;
  }

  function startMatch(picks) {
    state.picks = picks;
    state.fighters[0] = makeFighter(FIGHTERS[picks[0]], 420, 1);
    state.fighters[1] = makeFighter(FIGHTERS[picks[1]], 860, -1);
    state.fighters[0].roundsWon = 0;
    state.fighters[1].roundsWon = 0;
    state.round = 1;
    state.winner = -1;
    state.particles.length = 0;
    state.floats.length = 0;
    resetPositions();
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.events |= EV_ROUND;
  }

  function startRound() {
    resetPositions();
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.events |= EV_ROUND;
  }

  function bodyBox(f) {
    const h = f.state === ST_BLOCK || f.state === ST_DOWN ? CROUCH_H : BODY_H;
    return { x: f.x - BODY_W / 2, y: f.y - h, w: BODY_W, h };
  }

  function attackBox(f, move) {
    const reach = move.reach;
    const front = f.x + (f.facing * BODY_W) / 2;
    return {
      x: f.facing === 1 ? front : front - reach,
      y: f.y - 128,
      w: reach,
      h: 84,
    };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
        life: random.range(14, 30), maxLife: 30, color, size: random.range(3, 8), kind: 'spark',
      });
    }
  }

  function ring(x, y, color) {
    state.particles.push({ x, y, vx: 0, vy: 0, life: 18, maxLife: 18, color, size: 10, kind: 'ring' });
  }

  function floatText(x, y, text, color) {
    state.floats.push({ x, y, text, life: 40, color });
  }

  function applyHit(att, def, move, kind) {
    const facingAttacker = (def.x - att.x) * att.facing > 0;
    const blocking = def.state === ST_BLOCK && def.onGround && facingAttacker;
    const box = attackBox(att, move);
    const hx = att.facing === 1 ? box.x + box.w : box.x;
    const hy = box.y + 30;
    if (blocking) {
      def.hp = Math.max(1, def.hp - 1);
      def.state = ST_HIT;
      def.stateT = 7;
      def.vx = att.facing * 140;
      def.meter = Math.min(100, def.meter + 3);
      att.meter = Math.min(100, att.meter + 2);
      burst(hx, hy, '#7fb7ff', 6, 260);
      floatText(hx, hy - 24, 'BLOCK', '#9ecfff');
      state.events |= EV_BLOCK;
      return;
    }
    def.hp = Math.max(0, def.hp - move.dmg);
    def.state = ST_HIT;
    def.stateT = kind === 'punch' ? 12 : kind === 'kick' ? 16 : 22;
    def.vx = att.facing * (kind === 'special' ? 420 : 160 + move.dmg * 12);
    def.vy = kind === 'special' ? -260 : 0;
    if (def.vy !== 0) def.onGround = false;
    att.meter = Math.min(100, att.meter + 6);
    def.meter = Math.min(100, def.meter + 4);
    burst(hx, hy, att.def.color, 14, 420);
    burst(hx, hy, '#ffffff', 6, 300);
    ring(hx, hy, att.def.glow);
    floatText(hx, hy - 24, `-${move.dmg}`, '#ffffff');
    state.shake = Math.max(state.shake, kind === 'special' ? 10 : 5);
    state.hitstop = HITSTOP[kind] ?? 5;
    state.events |= EV_HIT;
    if (def.hp <= 0) {
      def.state = ST_KO;
      def.stateT = 0;
      state.phase = PHASE_KO;
      state.phaseT = 0;
      state.slowmo = KO_SLOW_FRAMES;
      state.winner = att === state.fighters[0] ? 0 : 1;
      state.events |= EV_KO;
      burst(def.x, def.y - 80, '#ffffff', 26, 560);
      ring(def.x, def.y - 80, '#ffffff');
      state.shake = 14;
    }
  }

  function startAttack(f, kind) {
    const move = kind === 'special' ? null : f.def[kind];
    if (kind === 'special') {
      if (f.meter < f.def.special.cost) return;
      f.meter -= f.def.special.cost;
      f.state = ST_SPECIAL;
      f.attackKind = 'special';
      f.attackHit = false;
      f.specialTick = 0;
      const spec = f.def.special;
      f.stateT = spec.kind === 'dash' ? 24 : spec.kind === 'spin' ? 30 : 26;
      state.events |= EV_SPECIAL;
      return;
    }
    f.state = kind === 'punch' ? ST_PUNCH : ST_KICK;
    f.attackKind = kind;
    f.attackHit = false;
    f.stateT = move.startup + move.active + move.recover;
  }

  function updateFighter(f, foe, ctrl) {
    // Facing: always toward the foe while standing.
    if (f.state !== ST_KO && f.state !== ST_DOWN && f.state !== ST_WIN) {
      f.facing = foe.x >= f.x ? 1 : -1;
    }
    const busy = f.state === ST_PUNCH || f.state === ST_KICK || f.state === ST_SPECIAL || f.state === ST_HIT;
    if (f.state === ST_KO || f.state === ST_DOWN || f.state === ST_WIN) {
      f.vx *= 0.86;
    } else if (!busy) {
      if (ctrl.jump && f.onGround) {
        f.vy = f.def.jump;
        f.onGround = false;
        f.state = ST_JUMP;
      } else if (ctrl.block && f.onGround) {
        f.state = ST_BLOCK;
        f.vx = 0;
      } else if (ctrl.move !== 0 && f.onGround) {
        f.state = ST_WALK;
        f.vx = ctrl.move * f.def.speed;
        f.walkPhase += 0.25;
      } else if (f.onGround) {
        f.state = ST_IDLE;
        f.vx = 0;
      }
      if (f.onGround) {
        if (ctrl.punch) startAttack(f, 'punch');
        else if (ctrl.kick) startAttack(f, 'kick');
        else if (ctrl.special) startAttack(f, 'special');
      }
    }

    if (f.state === ST_PUNCH || f.state === ST_KICK) {
      const move = f.def[f.attackKind];
      const elapsed = move.startup + move.active + move.recover - f.stateT;
      if (elapsed >= move.startup && elapsed < move.startup + move.active && !f.attackHit) {
        const box = attackBox(f, move);
        if (foe.state !== ST_KO && foe.state !== ST_DOWN && overlaps(box, bodyBox(foe))) {
          f.attackHit = true;
          applyHit(f, foe, move, f.attackKind);
        }
      }
      f.stateT -= 1;
      if (f.stateT <= 0) { f.state = ST_IDLE; f.attackKind = null; }
    } else if (f.state === ST_SPECIAL) {
      const spec = f.def.special;
      const total = spec.kind === 'dash' ? 24 : spec.kind === 'spin' ? 30 : 26;
      const elapsed = total - f.stateT;
      if (spec.kind === 'dash') {
        if (elapsed >= 3 && elapsed <= 16) {
          f.vx = f.facing * 950;
          const box = { x: f.x - 40, y: f.y - 130, w: 80, h: 110 };
          if (!f.attackHit && foe.state !== ST_KO && foe.state !== ST_DOWN && overlaps(box, bodyBox(foe))) {
            f.attackHit = true;
            applyHit(f, foe, { dmg: spec.dmg, reach: 80 }, 'special');
          }
        } else f.vx = 0;
      } else if (spec.kind === 'fireball') {
        if (elapsed === 8) {
          state.projectiles.push({
            x: f.x + f.facing * 50, y: f.y - 100, vx: f.facing * 540,
            owner: f === state.fighters[0] ? 0 : 1, dmg: spec.dmg, life: 100,
            color: f.def.color, kind: 'fireball',
          });
          burst(f.x + f.facing * 60, f.y - 100, f.def.color, 8, 240);
        }
        f.vx = 0;
      } else if (spec.kind === 'spin') {
        f.vx = f.facing * 260;
        const box = { x: f.x - 110, y: f.y - 150, w: 220, h: 140 };
        if ((elapsed === 8 || elapsed === 18) && foe.state !== ST_KO && foe.state !== ST_DOWN && overlaps(box, bodyBox(foe))) {
          applyHit(f, foe, { dmg: 8, reach: 110 }, 'special');
          f.specialTick += 1;
        }
      } else if (spec.kind === 'grab') {
        if (elapsed === 10 && !f.attackHit) {
          const dist = Math.abs(foe.x - f.x);
          if (dist < 120 && foe.state !== ST_KO && foe.state !== ST_DOWN) {
            f.attackHit = true;
            foe.vy = -520;
            foe.onGround = false;
            applyHit(f, foe, { dmg: spec.dmg, reach: 100 }, 'special');
          }
        }
        f.vx = elapsed < 10 ? f.facing * 300 : 0;
      }
      f.stateT -= 1;
      if (f.stateT <= 0) { f.state = ST_IDLE; f.attackKind = null; f.vx = 0; }
    } else if (f.state === ST_HIT) {
      f.stateT -= 1;
      if (f.stateT <= 0 && f.hp > 0) f.state = ST_IDLE;
    }

    // Physics.
    if (!f.onGround) {
      f.vy += GRAVITY * STEP;
      f.state = f.state === ST_HIT || f.state === ST_KO ? f.state : ST_JUMP;
    }
    f.x += f.vx * STEP;
    f.y += f.vy * STEP;
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      if (f.onGround === false) {
        f.onGround = true;
        if (f.state === ST_JUMP) f.state = ST_IDLE;
        for (let i = 0; i < 5; i += 1) {
          state.particles.push({
            x: f.x + (i - 2) * 14, y: FIELD.groundY, vx: (i - 2) * 40, vy: -40,
            life: 12, maxLife: 12, color: '#c9b18a', size: 4, kind: 'dust',
          });
        }
      }
    }
    if (f.x < WALK.min) f.x = WALK.min;
    if (f.x > WALK.max + 510) f.x = WALK.max + 510;
    // Fighters cannot pass through each other.
    const minGap = 58;
    if (Math.abs(f.x - foe.x) < minGap && Math.abs(f.y - foe.y) < 120) {
      const push = (minGap - Math.abs(f.x - foe.x)) / 2;
      if (f.x < foe.x) { f.x -= push; foe.x += push; } else { f.x += push; foe.x -= push; }
    }
    // Chip-damage health bar trails the real value.
    if (f.hpShown > f.hp) f.hpShown = Math.max(f.hp, f.hpShown - 0.35);
    else f.hpShown = f.hp;
  }

  function updateProjectiles() {
    for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
      const p = state.projectiles[i];
      p.x += p.vx * STEP;
      p.life -= 1;
      state.particles.push({
        x: p.x - Math.sign(p.vx) * 14, y: p.y + (Math.random() - 0.5) * 10, vx: -Math.sign(p.vx) * 40, vy: -20,
        life: 10, maxLife: 10, color: p.color, size: 4, kind: 'spark',
      });
      const foe = state.fighters[1 - p.owner];
      const box = { x: p.x - 16, y: p.y - 16, w: 32, h: 32 };
      if (foe.state !== ST_KO && foe.state !== ST_DOWN && overlaps(box, bodyBox(foe))) {
        applyHit(state.fighters[p.owner], foe, { dmg: p.dmg, reach: 32 }, 'special');
        state.projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || p.x < 100 || p.x > 1180) state.projectiles.splice(i, 1);
    }
  }

  function updateParticles() {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= 1;
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      p.vy += 300 * STEP;
      if (p.kind === 'ring') p.size += 6;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const t = state.floats[i];
      t.life -= 1;
      t.y -= 1.2;
      if (t.life <= 0) state.floats.splice(i, 1);
    }
    if (state.shake > 0) state.shake *= 0.86;
  }

  function endRoundByTimeout() {
    const a = state.fighters[0];
    const b = state.fighters[1];
    if (a.hp === b.hp) {
      state.winner = -1;
    } else {
      state.winner = a.hp > b.hp ? 0 : 1;
      const loser = state.fighters[1 - state.winner];
      loser.state = ST_DOWN;
    }
    state.phase = PHASE_KO;
    state.phaseT = KO_SLOW_FRAMES; // skip slow-mo, go straight to banner
    state.slowmo = 0;
    state.events |= EV_KO;
  }

  function finishRound() {
    const w = state.winner;
    if (w >= 0) {
      state.fighters[w].roundsWon += 1;
      state.fighters[w].state = ST_WIN;
      state.fighters[1 - w].state = ST_DOWN;
    } else {
      state.fighters[0].state = ST_IDLE;
      state.fighters[1].state = ST_IDLE;
    }
    if (w >= 0 && state.fighters[w].roundsWon >= ROUNDS_TO_WIN) {
      state.phase = PHASE_MATCH_END;
      state.phaseT = 0;
    } else {
      state.phase = PHASE_ROUND_END;
      state.phaseT = 0;
    }
  }

  function step(controls) {
    // controls: [{move, block, punch, kick, special, jump}, {...}]
    if (state.hitstop > 0) {
      state.hitstop -= 1;
      updateParticles();
      return;
    }
    const slow = state.slowmo > 0;
    if (slow) state.slowmo -= 1;

    if (state.phase === PHASE_INTRO) {
      state.phaseT += 1;
      updateParticles();
      if (state.phaseT >= INTRO_FRAMES) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
      }
      return;
    }
    if (state.phase === PHASE_KO) {
      state.phaseT += 1;
      updateParticles();
      updateFighter(state.fighters[0], state.fighters[1], { move: 0, block: false });
      updateFighter(state.fighters[1], state.fighters[0], { move: 0, block: false });
      if (state.phaseT >= KO_SLOW_FRAMES + KO_BANNER_FRAMES) finishRound();
      return;
    }
    if (state.phase === PHASE_ROUND_END) {
      state.phaseT += 1;
      updateParticles();
      if (state.phaseT >= ROUND_END_FRAMES) {
        state.round += 1;
        startRound();
      }
      return;
    }
    if (state.phase === PHASE_MATCH_END) {
      state.phaseT += 1;
      updateParticles();
      return;
    }

    // PHASE_FIGHT
    state.timerFrames -= 1;
    if (state.timerFrames <= 0) {
      endRoundByTimeout();
      return;
    }
    if (!slow) {
      updateFighter(state.fighters[0], state.fighters[1], controls[0]);
      updateFighter(state.fighters[1], state.fighters[0], controls[1]);
      updateProjectiles();
    } else {
      // Slow motion: fighters move at quarter speed, particles keep going.
      updateFighter(state.fighters[0], state.fighters[1], { move: 0, block: false });
      updateFighter(state.fighters[1], state.fighters[0], { move: 0, block: false });
    }
    updateParticles();
  }

  return { state, startMatch, startRound, step };
}

/** Simple CPU pilot: returns controls for fighter `index`. `skill` 0 = dummy
 *  (walks in, almost never attacks — the shot scenes' punching bag), 1 = rookie,
 *  2 = fighter. Seeded through `random` so staged shots are deterministic. */
export function autopilot(world, index, skill, random) {
  const me = world.state.fighters[index];
  const foe = world.state.fighters[1 - index];
  if (!me || !foe) return { move: 0, block: false, punch: false, kick: false, special: false, jump: false };
  const ctrl = { move: 0, block: false, punch: false, kick: false, special: false, jump: false };
  if (me.state === ST_KO || me.state === ST_DOWN || me.state === ST_WIN || me.state === ST_HIT) return ctrl;
  if (world.state.phase !== PHASE_FIGHT) return ctrl;
  const dist = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  if (skill === 0) {
    // Dummy: walks toward the foe, blocks rarely, never attacks.
    ctrl.move = dist > 90 ? dir : 0;
    ctrl.block = random.next() < 0.08;
    return ctrl;
  }
  const aggression = skill === 2 ? 0.75 : 0.4;
  if (foe.state === ST_PUNCH || foe.state === ST_KICK || foe.state === ST_SPECIAL) {
    if (random.next() < 0.35) { ctrl.block = true; return ctrl; }
  }
  if (dist > me.def.kick.range) {
    ctrl.move = dir;
    if (random.next() < 0.05) ctrl.jump = true;
  } else if (dist > me.def.punch.range) {
    ctrl.move = dir * 0; // in kick range: plant and strike
    if (random.next() < aggression) ctrl.kick = true;
    else if (random.next() < 0.2) ctrl.punch = true;
  } else {
    if (me.meter >= 50 && random.next() < 0.3) ctrl.special = true;
    else if (random.next() < aggression) ctrl.punch = true;
    else if (random.next() < 0.4) ctrl.kick = true;
    else if (random.next() < 0.15) { ctrl.move = -dir; }
  }
  return ctrl;
}

export { STEP };
