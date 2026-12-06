// View model for the pixel scene: the rules state changes at once on every tap, the picture catches up.
// Everything is in art pixels (one cell = 16). Two layouts: the carriage lane above the courtyard, or (wide screens)
// a lane-and-rune column to the left of it so the courtyard gets the full height.
const SC_CELL = 16;
const SC_ROAD_H = 30;
const SC_PLAT_H = 24;
const SC_BUS_W = 54;
const SC_BUS_H = 28;
const SC_SMALL_W = 30;
const SC_SMALL_H = 26;
const SC_BIG_W = 63;
const SC_SMALL_BIG_W = 34;
const SC_STEP = 0.4;
const SC_DOOR_COL = 12;
const SC_SIDE_W = 78;
const SC_SPEED = 9 * SC_CELL;
const SC_GAP = 0.08;
const SC_SLIDE = 0.6;
const SC_SHAKE = 0.35;
const SC_BUBBLE = 0.8;
const SC_PUFF = 0.3;
const SC_CHEER = 1.2;
const SC_FAIL = 0.45;
const SC_OUT = 1.2;

// Static layout of a w x h board (world-local art pixels).
function SC_geometry(w, h, side = false) {
  const lotW = w * SC_CELL, lotH = h * SC_CELL;
  if (side) {
    const lotLeft = SC_SIDE_W + 6, lotTop = 9;
    return {
      w, h, side, lotLeft, lotTop, worldW: lotLeft + lotW + 6, worldH: Math.max(lotTop + lotH + 3, 132),
      busX: 4, busY: 1, small: [[4, 32], [37, 32], [37, 60]], door: [4 + SC_DOOR_COL, 27], exitY: lotTop - 2, laneX: lotLeft - 7,
      pad: (k, n) => [14 + 22 * (k % 3), 78 + 24 * Math.floor(k / 3)],
    };
  }
  const worldW = Math.max(lotW + 16, 144), lotLeft = (worldW - lotW) / 2, lotTop = SC_ROAD_H + SC_PLAT_H, cx = lotLeft + lotW / 2;
  const s1 = 4 + SC_BUS_W + 4;
  return {
    w, h, side, lotLeft, lotTop, worldW, worldH: lotTop + lotH + 6,
    busX: 4, busY: 1, small: [[s1, 2], [s1 + 33, 2], [s1 + 66, 2]], door: [4 + SC_DOOR_COL, 26], exitY: lotTop - 6, laneX: null,
    pad: (k, n) => [cx + (k - (n - 1) / 2) * 18, lotTop - 13],
  };
}
const SC_cellXY = (g, i) => [g.lotLeft + (i % g.w) * SC_CELL + 8, g.lotTop + Math.floor(i / g.w) * SC_CELL + 8];

function SC_model(state) {
  return {
    g: SC_geometry(state.w, state.h), state, shown: state, clock: 0, walkers: [], outgoing: [], arrive: 0, busSince: -10,
    shake: -1, shakeAt: -10, puffAt: -10, steps: new Map(), cheerAt: -10, failAt: -10, failX: 0, failY: 0, tapSrc: null, tapSet: new Uint8Array(state.w * state.h),
  };
}

const SC_ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

// A tap: the student walks its exit path, then to the carriage door or a rune circle. Arrivals keep tap order.
function SC_tap(m, before, after) {
  const g = m.g, idx = after.lastMove.idx;
  const cells = StopRules.path(before, idx);
  const pts = [];
  for (const c of cells) pts.push(...SC_cellXY(g, c));
  pts.push(SC_cellXY(g, cells.length ? cells[cells.length - 1] : idx)[0], g.exitY);
  const to = after.lastMove.to;
  const dest = to === 'bus' ? g.door : g.pad(to === 'wait' ? after.waiting.length - 1 : after.slots, after.slots);
  if (g.side) pts.push(g.laneX, g.exitY, g.laneX, dest[1]);
  pts.push(dest[0], dest[1]);
  let len = 0;
  const lens = [0];
  for (let k = 2; k < pts.length; k += 2) { len += Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]); lens.push(len); }
  const t1 = Math.max(m.clock + len / SC_SPEED, m.arrive + SC_GAP);
  m.arrive = t1;
  m.walkers.push({ color: after.lastMove.color, pts, lens, len, t0: m.clock, t1, after, onBus: to === 'bus' });
  if (after.lastMove.stepOut) m.steps.set(idx, m.clock);
  m.state = after;
}

// Undo, shuffle or an extra slot: snap the picture to the state.
function SC_reset(m, state) {
  m.state = state;
  m.shown = state;
  m.walkers.length = 0;
  m.outgoing.length = 0;
  m.steps.clear();
  m.arrive = m.clock;
}

// Switch between the lane-above and lane-beside layouts (snaps anything in flight).
function SC_setSide(m, side) {
  if (m.g.side === side) return;
  m.g = SC_geometry(m.state.w, m.state.h, side);
  SC_reset(m, m.state);
}

function SC_shakeAt(m, idx) { m.shake = idx; m.shakeAt = m.clock; }

function SC_show(m, s) {
  const before = m.shown, gone = s.lastMove ? s.lastMove.departed : 0;
  if (gone > 0 && before.bus) {
    [before.bus, ...before.queue].slice(0, gone).forEach((b, k) => m.outgoing.push({ color: b.color, cap: b.cap, t0: m.clock + k * 0.18 }));
    m.busSince = m.clock;
  }
  if (s.status === 'won' && before.status !== 'won') m.cheerAt = m.clock;
  m.shown = s;
}

function SC_advance(m, dtMs) {
  m.clock += Math.min(Math.max(dtMs, 0), 50) / 1000;
  while (m.walkers.length && m.walkers[0].t1 <= m.clock) {
    const wk = m.walkers.shift();
    if (wk.onBus) m.puffAt = m.clock;
    else if (wk.after.status === 'lost') { m.failAt = m.clock; m.failX = wk.pts[wk.pts.length - 2]; m.failY = wk.pts[wk.pts.length - 1]; }
    SC_show(m, wk.after);
  }
  while (m.outgoing.length && m.clock - m.outgoing[0].t0 > SC_OUT) m.outgoing.shift();
  for (const [i, at] of m.steps) if (m.clock - at > SC_STEP + 1) m.steps.delete(i);
  if (m.tapSrc !== m.state) {
    m.tapSrc = m.state;
    m.tapSet.fill(0);
    if (m.state.status === 'playing') for (const i of StopRules.tappable(m.state)) m.tapSet[i] = 1;
  }
}

const SC_idle = m => !m.walkers.length && !m.outgoing.length && m.clock - m.busSince > SC_SLIDE && m.clock - m.cheerAt > SC_CHEER && m.clock - m.failAt > SC_FAIL;

// Anything moving faster than the idle bob needs a redraw every frame.
const SC_busy = m => !SC_idle(m) || m.clock - m.puffAt < SC_PUFF || m.clock - m.shakeAt < SC_BUBBLE || m.steps.size > 0;

Object.assign(window, {
  SC_CELL, SC_ROAD_H, SC_PLAT_H, SC_BUS_W, SC_BUS_H, SC_SMALL_W, SC_SMALL_H, SC_BIG_W, SC_SMALL_BIG_W, SC_STEP, SC_DOOR_COL, SC_SIDE_W, SC_SLIDE, SC_SHAKE, SC_BUBBLE, SC_PUFF, SC_CHEER, SC_FAIL,
  SC_geometry, SC_cellXY, SC_model, SC_ease, SC_tap, SC_reset, SC_setSide, SC_shakeAt, SC_advance, SC_idle, SC_busy,
});
