// View model for the pixel scene: the rules state changes at once on every tap, the picture catches up.
// World units: one cell = 1 (16 art pixels), x to the right from the lot centre, z down the screen.
// Lot rows sit at z = 0..h-1; above the lot are the platform (waiting pads) and the road (buses).
const SC_CELL = 16;
const SC_ROAD_H = 30;
const SC_PLAT_H = 24;
const SC_BUS_W = 54;
const SC_BUS_H = 28;
const SC_SMALL_W = 30;
const SC_DOOR_COL = 14;
const SC_SPEED = 9;
const SC_GAP = 0.08;
const SC_PAD_Z = -1.3125;
const SC_DOOR_Z = -2.25;
const SC_EXIT_Z = -0.875;
const SC_PAD_STEP = 1.125;
const SC_SLIDE = 0.6;
const SC_SHAKE = 0.35;
const SC_BUBBLE = 0.8;
const SC_PUFF = 0.3;
const SC_CHEER = 1.2;
const SC_OUT = 1.2;

// Static layout of a w x h board in art pixels (world-local).
function SC_geometry(w, h) {
  const worldW = Math.max(w * SC_CELL + 16, 140);
  const lotLeft = (worldW - w * SC_CELL) / 2;
  const lotTop = SC_ROAD_H + SC_PLAT_H;
  const busLeft = 4;
  const slot1 = busLeft + SC_BUS_W + 4;
  const g = {
    w, h, worldW, worldH: lotTop + h * SC_CELL + 6, lotLeft, lotTop, busLeft,
    smallX: [slot1, slot1 + SC_SMALL_W + 3, slot1 + 2 * (SC_SMALL_W + 3)],
    cx0: lotLeft + w * SC_CELL / 2,
  };
  g.doorX = (busLeft + SC_DOOR_COL - g.cx0) / SC_CELL;
  return g;
}
const SC_cellX = (g, i) => (i % g.w) - (g.w - 1) / 2;
const SC_cellZ = (g, i) => Math.floor(i / g.w);
const SC_padX = (k, slots) => (k - (slots - 1) / 2) * SC_PAD_STEP;
const SC_artX = (g, x) => g.cx0 + x * SC_CELL;
const SC_artY = (g, z) => g.lotTop + SC_CELL / 2 + z * SC_CELL;

function SC_model(state) {
  return {
    g: SC_geometry(state.w, state.h), state, shown: state, clock: 0, walkers: [], outgoing: [], arrive: 0, busSince: -10,
    shake: -1, shakeAt: -10, puffAt: -10, cheerAt: -10, tapSrc: null, tapSet: new Uint8Array(state.w * state.h),
  };
}

const SC_ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

// A tap: the passenger walks its exit path, then to the bus door or a waiting pad. Arrivals keep tap order.
function SC_tap(m, before, after) {
  const g = m.g, idx = after.lastMove.idx;
  const cells = StopRules.path(before, idx);
  const pts = [];
  for (const c of cells) pts.push(SC_cellX(g, c), SC_cellZ(g, c));
  pts.push(SC_cellX(g, cells.length ? cells[cells.length - 1] : idx), SC_EXIT_Z);
  const to = after.lastMove.to;
  if (to === 'bus') pts.push(g.doorX, SC_DOOR_Z);
  else if (to === 'wait') pts.push(SC_padX(after.waiting.length - 1, after.slots), SC_PAD_Z);
  else pts.push(SC_padX(after.slots, after.slots), SC_PAD_Z);
  let len = 0;
  const lens = [0];
  for (let k = 2; k < pts.length; k += 2) { len += Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]); lens.push(len); }
  const t1 = Math.max(m.clock + len / SC_SPEED, m.arrive + SC_GAP);
  m.arrive = t1;
  m.walkers.push({ color: after.lastMove.color, pts, lens, len, t0: m.clock, t1, after, onBus: to === 'bus' });
  m.state = after;
}

// Undo, shuffle or an extra slot: snap the picture to the state.
function SC_reset(m, state) {
  m.state = state;
  m.shown = state;
  m.walkers.length = 0;
  m.outgoing.length = 0;
  m.arrive = m.clock;
}

function SC_shakeAt(m, idx) { m.shake = idx; m.shakeAt = m.clock; }

function SC_show(m, s) {
  const before = m.shown, gone = s.lastMove ? s.lastMove.departed : 0;
  if (gone > 0 && before.bus) {
    const colors = [before.bus.color, ...before.queue].slice(0, gone);
    colors.forEach((color, k) => m.outgoing.push({ color, t0: m.clock + k * 0.18 }));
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
    SC_show(m, wk.after);
  }
  while (m.outgoing.length && m.clock - m.outgoing[0].t0 > SC_OUT) m.outgoing.shift();
  if (m.tapSrc !== m.state) {
    m.tapSrc = m.state;
    m.tapSet.fill(0);
    if (m.state.status === 'playing') for (const i of StopRules.tappable(m.state)) m.tapSet[i] = 1;
  }
}

const SC_idle = m => !m.walkers.length && !m.outgoing.length && m.clock - m.busSince > SC_SLIDE && m.clock - m.cheerAt > SC_CHEER;

// Anything moving faster than the idle bob needs a redraw every frame.
const SC_busy = m => !SC_idle(m) || m.clock - m.puffAt < SC_PUFF || m.clock - m.shakeAt < SC_BUBBLE;

Object.assign(window, {
  SC_CELL, SC_ROAD_H, SC_PLAT_H, SC_BUS_W, SC_BUS_H, SC_SMALL_W, SC_DOOR_COL, SC_PAD_Z, SC_DOOR_Z, SC_SLIDE, SC_SHAKE, SC_BUBBLE, SC_PUFF, SC_CHEER,
  SC_geometry, SC_cellX, SC_cellZ, SC_padX, SC_artX, SC_artY, SC_model, SC_ease, SC_tap, SC_reset, SC_shakeAt, SC_advance, SC_idle, SC_busy,
});
