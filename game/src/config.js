// config.js — every constant of House of Stones in one place: sheet geometry,
// teams, shot types, physics tuning and the screen layout the renderers share.

export const GAME_TITLE = 'HOUSE OF STONES';
export const GAME_SUBTITLE = 'Championship Curling';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// World units are metres. x runs down the sheet (0 = tee, negative = toward
// the hack), y runs across it (0 = centre line).
export const SHEET = {
  halfWidth: 2.375,          // 4.75 m wide sheet
  hackX: -9.0,              // delivery footholds
  deliveryX: -8.6,          // where a delivered stone starts sliding
  hogLineX: -6.4,           // stone must fully cross this to stay in play
  houseRadius: 1.83,        // 12-foot ring
  eightFootRadius: 1.22,
  fourFootRadius: 0.61,
  buttonRadius: 0.15,
  backLineX: 1.83,
  stoneRadius: 0.145,
  stonesPerTeamPerEnd: 8,
  endsPerMatch: 8,
  freeGuardZoneStones: 5,   // guards are protected for the first five stones
};

export const PHYSICS = {
  baseFriction: 0.38,       // m/s^2 of sliding deceleration on fresh pebble
  curlStrength: 0.085,      // lateral acceleration scale, grows as stone slows
  restitution: 0.92,        // stone-on-stone bounciness
  stopSpeed: 0.035,         // below this a stone is at rest
  sweepFrictionFactor: 0.52, // sweeping cuts friction to about half
  sweepCurlFactor: 0.32,    // sweeping also straightens the curl
  minDeliverySpeed: 1.6,
  maxDeliverySpeed: 6.6,
};

// Screen mapping: the sheet lies horizontally, hack left, house right.
export const SCREEN = {
  teeX: 950,
  centreY: 330,
  pixelsPerMetre: 90,
  sheetTop: 104,
  sheetBottom: 556,
  sheetLeft: 56,
  sheetRight: 1224,
};

export function worldToScreenX(worldX) {
  return SCREEN.teeX + worldX * SCREEN.pixelsPerMetre;
}
export function worldToScreenY(worldY) {
  return SCREEN.centreY + worldY * SCREEN.pixelsPerMetre;
}
export function screenToWorldX(screenX) {
  return (screenX - SCREEN.teeX) / SCREEN.pixelsPerMetre;
}
export function screenToWorldY(screenY) {
  return (screenY - SCREEN.centreY) / SCREEN.pixelsPerMetre;
}

export const TEAMS = {
  red: {
    id: 'red',
    name: 'CRIMSON HOUSE',
    skip: 'A. Vale',
    handle: '#d7263d',
    handleDark: '#9c1628',
    jacket: '#b01e32',
    isPlayer: true,
  },
  yellow: {
    id: 'yellow',
    name: 'GOLDEN BUTTON',
    skip: 'M. Frost',
    handle: '#f4b400',
    handleDark: '#b97f00',
    jacket: '#c78f00',
    isPlayer: false,
  },
};

export const SHOT_TYPES = [
  { id: 'draw', label: 'DRAW', key: '1', blurb: 'slide into the house' },
  { id: 'takeout', label: 'TAKEOUT', key: '2', blurb: 'blast a stone out' },
  { id: 'guard', label: 'GUARD', key: '3', blurb: 'block the front' },
  { id: 'freeze', label: 'FREEZE', key: '4', blurb: 'stick to their stone' },
];

// Weight is shown 0-100 and maps linearly onto delivery speed.
export function weightToSpeed(weight) {
  const t = Math.max(0, Math.min(100, weight)) / 100;
  return PHYSICS.minDeliverySpeed + t * (PHYSICS.maxDeliverySpeed - PHYSICS.minDeliverySpeed);
}
export function speedToWeight(speed) {
  const t = (speed - PHYSICS.minDeliverySpeed) / (PHYSICS.maxDeliverySpeed - PHYSICS.minDeliverySpeed);
  return Math.max(0, Math.min(100, t * 100));
}

// Ice changes every end: pebble wears down, frost builds, speed drifts.
export function iceConditionForEnd(endNumber) {
  const table = [
    { pebble: 'fresh pebble', frost: 8, speed: 3.1, frictionFactor: 1.04 },
    { pebble: 'pebble settling', frost: 14, speed: 3.3, frictionFactor: 1.0 },
    { pebble: 'pebble worn in', frost: 21, speed: 3.5, frictionFactor: 0.97 },
    { pebble: 'pebble wearing', frost: 30, speed: 3.6, frictionFactor: 0.95 },
    { pebble: 'paths polished', frost: 38, speed: 3.8, frictionFactor: 0.93 },
    { pebble: 'frost creeping', frost: 47, speed: 3.7, frictionFactor: 0.96 },
    { pebble: 'pebble thin', frost: 55, speed: 3.9, frictionFactor: 0.92 },
    { pebble: 'championship ice', frost: 63, speed: 4.0, frictionFactor: 0.9 },
    { pebble: 'extra-end ice', frost: 70, speed: 4.0, frictionFactor: 0.9 },
  ];
  return table[Math.min(endNumber - 1, table.length - 1)];
}

// Deterministic seeded random so staged screenshots never change between runs.
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
