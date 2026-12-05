// Shared view model for both renderers: the rules state changes at once on every tap, the picture catches up.
// World units: one cell = 1, x to the right, z down the screen. Lot rows sit at z = 0..h-1, the stop is above it.
const SC_SPEED = 9;
const SC_GAP = 0.08;
const SC_PAD_Z = -1.5;
const SC_BUS_Z = -3.05;
const SC_EXIT_Z = -0.85;
const SC_BUS_LEN = 2.3;
const SC_SMALL = 0.62;
const SC_SLIDE = 0.45;
const SC_SHAKE = 0.35;
const SC_MAX_FIG = 240;

let SC_FONT = 'sans-serif';
function SC_readColors() {
  const css = getComputedStyle(document.documentElement);
  const get = n => css.getPropertyValue('--' + n).trim();
  return {
    shirts: [get('hidden'), 1, 2, 3, 4, 5, 6].map((v, i) => (i ? get('shirt-' + i) : v)),
    skin: get('skin'), hat: get('hat'), hidden: get('hidden'), mark: get('mark'),
    lot: get('lot'), lotLine: get('lot-line'), wall: get('wall'), wallTop: get('wall-top'),
    platform: get('platform'), road: get('road'), roadLine: get('road-line'), pad: get('pad'), padEdge: get('pad-edge'),
    seat: get('seat'), window: get('window'), wheel: get('wheel'), ink: get('ink'), danger: get('danger'),
    sky: get('light-sky'), ground: get('light-ground'), sun: get('light-sun'),
    font: (SC_FONT = get('font-num') || 'sans-serif'),
  };
}

// Static positions for a board of w x h.
function SC_geometry(w, h) {
  const half = Math.max(w / 2 + 0.3, 3.3);
  const busX = -half + SC_BUS_LEN / 2 + 0.2;
  const next1 = busX + SC_BUS_LEN / 2 + 0.3 + (SC_BUS_LEN * SC_SMALL) / 2;
  const next2 = next1 + SC_BUS_LEN * SC_SMALL + 0.2;
  return {
    w, h, half, busX, next1, next2,
    slotX: [busX, next1, next2, next2 + SC_BUS_LEN * SC_SMALL + 0.2], slotScale: [1, SC_SMALL, SC_SMALL, SC_SMALL],
    top: SC_BUS_Z - 0.95, bottom: h - 0.5 + 0.35,
  };
}
const SC_cellX = (g, i) => (i % g.w) - (g.w - 1) / 2;
const SC_cellZ = (g, i) => Math.floor(i / g.w);
const SC_padX = (k, slots) => (k - (slots - 1) / 2) * 0.95;
const SC_seatX = (bx, k, scale) => bx + (k - 1) * 0.66 * scale;

function SC_model(state) {
  const g = SC_geometry(state.w, state.h);
  return {
    g, state, shown: state, clock: 0, walkers: [], outgoing: [], arrive: 0, busSince: -10,
    shake: -1, shakeAt: -10, tapSrc: null, tapSet: new Uint8Array(state.w * state.h),
  };
}

const SC_ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

// A tap: the passenger walks its exit path, then to its seat or waiting pad. Arrivals keep tap order.
function SC_tap(m, before, after) {
  const g = m.g, idx = after.lastMove.idx;
  const cells = StopRules.path(before, idx);
  const pts = [];
  for (const c of cells) pts.push(SC_cellX(g, c), SC_cellZ(g, c));
  pts.push(SC_cellX(g, cells.length ? cells[cells.length - 1] : idx), SC_EXIT_Z);
  const to = after.lastMove.to;
  if (to === 'bus') pts.push(SC_seatX(g.busX, before.bus.seated, 1), SC_BUS_Z);
  else if (to === 'wait') pts.push(SC_padX(after.waiting.length - 1, after.slots), SC_PAD_Z);
  else pts.push(SC_padX(after.slots, after.slots) + 0.2, SC_PAD_Z);
  let len = 0;
  const lens = [0];
  for (let k = 2; k < pts.length; k += 2) { len += Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]); lens.push(len); }
  const t1 = Math.max(m.clock + len / SC_SPEED, m.arrive + SC_GAP);
  m.arrive = t1;
  m.walkers.push({ color: after.lastMove.color, pts, lens, len, t0: m.clock, t1, after, onBus: to === 'bus' });
  m.state = after;
}

// Undo, shuffle, an extra slot or a switch of renderer: snap the picture to the state.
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
  m.shown = s;
}

