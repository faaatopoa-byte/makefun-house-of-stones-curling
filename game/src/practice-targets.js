// practice-targets.js — the target drill: ten stones at called targets
// (button, four-foot edge, guard spot, freeze spot), scored by proximity.

import { SHEET } from './config.js';

export const PRACTICE_TARGETS = [
  { name: 'BUTTON', x: 0, y: 0, rings: [0.15, 0.61, 1.22, 1.83] },
  { name: 'FOUR-FOOT EDGE', x: -0.45, y: 0.4, rings: [0.2, 0.5, 0.9] },
  { name: 'GUARD SPOT', x: -3.1, y: 0.1, rings: [0.25, 0.6, 1.0] },
  { name: 'CORNER GUARD', x: -2.6, y: 0.95, rings: [0.25, 0.6, 1.0] },
  { name: 'FREEZE SPOT', x: -0.75, y: -0.35, rings: [0.2, 0.5, 0.9] },
];

export function createPracticeDrill() {
  return {
    targetIndex: 0,
    stonesThrown: 0,
    stonesTotal: 10,
    score: 0,
    bestStreak: 0,
    streak: 0,
    lastResult: 'Draw to the called target. Closer = more points.',
    finished: false,
  };
}

export function currentPracticeTarget(drill) {
  return PRACTICE_TARGETS[drill.targetIndex % PRACTICE_TARGETS.length];
}

// 100 points on the spot, scaling down to 0 at the outer ring and beyond.
export function scorePracticeStone(drill, stone) {
  const target = currentPracticeTarget(drill);
  const distance = Math.hypot(stone.x - target.x, stone.y - target.y);
  const outer = target.rings[target.rings.length - 1];
  let points = 0;
  if (stone.inPlay && distance <= outer) {
    points = Math.round(100 * (1 - distance / (outer * 1.15)));
  }
  drill.stonesThrown++;
  drill.score += points;
  if (points >= 60) {
    drill.streak++;
    drill.bestStreak = Math.max(drill.bestStreak, drill.streak);
  } else {
    drill.streak = 0;
  }
  drill.lastResult = points > 0
    ? `${target.name}: ${distance.toFixed(2)} m away — +${points} pts`
    : `${target.name}: missed the rings — 0 pts`;
  drill.targetIndex++;
  if (drill.stonesThrown >= drill.stonesTotal) drill.finished = true;
  return { points, distance, target };
}

export function practiceGrade(drill) {
  const average = drill.stonesThrown ? drill.score / drill.stonesThrown : 0;
  if (average >= 75) return 'Championship touch';
  if (average >= 55) return 'Club skipper';
  if (average >= 35) return 'League regular';
  return 'Keep sweeping';
}

export { SHEET };
