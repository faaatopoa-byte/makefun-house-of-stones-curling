// hud-scoreboard.js — everything readable around the sheet: end and hammer,
// the score-by-end table, stones left, shot clock, shot-type buttons, the
// weight and release meters, the AI skipper's plan, ice condition, player
// stats, the tournament bracket and the practice drill panel.

import { GAME_SUBTITLE, GAME_TITLE, SHOT_TYPES, TEAMS, worldToScreenX, worldToScreenY } from './config.js';
import { roundRect } from './ice-sheet.js';
import { summarisePlayerStats } from './player-stats.js';
import { currentPracticeTarget, practiceGrade } from './practice-targets.js';

const PANEL_FILL = 'rgba(10,26,48,0.92)';
const PANEL_EDGE = 'rgba(120,180,240,0.45)';
const INK = '#eaf3fd';
const DIM = '#9db9d9';

export const SHOT_BUTTONS = SHOT_TYPES.map((shot, index) => ({
  shotType: shot.id,
  x: 28 + index * 106,
  y: 600,
  width: 100,
  height: 40,
}));

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = PANEL_FILL;
  roundRect(ctx, x, y, width, height, 12);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 14, color = DIM, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines++;
  }
  return lines;
}

export function drawTopScoreboard(ctx, state) {
  panel(ctx, 12, 8, 1256, 80);
  // Title block.
  label(ctx, GAME_TITLE, 28, 40, 27, '#ffffff', 'left', 900);
  label(ctx, GAME_SUBTITLE + (state.mode === 'practice' ? ' · PRACTICE' : ''), 28, 64, 15, '#ffd23f');
  label(ctx, state.bracket ? state.bracket.round : '', 28, 82, 12, DIM);

  // End + hammer.
  const endText = state.mode === 'practice' ? 'DRILL' : `END ${state.endNumber} / 8`;
  label(ctx, endText, 330, 42, 26, '#ffffff', 'left', 900);
  const hammerTeam = TEAMS[state.hammerTeam];
  ctx.fillStyle = hammerTeam.handle;
  ctx.beginPath();
  ctx.arc(338, 63, 9, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, `HAMMER: ${state.hammerTeam === 'red' ? 'CRIMSON' : 'GOLDEN'}`, 354, 69, 16, INK, 'left', 800);

  drawScoreByEndTable(ctx, state, 578, 16);

  // Stones left + shot clock.
  label(ctx, 'STONES LEFT', 1036, 30, 13, DIM);
  drawStonePips(ctx, state.stonesLeft.red, TEAMS.red.handle, 1036, 46);
  drawStonePips(ctx, state.stonesLeft.yellow, TEAMS.yellow.handle, 1036, 68);
  label(ctx, 'RED', 1170, 52, 13, INK);
  label(ctx, 'GOLD', 1170, 74, 13, INK);
  const clock = Math.max(0, Math.ceil(state.shotClock));
  label(ctx, `⏱ ${clock}s`, 1236, 34, 19, clock <= 8 ? '#ff7b7b' : '#ffffff', 'right', 900);
}

