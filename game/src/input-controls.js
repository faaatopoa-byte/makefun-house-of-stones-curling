// input-controls.js — mouse aim, click to deliver, hold to sweep, and the
// keyboard: 1-4 shot type, A/D turn, W/S weight, Space sweep, R replay,
// B bracket, T practice, C championship, P pause, M mute, H help.

export function attachInputControls(canvas, handlers) {
  const toCanvasPoint = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const point = toCanvasPoint(event);
    handlers.onAimMove(point.x, point.y);
  });

  canvas.addEventListener('mousedown', (event) => {
    const point = toCanvasPoint(event);
    handlers.onPointerDown(point.x, point.y);
  });

  window.addEventListener('mouseup', () => handlers.onPointerUp());

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    handlers.onWeightWheel(event.deltaY < 0 ? 2 : -2);
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      handlers.onSweepKey(true);
      return;
    }
    handlers.onKey(key);
  });

  window.addEventListener('keyup', (event) => {
    if (event.key === ' ') handlers.onSweepKey(false);
  });
}

export const CONTROL_HELP = [
  'Mouse aim · Click / Enter deliver',
  'Hold Space or mouse while stone slides: SWEEP',
  '1 Draw · 2 Takeout · 3 Guard · 4 Freeze',
  'A/D turn (curl) · W/S or wheel weight',
  'R replay · B bracket · T practice · C match',
  'P pause · M mute · H help',
];
