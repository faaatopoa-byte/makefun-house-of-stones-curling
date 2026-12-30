// ai-skipper.js — the opposing skipper's brain. It reads the house, the
// score, the end and who holds hammer, then calls a shot with a reason the
// player can read on screen. States cycle READ ICE → CALL SHOT → AIM →
// SWEEP CALL → REACT so the decision is visible, not a black box.

import { SHEET } from './config.js';
import { currentShotRock, countStonesInHouse } from './scoring.js';
import { isStoneInFreeGuardZone, isStoneInHouse } from './stones-physics.js';
import { planShot } from './shot-planner.js';

export const AI_STATES = ['READ ICE', 'CALL SHOT', 'AIM', 'SWEEP CALL', 'REACT'];

export function aiStateForPhase(phase, elapsedSeconds) {
  if (phase === 'ai-thinking') {
    if (elapsedSeconds < 0.7) return 'READ ICE';
    if (elapsedSeconds < 1.4) return 'CALL SHOT';
    return 'AIM';
  }
  if (phase === 'moving') return 'SWEEP CALL';
  if (phase === 'between') return 'REACT';
  return 'READ ICE';
}

// Decide the AI's shot. context: { stones, endNumber, totalRed, totalYellow,
// hammerTeam, stonesLeftForTeam, stonesThrownThisEnd, iceFrictionFactor,
// skill } — skill 0..1 tightens execution error, not the choice itself.
export function chooseAiShot(context) {
  const team = 'yellow';
  const stones = context.stones;
  const shotRock = currentShotRock(stones);
  const aiInHouse = countStonesInHouse(stones, 'yellow');
  const playerInHouse = countStonesInHouse(stones, 'red');
  const aiHasHammer = context.hammerTeam === 'yellow';
  const lateEnd = context.endNumber >= 6;
  const lastStone = context.stonesLeftForTeam <= 1;
  const scoreDiff = context.totalYellow - context.totalRed;
  const guardsUp = stones.filter((s) => s.inPlay && isStoneInFreeGuardZone(s));
  const playerGuard = guardsUp.find((s) => s.team === 'red');
  const protectedGuards = context.stonesThrownThisEnd <= SHEET.freeGuardZoneStones;

  let shotType;
  let reason;

  if (shotRock && shotRock.team === 'red' && (lateEnd || aiHasHammer || lastStone || playerInHouse >= 2)) {
    // Their stone is counting and it matters: remove it. A freeze is the
    // softer option when the shot rock is buried behind a guard.
    const buried = playerGuard && Math.abs(playerGuard.y - shotRock.y) < 0.4;
    if (buried && !lastStone) {
      shotType = 'freeze';
      reason = 'Your shot rock is buried behind the guard — freeze onto it.';
    } else {
      shotType = 'takeout';
      reason = aiHasHammer
        ? 'You hold shot rock and I have hammer — takeout to blank or steal.'
        : 'Your stone is counting late — it has to go. Takeout.';
    }
  } else if (shotRock && shotRock.team === 'yellow' && aiInHouse >= 1 && !lastStone) {
    shotType = 'guard';
    reason = 'We hold shot rock — guard the front and make you come around.';
  } else if (!shotRock && guardsUp.length === 0 && context.stonesThrownThisEnd < 4) {
    shotType = 'guard';
    reason = 'Empty house early — put a guard up and build the end.';
  } else if (scoreDiff < 0 && lateEnd && aiHasHammer) {
    shotType = 'draw';
    reason = 'Behind late with hammer — draw for two, no blank.';
  } else if (lastStone && shotRock && shotRock.team === 'red') {
    shotType = 'takeout';
    reason = 'Last stone, you are counting — takeout or concede the end.';
  } else {
    shotType = 'draw';
    reason = aiInHouse === 0
      ? 'Nothing of ours in the house — draw to the button.'
      : 'Add a second counter — draw behind cover.';
  }

  const plan = planShot(shotType, team, stones, {
    iceFrictionFactor: context.iceFrictionFactor ?? 1,
  });

  // Execution error shrinks with skill: a club skipper misses lines a
  // championship skipper paints.
  const skill = context.skill ?? 0.72;
  const errorScale = 1 - skill;
  const rng = context.random ?? Math.random;
  plan.angle += (rng() - 0.5) * 0.02 * errorScale * 2;
  plan.weight = Math.max(2, Math.min(100, plan.weight + (rng() - 0.5) * 14 * errorScale));

  return {
    ...plan,
    reason,
    state: 'CALL SHOT',
    readSummary: `House: RED ${playerInHouse} · GOLD ${aiInHouse} · Hammer ${aiHasHammer ? 'GOLD' : 'RED'} · End ${context.endNumber}`,
  };
}

export function aiReactionText(endResult) {
  if (!endResult || endResult.blank) return 'Frost nods. "Blank. Hammer stays. Fine."';
  if (endResult.scoringTeam === 'yellow') return `Frost taps the button. "${endResult.points} for us."`;
  return `Frost stares at the house. "Your ${endResult.points}. Next end."`;
}

export function aiSweepDecision(stone, target) {
  // The AI sweeps its own stone when it looks short or is curling off line.
  const speed = Math.hypot(stone.vx, stone.vy);
  const distanceLeft = Math.hypot(target.x - stone.x, target.y - stone.y);
  const carry = (speed * speed) / (2 * 0.38);
  return carry < distanceLeft + 0.15;
}

export { isStoneInHouse };
