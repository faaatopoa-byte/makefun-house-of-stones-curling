// scoring.js — who counts, who keeps the hammer, and the rules that remove
// stones: hog line, back line and the free guard zone.

import { SHEET } from './config.js';
import { distanceToButton, isStoneInFreeGuardZone, isStoneInHouse } from './stones-physics.js';

// Only the team with the stone closest to the button scores, one point for
// each of its stones closer than the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter(isStoneInHouse)
    .map((stone) => ({ stone, distance: distanceToButton(stone) }))
    .sort((a, b) => a.distance - b.distance);

  if (inHouse.length === 0) {
    return { scoringTeam: null, points: 0, countingStoneIds: [], shotStoneId: null, blank: true };
  }
  const best = inHouse[0];
  const opponentBest = inHouse.find((entry) => entry.stone.team !== best.stone.team);
  const counting = inHouse.filter(
    (entry) => entry.stone.team === best.stone.team
      && (!opponentBest || entry.distance < opponentBest.distance),
  );
  return {
    scoringTeam: best.stone.team,
    points: counting.length,
    countingStoneIds: counting.map((entry) => entry.stone.id),
    shotStoneId: best.stone.id,
    blank: false,
  };
}

// The team sitting closest right now — the "shot rock" everyone plays against.
export function currentShotRock(stones) {
  const inHouse = stones.filter(isStoneInHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  return inHouse[0] ?? null;
}

export function countStonesInHouse(stones, team) {
  return stones.filter((s) => s.team === team && isStoneInHouse(s)).length;
}

// Hammer (last stone of the end) goes to the team that did not score; a blank
// end keeps the hammer where it was, which is why blanks are a tactic.
export function determineHammerAfterEnd(endResult, previousHammer) {
  if (endResult.blank || !endResult.scoringTeam) return previousHammer;
  return endResult.scoringTeam === 'red' ? 'yellow' : 'red';
}

// A delivered stone that never fully crosses the far hog line is removed,
// unless it touches a stone in play on the way.
export function isHogLineViolation(stone, touchedStoneInPlay) {
  return stone.inPlay && !touchedStoneInPlay
    && stone.x - SHEET.stoneRadius < SHEET.hogLineX;
}

// Free guard zone: until the sixth stone of the end, an opponent guard in
// front of the house may not be removed. Breaking it restores the guard and
// removes the delivered stone instead.
export function findFreeGuardZoneViolation(beforeStones, afterStones, deliveredTeam, stonesThrownThisEnd) {
  if (stonesThrownThisEnd > SHEET.freeGuardZoneStones) return null;
  const afterById = new Map(afterStones.map((s) => [s.id, s]));
  for (const before of beforeStones) {
    if (before.team === deliveredTeam) continue;
    if (!isStoneInFreeGuardZone(before)) continue;
    const after = afterById.get(before.id);
    if (after && !after.inPlay) return before;
  }
  return null;
}

export function describeEndResult(endResult, teamNames) {
  if (endResult.blank) return 'Blank end — hammer stays put.';
  const name = teamNames[endResult.scoringTeam];
  return `${name} scores ${endResult.points}.`;
}

export function matchWinner(totalRed, totalYellow, endsPlayed) {
  if (endsPlayed < SHEET.endsPerMatch) return null;
  if (totalRed === totalYellow) return 'extra-end';
  return totalRed > totalYellow ? 'red' : 'yellow';
}
