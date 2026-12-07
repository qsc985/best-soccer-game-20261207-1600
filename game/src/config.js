// Ember Cup: every tuning number, colour and name in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts this many real seconds; the clock shows it as 90:00. */
export const MATCH_SECONDS = 180;
export const HALF_SECONDS = MATCH_SECONDS / 2;

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 70, y: 96, width: 1140, height: 528 };
export const GOAL = { halfHeight: 62, depth: 26 };

export const TEAMS = {
  home: { name: 'Ember Foxes', short: 'FOX', kit: '#e8542f', trim: '#ffd166', keeper: '#f2c94c' },
  away: { name: 'Azure Herons', short: 'HER', kit: '#2f7fe8', trim: '#bfe3ff', keeper: '#37c978' },
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 235,
  sprintSpeed: 320,
  accel: 1500,
  friction: 0.86,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 16,
  staminaTiredBelow: 25,
};

export const BALL = {
  radius: 8,
  friction: 0.985,
  wallBounce: 0.55,
  dribbleDistance: 24,
  dribbleSpeed: 300,
  passSpeed: 520,
  shotSpeed: 760,
  shotChargeMax: 0.9,
  tackleRadius: 26,
};

export const AI = {
  reaction: 0.18,
  speedFactor: 0.94,
  keeperReach: 34,
  shootDistance: 300,
  passDistance: 420,
};

/** How many crowd dots fill each stand; allocated once, at boot. */
export const CROWD = 420;

export const PALETTE = {
  night: '#0b1526',
  stand: '#16233a',
  standB: '#1b2c47',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.85)',
  ball: '#f8f8f2',
  panel: 'rgba(8, 16, 32, 0.88)',
  text: '#f4f7fb',
  muted: '#aab6c8',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest win margin) is kept between visits (this browser only). */
export const BEST_KEY = 'ember-cup.best';
