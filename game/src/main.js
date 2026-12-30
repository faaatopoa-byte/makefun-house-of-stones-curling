// main.js — House of Stones game loop and state machine: championship match
// against the AI skipper (8 ends, hammer, free guard zone), practice target
// drill, tournament bracket, sweeping, replay and synthesized sound.

import {
  SHEET, TEAMS, iceConditionForEnd, screenToWorldX, screenToWorldY,
  weightToSpeed,
} from './config.js';
import {
  anyStoneMoving, createStone, deliveryVelocity, isStoneInFreeGuardZone,
  isStoneInHouse, simulateStonePath, stepStonePhysics, stoneSpeed,
} from './stones-physics.js';
import {
  currentShotRock, determineHammerAfterEnd, findFreeGuardZoneViolation,
  isHogLineViolation, matchWinner, scoreEnd,
} from './scoring.js';
import { aimPreviewPoints, defaultTargetForShotType, estimateWeightForShot, planShot } from './shot-planner.js';
import { aiReactionText, aiStateForPhase, aiSweepDecision, chooseAiShot } from './ai-skipper.js';
import { createSweeperPair, sweepCallForStone, updateSweeperStamina } from './sweeping.js';
import { createTournamentBracket, playerOpponent, updateTournamentBracket } from './tournament.js';
import { createPlayerStats, recordShotOutcome, recordSweepStrokes } from './player-stats.js';
import {
  advanceReplayPlayback, hasReplay, recordReplayPoint, startReplayPlayback,
  startReplayRecording, createReplayRecorder,
} from './replay.js';
import { createPracticeDrill, currentPracticeTarget, scorePracticeStone } from './practice-targets.js';
import { CurlingAudio } from './audio-synth.js';
import { drawIceSheet } from './ice-sheet.js';
import {
  drawAimPreview, drawBrushTrail, drawImpactBurst, drawReplayGhost,
  drawStones, drawSweepers,
} from './render-stones.js';
import {
  SHOT_BUTTONS, drawBottomPanels, drawCentreBanner, drawHelpOverlay,
  drawPracticeTargets, drawTopScoreboard, drawTournamentBracket,
} from './hud-scoreboard.js';
import { CONTROL_HELP, attachInputControls } from './input-controls.js';
import { stageScreenshotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new CurlingAudio();

const state = createInitialState();

function createInitialState() {
  return {
    mode: 'match',
    view: 'match',
    phase: 'aim',           // aim | ai-thinking | moving | between | end-summary | match-over | staged
    time: 0,
    stones: [],
    endNumber: 1,
    hammerTeam: 'yellow',
    currentTeam: 'red',
    scoreByEnd: { red: [], yellow: [] },
    totals: { red: 0, yellow: 0 },
    stonesLeft: { red: 8, yellow: 8 },
    stonesThrownThisEnd: 0,
    shotType: 'draw',
    weight: 25,
    turn: -1,
    aimAngle: 0,
    target: { x: -0.15, y: 0 },
    releaseNeedle: 0.5,
    shotClock: 30,
    ice: iceConditionForEnd(1),
    aiPlan: null,
    aiState: 'READ ICE',
    aiThinkSeconds: 0,
    sweepCall: { call: '—', urgency: 0 },
    sweepers: createSweeperPair(),
    sweeping: false,
    sweepHeld: false,
    sweepTrail: [],
    movingStoneId: null,
    impact: null,
    impactSeconds: 0,
    message: '',
    stats: createPlayerStats(),
    bracket: createTournamentBracket(),
    practice: createPracticeDrill(),
    recorder: createReplayRecorder(),
    replayGhostPoint: null,
    showReplayTrail: false,
    showAimPreview: false,
    previewFromMoving: false,
    paused: false,
    helpOpen: false,
    banner: null,
    betweenSeconds: 0,
    shotInProgress: null,
    stonesBeforeShot: [],
    touchedStoneInPlay: false,
    deliverySeconds: 0,
    opponentSkill: 0.72,
  };
}

// ---------- match flow ----------

function startMatch() {
  state.mode = 'match';
  state.view = 'match';
  state.endNumber = 1;
  state.hammerTeam = 'yellow'; // Frost starts with hammer; player throws first
  state.scoreByEnd = { red: [], yellow: [] };
  state.totals = { red: 0, yellow: 0 };
  const opponent = playerOpponent(state.bracket);
  state.opponentSkill = opponent ? opponent.skill : 0.72;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.stonesLeft = { red: SHEET.stonesPerTeamPerEnd, yellow: SHEET.stonesPerTeamPerEnd };
  state.stonesThrownThisEnd = 0;
  state.ice = iceConditionForEnd(state.endNumber);
  state.sweepTrail = [];
  state.impact = null;
  state.banner = null;
  state.currentTeam = state.hammerTeam === 'red' ? 'yellow' : 'red';
  beginTurn();
}

function beginTurn() {
  state.shotClock = 30;
  state.sweeping = false;
  state.movingStoneId = null;
  state.sweepCall = { call: '—', urgency: 0 };
  if (state.mode === 'practice') {
    state.currentTeam = 'red';
    state.phase = 'aim';
    const target = currentPracticeTarget(state.practice);
    selectShotType('draw', { x: target.x, y: target.y });
    return;
  }
  if (state.currentTeam === 'yellow') {
    state.aiPlan = chooseAiShot(aiContext());
    state.shotType = state.aiPlan.shotType;
    state.weight = state.aiPlan.weight;
    state.turn = state.aiPlan.turn;
    state.target = state.aiPlan.target;
    state.aimAngle = state.aiPlan.angle;
    state.phase = 'ai-thinking';
    state.aiThinkSeconds = 0;
    state.aiState = 'READ ICE';
  } else {
    // Show what Frost is lining up next while the player aims.
    state.aiPlan = chooseAiShot(aiContext());
    state.aiState = 'READ ICE';
    state.phase = 'aim';
    selectShotType(state.shotType);
  }
}

function aiContext() {
  return {
    stones: state.stones,
    endNumber: state.endNumber,
    totalRed: state.totals.red,
    totalYellow: state.totals.yellow,
    hammerTeam: state.hammerTeam,
    stonesLeftForTeam: state.stonesLeft.yellow,
    stonesThrownThisEnd: state.stonesThrownThisEnd,
    iceFrictionFactor: state.ice.frictionFactor,
    skill: state.opponentSkill,
  };
}

function selectShotType(shotType, forcedTarget = null) {
  state.shotType = shotType;
  state.target = forcedTarget ?? defaultTargetForShotType(shotType, state.stones, state.currentTeam);
  state.weight = estimateWeightForShot(shotType, state.target, state.ice.frictionFactor);
  if (state.target.y > 0.25) state.turn = -1;
  else if (state.target.y < -0.25) state.turn = 1;
  refreshAimAngle();
}

function refreshAimAngle() {
  const plan = planShot(state.shotType, state.currentTeam, state.stones, {
    target: state.target,
    turn: state.turn,
    weight: state.weight,
    iceFrictionFactor: state.ice.frictionFactor,
  });
  state.aimAngle = plan.angle;
}

function deliverCurrentShot() {
  const team = state.currentTeam;
  const releaseError = team === 'red' && state.mode === 'match'
    ? (state.releaseNeedle - 0.5) * 7
    : 0;
  const weight = Math.max(2, Math.min(100, state.weight + releaseError));
  const speed = weightToSpeed(weight);
  const velocity = deliveryVelocity(state.aimAngle, speed);
  const stone = createStone(team, SHEET.deliveryX, 0, {
    vx: velocity.vx, vy: velocity.vy, turn: state.turn,
  });
  stone.deliveredThisShot = true;
  state.stonesBeforeShot = state.stones.map((s) => ({ ...s }));
  state.stones.push(stone);
  state.movingStoneId = stone.id;
  state.shotInProgress = { team, shotType: state.shotType, target: { ...state.target } };
  state.touchedStoneInPlay = false;
  state.deliverySeconds = 0;
  state.sweepTrail = [];
  state.impact = null;
  if (state.mode === 'match') state.stonesLeft[team]--;
  startReplayRecording(state.recorder, team, state.shotType);
  state.phase = 'moving';
  audio.ensureStarted();
  audio.playReleaseWhistle();
  state.message = team === 'red'
    ? 'Stone away! Hold SPACE to sweep it home.'
    : `Frost delivers the ${state.shotType}…`;
}

function resolveShot() {
  const shot = state.shotInProgress;
  const delivered = state.stones.find((s) => s.id === state.movingStoneId);
  state.sweeping = false;
  audio.setStoneRumble(0);
  audio.setBrushSwish(false);
  state.aiState = aiStateForPhase('between', 0);

  if (delivered && state.mode === 'match') {
    if (isHogLineViolation(delivered, state.touchedStoneInPlay)) {
      delivered.inPlay = false;
      state.message = 'Hog line violation — stone removed.';
    }
    const guardViolation = findFreeGuardZoneViolation(
      state.stonesBeforeShot, state.stones, shot.team, state.stonesThrownThisEnd + 1,
    );
    if (guardViolation) {
      const restored = state.stones.find((s) => s.id === guardViolation.id);
      if (restored) {
        restored.x = guardViolation.x;
        restored.y = guardViolation.y;
        restored.inPlay = true;
      }
      delivered.inPlay = false;
      state.message = 'Free guard zone! Guard restored, delivered stone removed.';
    }
  }

  if (delivered) {
    recordShotOutcome(state.stats, shot.team, {
      shotType: shot.shotType,
      made: judgeShotMade(shot, delivered),
    });
  }
  recordSweepStrokes(state.stats, shot.team, Math.round(state.sweepers.strokes));
  state.sweepers.strokes = 0;
  state.stonesThrownThisEnd++;

  if (state.mode === 'practice') {
    if (delivered) scorePracticeStone(state.practice, delivered);
    state.phase = 'between';
    state.betweenSeconds = 0;
    return;
  }

  const endFinished = state.stonesLeft.red === 0 && state.stonesLeft.yellow === 0;
  if (endFinished) {
    finishEnd();
  } else {
    state.phase = 'between';
    state.betweenSeconds = 0;
  }
}

function judgeShotMade(shot, delivered) {
  if (!delivered.inPlay) return shot.shotType === 'takeout' && opponentHouseCountDropped();
  switch (shot.shotType) {
    case 'draw': return isStoneInHouse(delivered);
    case 'guard': return isStoneInFreeGuardZone(delivered);
    case 'freeze': return Math.hypot(delivered.x - shot.target.x, delivered.y - shot.target.y) < 0.55;
    case 'takeout': return opponentHouseCountDropped();
    default: return false;
  }
}

function opponentHouseCountDropped() {
  const shot = state.shotInProgress;
  const opponent = shot.team === 'red' ? 'yellow' : 'red';
  const before = state.stonesBeforeShot.filter((s) => s.team === opponent && isStoneInHouse(s)).length;
  const after = state.stones.filter((s) => s.team === opponent && isStoneInHouse(s)).length;
  return after < before;
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.scoreByEnd.red[state.endNumber - 1] = result.scoringTeam === 'red' ? result.points : 0;
  state.scoreByEnd.yellow[state.endNumber - 1] = result.scoringTeam === 'yellow' ? result.points : 0;
  if (result.scoringTeam) state.totals[result.scoringTeam] += result.points;
  const previousHammer = state.hammerTeam;
  state.hammerTeam = determineHammerAfterEnd(result, previousHammer);
  state.aiState = 'REACT';

  const winner = matchWinner(state.totals.red, state.totals.yellow, state.endNumber);
  if (winner === 'extra-end') {
    state.banner = {
      title: 'TIED — EXTRA END',
      subtitle: `End ${state.endNumber}: ${describeResult(result)} ${aiReactionText(result)} Click or Enter for the extra end.`,
    };
    state.phase = 'end-summary';
    state.pendingExtraEnd = true;
  } else if (winner) {
    const playerWon = winner === 'red';
    const scoreText = `${state.totals.red}–${state.totals.yellow}`;
    updateTournamentBracket(state.bracket, playerWon, scoreText);
    state.banner = {
      title: playerWon ? '🏆 YOU WIN THE MATCH' : 'FROST TAKES IT',
      subtitle: `Final ${scoreText}. Bracket: ${state.bracket.round}. ${aiReactionText(result)} Click or Enter to continue.`,
    };
    state.phase = 'match-over';
    audio.playCrowdSwell(playerWon);
  } else {
    state.banner = {
      title: result.blank ? 'BLANK END' : `${TEAMS[result.scoringTeam].name} +${result.points}`,
      subtitle: `${describeResult(result)} Hammer: ${TEAMS[state.hammerTeam].name}. ${aiReactionText(result)} Click or Enter for end ${state.endNumber + 1}.`,
    };
    state.phase = 'end-summary';
    state.pendingExtraEnd = false;
    if (result.points >= 2) audio.playCrowdSwell(true);
  }
}

function describeResult(result) {
  if (result.blank) return 'No stone counted.';
  return `${TEAMS[result.scoringTeam].name} scores ${result.points} (RED ${state.totals.red} – GOLD ${state.totals.yellow}).`;
}

function advanceAfterBanner() {
  if (state.phase === 'match-over') {
    if (state.bracket.round === 'ELIMINATED' || state.bracket.round === 'CHAMPION' || state.bracket.round === 'RUNNER-UP') {
      state.bracket = createTournamentBracket();
    }
    startMatch();
    return;
  }
  if (state.pendingExtraEnd) {
    state.endNumber++;
    state.pendingExtraEnd = false;
  } else {
    state.endNumber++;
  }
  startEnd();
}

function startPractice() {
  state.mode = 'practice';
  state.view = 'match';
  state.practice = createPracticeDrill();
  state.stones = [];
  state.ice = iceConditionForEnd(2);
  state.aiPlan = {
    shotType: 'draw',
    reason: 'Coach Frost: "Aim wide of the button and let the curl bring it home."',
    readSummary: 'Drill: 10 stones · called targets · proximity points',
  };
  state.aiState = 'READ ICE';
  state.message = 'Target drill: draw to the called rings.';
  beginTurn();
}

// ---------- update ----------

function update(dt) {
  if (state.phase === 'staged' || state.paused || state.helpOpen) return;
  state.time += dt;

  if (state.recorder.playing) {
    state.replayGhostPoint = advanceReplayPlayback(state.recorder, dt);
  }
  if (state.impact) {
    state.impactSeconds += dt;
    if (state.impactSeconds > 0.9) state.impact = null;
  }

  if (state.view === 'bracket') return;

  if (state.phase === 'aim') {
    state.shotClock -= dt;
    state.releaseNeedle = 0.5 + Math.sin(state.time * 2.6) * 0.48;
    if (state.shotClock <= 0) deliverCurrentShot();
  } else if (state.phase === 'ai-thinking') {
    state.aiThinkSeconds += dt;
    state.shotClock -= dt;
    state.aiState = aiStateForPhase('ai-thinking', state.aiThinkSeconds);
    if (state.aiThinkSeconds >= 2.1) deliverCurrentShot();
  } else if (state.phase === 'moving') {
    updateMovingStones(dt);
  } else if (state.phase === 'between') {
    state.betweenSeconds += dt;
    if (state.betweenSeconds >= 1.15) {
      if (state.mode === 'practice') {
        if (state.practice.finished) {
          state.message = 'Drill complete. Press T to run it again, C for championship.';
          state.phase = 'aim';
        } else {
          beginTurn();
        }
      } else {
        state.currentTeam = state.currentTeam === 'red' ? 'yellow' : 'red';
        beginTurn();
      }
    }
  }
}

function updateMovingStones(dt) {
  const delivered = state.stones.find((s) => s.id === state.movingStoneId);
  const wantSweep = delivered && stoneSpeed(delivered) > 0.15 && (
    (state.shotInProgress.team === 'red' && state.sweepHeld)
    || (state.shotInProgress.team === 'yellow' && aiSweepDecision(delivered, state.shotInProgress.target))
  );
  updateSweeperStamina(state.sweepers, dt, Boolean(wantSweep));
  state.sweeping = Boolean(wantSweep) && state.sweepers.stamina > 1;

  const subSteps = Math.max(1, Math.round(dt / (1 / 240)));
  const subDt = dt / subSteps;
  for (let i = 0; i < subSteps; i++) {
    const events = stepStonePhysics(state.stones, subDt, {
      iceFrictionFactor: state.ice.frictionFactor,
      sweepingStoneId: state.sweeping ? state.movingStoneId : null,
    });
    for (const event of events) {
      if (event.type === 'collision') {
        state.touchedStoneInPlay = true;
        state.impact = { x: event.x, y: event.y };
        state.impactSeconds = 0;
        audio.playStoneClack(event.impactSpeed);
      }
    }
  }

  state.deliverySeconds += dt;
  if (delivered) {
    recordReplayPoint(state.recorder, delivered, state.deliverySeconds);
    if (state.sweeping) {
      const last = state.sweepTrail[state.sweepTrail.length - 1];
      if (!last || Math.hypot(delivered.x - last.x, delivered.y - last.y) > 0.14) {
        state.sweepTrail.push({ x: delivered.x, y: delivered.y });
      }
    }
    state.sweepCall = sweepCallForStone(delivered, state.shotInProgress.target, {
      shotType: state.shotInProgress.shotType,
    });
    audio.setStoneRumble(stoneSpeed(delivered));
    audio.setBrushSwish(state.sweeping);
  }

  if (!anyStoneMoving(state.stones)) {
    resolveShot();
  }
}

// ---------- render ----------

function currentAimPreview() {
  if (state.previewFromMoving) {
    const moving = state.stones.find((s) => s.id === state.movingStoneId);
    if (!moving) return null;
    return simulateStonePath(
      { team: moving.team, x: moving.x, y: moving.y, vx: moving.vx, vy: moving.vy, turn: moving.turn },
      state.stones.filter((s) => s.id !== moving.id),
      { iceFrictionFactor: state.ice.frictionFactor, sweeping: true },
    );
  }
  const showPreview = state.phase === 'aim' || state.showAimPreview
    || (state.phase === 'ai-thinking' && state.aiState === 'AIM');
  if (!showPreview) return null;
  return aimPreviewPoints(
    state.currentTeam, state.aimAngle, state.weight, state.turn,
    state.stones, state.ice.frictionFactor,
  );
}

function render() {
  drawIceSheet(ctx, state);
  drawPracticeTargets(ctx, state);
  drawBrushTrail(ctx, state.sweepTrail);
  if (state.showReplayTrail || state.recorder.playing || (hasReplay(state.recorder) && state.phase === 'aim')) {
    drawReplayGhost(ctx, state.recorder, state.recorder.playing ? state.replayGhostPoint : state.replayGhostPoint);
  }
  const preview = currentAimPreview();
  if (preview) drawAimPreview(ctx, preview, state.target, state.shotType);
  const shotRock = currentShotRock(state.stones);
  drawStones(ctx, state.stones, {
    shotStoneId: shotRock ? shotRock.id : null,
    movingStoneId: state.movingStoneId,
  });
  const moving = state.stones.find((s) => s.id === state.movingStoneId);
  if (moving && (state.phase === 'moving' || state.phase === 'staged')) {
    drawSweepers(ctx, moving, state.sweeping, state.time, moving.team);
  }
  if (state.impact) drawImpactBurst(ctx, state.impact);
  drawTopScoreboard(ctx, state);
  drawBottomPanels(ctx, state);
  if (state.view === 'bracket') drawTournamentBracket(ctx, state);
  if (state.banner && (state.phase === 'end-summary' || state.phase === 'match-over')) {
    drawCentreBanner(ctx, state.banner.title, state.banner.subtitle);
  }
  if (state.paused) drawCentreBanner(ctx, '⏸ PAUSED', 'Press P to resume. The ice waits for no one — well, except now.');
  if (state.helpOpen) drawHelpOverlay(ctx, CONTROL_HELP);
}

// ---------- input ----------

function handleKey(key) {
  audio.ensureStarted();
  if (key === 'h') { state.helpOpen = !state.helpOpen; return; }
  if (key === 'p') { state.paused = !state.paused; return; }
  if (key === 'm') {
    state.message = audio.toggleMute() ? 'Sound muted (M).' : 'Sound on (M).';
    return;
  }
  if (key === 'b') { state.view = state.view === 'bracket' ? 'match' : 'bracket'; return; }
  if (key === 't') { startPractice(); return; }
  if (key === 'c') { startMatch(); return; }
  if (key === 'r') {
    if (startReplayPlayback(state.recorder)) {
      state.showReplayTrail = true;
      state.message = 'Replaying the last delivery line.';
    }
    return;
  }
  if (key === 'enter') {
    if (state.phase === 'end-summary' || state.phase === 'match-over') advanceAfterBanner();
    else if (state.phase === 'aim') deliverCurrentShot();
    return;
  }
  if (state.phase !== 'aim') return;
  const shotByKey = { 1: 'draw', 2: 'takeout', 3: 'guard', 4: 'freeze' };
  if (shotByKey[key]) selectShotType(shotByKey[key]);
  else if (key === 'a') { state.turn = -1; refreshAimAngle(); }
  else if (key === 'd') { state.turn = 1; refreshAimAngle(); }
  else if (key === 'w') state.weight = Math.min(100, state.weight + 2);
  else if (key === 's') state.weight = Math.max(2, state.weight - 2);
}

attachInputControls(canvas, {
  onAimMove(screenX, screenY) {
    if (state.phase !== 'aim' || state.view === 'bracket') return;
    const worldX = screenToWorldX(screenX);
    const worldY = screenToWorldY(screenY);
    if (worldX < -6.2 || worldX > 2.2 || Math.abs(worldY) > 2.3) return;
    state.target = { x: worldX, y: worldY };
    refreshAimAngle();
  },
  onPointerDown(screenX, screenY) {
    audio.ensureStarted();
    if (state.phase === 'end-summary' || state.phase === 'match-over') {
      advanceAfterBanner();
      return;
    }
    for (const button of SHOT_BUTTONS) {
      if (screenX >= button.x && screenX <= button.x + button.width
        && screenY >= button.y && screenY <= button.y + button.height) {
        if (state.phase === 'aim') selectShotType(button.shotType);
        return;
      }
    }
    if (state.phase === 'aim') deliverCurrentShot();
    else if (state.phase === 'moving') state.sweepHeld = true;
  },
  onPointerUp() {
    state.sweepHeld = false;
  },
  onWeightWheel(delta) {
    if (state.phase === 'aim') {
      state.weight = Math.max(2, Math.min(100, state.weight + delta));
    }
  },
  onSweepKey(held) {
    state.sweepHeld = held;
    if (held) audio.ensureStarted();
  },
  onKey: handleKey,
});

// ---------- boot ----------

const params = new URLSearchParams(window.location.search);
const stagedShot = params.get('shot');
if (stagedShot && stageScreenshotScene(state, stagedShot)) {
  if (state.phase === 'staged' && !state.previewFromMoving) {
    refreshAimAngle();
  }
} else {
  startMatch();
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
