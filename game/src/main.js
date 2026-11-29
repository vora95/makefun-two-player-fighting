// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// four screens: title, character select, fight, paused, and match end.
// ?seed=N fixes the random pattern. ?shot=select|play|special|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, FIGHTERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { autopilot, createWorld, EV_BLOCK, EV_HIT, EV_KO, EV_ROUND, EV_SELECT, EV_SPECIAL, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import {
  ACTION_CONFIRM, ACTION_CPU, ACTION_PAUSE, createInput,
  P1_ATTACK, P1_JUMP_FLAG, P2_ATTACK, P2_JUMP_FLAG,
} from './input.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_PAUSED, SCREEN_SELECT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const random = createRandom(seed);
  const scene = stageShot(name, world, random);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.sel, 1.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__shotInfo = JSON.stringify({
        shot: name,
        phase: world.state.phase,
        round: world.state.round,
        hp: world.state.fighters.map((f) => f.hp),
        winner: world.state.winner,
        p1: world.state.fighters[0]?.def.name,
        p2: world.state.fighters[1]?.def.name,
      });
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const random = createRandom(seed);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let wins = 0;
  let accumulator = 0;
  let last = performance.now();
  let time = 0;
  let cpuP2 = false;
  let sel = { p1: 0, p2: 1, p1Lock: false, p2Lock: false };

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.startMatch([sel.p1, sel.p2]);
    screen = SCREEN_FIGHT;
    announce(`${FIGHTERS[sel.p1].name} versus ${FIGHTERS[sel.p2].name}. Round 1.`);
  }

  function playEvents() {
    const ev = world.state.events;
    world.state.events = 0;
    if (ev & EV_HIT) sfx.punch();
    if (ev & EV_BLOCK) sfx.block();
    if (ev & EV_SPECIAL) sfx.special();
    if (ev & EV_KO) sfx.ko();
    if (ev & EV_ROUND) sfx.round();
    if (ev & EV_SELECT) sfx.select();
  }

  function controlsFor(index, attacks) {
    const held = input.player(index);
    const punch = index === 0 ? !!(attacks & P1_ATTACK.punch) : !!(attacks & P2_ATTACK.punch);
    const kick = index === 0 ? !!(attacks & P1_ATTACK.kick) : !!(attacks & P2_ATTACK.kick);
    const special = index === 0 ? !!(attacks & P1_ATTACK.special) : !!(attacks & P2_ATTACK.special);
    const jump = index === 0 ? !!(attacks & P1_JUMP_FLAG) : !!(attacks & P2_JUMP_FLAG);
    return { move: held.move, block: held.block, punch, kick, special, jump };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += elapsed;
    const actions = input.takeActions();
    const attacks = input.takeAttacks();

    if (actions & ACTION_CPU) {
      cpuP2 = !cpuP2;
      announce(cpuP2 ? 'CPU pilot on for player 2.' : 'CPU pilot off for player 2.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) {
        sel = { p1: 0, p2: 1, p1Lock: false, p2Lock: false };
        screen = SCREEN_SELECT;
        world.state.events |= EV_SELECT;
        announce('Choose your fighter.');
      }
      renderer.draw(world.state, screen, sel, time);
      playEvents();
      return;
    }
    if (screen === SCREEN_SELECT) {
      const held = input.player(0);
      const held2 = input.player(1);
      const atk = attacks;
      // P1 cursor: A/D held — move one step per fresh press is complex with held
      // keys, so the cursor moves while held with a small repeat delay.
      moveCursor(0, held.move, atk);
      moveCursor(1, held2.move, atk);
      if ((atk & P1_ATTACK.punch) && !sel.p1Lock) { sel.p1Lock = true; world.state.events |= EV_SELECT; }
      if ((atk & P2_ATTACK.punch) && !sel.p2Lock) { sel.p2Lock = true; world.state.events |= EV_SELECT; }
      if (sel.p1Lock && sel.p2Lock && (actions & ACTION_CONFIRM)) startMatch();
      renderer.draw(world.state, screen, sel, time);
      playEvents();
      return;
    }
    if (screen === SCREEN_FIGHT) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        renderer.draw(world.state, screen, sel, time);
        return;
      }
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const c0 = controlsFor(0, attacks);
        const c1 = cpuP2 ? autopilot(world, 1, 2, random) : controlsFor(1, attacks);
        world.step([c0, c1]);
        if (world.state.phase === PHASE_MATCH_END) {
          screen = SCREEN_MATCH_END;
          if (world.state.winner === 0) { wins += 1; if (wins > best) { best = wins; saveBest(best); } }
          announce(`${world.state.fighters[world.state.winner].def.name} wins the match.`);
          break;
        }
      }
      renderer.draw(world.state, SCREEN_FIGHT, sel, time);
      playEvents();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE) screen = SCREEN_FIGHT;
      renderer.draw(world.state, screen, sel, time);
      return;
    }
    // SCREEN_MATCH_END
    if (actions & ACTION_CONFIRM) {
      sel = { p1: 0, p2: 1, p1Lock: false, p2Lock: false };
      screen = SCREEN_SELECT;
      announce('Choose your fighter.');
    }
    renderer.draw(world.state, SCREEN_MATCH_END, sel, time);
  }

  // Cursor repeat state, one per player.
  const cursor = [
    { lastMove: 0, nextAt: 0 },
    { lastMove: 0, nextAt: 0 },
  ];
  function moveCursor(index, move, atk) {
    const c = cursor[index];
    const now = performance.now();
    if (move === 0) { c.lastMove = 0; return; }
    if (move !== c.lastMove || now >= c.nextAt) {
      const selKey = index === 0 ? 'p1' : 'p2';
      const lockKey = index === 0 ? 'p1Lock' : 'p2Lock';
      if (!sel[lockKey]) {
        sel[selKey] = (sel[selKey] + move + FIGHTERS.length) % FIGHTERS.length;
        world.state.events |= EV_SELECT;
      }
      c.lastMove = move;
      c.nextAt = now + 220;
    }
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
