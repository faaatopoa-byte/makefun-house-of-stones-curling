// ice-sheet.js — drawing the arena from above: pebbled ice, the house rings,
// hog and tee lines, the hack, the free guard zone and the boards around it.

import { SCREEN, SHEET, seededRandom, worldToScreenX, worldToScreenY } from './config.js';

const PEBBLES = (() => {
  const random = seededRandom(20261228);
  const dots = [];
  for (let i = 0; i < 2600; i++) {
    dots.push({
      x: SCREEN.sheetLeft + random() * (SCREEN.sheetRight - SCREEN.sheetLeft),
      y: SCREEN.sheetTop + random() * (SCREEN.sheetBottom - SCREEN.sheetTop),
      r: 0.7 + random() * 1.5,
      alpha: 0.05 + random() * 0.13,
    });
  }
  return dots;
})();

const SCRATCHES = (() => {
  const random = seededRandom(777);
  const lines = [];
  for (let i = 0; i < 90; i++) {
    const x = SCREEN.sheetLeft + random() * (SCREEN.sheetRight - SCREEN.sheetLeft);
    const y = SCREEN.sheetTop + random() * (SCREEN.sheetBottom - SCREEN.sheetTop);
    lines.push({ x, y, length: 18 + random() * 70, angle: (random() - 0.5) * 0.35 });
  }
  return lines;
})();

export function drawIceSheet(ctx, state) {
  drawArenaBackdrop(ctx);
  drawSheetSurface(ctx, state);
  drawFreeGuardZone(ctx);
  drawHouseRings(ctx);
  drawSheetLines(ctx);
  drawHack(ctx);
  drawStoneRacks(ctx);
  drawSheetLabels(ctx, state);
}

