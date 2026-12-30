// sweeping.js — the brush work: sweeping warms the ice in front of a stone,
// cutting friction so it travels farther and straightening its curl. The
// skipper's calls (HARD! / YES! / WHOA!) tell the sweepers what to do.

import { PHYSICS } from './config.js';
import { frictionDeceleration, stoneSpeed } from './stones-physics.js';

// How much farther a swept stone carries versus an unswept one, in metres,
// for the readout the player sees while sweeping.
export function extraCarryFromSweeping(stone, iceFrictionFactor = 1) {
  const speed = stoneSpeed(stone);
  const dry = frictionDeceleration(iceFrictionFactor, false);
  const swept = frictionDeceleration(iceFrictionFactor, true);
  return (speed * speed) / (2 * swept) - (speed * speed) / (2 * dry);
}

// The skipper reads the stone's line and weight and shouts the call.
export function sweepCallForStone(stone, target, options = {}) {
  if (!stone || stoneSpeed(stone) < 0.2) return { call: '—', urgency: 0 };
  const distanceLeft = Math.hypot(target.x - stone.x, target.y - stone.y);
  const speed = stoneSpeed(stone);
  const carryDry = (speed * speed) / (2 * PHYSICS.baseFriction);
  const lateralError = Math.abs(stone.y - target.y);

  if (options.shotType === 'takeout') {
    return speed > 3.2
      ? { call: 'WHOA!', urgency: 0.2, reason: 'weight is plenty for the hit' }
      : { call: 'HARD!', urgency: 1, reason: 'keep the takeout weight up' };
  }
  if (carryDry < distanceLeft - 0.35) {
    return { call: 'HARD!', urgency: 1, reason: 'stone is dying short of the target' };
  }
  if (carryDry < distanceLeft + 0.25) {
    return { call: 'YES!', urgency: 0.6, reason: 'sweep it home, hold the line' };
  }
  if (lateralError > 0.45) {
    return { call: 'YES!', urgency: 0.7, reason: 'sweep to straighten the curl' };
  }
  return { call: 'WHOA!', urgency: 0.1, reason: 'weight and line are good' };
}

// Sweepers tire: stamina drains while brushing and refills between shots.
export function createSweeperPair() {
  return { stamina: 100, strokes: 0, sweeping: false };
}

export function updateSweeperStamina(pair, dt, isSweeping) {
  if (isSweeping) {
    pair.stamina = Math.max(0, pair.stamina - dt * 16);
    pair.strokes += dt * 3.2;
  } else {
    pair.stamina = Math.min(100, pair.stamina + dt * 7);
  }
  pair.sweeping = isSweeping && pair.stamina > 1;
  return pair;
}

export function sweepEffectiveness(pair) {
  return pair.stamina > 25 ? 1 : 0.45 + pair.stamina / 50;
}
