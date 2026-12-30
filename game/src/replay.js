// replay.js — records the last delivery's trajectory so it can be ghosted
// back over the sheet (key R): the exact line the stone took, collisions and
// all, drawn as a fading trail with a ghost stone running it again.

export function createReplayRecorder() {
  return { points: [], team: null, shotType: null, duration: 0, playing: false, playhead: 0 };
}

export function startReplayRecording(recorder, team, shotType) {
  recorder.points = [];
  recorder.team = team;
  recorder.shotType = shotType;
  recorder.duration = 0;
  recorder.playing = false;
  recorder.playhead = 0;
  return recorder;
}

export function recordReplayPoint(recorder, stone, elapsedSeconds) {
  recorder.points.push({ x: stone.x, y: stone.y, t: elapsedSeconds });
  recorder.duration = elapsedSeconds;
  return recorder;
}

export function startReplayPlayback(recorder) {
  if (recorder.points.length < 2) return false;
  recorder.playing = true;
  recorder.playhead = 0;
  return true;
}

export function advanceReplayPlayback(recorder, dt) {
  if (!recorder.playing) return null;
  recorder.playhead += dt;
  if (recorder.playhead >= recorder.duration) {
    recorder.playing = false;
    return recorder.points[recorder.points.length - 1];
  }
  return replayGhostAt(recorder, recorder.playhead);
}

// Interpolated ghost position at a moment in the recorded delivery.
export function replayGhostAt(recorder, seconds) {
  const points = recorder.points;
  if (points.length === 0) return null;
  if (seconds <= points[0].t) return points[0];
  for (let i = 1; i < points.length; i++) {
    if (points[i].t >= seconds) {
      const span = points[i].t - points[i - 1].t || 1;
      const f = (seconds - points[i - 1].t) / span;
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * f,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * f,
      };
    }
  }
  return points[points.length - 1];
}

export function hasReplay(recorder) {
  return recorder.points.length > 2;
}