function SC_advance(m, dtMs) {
  m.clock += Math.min(Math.max(dtMs, 0), 50) / 1000;
  while (m.walkers.length && m.walkers[0].t1 <= m.clock) SC_show(m, m.walkers.shift().after);
  while (m.outgoing.length && m.clock - m.outgoing[0].t0 > 1.2) m.outgoing.shift();
  if (m.tapSrc !== m.state) {
    m.tapSrc = m.state;
    m.tapSet.fill(0);
    if (m.state.status === 'playing') for (const i of StopRules.tappable(m.state)) m.tapSet[i] = 1;
  }
}

const SC_idle = m => !m.walkers.length && !m.outgoing.length && m.clock - m.busSince > SC_SLIDE;

// Calls fig(x, y, z, color, scale, hidden, lit) for every person on screen; no allocation.
function SC_eachFigure(m, fig) {
  const g = m.g, s = m.state, t = m.clock;
  for (let i = 0; i < s.cells.length; i++) {
    const v = s.cells[i];
    if (v < 1 || v > 6) continue;
    const lit = m.tapSet[i] === 1;
    let x = SC_cellX(g, i);
    if (i === m.shake && t - m.shakeAt < SC_SHAKE) x += Math.sin((t - m.shakeAt) * 55) * 0.09;
    const y = lit ? Math.abs(Math.sin(t * 4.2 + i * 0.9)) * 0.07 : 0;
    fig(x, y, SC_cellZ(g, i), v, 1, s.hidden[i], lit);
  }
  for (let n = 0; n < m.walkers.length; n++) {
    const wk = m.walkers[n];
    const u = Math.min(1, Math.max(0, (t - wk.t0) / Math.max(1e-3, wk.t1 - wk.t0)));
    const d = u * wk.len;
    let k = 1;
    while (k < wk.lens.length - 1 && wk.lens[k] < d) k++;
    const seg = wk.lens[k] - wk.lens[k - 1] || 1, f = Math.min(1, Math.max(0, (d - wk.lens[k - 1]) / seg));
    const x = wk.pts[2 * k - 2] + (wk.pts[2 * k] - wk.pts[2 * k - 2]) * f;
    const z = wk.pts[2 * k - 1] + (wk.pts[2 * k + 1] - wk.pts[2 * k - 1]) * f;
    const hop = Math.abs(Math.sin(d * 3.2)) * 0.08 + (wk.onBus && u > 0.85 ? (u - 0.85) * 4.4 : 0);
    fig(x, hop, z, wk.color, 1, false, true);
  }
  const sh = m.shown;
  for (let k = 0; k < sh.waiting.length; k++) fig(SC_padX(k, sh.slots), 0, SC_PAD_Z, sh.waiting[k], 1, false, false);
  const bx = SC_busSlot(m, 0);
  if (sh.bus) for (let k = 0; k < sh.bus.seated; k++) fig(SC_seatX(bx.x, k, bx.scale), 0.66 * bx.scale, SC_BUS_Z, sh.bus.color, 0.72 * bx.scale, false, false);
  for (let n = 0; n < m.outgoing.length; n++) {
    const ox = SC_outX(m, m.outgoing[n]), oc = m.outgoing[n].color;
    for (let k = 0; k < 3; k++) fig(SC_seatX(ox, k, 1), 0.66, SC_BUS_Z, oc, 0.72, false, false);
  }
}

const SC_slotOut = { x: 0, scale: 1 };
// Bus slot 0 is at the stop, 1 and 2 wait behind it; right after a departure they slide one slot forward.
function SC_busSlot(m, k) {
  const xs = m.g.slotX, sc = m.g.slotScale;
  const u = SC_ease((m.clock - m.busSince) / SC_SLIDE);
  SC_slotOut.x = xs[k + 1] + (xs[k] - xs[k + 1]) * u;
  SC_slotOut.scale = sc[k + 1] + (sc[k] - sc[k + 1]) * u;
  return SC_slotOut;
}
const SC_outX = (m, o) => m.g.busX - Math.max(0, m.clock - o.t0) ** 2 * 9;

// Calls bus(x, z, scale, color, seated) for the bus at the stop, the two behind it and any leaving.
function SC_eachBus(m, bus) {
  const sh = m.shown;
  if (!sh.bus) return;
  for (let k = 0; k < 3 && k <= sh.queue.length; k++) {
    const p = SC_busSlot(m, k);
    bus(p.x, SC_BUS_Z, p.scale, k ? sh.queue[k - 1] : sh.bus.color, k === 0 ? sh.bus.seated : 0);
  }
  for (let n = 0; n < m.outgoing.length; n++) {
    const o = m.outgoing[n];
    if (m.clock >= o.t0) bus(SC_outX(m, o), SC_BUS_Z, 1, o.color, 3);
  }
}

