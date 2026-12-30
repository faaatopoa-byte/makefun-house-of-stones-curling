// shots.js — staged, deterministic scenes for the entry screenshots
// (?shot=cover|takeout|bracket|practice&seed=1). Each scene freezes a real
// mid-game moment: sheet and house, both teams' stones, brush trail, end,
// hammer and score all readable in one frame. No randomness, no animation.

import { iceConditionForEnd } from './config.js';
import { createStone } from './stones-physics.js';
import { recordShotOutcome } from './player-stats.js';

function seedStats(state) {
  for (let i = 0; i < 9; i++) recordShotOutcome(state.stats, 'red', { shotType: 'draw', made: i < 7 });
  for (let i = 0; i < 7; i++) recordShotOutcome(state.stats, 'red', { shotType: 'takeout', made: i < 5 });
  for (let i = 0; i < 8; i++) recordShotOutcome(state.stats, 'yellow', { shotType: 'draw', made: i < 6 });
  for (let i = 0; i < 6; i++) recordShotOutcome(state.stats, 'yellow', { shotType: 'takeout', made: i < 4 });
}

function trailBetween(from, to, bend, count = 16) {
  const points = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    points.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * bend,
    });
  }
  return points;
}

function baseMatchScene(state) {
  state.mode = 'match';
  state.view = 'match';
  state.phase = 'staged';
  state.time = 1.25;
  state.releaseNeedle = 0.5;
  state.shotClock = 24;
  seedStats(state);
}

export function stageScreenshotScene(state, shotName) {
  if (shotName === 'cover') stageCoverScene(state);
  else if (shotName === 'takeout') stageTakeoutScene(state);
  else if (shotName === 'bracket') stageBracketScene(state);
  else if (shotName === 'practice') stagePracticeScene(state);
  else return false;
  return true;
}

// Cover: mid-end, a red draw curling toward the house under hard sweeping,
// guards up, both colours counting, hammer and score on the board.
function stageCoverScene(state) {
  baseMatchScene(state);
  state.endNumber = 4;
  state.ice = iceConditionForEnd(4);
  state.hammerTeam = 'red';
  state.currentTeam = 'red';
  state.scoreByEnd = { red: [2, 0, 2], yellow: [0, 2, 1] };
  state.totals = { red: 4, yellow: 3 };
  state.stonesLeft = { red: 3, yellow: 2 };
  state.shotType = 'draw';
  state.weight = 26;
  state.turn = -1;
  state.target = { x: -0.1, y: 0 };
  state.sweeping = true;
  state.sweepCall = { call: 'HARD!', urgency: 1, reason: 'stone is dying short of the target' };
  state.sweepers.stamina = 72;
  state.aiState = 'CALL SHOT';
  state.aiPlan = {
    shotType: 'takeout',
    reason: 'If that draw sits shot, Frost will take it out — hammer is yours, so she must blank.',
    readSummary: 'House: RED 2 · GOLD 2 · Hammer RED · End 4',
  };
  state.message = 'Hold SPACE to sweep — brushes bend the line home.';
  const moving = createStone('red', -3.6, 0.45, { vx: 1.18, vy: -0.08, turn: -1, rotation: 0.7 });
  state.stones = [
    createStone('red', -3.0, -0.42, { rotation: 0.4 }),          // centre guard
    createStone('yellow', -2.65, 0.92, { rotation: -0.5 }),     // corner guard
    createStone('yellow', 0.16, -0.14, { rotation: 0.9 }),       // shot rock
    createStone('red', -0.38, 0.44, { rotation: -0.3 }),
    createStone('yellow', 0.58, 0.52, { rotation: 0.2 }),
    createStone('red', 0.92, -0.72, { rotation: 1.1 }),
    createStone('yellow', -1.05, -0.95, { rotation: -0.8 }),
    createStone('red', -1.35, 1.05, { rotation: 0.6 }),
    moving,
  ];
  state.movingStoneId = moving.id;
  state.sweepTrail = trailBetween({ x: -6.1, y: 0.82 }, { x: -3.6, y: 0.45 }, 0.1);
  state.previewFromMoving = true;
}

