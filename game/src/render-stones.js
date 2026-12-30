// render-stones.js — granite stones with coloured handles, the two sweepers
// skating beside a moving stone, the glossy brush trail they leave, the aim
// curl preview and the replay ghost.

import { SCREEN, SHEET, TEAMS, worldToScreenX, worldToScreenY } from './config.js';
import { stoneSpeed } from './stones-physics.js';

export function drawBrushTrail(ctx, trailPoints) {
  if (!trailPoints || trailPoints.length < 2) return;
  // Wide glossy band where the brushes polished the pebble.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, style] of [[34, 'rgba(255,255,255,0.35)'], [22, 'rgba(190,225,250,0.5)'], [9, 'rgba(255,255,255,0.75)']]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    trailPoints.forEach((point, index) => {
      const x = worldToScreenX(point.x);
      const y = worldToScreenY(point.y);
      if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  // Bristle streaks across the band.
  ctx.strokeStyle = 'rgba(90,140,190,0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 2; i < trailPoints.length; i += 2) {
    const point = trailPoints[i];
    const x = worldToScreenX(point.x);
    const y = worldToScreenY(point.y);
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 13);
    ctx.lineTo(x + 7, y + 13);
    ctx.stroke();
  }
}

export function drawAimPreview(ctx, preview, target, shotType) {
  if (!preview || preview.points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(13,60,110,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  preview.points.forEach((point, index) => {
    const x = worldToScreenX(point.x);
    const y = worldToScreenY(point.y);
    if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Resting-spot ring where the preview says the stone stops.
  const rest = preview.restStone;
  ctx.strokeStyle = '#0d3c6e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(worldToScreenX(rest.x), worldToScreenY(rest.y), SHEET.stoneRadius * SCREEN.pixelsPerMetre + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (target) drawTargetMarker(ctx, target, shotType);
}

export function drawTargetMarker(ctx, target, shotType) {
  const x = worldToScreenX(target.x);
  const y = worldToScreenY(target.y);
  ctx.save();
  ctx.strokeStyle = shotType === 'takeout' ? '#c0392b' : '#0d7a4f';
  ctx.lineWidth = 3;
  const r = 19;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r - 7, y); ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 6, y); ctx.lineTo(x + r + 7, y);
  ctx.moveTo(x, y - r - 7); ctx.lineTo(x, y - 6);
  ctx.moveTo(x, y + 6); ctx.lineTo(x, y + r + 7);
  ctx.stroke();
  ctx.font = '800 13px system-ui, sans-serif';
  const labelText = shotType.toUpperCase() + ' TARGET';
  const labelWidth = ctx.measureText(labelText).width + 14;
  ctx.fillStyle = 'rgba(8,24,44,0.88)';
  roundRectPath(ctx, x - 88 - labelWidth / 2, y + r + 10, labelWidth, 20, 9);
  ctx.fill();
  ctx.fillStyle = shotType === 'takeout' ? '#ff9d8a' : '#7fe0c3';
  ctx.textAlign = 'center';
  ctx.fillText(labelText, x - 88, y + r + 24);
  ctx.restore();
}

export function drawStones(ctx, stones, options = {}) {
  const sorted = [...stones].filter((s) => s.inPlay).sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    drawStone(ctx, stone, options);
  }
}

export function drawStone(ctx, stone, options = {}) {
  const x = worldToScreenX(stone.x);
  const y = worldToScreenY(stone.y);
  const r = SHEET.stoneRadius * SCREEN.pixelsPerMetre;
  const team = TEAMS[stone.team];

  // Shadow.
  ctx.fillStyle = 'rgba(20,50,90,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 6, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  // Granite body with a running band.
  const granite = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r);
  granite.addColorStop(0, '#c9ced4');
  granite.addColorStop(0.65, '#8d949d');
  granite.addColorStop(1, '#5d646d');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,48,58,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // Coloured handle, rotated by the stone's turn so curl is visible.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(stone.rotation || 0);
  ctx.fillStyle = team.handleDark;
  roundRectPath(ctx, -r * 0.72, -r * 0.3, r * 1.44, r * 0.6, r * 0.28);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRectPath(ctx, -r * 0.72, -r * 0.36, r * 1.44, r * 0.52, r * 0.26);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (options.shotStoneId === stone.id) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '800 12px system-ui, sans-serif';
    const shotLabelWidth = ctx.measureText('SHOT ROCK').width + 12;
    ctx.fillStyle = 'rgba(8,24,44,0.88)';
    roundRectPath(ctx, x - shotLabelWidth / 2, y - r - 26, shotLabelWidth, 18, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT ROCK', x, y - r - 13);
  }
  if (options.movingStoneId === stone.id && stoneSpeed(stone) > 0.1) {
    // Speed streaks behind a fast stone.
    ctx.strokeStyle = 'rgba(90,140,190,0.5)';
    ctx.lineWidth = 2;
    for (const offset of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(x - r - 4, y + offset);
      ctx.lineTo(x - r - 4 - Math.min(46, stoneSpeed(stone) * 11), y + offset);
      ctx.stroke();
    }
  }
}

