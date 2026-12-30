// shot-planner.js — turning an intention ("draw to the button", "take out
// their shot rock") into an aim angle, a weight and a turn, by simulating
// deliveries until the simulated stone does what was asked.

import { SHEET, speedToWeight } from './config.js';
import { simulateStonePath, speedToTravelDistance, deliveryVelocity } from './stones-physics.js';

// Default resting targets for each shot type when nothing better is on.
export function defaultTargetForShotType(shotType, stones, team) {
  const opponent = team === 'red' ? 'yellow' : 'red';
  const opponentInHouse = stones
    .filter((s) => s.inPlay && s.team === opponent && Math.hypot(s.x, s.y) < SHEET.houseRadius + 0.2)
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  switch (shotType) {
    case 'takeout':
      return opponentInHouse[0] ? { x: opponentInHouse[0].x, y: opponentInHouse[0].y } : { x: 0, y: 0 };
    case 'freeze':
      return opponentInHouse[0]
        ? { x: opponentInHouse[0].x - SHEET.stoneRadius * 2, y: opponentInHouse[0].y }
        : { x: -0.4, y: 0 };
    case 'guard':
      return { x: -3.1, y: 0.15 };
    case 'draw':
    default:
      return { x: -0.15, y: 0 };
  }
}

// Weight that stops a draw/guard/freeze on the target, or smashes through a
// takeout with enough pace to clear the house.
export function estimateWeightForShot(shotType, target, iceFrictionFactor = 1) {
  const distance = Math.hypot(target.x - SHEET.deliveryX, target.y);
  let speed = speedToTravelDistance(distance, iceFrictionFactor);
  if (shotType === 'takeout') speed = Math.max(speed + 2.1, 4.6);
  if (shotType === 'freeze') speed = speedToTravelDistance(distance + 0.12, iceFrictionFactor);
  if (shotType === 'draw') speed = speedToTravelDistance(distance + 0.1, iceFrictionFactor);
  return Math.round(speedToWeight(speed));
}

// Search aim angles around the straight line to the target; the curl bends
// the stone, so the winning angle points off-line on purpose.
export function chooseAimAngle(team, target, weight, turn, stones, iceFrictionFactor = 1) {
  const speed = 1.6 + (weight / 100) * 5.0;
  const baseAngle = Math.atan2(target.y, target.x - SHEET.deliveryX);
  let best = { angle: baseAngle, error: Infinity };
  for (let offset = -0.09; offset <= 0.09; offset += 0.006) {
    const angle = baseAngle + offset;
    const velocity = deliveryVelocity(angle, speed);
    const result = simulateStonePath(
      { team, x: SHEET.deliveryX, y: 0, vx: velocity.vx, vy: velocity.vy, turn },
      stones,
      { iceFrictionFactor, stopAtCollision: false, maxSteps: 1600 },
    );
    const rest = result.restStone;
    const error = Math.hypot(rest.x - target.x, rest.y - target.y)
      + (result.firstCollision ? 0 : 0);
    if (error < best.error) best = { angle, error };
  }
  return best.angle;
}

// For a takeout the angle that matters is the one whose path crosses the
// target stone, not where the shooter finally rests.
export function chooseTakeoutAngle(team, target, weight, turn, stones, iceFrictionFactor = 1) {
  const speed = 1.6 + (weight / 100) * 5.0;
  const baseAngle = Math.atan2(target.y, target.x - SHEET.deliveryX);
  let best = { angle: baseAngle, closest: Infinity };
  for (let offset = -0.09; offset <= 0.09; offset += 0.004) {
    const angle = baseAngle + offset;
    const velocity = deliveryVelocity(angle, speed);
    const result = simulateStonePath(
      { team, x: SHEET.deliveryX, y: 0, vx: velocity.vx, vy: velocity.vy, turn },
      stones,
      { iceFrictionFactor, stopAtCollision: true, maxSteps: 900 },
    );
    let closest = Infinity;
    for (const point of result.points) {
      closest = Math.min(closest, Math.hypot(point.x - target.x, point.y - target.y));
    }
    if (closest < best.closest) best = { angle, closest };
  }
  return best.angle;
}

export function planShot(shotType, team, stones, options = {}) {
  const iceFactor = options.iceFrictionFactor ?? 1;
  const target = options.target ?? defaultTargetForShotType(shotType, stones, team);
  const turn = options.turn ?? (target.y >= 0 ? -1 : 1);
  const weight = options.weight ?? estimateWeightForShot(shotType, target, iceFactor);
  const angle = shotType === 'takeout'
    ? chooseTakeoutAngle(team, target, weight, turn, stones, iceFactor)
    : chooseAimAngle(team, target, weight, turn, stones, iceFactor);
  return { shotType, team, target, turn, weight, angle };
}

// The dashed curl preview the player aims with: simulate the exact delivery
// currently dialled in, collisions included.
export function aimPreviewPoints(team, angle, weight, turn, stones, iceFrictionFactor = 1) {
  const speed = 1.6 + (weight / 100) * 5.0;
  const velocity = deliveryVelocity(angle, speed);
  const result = simulateStonePath(
    { team, x: SHEET.deliveryX, y: 0, vx: velocity.vx, vy: velocity.vy, turn },
    stones,
    { iceFrictionFactor, maxSteps: 1600 },
  );
  return result;
}