// ---- 2D ----
function SC_hatPath(ctx, kind, x, y, r) {
  ctx.beginPath();
  if (kind === 1) { ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.9, y + r * 0.7); ctx.lineTo(x - r * 0.9, y + r * 0.7); ctx.closePath(); }
  else if (kind === 2) ctx.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
  else if (kind === 3) ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
  else if (kind === 4) ctx.rect(x - r * 0.5, y - r, r, r * 2);
  else if (kind === 5) { ctx.arc(x, y, r * 0.85, 0, Math.PI * 2); ctx.moveTo(x + r * 0.42, y); ctx.arc(x, y, r * 0.42, 0, Math.PI * 2, true); }
  else { ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.closePath(); }
}

function SC_drawFigure(ctx, colors, x, y, s, color, hidden, lit) {
  const r = s * 0.3;
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.35, r, 0, Math.PI * 2);
  ctx.fillStyle = hidden ? colors.hidden : colors.shirts[color];
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * (lit ? 0.07 : 0.035));
  ctx.strokeStyle = colors.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - r * 0.35, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = colors.skin;
  ctx.fill();
  ctx.stroke();
  if (hidden) {
    ctx.fillStyle = colors.mark;
    ctx.fillText('?', x, y + r * 0.45);
    return;
  }
  SC_hatPath(ctx, color, x, y - r * 0.95, r * 0.5);
  ctx.fillStyle = colors.hat;
  ctx.fill('evenodd');
}

function SC_drawBus(ctx, colors, X, Y, s, x, z, scale, color, seated) {
  const L = SC_BUS_LEN * scale * s, D = 0.95 * scale * s, cx = X(x), cy = Y(z);
  SC_roundRect(ctx, cx - L / 2, cy - D / 2, L, D, D * 0.25);
  ctx.fillStyle = colors.shirts[color];
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.strokeStyle = colors.ink;
  ctx.stroke();
  ctx.fillStyle = colors.window;
  ctx.fillRect(cx - L / 2 + D * 0.1, cy - D * 0.38, D * 0.28, D * 0.76);
  SC_hatPath(ctx, color, cx - L / 2 + D * 0.24, cy, D * 0.2);
  ctx.fillStyle = colors.hat;
  ctx.fill('evenodd');
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(X(SC_seatX(x, k, scale)), cy, D * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = k < seated ? colors.ink : colors.seat;
    ctx.fill();
  }
}

function SC_roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

// Fits the world into W x H (top-down). Returns scale and the screen mapping.
function SC_fit2D(g, W, H) {
  const ww = 2 * g.half + 0.4, hh = g.bottom - g.top + 0.4;
  const s = Math.max(4, Math.min(W / ww, H / hh));
  const ox = W / 2, oy = H / 2 - ((g.top + g.bottom) / 2) * s;
  return { s, X: x => ox + x * s, Y: z => oy + z * s, font: `800 ${Math.round(s * 0.36)}px ${SC_FONT}` };
}

function SC_drawStatic(ctx, colors, m, f) {
  const { g } = m, { s, X, Y } = f, sh = m.shown;
  ctx.fillStyle = colors.road;
  ctx.fillRect(X(-g.half - 2), Y(g.top), (2 * g.half + 4) * s, (-2.1 - g.top) * s);
  ctx.fillStyle = colors.platform;
  ctx.fillRect(X(-g.half - 2), Y(-2.1), (2 * g.half + 4) * s, 1.6 * s);
  ctx.fillStyle = colors.lot;
  ctx.fillRect(X(-g.w / 2), Y(-0.5), g.w * s, g.h * s);
  ctx.strokeStyle = colors.lotLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 1; x < g.w; x++) { ctx.moveTo(X(x - g.w / 2), Y(-0.5)); ctx.lineTo(X(x - g.w / 2), Y(g.h - 0.5)); }
  for (let z = 1; z < g.h; z++) { ctx.moveTo(X(-g.w / 2), Y(z - 0.5)); ctx.lineTo(X(g.w / 2), Y(z - 0.5)); }
  ctx.stroke();
  const cells = m.state.cells;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== StopRules.WALL) continue;
    SC_roundRect(ctx, X(SC_cellX(g, i) - 0.46), Y(SC_cellZ(g, i) - 0.46), 0.92 * s, 0.92 * s, s * 0.12);
    ctx.fillStyle = colors.wall;
    ctx.fill();
  }
  for (let k = 0; k < sh.slots; k++) {
    ctx.beginPath();
    ctx.arc(X(SC_padX(k, sh.slots)), Y(SC_PAD_Z), s * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = colors.pad;
    ctx.fill();
    ctx.lineWidth = Math.max(1, s * 0.05);
    ctx.strokeStyle = colors.padEdge;
    ctx.stroke();
  }
}

