// player-stats.js — per-player numbers that update as stones are thrown:
// draw and takeout percentages, sweep power and an overall rating.

export function createPlayerStats() {
  return {
    red: freshStats('A. Vale', 'CRIMSON HOUSE'),
    yellow: freshStats('M. Frost', 'GOLDEN BUTTON'),
  };
}

function freshStats(player, team) {
  return {
    player, team,
    drawsThrown: 0, drawsMade: 0,
    takeoutsThrown: 0, takeoutsMade: 0,
    guardsThrown: 0, guardsMade: 0,
    freezesThrown: 0, freezesMade: 0,
    sweepStrokes: 0,
    stonesThrown: 0,
  };
}

// outcome: { shotType, made } judged by where the stone finished.
export function recordShotOutcome(stats, team, outcome) {
  const entry = stats[team];
  if (!entry) return stats;
  entry.stonesThrown++;
  const bucket = {
    draw: ['drawsThrown', 'drawsMade'],
    takeout: ['takeoutsThrown', 'takeoutsMade'],
    guard: ['guardsThrown', 'guardsMade'],
    freeze: ['freezesThrown', 'freezesMade'],
  }[outcome.shotType];
  if (bucket) {
    entry[bucket[0]]++;
    if (outcome.made) entry[bucket[1]]++;
  }
  return stats;
}

export function recordSweepStrokes(stats, team, strokes) {
  if (stats[team]) stats[team].sweepStrokes += strokes;
  return stats;
}

function percent(made, thrown, fallback) {
  if (thrown === 0) return fallback;
  return Math.round((made / thrown) * 100);
}

export function summarisePlayerStats(entry, seedFallbacks = {}) {
  const drawPct = percent(entry.drawsMade, entry.drawsThrown, seedFallbacks.draw ?? 68);
  const takeoutPct = percent(entry.takeoutsMade, entry.takeoutsThrown, seedFallbacks.takeout ?? 61);
  const guardPct = percent(entry.guardsMade, entry.guardsThrown, seedFallbacks.guard ?? 74);
  const sweepPower = Math.min(99, 62 + Math.round(entry.sweepStrokes / 6) + (seedFallbacks.sweep ?? 12));
  const rating = Math.round(drawPct * 0.35 + takeoutPct * 0.35 + guardPct * 0.15 + sweepPower * 0.15);
  return { drawPct, takeoutPct, guardPct, sweepPower, rating };
}
