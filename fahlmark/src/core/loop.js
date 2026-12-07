// Spielschleife: feste Simulationstakte (20 ms) + zeitbasiertes Rendern.
// Große Delta-Zeiten (Tab im Hintergrund) werden begrenzt, damit nichts springt.
export const STEP = 1 / 50;
const MAX_FRAME = 0.25;     // höchstens 250 ms Zeit pro Frame nachholen
const MAX_STEPS = 10;       // höchstens 10 Takte pro Frame

export function startLoop({ update, render, isPaused }) {
  let last = performance.now() / 1000, acc = 0, running = true;
  const stats = { frameMs: 0, fps: 0, _n: 0, _t: 0 };
  function frame(nowMs) {
    if (!running) return;
    const now = nowMs / 1000;
    let dt = now - last; last = now;
    if (dt > MAX_FRAME) dt = MAX_FRAME;
    if (dt < 0) dt = 0;
    const t0 = performance.now();
    if (!isPaused()) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < MAX_STEPS) { update(STEP); acc -= STEP; n++; }
      if (n >= MAX_STEPS) acc = 0;
    } else acc = 0;
    render(dt, acc / STEP);
    stats.frameMs = stats.frameMs * 0.9 + (performance.now() - t0) * 0.1;
    stats._n++; stats._t += dt;
    if (stats._t >= 1) { stats.fps = Math.round(stats._n / stats._t); stats._n = 0; stats._t = 0; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { stats, stop: () => { running = false; } };
}
