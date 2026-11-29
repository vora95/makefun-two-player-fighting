// The screenshot scenes behind ?shot=select|play|special|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// the seeded autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { autopilot, PHASE_FIGHT, PHASE_KO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { SCREEN_FIGHT, SCREEN_SELECT } from './render.js';

const SAMPLE = STEP;

/** Run the world forward `seconds` with both pilots at the given skill levels. */
function simulate(world, seconds, skillA, skillB, random, until) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const c0 = autopilot(world, 0, skillA, random);
    const c1 = autopilot(world, 1, skillB, random);
    world.step([c0, c1]);
    if (until && until(world.state)) break;
  }
}



/** Brawl for up to `seconds`, retrying shorter bouts until the world is still in
 *  the middle of a fight (not intro, KO or round end). Deterministic: the same
 *  seed always takes the same retries. */
function brawl(world, random, seconds, skillA, skillB) {
  const tries = [seconds, 7, 5, 3, 2];
  for (const dur of tries) {
    world.startMatch([0, 1]);
    simulate(world, dur, skillA, skillB, random);
    if (world.state.phase === PHASE_FIGHT) return;
  }
  // Last resort: whatever the shortest bout left us with.
}

/**
 * Set `world` to the named scene and return the screen to draw over it plus the
 * select state (for the select scene). Names: select, play, special, end.
 */
export function stageShot(name, world, random) {
  if (name === 'select') {
    world.startMatch([0, 1]);
    return { screen: SCREEN_SELECT, sel: { p1: 0, p2: 1, p1Lock: true, p2Lock: true } };
  }
  if (name === 'special') {
    // VOLT builds meter in a brawl, then fires BOLT DASH mid-flight.
    brawl(world, random, 14, 2, 1);
    if (world.state.phase !== PHASE_FIGHT) {
      world.startMatch([0, 1]);
      simulate(world, 3, 2, 1, random);
    }
    // Let both fighters land and settle so the special starts grounded.
    let settle = 0;
    const empty = { move: 0, block: false, punch: false, kick: false, special: false, jump: false };
    while (settle < 60 && world.state.phase === PHASE_FIGHT) {
      const a = world.state.fighters[0];
      const b = world.state.fighters[1];
      if (a.onGround && b.onGround && a.state !== 'hit' && b.state !== 'hit') break;
      world.step([empty, empty]);
      settle += 1;
    }
    // Force the moment: VOLT dashes now.
    const me = world.state.fighters[0];
    me.meter = 100;
    world.step([
      { move: 0, block: false, punch: false, kick: false, special: true, jump: false },
      autopilot(world, 1, 1, random),
    ]);
    // Step into the dash so the lunge, aura and spark are visible.
    for (let i = 0; i < 6; i += 1) {
      world.step([
        { move: 0, block: false, punch: false, kick: false, special: false, jump: false },
        autopilot(world, 1, 1, random),
      ]);
    }
    return { screen: SCREEN_FIGHT, sel: null };
  }
  if (name === 'end') {
    // VOLT (skilled) vs EMBER (dummy): the real rules play out until a K.O.
    world.startMatch([0, 1]);
    simulate(world, 110, 2, 0, random, (s) => s.phase === PHASE_KO || s.phase === PHASE_ROUND_END || s.phase === PHASE_MATCH_END);
    // Step into the K.O. banner.
    for (let i = 0; i < 70; i += 1) {
      world.step([
        { move: 0, block: false, punch: false, kick: false, special: false, jump: false },
        { move: 0, block: false, punch: false, kick: false, special: false, jump: false },
      ]);
      if (world.state.phase !== PHASE_KO) break;
    }
    return { screen: SCREEN_FIGHT, sel: null };
  }
  // Default: play — a mid-fight clash, both fighters trading blows.
  brawl(world, random, 9, 2, 2);
  return { screen: SCREEN_FIGHT, sel: null };
}
