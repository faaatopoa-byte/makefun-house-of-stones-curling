// Automated playtest for House of Stones: imports the real game modules and
// asserts the physics, sweeping, scoring, AI and bracket behave as designed.
// Run: node tests/physics-and-rules.test.mjs

import assert from 'node:assert/strict';
import { SHEET, weightToSpeed } from '../game/src/config.js';
import {
  createStone, deliveryVelocity, isStoneInHouse, simulateStonePath,
} from '../game/src/stones-physics.js';
import { determineHammerAfterEnd, scoreEnd } from '../game/src/scoring.js';
import { planShot } from '../game/src/shot-planner.js';
import { chooseAiShot } from '../game/src/ai-skipper.js';
import { createTournamentBracket, updateTournamentBracket } from '../game/src/tournament.js';
import { createPracticeDrill, scorePracticeStone } from '../game/src/practice-targets.js';

let passed = 0;
function check(name, condition, detail) {
  assert.ok(condition, `${name} — ${detail}`);
  passed++;
  console.log(`PASS ${name}: ${detail}`);
}

function deliver(team, plan, stones, options = {}) {
  const speed = weightToSpeed(plan.weight);
  const velocity = deliveryVelocity(plan.angle, speed);
  return simulateStonePath(
    { team, x: SHEET.deliveryX, y: 0, vx: velocity.vx, vy: velocity.vy, turn: plan.turn },
    stones,
    { iceFrictionFactor: options.iceFrictionFactor ?? 1, sweeping: options.sweeping ?? false },
  );
}

// 1. A planned draw stops inside the house, near the button.
{
  const plan = planShot('draw', 'red', [], { target: { x: -0.15, y: 0 }, turn: -1 });
  const result = deliver('red', plan, []);
  const rest = result.restStone;
  check('draw stops in house', isStoneInHouse(rest),
    `rest (${rest.x.toFixed(2)}, ${rest.y.toFixed(2)}), weight ${plan.weight}`);
  check('draw finishes near target', Math.hypot(rest.x + 0.15, rest.y) < 0.75,
    `error ${Math.hypot(rest.x + 0.15, rest.y).toFixed(2)} m`);
}

// 2. Curl actually bends the line: same delivery, opposite turns, mirrored rest.
{
  const base = { shotType: 'draw', weight: 26, angle: 0 };
  const left = deliver('red', { ...base, turn: -1 }, []);
  const right = deliver('red', { ...base, turn: 1 }, []);
  check('curl bends both ways',
    left.restStone.y < -0.12 && right.restStone.y > 0.12,
    `out-turn y=${left.restStone.y.toFixed(2)}, in-turn y=${right.restStone.y.toFixed(2)}`);
}

// 3. A planned takeout removes the opponent stone from the house.
{
  const target = createStone('yellow', 0.05, 0.1);
  const plan = planShot('takeout', 'red', [target], { target: { x: 0.05, y: 0.1 }, turn: 1 });
  const result = deliver('red', plan, [target]);
  const victim = result.stonesAfter[0];
  check('takeout connects', result.firstCollision !== null,
    `impact at (${result.firstCollision?.x.toFixed(2)}, ${result.firstCollision?.y.toFixed(2)})`);
  check('takeout clears the house', !isStoneInHouse(victim),
    `victim rest (${victim.x.toFixed(2)}, ${victim.y.toFixed(2)}), inPlay=${victim.inPlay}`);
}

// 4. Sweeping carries the stone farther and straightens its curl.
{
  const plan = { shotType: 'draw', weight: 8, angle: 0.02, turn: 1 };
  const dry = deliver('red', plan, []);
  const swept = deliver('red', plan, [], { sweeping: true });
  check('sweeping extends distance', swept.restStone.x > dry.restStone.x + 0.8,
    `dry x=${dry.restStone.x.toFixed(2)}, swept x=${swept.restStone.x.toFixed(2)}`);
  // At the same point down the sheet the swept stone has curled less: the
  // brushes straighten the line even though the stone carries much farther.
  const lateralAt = (result, x) => result.points.find((p) => p.x >= x)?.y ?? NaN;
  const dryY = lateralAt(dry, -3.6);
  const sweptY = lateralAt(swept, -3.6);
  check('sweeping reduces curl', Math.abs(sweptY) < Math.abs(dryY),
    `at x=-3.6 dry y=${dryY.toFixed(2)}, swept y=${sweptY.toFixed(2)}`);
}