function drawStonePips(ctx, count, color, x, y) {
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i < count ? color : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(x + i * 16, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreByEndTable(ctx, state, x, y) {
  const colWidth = 38;
  label(ctx, 'END', x, y + 14, 12, DIM, 'center');
  for (let end = 1; end <= 8; end++) {
    const cx = x + 34 + (end - 1) * colWidth + colWidth / 2;
    const isCurrent = end === state.endNumber && state.mode === 'match';
    if (isCurrent) {
      ctx.fillStyle = 'rgba(255,210,63,0.25)';
      roundRect(ctx, cx - colWidth / 2 + 2, y, colWidth - 4, 62, 6);
      ctx.fill();
    }
    label(ctx, String(end), cx, y + 14, 13, isCurrent ? '#ffd23f' : DIM, 'center', 800);
    const redScore = state.scoreByEnd.red[end - 1];
    const yellowScore = state.scoreByEnd.yellow[end - 1];
    label(ctx, redScore === undefined ? '·' : String(redScore), cx, y + 36, 16, '#ff8fa0', 'center', 800);
    label(ctx, yellowScore === undefined ? '·' : String(yellowScore), cx, y + 58, 16, '#ffd23f', 'center', 800);
  }
  const totalX = x + 34 + 8 * colWidth + 26;
  label(ctx, 'TOT', totalX, y + 14, 12, DIM, 'center');
  label(ctx, String(state.totals.red), totalX, y + 36, 19, '#ffffff', 'center', 900);
  label(ctx, String(state.totals.yellow), totalX, y + 58, 19, '#ffffff', 'center', 900);
  label(ctx, 'RED', x, y + 36, 12, '#ff8fa0', 'center', 800);
  label(ctx, 'GOLD', x, y + 58, 12, '#ffd23f', 'center', 800);
}

export function drawBottomPanels(ctx, state) {
  drawShotPanel(ctx, state);
  drawSkipperPanel(ctx, state);
  if (state.mode === 'practice') drawPracticePanel(ctx, state);
  else drawIceAndStatsPanel(ctx, state);
}

function drawShotPanel(ctx, state) {
  panel(ctx, 12, 566, 446, 146);
  const turnLabel = state.currentTeam === 'red' ? 'YOUR SHOT — A. Vale (RED)' : 'GOLD TO THROW — M. Frost';
  label(ctx, state.mode === 'practice' ? 'PRACTICE DELIVERY' : turnLabel, 28, 592, 16, '#ffffff', 'left', 900);
  for (const button of SHOT_BUTTONS) {
    const shot = SHOT_TYPES.find((s) => s.id === button.shotType);
    const selected = state.shotType === button.shotType;
    ctx.fillStyle = selected ? '#ffd23f' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, button.x, button.y, button.width, button.height, 9);
    ctx.fill();
    label(ctx, `${shot.key} ${shot.label}`, button.x + button.width / 2, button.y + 26, 16,
      selected ? '#3a2c00' : INK, 'center', 900);
  }
  const selectedShot = SHOT_TYPES.find((s) => s.id === state.shotType);
  label(ctx, selectedShot ? selectedShot.blurb : '', 28, 656, 14, DIM);
  const turnText = state.turn > 0 ? 'IN-TURN ↷ curls right' : 'OUT-TURN ↶ curls left';
  label(ctx, turnText, 442, 656, 14, '#ffd23f', 'right', 800);

  // Weight meter with curling zones.
  const meterX = 28;
  const meterY = 676;
  const meterWidth = 238;
  const zones = [
    { to: 0.16, color: '#7fb3e0', text: 'GUARD' },
    { to: 0.38, color: '#57c785', text: 'DRAW' },
    { to: 0.62, color: '#ffd23f', text: 'HIT' },
    { to: 1, color: '#ff7b54', text: 'TAKEOUT' },
  ];
  let zoneStart = 0;
  for (const zone of zones) {
    ctx.fillStyle = zone.color;
    ctx.fillRect(meterX + zoneStart * meterWidth, meterY, (zone.to - zoneStart) * meterWidth, 16);
    label(ctx, zone.text, meterX + ((zoneStart + zone.to) / 2) * meterWidth, meterY + 30, 11, DIM, 'center', 800);
    zoneStart = zone.to;
  }
  const needleX = meterX + (state.weight / 100) * meterWidth;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(needleX, meterY - 6);
  ctx.lineTo(needleX - 6, meterY - 15);
  ctx.lineTo(needleX + 6, meterY - 15);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(needleX - 1.5, meterY - 4, 3, 24);
  label(ctx, `WEIGHT ${Math.round(state.weight)}`, meterX + meterWidth + 12, meterY + 14, 16, '#ffffff', 'left', 900);

  // Release timing: deliver while the needle sits in the green.
  label(ctx, 'RELEASE', 376, meterY + 2, 12, DIM, 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(376, meterY + 6, 66, 9);
  ctx.fillStyle = '#57c785';
  ctx.fillRect(376 + 26, meterY + 6, 14, 9);
  const releaseX = 376 + (state.releaseNeedle ?? 0.5) * 66;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(releaseX - 1.5, meterY + 3, 3, 15);
}

function drawSkipperPanel(ctx, state) {
  panel(ctx, 470, 566, 392, 146);
  label(ctx, 'AI SKIPPER — M. Frost', 486, 592, 16, '#ffd23f', 'left', 900);
  const plan = state.aiPlan;
  if (plan) {
    label(ctx, `STATE: ${state.aiState}`, 846, 592, 14, '#7fe0c3', 'right', 900);
    label(ctx, `PLAN: ${plan.shotType.toUpperCase()}`, 486, 618, 19, '#ffffff', 'left', 900);
    ctx.font = '400 15px system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    wrapText(ctx, plan.reason, 486, 640, 360, 19, 2);
    if (plan.readSummary) label(ctx, plan.readSummary, 486, 682, 13, DIM);
  } else {
    label(ctx, 'Reading the ice…', 486, 620, 16, INK);
  }
  // Sweep call + stamina.
  const call = state.sweepCall?.call ?? '—';
  const callColor = call === 'HARD!' ? '#ff7b54' : call === 'YES!' ? '#ffd23f' : '#7fe0c3';
  label(ctx, `SWEEP CALL: ${call}`, 486, 704, 17, callColor, 'left', 900);
  label(ctx, 'SWEEPER STAMINA', 668, 704, 12, DIM, 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(668, 690, 178, 0); // spacer keeps layout honest
  ctx.fillRect(790, 692, 56, 10);
  ctx.fillStyle = state.sweepers.stamina > 30 ? '#57c785' : '#ff7b54';
  ctx.fillRect(790, 692, 56 * (state.sweepers.stamina / 100), 10);
}

function drawIceAndStatsPanel(ctx, state) {
  panel(ctx, 874, 566, 394, 146);
  label(ctx, 'ICE CONDITION', 890, 592, 15, '#7fc4f0', 'left', 900);
  label(ctx, `${state.ice.pebble} · frost ${state.ice.frost}% · speed ${state.ice.speed.toFixed(1)}s`, 890, 614, 15, INK);
  label(ctx, 'PLAYER STATS', 890, 640, 15, '#7fc4f0', 'left', 900);
  const red = summarisePlayerStats(state.stats.red, { draw: 71, takeout: 64, guard: 78, sweep: 16 });
  const gold = summarisePlayerStats(state.stats.yellow, { draw: 69, takeout: 67, guard: 72, sweep: 13 });
  label(ctx, `Vale  draw ${red.drawPct}% · takeout ${red.takeoutPct}% · sweep ${red.sweepPower} · ★${red.rating}`, 890, 662, 15, '#ff8fa0');
  label(ctx, `Frost draw ${gold.drawPct}% · takeout ${gold.takeoutPct}% · sweep ${gold.sweepPower} · ★${gold.rating}`, 890, 684, 15, '#ffd23f');
  label(ctx, state.message || 'Mouse aim · click deliver · hold SPACE to sweep', 890, 706, 13.5, DIM);
}

function drawPracticePanel(ctx, state) {
  panel(ctx, 874, 566, 394, 146);
  const drill = state.practice;
  const target = currentPracticeTarget(drill);
  label(ctx, 'TARGET DRILL', 890, 592, 16, '#7fe0c3', 'left', 900);
  label(ctx, `TARGET: ${target.name}`, 890, 618, 19, '#ffffff', 'left', 900);
  label(ctx, `Stone ${Math.min(drill.stonesThrown + 1, drill.stonesTotal)} / ${drill.stonesTotal} · Score ${drill.score} · Streak ${drill.streak}`, 890, 642, 16, INK);
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  wrapText(ctx, drill.finished ? `Drill complete — ${practiceGrade(drill)}. Press T to restart, C for championship.` : drill.lastResult, 890, 666, 362, 19, 2);
  label(ctx, state.message || 'Draw to the rings. Sweep to hold your line.', 890, 706, 13.5, DIM);
}

export function drawPracticeTargets(ctx, state) {
  if (state.mode !== 'practice') return;
  const target = currentPracticeTarget(state.practice);
  const cx = worldToScreenX(target.x);
  const cy = worldToScreenY(target.y);
  const colors = ['rgba(255,210,63,0.9)', 'rgba(87,199,133,0.8)', 'rgba(127,196,240,0.8)', 'rgba(255,255,255,0.7)'];
  [...target.rings].reverse().forEach((ring, index) => {
    ctx.strokeStyle = colors[Math.min(index, colors.length - 1)];
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, ring * 90, 0, Math.PI * 2);
    ctx.stroke();
  });
  label(ctx, `🎯 TARGET: ${target.name}`, cx, cy + target.rings[target.rings.length - 1] * 90 + 26, 17, '#0d5c3a', 'center', 900);
}

export function drawTournamentBracket(ctx, state) {
  const bracket = state.bracket;
  panel(ctx, 30, 116, 742, 428);
  label(ctx, '🏆 CHAMPIONSHIP BRACKET — 8 TEAMS', 52, 150, 22, '#ffd23f', 'left', 900);
  label(ctx, `Your round: ${bracket.round} · press B to return to the sheet`, 52, 174, 14, DIM);

  const columns = [
    { title: 'QUARTER-FINALS', x: 52, matches: bracket.quarterFinals },
    { title: 'SEMI-FINALS', x: 302, matches: bracket.semiFinals },
    { title: 'FINAL', x: 552, matches: [bracket.final] },
  ];
  for (const column of columns) {
    label(ctx, column.title, column.x, 204, 15, '#7fc4f0', 'left', 900);
    column.matches.forEach((match, index) => {
      const y = 218 + index * 78 + (column.title === 'FINAL' ? 110 : column.title === 'SEMI-FINALS' ? 42 : 0);
      drawBracketMatch(ctx, match, column.x, y, 218);
    });
  }
  if (bracket.champion) {
    label(ctx, `CHAMPION: ${bracket.champion.name}`, 52, 524, 20, '#ffd23f', 'left', 900);
  } else {
    const red = summarisePlayerStats(state.stats.red, { draw: 71, takeout: 64, guard: 78, sweep: 16 });
    label(ctx, `Vale rating ${red.rating} · draw ${red.drawPct}% · takeout ${red.takeoutPct}% — win to advance`, 52, 524, 15, INK);
  }
}

function drawBracketMatch(ctx, match, x, y, width) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, x, y, width, 66, 9);
  ctx.fill();
  const rows = [match.home, match.away];
  rows.forEach((team, index) => {
    const rowY = y + 24 + index * 28;
    if (!team) {
      label(ctx, '— to be decided —', x + 12, rowY, 14, DIM);
      return;
    }
    const isWinner = match.winner && match.winner.name === team.name;
    const isPlayer = team.isPlayer;
    label(ctx, `${team.seed}. ${team.name}`, x + 12, rowY, 15,
      isWinner ? '#7fe0c3' : isPlayer ? '#ff8fa0' : INK, 'left', isWinner || isPlayer ? 900 : 600);
    if (index === 0 && match.score) label(ctx, match.score, x + width - 12, rowY, 14, '#ffd23f', 'right', 900);
    if (isWinner) label(ctx, '✓', x + width - 12, rowY + 0, 15, '#7fe0c3', 'right', 900);
  });
}

export function drawCentreBanner(ctx, title, subtitle) {
  panel(ctx, 340, 238, 600, 150);
  label(ctx, title, 640, 300, 34, '#ffffff', 'center', 900);
  ctx.font = '400 17px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  wrapText(ctx, subtitle, 640, 332, 540, 22, 2);
}

export function drawHelpOverlay(ctx, lines) {
  panel(ctx, 330, 150, 620, 400);
  label(ctx, 'HOW TO PLAY', 640, 196, 28, '#ffd23f', 'center', 900);
  const help = [
    'Curling: slide stones closer to the button than your rival.',
    'Only the closest team scores each end. Hammer throws last.',
    '',
    ...lines,
    '',
    'Sweeping (hold SPACE) makes the stone travel farther',
    'and curl less — watch the brush trail bend the line.',
    'Guards are protected for the first five stones (FGZ rule).',
    '',
    'Press H to close.',
  ];
  help.forEach((line, index) => {
    label(ctx, line, 640, 232 + index * 26, 16, INK, 'center', 500);
  });
}
