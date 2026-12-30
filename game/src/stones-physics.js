// stones-physics.js — granite on ice: sliding friction, the curl that bends a
// stone's line as it slows, and elastic stone-on-stone collisions.

import { PHYSICS, SHEET } from './config.js';

let nextStoneId = 1;

export function createStone(team, x, y, options = {}) {
  return {
    id: options.id ?? nextStoneId++,
    team,
    x, y,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    turn: options.turn ?? 0,        // +1 curls one way, -1 the other, 0 = none
    rotation: options.rotation ?? 0,
    inPlay: true,
    deliveredThisShot: false,
    thrownBy: options.thrownBy ?? team,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function isStoneMoving(stone) {
  return stone.inPlay && stoneSpeed(stone) > PHYSICS.stopSpeed;
}

export function anyStoneMoving(stones) {
  return stones.some(isStoneMoving);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x, stone.y);
}

export function isStoneInHouse(stone) {
  return stone.inPlay && distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius;
}

export function isStoneInFreeGuardZone(stone) {
  return stone.inPlay && stone.x > SHEET.hogLineX && stone.x < -SHEET.houseRadius
    && Math.abs(stone.y) <= SHEET.halfWidth;
}

export function isStoneOutOfPlay(stone) {
  const r = SHEET.stoneRadius;
  return Math.abs(stone.y) > SHEET.halfWidth + r
    || stone.x - r > SHEET.backLineX
    || stone.x < SHEET.hackX - 1.5;
}

// Lateral curl acceleration: a turning stone bends more as it slows down,
// which is why the last metres of a draw swing the most.
export function curlAcceleration(stone, sweeping) {
  if (!stone.turn) return 0;
  const speed = Math.max(stoneSpeed(stone), 0.25);
  let accel = PHYSICS.curlStrength * (1.35 / (speed + 0.55));
  if (sweeping) accel *= PHYSICS.sweepCurlFactor;
  return stone.turn * accel;
}

export function frictionDeceleration(iceFrictionFactor, sweeping) {
  let friction = PHYSICS.baseFriction * iceFrictionFactor;
  if (sweeping) friction *= PHYSICS.sweepFrictionFactor;
  return friction;
}

// Advance every stone one fixed step. options: { iceFrictionFactor,
// sweepingStoneId }. Returns collision events for sound and stats.
export function stepStonePhysics(stones, dt, options = {}) {
  const iceFactor = options.iceFrictionFactor ?? 1;
  const events = [];

  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const speed = stoneSpeed(stone);
    if (speed <= PHYSICS.stopSpeed) {
      stone.vx = 0; stone.vy = 0;
      continue;
    }
    const sweeping = options.sweepingStoneId === stone.id;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;

    // Curl acts perpendicular to travel, in the direction of the turn.
    const curl = curlAcceleration(stone, sweeping);
    stone.vx += -uy * curl * dt;
    stone.vy += ux * curl * dt;

    // Friction opposes travel and can stop the stone dead.
    const friction = frictionDeceleration(iceFactor, sweeping);
    const newSpeed = Math.max(0, stoneSpeed(stone) - friction * dt);
    if (newSpeed <= PHYSICS.stopSpeed) {
      stone.vx = 0; stone.vy = 0;
    } else {
      const scale = newSpeed / stoneSpeed(stone);
      stone.vx *= scale;
      stone.vy *= scale;
    }

    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.rotation += stone.turn * dt * 0.9;

    if (isStoneOutOfPlay(stone)) {
      stone.inPlay = false;
      stone.vx = 0; stone.vy = 0;
      events.push({ type: 'stone-out', stoneId: stone.id, team: stone.team });
    }
  }

  // Stone-on-stone: equal masses, near-elastic, momentum transfers across.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (!a.inPlay || !b.inPlay) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = SHEET.stoneRadius * 2;
      if (dist === 0 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;

      const relativeAlongNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relativeAlongNormal < 0) {
        const impulse = -(1 + PHYSICS.restitution) * relativeAlongNormal / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        events.push({
          type: 'collision',
          stoneId: a.id, otherStoneId: b.id,
          team: a.team, otherTeam: b.team,
          impactSpeed: -relativeAlongNormal,
          x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
        });
      }
    }
  }
  return events;
}

// Run a whole delivery forward without touching the real stones. Used for the
// aim preview, the AI planner and the automated physics tests.
export function simulateStonePath(start, stones, options = {}) {
  const ghost = createStone(start.team, start.x, start.y, {
    id: -999, vx: start.vx, vy: start.vy, turn: start.turn,
  });
  const clones = stones.filter((s) => s.inPlay).map((s) => ({ ...s }));
  const all = [ghost, ...clones];
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = options.dt ?? 1 / 120;
  const maxSteps = options.maxSteps ?? 2400;
  let firstCollision = null;
  let steps = 0;

  while (steps < maxSteps && anyStoneMoving(all)) {
    const events = stepStonePhysics(all, dt, {
      iceFrictionFactor: options.iceFrictionFactor ?? 1,
      sweepingStoneId: options.sweeping ? ghost.id : null,
    });
    steps++;
    if (steps % 6 === 0) points.push({ x: ghost.x, y: ghost.y });
    for (const event of events) {
      if (event.type === 'collision' && !firstCollision) {
        firstCollision = event;
        if (options.stopAtCollision) {
          points.push({ x: ghost.x, y: ghost.y });
          return { points, restStone: ghost, stonesAfter: clones, firstCollision, seconds: steps * dt };
        }
      }
    }
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, restStone: ghost, stonesAfter: clones, firstCollision, seconds: steps * dt };
}

// Speed a stone needs to slide `distance` metres and stop there.
export function speedToTravelDistance(distance, iceFrictionFactor = 1) {
  const friction = PHYSICS.baseFriction * iceFrictionFactor;
  return Math.sqrt(2 * friction * Math.max(distance, 0.05));
}

export function deliveryVelocity(angleRadians, speed) {
  return { vx: Math.cos(angleRadians) * speed, vy: Math.sin(angleRadians) * speed };
}