function roundRectPath(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

// Two little sweepers skating beside the moving stone, brushes down when
// sweeping, carried when not.
export function drawSweepers(ctx, stone, sweeping, timeSeconds, team) {
  if (!stone) return;
  const sx = worldToScreenX(stone.x);
  const sy = worldToScreenY(stone.y);
  const jacket = TEAMS[team].jacket;
  for (const side of [-1, 1]) {
    const bob = sweeping ? Math.sin(timeSeconds * 14 + side) * 3 : Math.sin(timeSeconds * 3 + side) * 1.5;
    const fx = sx + 30;
    const fy = sy + side * 46 + bob;
    // Legs in a skating stride.
    ctx.strokeStyle = '#22344d';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx, fy + 8);
    ctx.lineTo(fx - 13, fy + 24);
    ctx.moveTo(fx, fy + 8);
    ctx.lineTo(fx + 12, fy + 23);
    ctx.stroke();
    // Torso leaning into the brush.
    ctx.strokeStyle = jacket;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 9);
    ctx.lineTo(fx + 9, fy - 12);
    ctx.stroke();
    // Head with team cap.
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(fx + 12, fy - 19, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TEAMS[team].handle;
    ctx.beginPath();
    ctx.arc(fx + 12, fy - 22, 8, Math.PI, Math.PI * 2);
    ctx.fill();
    // Brush: shaft from hands to the ice in front of the stone.
    const brushX = sx + 30;
    const brushY = sy + side * 12 + (sweeping ? Math.sin(timeSeconds * 18 + side * 2) * 9 : 0);
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(fx + 10, fy - 6);
    ctx.lineTo(brushX, brushY);
    ctx.stroke();
    ctx.fillStyle = sweeping ? '#ffd23f' : '#9aa5b1';
    ctx.save();
    ctx.translate(brushX, brushY);
    ctx.rotate(side * 0.5);
    ctx.fillRect(-4, -15, 8, 30);
    ctx.restore();
    if (sweeping) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(brushX + 6 + i * 5, brushY + (i - 1.5) * 7, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function drawReplayGhost(ctx, recorder, ghostPoint) {
  if (!recorder || recorder.points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(124,58,237,0.75)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  recorder.points.forEach((point, index) => {
    const x = worldToScreenX(point.x);
    const y = worldToScreenY(point.y);
    if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  if (ghostPoint) {
    const x = worldToScreenX(ghostPoint.x);
    const y = worldToScreenY(ghostPoint.y);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath();
    ctx.arc(x, y, SHEET.stoneRadius * SCREEN.pixelsPerMetre, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#5b21b6';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REPLAY', x, y - 24);
  }
  ctx.restore();
}

export function drawImpactBurst(ctx, impact) {
  if (!impact) return;
  const x = worldToScreenX(impact.x);
  const y = worldToScreenY(impact.y);
  ctx.save();
  ctx.strokeStyle = '#ff8c1a';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * 15, y + Math.sin(angle) * 15);
    ctx.lineTo(x + Math.cos(angle) * 30, y + Math.sin(angle) * 30);
    ctx.stroke();
  }
  ctx.fillStyle = '#b35400';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CLACK!', x - 14, y - 66);
  ctx.restore();
}
