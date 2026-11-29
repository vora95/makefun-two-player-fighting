// EMBERCLASH — Neon Dojo Duel. All tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Frames of hitstop after a clean hit (the game freezes a beat, then continues). */
export const HITSTOP = { punch: 4, kick: 6, special: 9 };

export const ROUND_TIME = 60; // seconds per round
export const ROUNDS_TO_WIN = 2; // best of 3

export const GRAVITY = 2600;
export const JUMP_VEL = -880;
export const WALK = { min: 150, max: 460 }; // arena bounds for fighter feet (x)

export const PALETTE = {
  backdrop: '#0d0a1a',
  skyTop: '#1b0f3a',
  skyMid: '#3b1550',
  skyLow: '#7a2a4d',
  sun: '#ffb347',
  sunCore: '#ffe9a8',
  skylineFar: '#241640',
  skylineNear: '#170e2e',
  floorTop: '#5a3a28',
  floor: '#3a2418',
  floorLine: '#6b4a33',
  mat: '#8c2f3c',
  matEdge: '#d8a24a',
  torii: '#c22e2e',
  toriiDark: '#7d1a1a',
  lantern: '#ff5a3c',
  text: '#f5efe6',
  muted: '#b9a8c9',
  panel: '#171029',
  panelEdge: '#4a2d6b',
  p1: '#35d0ff',
  p2: '#ff7a2f',
  meter: '#ffd23e',
  ko: '#ff2e4d',
};

/** Four original fighters. No commercial character is copied: names, looks and
 *  moves are invented for this game. */
export const FIGHTERS = [
  {
    id: 'volt',
    name: 'VOLT',
    title: 'Storm Brawler',
    color: '#35d0ff',
    dark: '#0b3d55',
    glow: '#7fe7ff',
    speed: 340,
    punch: { dmg: 5, range: 84, startup: 5, active: 4, recover: 9, reach: 62 },
    kick: { dmg: 9, range: 108, startup: 11, active: 5, recover: 15, reach: 86 },
    special: { name: 'BOLT DASH', dmg: 14, cost: 50, kind: 'dash' },
    jump: -900,
    desc: 'Fast fists, faster feet.',
    stats: { spd: 5, pwr: 3, rng: 3 },
  },
  {
    id: 'ember',
    name: 'EMBER',
    title: 'Flame Heavyweight',
    color: '#ff7a2f',
    dark: '#571a05',
    glow: '#ffb37a',
    speed: 285,
    punch: { dmg: 6, range: 88, startup: 6, active: 4, recover: 11, reach: 66 },
    kick: { dmg: 12, range: 116, startup: 13, active: 5, recover: 18, reach: 94 },
    special: { name: 'FLAME BURST', dmg: 12, cost: 50, kind: 'fireball' },
    jump: -840,
    desc: 'Every hit lands like a forge.',
    stats: { spd: 3, pwr: 5, rng: 4 },
  },
  {
    id: 'mira',
    name: 'MIRA',
    title: 'Wind Dancer',
    color: '#58e06a',
    dark: '#0e3d16',
    glow: '#a5f2b0',
    speed: 375,
    punch: { dmg: 4, range: 96, startup: 4, active: 4, recover: 8, reach: 72 },
    kick: { dmg: 8, range: 132, startup: 10, active: 5, recover: 14, reach: 106 },
    special: { name: 'GALE SPIN', dmg: 16, cost: 50, kind: 'spin' },
    jump: -940,
    desc: 'Long reach, longer combos.',
    stats: { spd: 5, pwr: 3, rng: 5 },
  },
  {
    id: 'onyx',
    name: 'ONYX',
    title: 'Shadow Grappler',
    color: '#b06bff',
    dark: '#2c0a4d',
    glow: '#d3a5ff',
    speed: 260,
    punch: { dmg: 8, range: 80, startup: 7, active: 4, recover: 12, reach: 58 },
    kick: { dmg: 14, range: 104, startup: 14, active: 5, recover: 19, reach: 82 },
    special: { name: 'SHADOW GRAB', dmg: 18, cost: 50, kind: 'grab' },
    jump: -820,
    desc: 'Slow, patient, devastating.',
    stats: { spd: 2, pwr: 5, rng: 2 },
  },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Segoe UI", system-ui, sans-serif';

/** Local best (match wins) between visits (this browser only). */
export const BEST_KEY = 'emberclash.best';