function StopCanvas({ modelRef, width, height, apiRef }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const colors = SC_readColors();
    let raf, last = null, fit = null, fitKey = '';
    // seen from straight above, height only shows as a small lift
    const figure = (x, y, z, color, scale, hidden, lit) => SC_drawFigure(ctx, colors, fit.X(x), fit.Y(z) - Math.min(y, 0.12) * fit.s, fit.s * scale, color, hidden, lit);
    const bus = (x, z, scale, color, seated) => SC_drawBus(ctx, colors, fit.X, fit.Y, fit.s, x, z, scale, color, seated);
    const draw = now => {
      raf = requestAnimationFrame(draw);
      const m = modelRef.current;
      if (!m) return;
      SC_advance(m, last === null ? 0 : now - last);
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      const key = W + 'x' + H;
      if (key !== fitKey) { fitKey = key; fit = SC_fit2D(m.g, W, H); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = fit.font;
      SC_drawStatic(ctx, colors, m, fit);
      SC_eachBus(m, bus);
      SC_eachFigure(m, figure);
    };
    raf = requestAnimationFrame(draw);
    const m0 = modelRef.current;
    apiRef.current = {
      kind: '2d',
      // the passenger whose centre is nearest the point, within half a cell
      pick(cx, cy) {
        const m = modelRef.current, r = canvas.getBoundingClientRect();
        if (!fit) return -1;
        const x = (cx - r.left - fit.X(0)) / fit.s, z = (cy - r.top - fit.Y(0)) / fit.s;
        const col = Math.round(x + (m.g.w - 1) / 2), row = Math.round(z);
        if (col < 0 || col >= m.g.w || row < 0 || row >= m.g.h) return -1;
        return row * m.g.w + col;
      },
      screenOf(i) { const r = canvas.getBoundingClientRect(), g = modelRef.current.g; return fit ? [r.left + fit.X(SC_cellX(g, i)), r.top + fit.Y(SC_cellZ(g, i))] : null; },
      regions() { return SC_regions2D(m0.g, fit, canvas.getBoundingClientRect(), modelRef.current.shown.slots); },
    };
    return () => { cancelAnimationFrame(raf); apiRef.current = null; };
  }, []);
  return <canvas ref={ref} data-stop-canvas style={{ display: 'block', width, height, touchAction: 'manipulation' }} />;
}

function SC_regions2D(g, fit, r, slots) {
  if (!fit) return null;
  const box = (x0, z0, x1, z1) => ({ left: r.left + fit.X(x0), top: r.top + fit.Y(z0), right: r.left + fit.X(x1), bottom: r.top + fit.Y(z1) });
  return {
    bus: box(g.busX - SC_BUS_LEN / 2, SC_BUS_Z - 0.5, g.next2 + (SC_BUS_LEN * SC_SMALL) / 2, SC_BUS_Z + 0.5),
    slots: box(SC_padX(0, slots) - 0.4, SC_PAD_Z - 0.75, SC_padX(slots - 1, slots) + 0.4, SC_PAD_Z + 0.4),
    lot: box(-g.w / 2, -0.5, g.w / 2, g.h - 0.5),
  };
}

// Tiny static picture of a stage's lot for the main screen.
function StopPreview({ level, size = 132 }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d');
    const colors = SC_readColors();
    const lv = StopLevel.makeLevel(level);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const s = Math.floor(size / Math.max(lv.w, lv.h));
    const W = s * lv.w, H = s * lv.h;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.lot;
    ctx.fillRect(0, 0, W, H);
    lv.cells.forEach((v, i) => {
      const x = (i % lv.w) * s, y = Math.floor(i / lv.w) * s;
      if (v === StopRules.WALL) { ctx.fillStyle = colors.wall; ctx.fillRect(x + 1, y + 1, s - 2, s - 2); }
      else if (v) {
        ctx.beginPath();
        ctx.arc(x + s / 2, y + s / 2, s * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = lv.hidden[i] ? colors.hidden : colors.shirts[v];
        ctx.fill();
      }
    });
  }, [level, size]);
  return <canvas ref={ref} data-preview aria-label={`스테이지 ${level} 미리 보기`} style={{ display: 'block', borderRadius: 8 }} />;
}

Object.assign(window, {
  StopCanvas, StopPreview, SC_readColors, SC_geometry, SC_model, SC_tap, SC_reset, SC_shakeAt, SC_advance, SC_idle,
  SC_eachFigure, SC_eachBus, SC_cellX, SC_cellZ, SC_padX, SC_seatX, SC_hatPath, SC_PAD_Z, SC_BUS_Z, SC_BUS_LEN, SC_SMALL, SC_MAX_FIG,
});