// Takeout: the instant of contact, replay ghost trail behind the shooter.
function stageTakeoutScene(state) {
  baseMatchScene(state);
  state.endNumber = 6;
  state.ice = iceConditionForEnd(6);
  state.hammerTeam = 'yellow';
  state.currentTeam = 'red';
  state.scoreByEnd = { red: [2, 0, 2, 1, 0], yellow: [0, 2, 1, 0, 2] };
  state.totals = { red: 5, yellow: 5 };
  state.stonesLeft = { red: 2, yellow: 3 };
  state.shotType = 'takeout';
  state.weight = 78;
  state.turn = 1;
  state.target = { x: 0.02, y: 0.1 };
  state.sweeping = true;
  state.sweepCall = { call: 'YES!', urgency: 0.7, reason: 'sweep to straighten the curl' };
  state.sweepers.stamina = 58;
  state.aiState = 'REACT';
  state.aiPlan = {
    shotType: 'draw',
    reason: 'Frost: "Fine hit. I draw behind the guard next and make you do it again."',
    readSummary: 'House: RED 1 · GOLD 2 · Hammer GOLD · End 6',
  };
  state.message = 'Takeout weight! Press R to replay the exact line.';
  const shooter = createStone('red', -0.27, 0.06, { vx: 3.4, vy: 0.1, turn: 1, rotation: 1.4 });
  state.stones = [
    createStone('red', -3.0, -0.2, { rotation: 0.3 }),
    createStone('yellow', -2.55, 0.75, { rotation: -0.4 }),
    createStone('yellow', 0.02, 0.1, { rotation: 0.8 }),         // about to leave
    createStone('yellow', 0.66, -0.55, { rotation: -0.2 }),
    createStone('red', -0.55, -0.85, { rotation: 0.5 }),
    shooter,
  ];
  state.movingStoneId = shooter.id;
  state.impact = { x: -0.12, y: 0.08 };
  state.sweepTrail = trailBetween({ x: -2.2, y: 0.42 }, { x: -0.27, y: 0.06 }, 0.05);
  state.recorder.team = 'red';
  state.recorder.shotType = 'takeout';
  state.recorder.points = trailBetween({ x: -8.6, y: 0 }, { x: -0.27, y: 0.06 }, 0.55, 40)
    .map((point, index) => ({ ...point, t: index * 0.09 }));
  state.recorder.duration = 3.6;
  state.replayGhostPoint = { x: -1.7, y: 0.38 };
  state.showReplayTrail = true;
}

// Bracket: the eight-team championship around a live house.
function stageBracketScene(state) {
  baseMatchScene(state);
  state.view = 'bracket';
  state.endNumber = 4;
  state.ice = iceConditionForEnd(4);
  state.hammerTeam = 'red';
  state.currentTeam = 'red';
  state.scoreByEnd = { red: [2, 0, 2], yellow: [0, 2, 1] };
  state.totals = { red: 4, yellow: 3 };
  state.stonesLeft = { red: 3, yellow: 2 };
  state.shotType = 'guard';
  state.weight = 14;
  state.turn = 1;
  state.target = { x: -3.1, y: 0.15 };
  state.sweepCall = { call: 'WHOA!', urgency: 0.1, reason: 'weight and line are good' };
  state.sweepers.stamina = 84;
  state.aiState = 'READ ICE';
  state.aiPlan = {
    shotType: 'guard',
    reason: 'We hold shot rock — guard the front and make you come around.',
    readSummary: 'House: RED 1 · GOLD 1 · Hammer RED · End 4',
  };
  state.message = 'Win the quarter-final to meet North Sheet.';
  state.stones = [
    createStone('yellow', 0.14, -0.1, { rotation: 0.9 }),
    createStone('red', -0.4, 0.4, { rotation: -0.3 }),
    createStone('yellow', 0.6, 0.55, { rotation: 0.2 }),
    createStone('red', -3.0, 0.25, { rotation: 0.4 }),
  ];
}

// Practice: target rings on the button, drill score running.
function stagePracticeScene(state) {
  baseMatchScene(state);
  state.mode = 'practice';
  state.endNumber = 1;
  state.ice = iceConditionForEnd(2);
  state.hammerTeam = 'red';
  state.currentTeam = 'red';
  state.scoreByEnd = { red: [], yellow: [] };
  state.totals = { red: 0, yellow: 0 };
  state.stonesLeft = { red: 6, yellow: 8 };
  state.shotType = 'draw';
  state.weight = 25;
  state.turn = -1;
  state.target = { x: 0, y: 0 };
  state.sweeping = false;
  state.sweepCall = { call: 'YES!', urgency: 0.6, reason: 'sweep it home, hold the line' };
  state.sweepers.stamina = 91;
  state.aiState = 'READ ICE';
  state.aiPlan = {
    shotType: 'draw',
    reason: 'Coach Frost: "Aim wide of the button and let the curl bring it home."',
    readSummary: 'Drill: 10 stones · called targets · proximity points',
  };
  state.practice.stonesThrown = 4;
  state.practice.score = 342;
  state.practice.streak = 2;
  state.practice.bestStreak = 3;
  state.practice.targetIndex = 0;
  state.practice.lastResult = 'BUTTON: 0.18 m away — +91 pts';
  state.message = 'Draw to the rings. Sweep to hold your line.';
  state.stones = [
    createStone('red', 0.14, -0.1, { rotation: 0.7 }),
    createStone('red', -0.42, 0.38, { rotation: -0.4 }),
    createStone('red', 0.72, 0.62, { rotation: 1.0 }),
    createStone('red', -2.95, 0.3, { rotation: 0.2 }),
  ];
  state.showAimPreview = true;
}