function drawArenaBackdrop(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 720);
  gradient.addColorStop(0, '#0d1b33');
  gradient.addColorStop(0.5, '#12294d');
  gradient.addColorStop(1, '#0a1526');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 720);
  // Crowd silhouettes along the far boards.
  const random = seededRandom(4242);
  ctx.fillStyle = 'rgba(160,190,235,0.20)';
  for (let x = 8; x < 1280; x += 17) {
    const bob = Math.sin(x * 0.7) * 2;
    ctx.beginPath();
    ctx.arc(x, 92 + bob + random() * 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSheetSurface(ctx, state) {
  const { sheetLeft, sheetRight, sheetTop, sheetBottom } = SCREEN;
  const ice = ctx.createLinearGradient(sheetLeft, sheetTop, sheetRight, sheetBottom);
  ice.addColorStop(0, '#dceefb');
  ice.addColorStop(0.45, '#eef7fe');
  ice.addColorStop(1, '#d4e9f8');
  ctx.fillStyle = ice;
  roundRect(ctx, sheetLeft, sheetTop, sheetRight - sheetLeft, sheetBottom - sheetTop, 14);
  ctx.fill();

  // Pebble texture, denser where the ice is fresh.
  const frost = state.ice ? state.ice.frost : 20;
  ctx.fillStyle = '#ffffff';
  for (const dot of PEBBLES) {
    ctx.globalAlpha = dot.alpha * (1 - frost / 220);
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Skate and brush scratches.
  ctx.strokeStyle = 'rgba(120,160,200,0.20)';
  ctx.lineWidth = 1;
  for (const scratch of SCRATCHES) {
    ctx.beginPath();
    ctx.moveTo(scratch.x, scratch.y);
    ctx.lineTo(scratch.x + Math.cos(scratch.angle) * scratch.length,
      scratch.y + Math.sin(scratch.angle) * scratch.length);
    ctx.stroke();
  }

  // Boards.
  ctx.strokeStyle = '#2c5f9e';
  ctx.lineWidth = 5;
  roundRect(ctx, sheetLeft, sheetTop, sheetRight - sheetLeft, sheetBottom - sheetTop, 14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, sheetLeft + 5, sheetTop + 5, sheetRight - sheetLeft - 10, sheetBottom - sheetTop - 10, 10);
  ctx.stroke();
}

function drawFreeGuardZone(ctx) {
  const x1 = worldToScreenX(SHEET.hogLineX);
  const x2 = worldToScreenX(-SHEET.houseRadius);
  ctx.fillStyle = 'rgba(244,180,0,0.13)';
  ctx.fillRect(x1, SCREEN.sheetTop + 6, x2 - x1, SCREEN.sheetBottom - SCREEN.sheetTop - 12);
  ctx.save();
  ctx.translate((x1 + x2) / 2, SCREEN.sheetBottom - 26);
  ctx.fillStyle = 'rgba(146,104,0,0.85)';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FREE GUARD ZONE', 0, 0);
  ctx.restore();
}

export function drawHouseRings(ctx) {
  const cx = SCREEN.teeX;
  const cy = SCREEN.centreY;
  const ppm = SCREEN.pixelsPerMetre;
  const rings = [
    { radius: SHEET.houseRadius, fill: '#2f6fb4', label: '12 FT' },
    { radius: SHEET.eightFootRadius, fill: '#f4f9fd', label: '8 FT' },
    { radius: SHEET.fourFootRadius, fill: '#d7263d', label: '4 FT' },
    { radius: SHEET.buttonRadius, fill: '#f4f9fd', label: 'BUTTON' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.radius * ppm, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,90,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Ring labels along the top of the house.
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('12 FT', cx, cy - SHEET.houseRadius * ppm + 17);
  ctx.fillStyle = '#2f6fb4';
  ctx.fillText('8 FT', cx, cy - SHEET.eightFootRadius * ppm + 16);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('4 FT', cx, cy - SHEET.fourFootRadius * ppm + 15);
  ctx.fillStyle = '#123a63';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText('●', cx, cy + 4);
}

function drawSheetLines(ctx) {
  const top = SCREEN.sheetTop + 6;
  const bottom = SCREEN.sheetBottom - 6;
  // Centre line.
  ctx.strokeStyle = 'rgba(47,111,180,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(SCREEN.sheetLeft + 8, SCREEN.centreY);
  ctx.lineTo(SCREEN.sheetRight - 8, SCREEN.centreY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Hog line (red, thick) — stones must cross it.
  const hogX = worldToScreenX(SHEET.hogLineX);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(hogX - 3, top, 6, bottom - top);
  // Tee line through the button.
  ctx.fillStyle = 'rgba(18,58,99,0.75)';
  ctx.fillRect(SCREEN.teeX - 1.5, top, 3, bottom - top);
  // Back line.
  const backX = worldToScreenX(SHEET.backLineX);
  ctx.fillStyle = 'rgba(18,58,99,0.75)';
  ctx.fillRect(backX - 1.5, top, 3, bottom - top);
  // House front tangent.
  const frontX = worldToScreenX(-SHEET.houseRadius);
  ctx.strokeStyle = 'rgba(18,58,99,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(frontX, top);
  ctx.lineTo(frontX, bottom);
  ctx.stroke();
}

function drawHack(ctx) {
  const hackX = worldToScreenX(SHEET.hackX);
  ctx.fillStyle = '#33475f';
  for (const offsetY of [-26, 26]) {
    roundRect(ctx, hackX - 20, SCREEN.centreY + offsetY - 8, 34, 16, 5);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(18,58,99,0.8)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', hackX - 2, SCREEN.centreY + 58);
}

// Spare stones racked along the boards, handles alternating red and gold.
function drawStoneRacks(ctx) {
  for (const rackY of [SCREEN.sheetTop + 26, SCREEN.sheetBottom - 26]) {
    for (let i = 0; i < 7; i++) {
      const x = 104 + i * 32;
      ctx.fillStyle = 'rgba(20,50,90,0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 2, rackY + 3, 11, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9aa2ab';
      ctx.beginPath();
      ctx.arc(x, rackY, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#d7263d' : '#f4b400';
      ctx.fillRect(x - 8, rackY - 3, 16, 6);
    }
  }
}

function drawSheetLabels(ctx, state) {
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c0392b';
  ctx.fillText('HOG LINE', worldToScreenX(SHEET.hogLineX) + 54, SCREEN.sheetTop + 24);
  ctx.fillStyle = 'rgba(18,58,99,0.85)';
  ctx.fillText('TEE LINE', SCREEN.teeX - 58, SCREEN.sheetTop + 24);
  ctx.fillText('BACK LINE', worldToScreenX(SHEET.backLineX) + 12, SCREEN.sheetTop + 24);
  ctx.fillStyle = 'rgba(18,58,99,0.55)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(state.mode === 'practice' ? 'PRACTICE SHEET' : 'CHAMPIONSHIP SHEET 2', 210, SCREEN.sheetTop + 58);
}

export function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export { worldToScreenX, worldToScreenY };