// 5. Scoring: only the closest team counts, up to the opponent's best.
{
  const stones = [
    createStone('red', 0.1, 0),
    createStone('red', -0.4, 0.3),
    createStone('yellow', 0.7, -0.4),
    createStone('yellow', 0.2, 0.55),
    createStone('red', -3.0, 0), // guard, never counts
  ];
  const result = scoreEnd(stones);
  check('scoring counts two for red', result.scoringTeam === 'red' && result.points === 2,
    `scoringTeam=${result.scoringTeam}, points=${result.points}`);
  const blank = scoreEnd([createStone('red', -3, 0)]);
  check('blank end keeps hammer',
    blank.blank && determineHammerAfterEnd(blank, 'yellow') === 'yellow',
    `blank=${blank.blank}`);
  check('scoring team loses hammer',
    determineHammerAfterEnd(result, 'red') === 'yellow', 'hammer passes to yellow');
}

// 6. Guard stops in the free guard zone, freeze sticks near its target.
{
  const guardPlan = planShot('guard', 'red', [], { target: { x: -3.1, y: 0.15 }, turn: -1 });
  const guard = deliver('red', guardPlan, []).restStone;
  check('guard rests in front', guard.x > SHEET.hogLineX && guard.x < -SHEET.houseRadius,
    `guard rest x=${guard.x.toFixed(2)}`);
  const sitting = createStone('yellow', 0.1, -0.2);
  const freezePlan = planShot('freeze', 'red', [sitting], { target: { x: -0.19, y: -0.2 }, turn: 1 });
  const freeze = deliver('red', freezePlan, [sitting]).restStone;
  check('freeze ends near target', Math.hypot(freeze.x + 0.19, freeze.y + 0.2) < 0.8,
    `freeze rest (${freeze.x.toFixed(2)}, ${freeze.y.toFixed(2)})`);
}

// 7. AI skipper calls a takeout when the player holds shot rock late.
{
  const stones = [createStone('red', 0.08, 0), createStone('yellow', 0.8, 0.6)];
  const plan = chooseAiShot({
    stones, endNumber: 7, totalRed: 5, totalYellow: 4, hammerTeam: 'yellow',
    stonesLeftForTeam: 2, stonesThrownThisEnd: 12, iceFrictionFactor: 0.95,
    skill: 1, random: () => 0.5,
  });
  check('AI chooses takeout vs shot rock', plan.shotType === 'takeout',
    `plan=${plan.shotType}, reason="${plan.reason}"`);
  const guardPlan = chooseAiShot({
    stones: [createStone('yellow', 0.1, 0)], endNumber: 2, totalRed: 0, totalYellow: 0,
    hammerTeam: 'red', stonesLeftForTeam: 6, stonesThrownThisEnd: 3,
    iceFrictionFactor: 1, skill: 1, random: () => 0.5,
  });
  check('AI guards its own shot rock', guardPlan.shotType === 'guard',
    `plan=${guardPlan.shotType}`);
}

// 8. Tournament bracket advances on a win.
{
  const bracket = createTournamentBracket();
  updateTournamentBracket(bracket, true, '6–4');
  check('bracket advances to semi-final',
    bracket.round === 'SEMI-FINAL' && bracket.semiFinals[0].home.name === 'CRIMSON HOUSE',
    `round=${bracket.round}, SF home=${bracket.semiFinals[0].home.name}`);
  updateTournamentBracket(bracket, true, '5–3');
  updateTournamentBracket(bracket, true, '7–6');
  check('bracket crowns champion', bracket.round === 'CHAMPION'
    && bracket.champion.name === 'CRIMSON HOUSE', `champion=${bracket.champion.name}`);
}

// 9. Practice drill scores proximity.
{
  const drill = createPracticeDrill();
  const near = scorePracticeStone(drill, createStone('red', 0.05, 0.03));
  check('practice near stone scores high', near.points >= 85, `points=${near.points}`);
  const far = scorePracticeStone(drill, createStone('red', -4, 1.5));
  check('practice far stone scores zero', far.points === 0, `points=${far.points}`);
}

console.log(`\nAll ${passed} checks passed.`);
