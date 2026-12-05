// Pixel-art renderer: every sprite is a small character matrix painted once per colour into an offscreen
// canvas; each frame only blits them at an integer scale. Colours come from CSS variables (tokens.css).

// ---- sprite matrices ('.' = transparent) ----
const SP_BASE = [
  '............',
  '............',
  '............',
  '...oooooo...',
  '..orrrrrro..',
  '.orrrrrrrro.',
  '.orrssssrro.',
  '.ossessesso.',
  '.ossessesso.',
  '.osbssssbso.',
  '..osssssso..',
  '..occwwcco..',
  '.ocCccccCco.',
  '.osccccccso.',
  '..oppooppo..',
  '..ooo..ooo..',
];
const SP_LEGS = [
  ['..oppo.oo...', '..ooo.......'],
  ['...oo.oppo..', '.......ooo..'],
];
const SP_HOP = [
  'sosbsmmsbsos',
  'c.osssssso.c',
  '.coccwwccoc.',
  '..occcccco..',
  '..oCccccCo..',
  '..oppooppo..',
  '...oo..oo...',
];
// Head wear per colour, so colours differ by shape too: party cone, ribbon bow, bobble hat, top hat, bunny ears, crown.
const SP_HATS = [
  null,
  { y: 0, rows: ['.....oo.....', '....oLHo....', '....oLKo....', '...oLHHKo...', '..owHwHwKo..'] },
  { y: 1, rows: ['.ooo....ooo.', 'oLHHo..oHHKo', 'oLHHHooHHHKo', '.oKKoHHoKKo.', '..oo....oo..'] },
  { y: 0, rows: ['....oooo....', '...owwwwo...', '..ooHHHHoo..', '.oLHHHHHHKo.', '.owHwHwHwHo.'] },
  { y: 0, rows: ['...oooooo...', '...oLHHKo...', '...oLHHKo...', '...owwwwo...', '.ooKKKKKKoo.'] },
  { y: 0, rows: ['..oo....oo..', '.oLHo..oLHo.', '.oLHo..oLHo.', '..oHoooooHo.', '..oKKKKKKo..'] },
  { y: 1, rows: ['..o..oo..o..', '..oHoHHoHo..', '..oHHwwHHo..', '..oKKKKKKo..'] },
];
const SP_QMARK = ['.qq.', 'q..q', '..q.', '.q..', '....', '.q..'];
const SP_WHEEL = [
  ['..oooo..', '.oWWWWo.', 'oWWhhWWo', 'oWhlhhWo', 'oWhhhhWo', 'oWWhhWWo', '.oWWWWo.', '..oooo..'],
  ['..oooo..', '.oWWWWo.', 'oWWhhWWo', 'oWhhhhWo', 'oWhhlhWo', 'oWWhhWWo', '.oWWWWo.', '..oooo..'],
];
const SP_WHEEL_S = ['.ooo.', 'oWWWo', 'oWhWo', 'oWWWo', '.ooo.'];
const SP_PUFF = [
  ['.........', '.........', '...ww....', '..wwww...', '..wwwww..', '...www...', '.........', '.........', '.........'],
  ['..ww.ww..', '.wwx.xww.', '.wx...xw.', '.........', '.........', '.wx...xw.', '.wwx.xww.', '..ww.ww..', '.........'],
  ['w.......w', '.........', '..w...w..', '.........', '.........', '.........', '..w...w..', '.........', 'w.......w'],
];
const SP_BUBBLE = ['.ooooo.', 'owwwwwo', 'owwrwwo', 'owwrwwo', 'owwrwwo', 'owwwwwo', 'owwrwwo', 'owwwwwo', '.ooooo.', '..owo..', '...o...'];
const SP_SHADOW = ['..zzzzzz..', '.zzzzzzzz.', '..zzzzzz..'];
const SP_READY = ['...YYYYYY...', '.YYyyyyyyYY.', 'YyyyyyyyyyyY', '.YYyyyyyyYY.', '...YYYYYY...'];
const SP_POT = [
  '................', '.....oooooo.....', '...ooGGgggggoo..', '..oGGggggggdgo..', '.oGgggggGgggddo.', '.ogggGgggggggdo.',
  '.oggggggggGgddo.', '..odgggggggddo..', '...oddddddddo...', '...oooooooooo...', '...oPPPPPPPPo...', '...oPwPPPPPPo...',
  '...oQPPPPPPQo...', '....oQQQQQQo....', '.....oooooo.....', '................',
];
const SP_BENCH = [
  '................', '................', '..oooooooooooo..', '..obbbbbbbbbbo..', '..oBBBBBBBBBBo..', '..oooooooooooo..',
  '...oMo....oMo...', '.oooooooooooooo.', '.obbbbbbbbbbbbo.', '.obbbbbbbbbbbbo.', '.oBBBBBBBBBBBBo.', '.oooooooooooooo.',
  '..oMo......oMo..', '..oMo......oMo..', '..ooo......ooo..', '................',
];
const SP_BIN = [
  '................', '....oooooooo....', '...ollllllllo...', '...oMMMMMMMMo...', '...oooooooooo...', '....oMlMMlmo....',
  '....oMlMMlmo....', '....oMlMMlmo....', '....oMlMMlmo....', '....oMlMMlmo....', '....oMlMMlmo....', '....oMlMMlmo....',
  '....oMlMMlmo....', '....oooooooo....', '................', '................',
];
const SP_LAMP = ['.ooooo.', 'olllllo', 'oYYYYYo', '.ooooo.']
  .concat(Array(19).fill('..oMo..'), ['.oMMMo.', '.ooooo.']);
const SP_SIGN = ['.ooooo.', 'onnnnno', 'onwwwno', 'onwnwno', 'onwwwno', 'onnnnno', '.ooooo.']
  .concat(Array(10).fill('...M...'), ['..ooo..']);

// ---- colours and painting ----
let SP_cache = null;

function SP_canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function SP_rgb(ctx, str) {
  ctx.fillStyle = str;
  const v = ctx.fillStyle;
  if (v[0] === '#') return [1, 3, 5].map(k => parseInt(v.slice(k, k + 2), 16));
  return v.match(/[\d.]+/g).slice(0, 3).map(Number);
}
function SP_mix(ctx, a, b, t) {
  const x = SP_rgb(ctx, a), y = SP_rgb(ctx, b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
}

function SP_readColors() {
  const css = getComputedStyle(document.documentElement);
  const get = n => css.getPropertyValue('--' + n).trim();
  const c = {};
  for (const n of ['outline', 'white', 'shadow', 'ready', 'lot', 'lot-line', 'lot-dot', 'road', 'road-dark', 'road-line', 'kerb', 'kerb-shade',
    'platform', 'pad', 'pad-edge', 'grass', 'grass-dark', 'grass-light', 'planter', 'planter-dark', 'hedge', 'hedge-dark', 'hedge-light', 'flower',
    'bench', 'bench-dark', 'metal', 'metal-dark', 'metal-light', 'glass', 'glass-dark', 'bus-inside', 'bus-trim', 'wheel', 'hubcap', 'headlight',
    'sign', 'bubble', 'bubble-ink', 'puff', 'skin', 'skin-shade', 'blush', 'mouth', 'hair', 'pants', 'hidden', 'hidden-dark', 'mark']) c[n] = get(n);
  c.shirts = [c.hidden];
  for (let i = 1; i <= 6; i++) c.shirts.push(get('shirt-' + i));
  return c;
}

function SP_paint(ctx, rows, pal, x0 = 0, y0 = 0) {
  for (let y = 0; y < rows.length; y++) {
    const r = rows[y];
    for (let x = 0; x < r.length; x++) {
      const col = pal[r[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x0 + x, y0 + y, 1, 1);
    }
  }
}
function SP_sprite(rows, pal) {
  const c = SP_canvas(rows[0].length, rows.length);
  SP_paint(c.getContext('2d'), rows, pal);
  return c;
}
const SP_rect = (ctx, col, x, y, w, h) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };

// ---- people ----
function SP_personRows(hat) {
  const g = SP_BASE.map(r => r.split(''));
  if (hat) hat.rows.forEach((r, y) => { for (let x = 0; x < 12; x++) if (r[x] !== '.') g[hat.y + y][x] = r[x]; });
  const join = a => a.map(r => r.join(''));
  const stand = join(g);
  const bob = ['............'].concat(stand.slice(0, 14), [stand[15]]);
  const walk = SP_LEGS.map(l => stand.slice(0, 14).concat(l));
  const hop = stand.slice(0, 9).concat(SP_HOP);
  return { stand, bob, walkA: walk[0], walkB: walk[1], hop };
}

function SP_people(C, ctx) {
  const out = [null];
  for (let n = 1; n <= 6; n++) {
    const shirt = C.shirts[n];
    const dark = SP_mix(ctx, shirt, C.outline, 0.3), light = SP_mix(ctx, shirt, C.white, 0.4);
    const pal = {
      o: C.outline, e: C.outline, r: C.hair, s: C.skin, b: C.blush, m: C.mouth, w: C.white, p: C.pants,
      c: shirt, C: dark, H: shirt, K: dark, L: light,
    };
    const R = SP_personRows(SP_HATS[n]);
    const stand = SP_sprite(R.stand, pal);
    const head = SP_canvas(10, 10);
    head.getContext('2d').drawImage(stand, 1, 1, 10, 10, 0, 0, 10, 10);
    const icon = SP_hatIcon(SP_HATS[n], pal);
    out.push({
      idle: [stand, SP_sprite(R.bob, pal)],
      walk: [SP_sprite(R.walkA, pal), stand, SP_sprite(R.walkB, pal), stand],
      hop: SP_sprite(R.hop, pal), head, icon, dark, light,
    });
  }
  return out;
}

function SP_hatIcon(hat, pal) {
  const xs = [], ys = [];
  hat.rows.forEach((r, y) => { for (let x = 0; x < 12; x++) if (r[x] !== '.') { xs.push(x); ys.push(y); } });
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const c = SP_canvas(x1 - x0 + 1, y1 - y0 + 1);
  SP_paint(c.getContext('2d'), hat.rows.slice(y0, y1 + 1).map(r => r.slice(x0, x1 + 1)), pal);
  return c;
}

function SP_hiddenSprite(C) {
  const rows = SP_BASE.map(r => r.replace(/o/g, 'G').replace(/[^.G]/g, 'g'));
  const g = rows.map(r => r.split(''));
  SP_QMARK.forEach((r, y) => { for (let x = 0; x < 4; x++) if (r[x] !== '.') g[4 + y][4 + x] = 'q'; });
  return SP_sprite(g.map(r => r.join('')), { g: C.hidden, G: C['hidden-dark'], q: C.mark });
}

// ---- buses ----
// Big bus 54 x 28 facing left: windscreen, door (centre column SC_DOOR_COL), three windows, a side plate with the hat icon.
function SP_bigBus(C, P) {
  const c = SP_canvas(SC_BUS_W, SC_BUS_H), x = c.getContext('2d');
  const o = C.outline, W = SC_BUS_W;
  SP_rect(x, o, 1, 0, W - 2, 24);
  SP_rect(x, o, 0, 1, W, 22);
  SP_rect(x, P.body, 1, 1, W - 2, 22);
  SP_rect(x, P.light, 2, 1, W - 4, 2);
  SP_rect(x, P.dark, 1, 21, W - 2, 2);
  SP_rect(x, C['bus-trim'], 1, 15, W - 2, 2);
  // windscreen
  SP_rect(x, o, 0, 3, 8, 11);
  SP_rect(x, C.glass, 1, 4, 6, 9);
  SP_rect(x, C['glass-dark'], 1, 10, 6, 3);
  SP_rect(x, C.white, 3, 5, 1, 1);
  SP_rect(x, C.white, 2, 6, 1, 1);
  SP_rect(x, C.headlight, 1, 17, 2, 2);
  // door
  SP_rect(x, o, 9, 3, 11, 20);
  SP_rect(x, C.glass, 10, 4, 9, 9);
  SP_rect(x, P.dark, 10, 14, 9, 8);
  SP_rect(x, o, 14, 4, 1, 18);
  SP_rect(x, C.white, 11, 5, 1, 2);
  SP_rect(x, C.white, 16, 5, 1, 2);
  // windows
  for (let k = 0; k < 3; k++) {
    const wx = 21 + 11 * k;
    SP_rect(x, o, wx - 1, 3, 12, 12);
    SP_rect(x, C.glass, wx, 4, 10, 10);
    SP_rect(x, C['glass-dark'], wx, 11, 10, 3);
    SP_rect(x, C.white, wx + 1, 5, 2, 1);
  }
  // side plate with the hat icon
  SP_rect(x, o, 25, 16, 16, 7);
  SP_rect(x, C['bus-trim'], 26, 17, 14, 5);
  x.drawImage(P.icon, 33 - Math.floor(P.icon.width / 2), Math.max(16, 22 - P.icon.height));
  // wheel arches
  SP_rect(x, o, 0, 19, 10, 5);
  SP_rect(x, o, 42, 19, 10, 5);
  return c;
}

function SP_smallBus(C, P) {
  const c = SP_canvas(SC_SMALL_W, 26), x = c.getContext('2d');
  const o = C.outline, top = 9;
  // destination board on the roof with the hat icon
  SP_rect(x, o, 7, 0, 16, 9);
  SP_rect(x, C['bus-trim'], 8, 1, 14, 7);
  x.drawImage(P.icon, 15 - Math.floor(P.icon.width / 2), Math.max(1, 8 - P.icon.height));
  SP_rect(x, o, 1, top, SC_SMALL_W - 2, 14);
  SP_rect(x, o, 0, top + 1, SC_SMALL_W, 12);
  SP_rect(x, P.body, 1, top + 1, SC_SMALL_W - 2, 12);
  SP_rect(x, P.light, 2, top + 1, SC_SMALL_W - 4, 1);
  SP_rect(x, P.dark, 1, top + 11, SC_SMALL_W - 2, 1);
  SP_rect(x, C['bus-trim'], 1, top + 8, SC_SMALL_W - 2, 1);
  SP_rect(x, C.glass, 1, top + 2, 3, 5);
  for (let k = 0; k < 4; k++) {
    SP_rect(x, o, 5 + 6 * k, top + 1, 7, 7);
    SP_rect(x, C.glass, 6 + 6 * k, top + 2, 5, 5);
  }
  SP_rect(x, o, 2, top + 10, 7, 3);
  SP_rect(x, o, 20, top + 10, 7, 3);
  return c;
}

function SP_build() {
  const C = SP_readColors();
  const tmp = SP_canvas(1, 1).getContext('2d');
  const people = SP_people(C, tmp);
  const wheelPal = { o: C.outline, W: C.wheel, h: C.hubcap, l: C.white };
  const wheelS = SP_sprite(SP_WHEEL_S, wheelPal);
  const bus = [null], small = [null];
  for (let n = 1; n <= 6; n++) {
    const P = { body: C.shirts[n], dark: people[n].dark, light: people[n].light, icon: people[n].icon };
    bus.push(SP_bigBus(C, P));
    const s = SP_smallBus(C, P), sx = s.getContext('2d');
    sx.drawImage(wheelS, 3, 21);
    sx.drawImage(wheelS, 21, 21);
    small.push(s);
  }
  const doorOpen = SP_canvas(9, 18), dx = doorOpen.getContext('2d');
  SP_rect(dx, C['bus-inside'], 0, 0, 9, 18);
  SP_rect(dx, C.glass, 0, 0, 1, 18);
  SP_rect(dx, C.glass, 8, 0, 1, 18);
  const furniture = {
    pot: SP_sprite(SP_POT, { o: C.outline, g: C.hedge, G: C['hedge-light'], d: C['hedge-dark'], P: C.planter, Q: C['planter-dark'], w: C.kerb }),
    bench: SP_sprite(SP_BENCH, { o: C.outline, b: C.bench, B: C['bench-dark'], M: C['metal-dark'] }),
    bin: SP_sprite(SP_BIN, { o: C.outline, M: C.metal, m: C['metal-dark'], l: C['metal-light'] }),
    lamp: SP_sprite(SP_LAMP, { o: C.outline, l: C['metal-light'], Y: C.headlight, M: C['metal-dark'] }),
    sign: SP_sprite(SP_SIGN, { o: C.outline, n: C.sign, w: C.white, M: C['metal-dark'] }),
  };
  return {
    C, people, bus, small, doorOpen, furniture,
    hidden: SP_hiddenSprite(C),
    wheel: SP_WHEEL.map(r => SP_sprite(r, wheelPal)),
    puff: SP_PUFF.map(r => SP_sprite(r, { w: C.puff, x: C['kerb-shade'] })),
    bubble: SP_sprite(SP_BUBBLE, { o: C.outline, w: C.bubble, r: C['bubble-ink'] }),
    shadow: SP_sprite(SP_SHADOW, { z: C.shadow }),
    ready: SP_sprite(SP_READY, { y: C.ready, Y: C['pad-edge'] }),
    confetti: C.shirts.slice(1),
  };
}
const SP_sprites = () => SP_cache || (SP_cache = SP_build());

// ---- static ground ----
const SP_hash = (a, b) => (Math.imul(a + 1, 73856093) ^ Math.imul(b + 7, 19349663)) >>> 0;

function SP_grass(ctx, C, x0, y0, w, h) {
  SP_rect(ctx, C.grass, x0, y0, w, h);
  for (let y = y0; y < y0 + h - 2; y += 5) {
    for (let x = x0; x < x0 + w - 4; x += 6) {
      const v = SP_hash(x, y) % 7;
      if (v > 1) continue;
      const tx = x + (SP_hash(y, x) % 3);
      SP_rect(ctx, C['grass-dark'], tx, y + 1, 1, 2);
      SP_rect(ctx, C['grass-dark'], tx + 2, y, 1, 3);
      SP_rect(ctx, v ? C['grass-dark'] : C['grass-light'], tx + 4, y + 1, 1, 2);
    }
  }
}

// One wall cell. Lone walls become a pot plant, bench or bin; joined walls form one planter bed.
function SP_wall(ctx, S, cells, w, i, x0, y0) {
  const C = S.C, col = i % w, row = Math.floor(i / w), WALL = StopRules.WALL;
  const at = (c, r) => c >= 0 && c < w && r >= 0 && r * w + c < cells.length && cells[r * w + c] === WALL;
  const N = at(col, row - 1), E = at(col + 1, row), Sd = at(col, row + 1), W = at(col - 1, row);
  if (!N && !E && !Sd && !W) {
    const kind = SP_hash(col, row) % 3;
    ctx.drawImage(kind === 0 ? S.furniture.pot : kind === 1 ? S.furniture.bench : S.furniture.bin, x0, y0);
    return;
  }
  SP_rect(ctx, C.hedge, x0, y0, 16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const v = SP_hash(x0 + x, y0 + y) % 19;
      if (v === 0) SP_rect(ctx, C['hedge-light'], x0 + x, y0 + y, 1, 1);
      else if (v === 1) SP_rect(ctx, C['hedge-dark'], x0 + x, y0 + y, 1, 1);
    }
  }
  if (SP_hash(row, col) % 3 === 0) {
    const fx = x0 + 4 + (SP_hash(col, row + 3) % 7), fy = y0 + 4 + (SP_hash(col + 5, row) % 5);
    SP_rect(ctx, C.flower, fx - 1, fy, 3, 1);
    SP_rect(ctx, C.flower, fx, fy - 1, 1, 3);
  }
  if (!N) { SP_rect(ctx, C.outline, x0, y0, 16, 1); SP_rect(ctx, C.planter, x0, y0 + 1, 16, 1); SP_rect(ctx, C['hedge-dark'], x0, y0 + 2, 16, 1); }
  if (!W) { SP_rect(ctx, C.outline, x0, y0, 1, 16); SP_rect(ctx, C.planter, x0 + 1, y0 + (N ? 0 : 1), 1, 16); }
  if (!E) { SP_rect(ctx, C.outline, x0 + 15, y0, 1, 16); SP_rect(ctx, C.planter, x0 + 14, y0 + (N ? 0 : 1), 1, 16); }
  if (!Sd) {
    SP_rect(ctx, C.planter, x0, y0 + 11, 16, 1);
    SP_rect(ctx, C['planter-dark'], x0, y0 + 12, 16, 3);
    SP_rect(ctx, C.outline, x0, y0 + 15, 16, 1);
    if (!W) SP_rect(ctx, C.outline, x0, y0 + 11, 1, 5);
    if (!E) SP_rect(ctx, C.outline, x0 + 15, y0 + 11, 1, 5);
  }
}

// The paved lot with its walls at (x0, y0), shared by the game and the main-screen preview.
function SP_lot(ctx, S, w, h, cells, x0, y0) {
  const C = S.C;
  SP_rect(ctx, C['kerb-shade'], x0 - 2, y0 - 1, w * 16 + 4, h * 16 + 3);
  SP_rect(ctx, C.kerb, x0 - 1, y0, w * 16 + 2, h * 16 + 1);
  for (let i = 0; i < w * h; i++) {
    const cx = x0 + (i % w) * 16, cy = y0 + Math.floor(i / w) * 16;
    SP_rect(ctx, C['lot-line'], cx, cy, 16, 16);
    SP_rect(ctx, C.lot, cx, cy, 15, 15);
    const hsh = SP_hash(i, w);
    SP_rect(ctx, C['lot-dot'], cx + 2 + (hsh % 10), cy + 2 + ((hsh >> 4) % 10), 1, 1);
    SP_rect(ctx, C['lot-dot'], cx + 3 + ((hsh >> 8) % 9), cy + 3 + ((hsh >> 12) % 9), 2, 1);
  }
  for (let i = 0; i < cells.length; i++) if (cells[i] === StopRules.WALL) SP_wall(ctx, S, cells, w, i, x0 + (i % w) * 16, y0 + Math.floor(i / w) * 16);
}

function SP_background(S, g, L, slots, cells) {
  const C = S.C, bg = SP_canvas(L.bgW, L.bgH), x = bg.getContext('2d');
  const ox = L.wx, oy = L.wy, W = L.bgW;
  SP_grass(x, C, 0, 0, W, L.bgH);
  // far side of the street: a pavement strip with planters when there is room above the road
  if (oy > 0) {
    SP_rect(x, C.platform, 0, Math.max(0, oy - 10), W, 10);
    SP_rect(x, C.kerb, 0, oy - 2, W, 2);
    if (oy >= 20) for (let xx = ((ox % 40) + 40) % 40 - 8; xx < W; xx += 40) x.drawImage(S.furniture.pot, xx, oy - 18);
  }
  // road with lane dashes along the top
  SP_rect(x, C.road, 0, oy, W, SC_ROAD_H);
  for (let y = oy; y < oy + SC_ROAD_H; y += 3) for (let xx = (y * 7) % 5; xx < W; xx += 9 + (SP_hash(xx, y) % 5)) SP_rect(x, C['road-dark'], xx, y, 1, 1);
  for (let xx = ((ox % 11) + 11) % 11 - 11; xx < W; xx += 11) SP_rect(x, C['road-line'], xx, oy + 3, 6, 1);
  // platform: kerb, paving joints, painted waiting squares, stop sign and bench
  const py = oy + SC_ROAD_H;
  SP_rect(x, C.platform, 0, py, W, SC_PLAT_H);
  SP_rect(x, C.kerb, 0, py, W, 2);
  SP_rect(x, C['kerb-shade'], 0, py + 2, W, 1);
  for (let xx = ((ox % 12) + 12) % 12; xx < W; xx += 12) SP_rect(x, C['lot-line'], xx, py + 3, 1, SC_PLAT_H - 3);
  const padY = oy + Math.round(SC_artY(g, SC_PAD_Z));
  let padL = Infinity, padR = -Infinity;
  for (let k = 0; k < slots; k++) {
    const px = ox + Math.round(SC_artX(g, SC_padX(k, slots)));
    SP_rect(x, C['pad-edge'], px - 7, padY - 6, 14, 14);
    SP_rect(x, C.pad, px - 6, padY - 5, 12, 12);
    padL = Math.min(padL, px - 7);
    padR = Math.max(padR, px + 7);
  }
  if (padL - ox > 12) x.drawImage(S.furniture.sign, ox + 2, py + 2);
  if (ox + g.worldW - padR > 18) x.drawImage(S.furniture.bench, ox + g.worldW - 17, py + 6);
  // lot, lamps in the side margins
  const lx = ox + g.lotLeft, ly = oy + g.lotTop;
  SP_lot(x, S, g.w, g.h, cells, lx, ly);
  if (g.lotLeft >= 9) {
    x.drawImage(S.furniture.lamp, lx - 9, ly + 4);
    if (g.h > 4) x.drawImage(S.furniture.lamp, lx + g.w * 16 + 2, ly + Math.min(g.h * 16 - 26, 4 + 16 * 3));
  }
  return bg;
}

// ---- per-frame drawing ----
const SP_CONFETTI = (() => {
  const n = 48, a = new Float32Array(n * 4);
  let s = 12345;
  const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) { a[i * 4] = rnd() * 2 - 1; a[i * 4 + 1] = -90 - rnd() * 120; a[i * 4 + 2] = Math.floor(rnd() * 6); a[i * 4 + 3] = rnd() < 0.4 ? 3 : 2; }
  return a;
})();

function SP_drawBus(ctx, S, x, y, color, seated, open, wob, wf) {
  ctx.drawImage(S.bus[color], x, y + wob);
  const head = S.people[color].head;
  for (let k = 0; k < seated; k++) ctx.drawImage(head, x + 21 + 11 * k, y + wob + 4);
  if (open) ctx.drawImage(S.doorOpen, x + 10, y + wob + 4);
  ctx.drawImage(S.wheel[wf], x + 1, y + 20);
  ctx.drawImage(S.wheel[wf], x + 43, y + 20);
}

function SP_person(ctx, S, img, X, Y, lit) {
  if (lit) ctx.drawImage(S.ready, X - 6, Y + 3);
  else ctx.drawImage(S.shadow, X - 5, Y + 4);
  ctx.drawImage(img, X - 6, Y - 10);
}

function SP_drawScene(ctx, m, S, L) {
  const g = m.g, sh = m.shown, s = m.state, t = m.clock, tick = Math.floor(t * 5);
  const ox = L.wx, oy = L.wy;
  ctx.drawImage(L.bg, 0, 0);
  // buses: two queued small ones, the one at the stop (driving in after a departure), the ones leaving
  let doorOpen = t - m.puffAt < 0.25;
  for (let n = 0; n < m.walkers.length; n++) {
    const wk = m.walkers[n];
    if (wk.onBus && (t - wk.t0) / Math.max(1e-3, wk.t1 - wk.t0) > 0.7) doorOpen = true;
  }
  if (sh.bus) {
    const u = SC_ease((t - m.busSince) / SC_SLIDE);
    for (let j = 1; j >= 0; j--) {
      if (j >= sh.queue.length) continue;
      const qx = g.smallX[j + 1] + (g.smallX[j] - g.smallX[j + 1]) * u;
      ctx.drawImage(S.small[sh.queue[j]], ox + Math.round(qx), oy + 2);
    }
    const from = L.bgW - ox;
    const bx = Math.round(from + (g.busLeft - from) * u);
    const still = u >= 1;
    SP_drawBus(ctx, S, ox + bx, oy + 1, sh.bus.color, sh.bus.seated, still && doorOpen, still ? (tick >> 1) & 1 : 0, still ? 0 : (bx >> 2) & 1);
  }
  for (let n = 0; n < m.outgoing.length; n++) {
    const o = m.outgoing[n];
    if (t < o.t0) continue;
    const bx = Math.round(g.busLeft - (t - o.t0) ** 2 * 150);
    SP_drawBus(ctx, S, ox + bx, oy + 1, o.color, 3, false, 0, (bx >> 2) & 1);
  }
  // waiting pads
  const padY = oy + Math.round(SC_artY(g, SC_PAD_Z));
  for (let k = 0; k < sh.waiting.length; k++) {
    const P = S.people[sh.waiting[k]];
    SP_person(ctx, S, P.idle[((tick >> 1) + k) & 1], ox + Math.round(SC_artX(g, SC_padX(k, sh.slots))), padY, false);
  }
  // the lot, back row first
  for (let i = 0; i < s.cells.length; i++) {
    const v = s.cells[i];
    if (v < 1 || v > 6) continue;
    let X = ox + g.lotLeft + (i % g.w) * 16 + 8;
    const Y = oy + g.lotTop + Math.floor(i / g.w) * 16 + 8;
    if (i === m.shake && t - m.shakeAt < SC_SHAKE) X += Math.round(Math.sin((t - m.shakeAt) * 55) * 1.6);
    if (s.hidden[i]) { SP_person(ctx, S, S.hidden, X, Y, false); continue; }
    const lit = m.tapSet[i] === 1;
    const f = lit ? (tick + i) & 1 : 0;
    SP_person(ctx, S, S.people[v].idle[f], X, Y - (lit && f === 0 ? 1 : 0), lit);
  }
  // walkers
  for (let n = 0; n < m.walkers.length; n++) {
    const wk = m.walkers[n];
    const u = Math.min(1, Math.max(0, (t - wk.t0) / Math.max(1e-3, wk.t1 - wk.t0)));
    const d = u * wk.len;
    let k = 1;
    while (k < wk.lens.length - 1 && wk.lens[k] < d) k++;
    const seg = wk.lens[k] - wk.lens[k - 1] || 1, f = Math.min(1, Math.max(0, (d - wk.lens[k - 1]) / seg));
    const x = wk.pts[2 * k - 2] + (wk.pts[2 * k] - wk.pts[2 * k - 2]) * f;
    const z = wk.pts[2 * k - 1] + (wk.pts[2 * k + 1] - wk.pts[2 * k - 1]) * f;
    const P = S.people[wk.color];
    const X = ox + Math.round(SC_artX(g, x)), Y = oy + Math.round(SC_artY(g, z));
    if (wk.onBus && u > 0.82) {
      SP_person(ctx, S, P.hop, X, Y - Math.round(Math.sin(((u - 0.82) / 0.18) * Math.PI) * 5), false);
    } else {
      const fr = Math.floor(d * 2.5) & 3;
      SP_person(ctx, S, P.walk[fr], X, Y - (fr & 1), false);
    }
  }
  // effects: boarding puff, "!" over a blocked passenger, confetti on a win
  if (t - m.puffAt < SC_PUFF) {
    const f = Math.min(2, Math.floor(((t - m.puffAt) / SC_PUFF) * 3));
    ctx.drawImage(S.puff[f], ox + g.busLeft + SC_DOOR_COL - 4, oy + 12);
  }
  if (m.shake >= 0 && t - m.shakeAt < SC_BUBBLE && StopRules.isPassenger(s.cells[m.shake])) {
    ctx.drawImage(S.bubble, ox + g.lotLeft + (m.shake % g.w) * 16 + 5, oy + g.lotTop + Math.floor(m.shake / g.w) * 16 - 12);
  }
  const ct = t - m.cheerAt;
  if (ct >= 0 && ct < SC_CHEER) {
    const cx = ox + g.worldW / 2, cy = oy + g.lotTop;
    for (let i = 0; i < SP_CONFETTI.length; i += 4) {
      const px = cx + SP_CONFETTI[i] * 110 * ct, py = cy + SP_CONFETTI[i + 1] * ct + 160 * ct * ct;
      ctx.fillStyle = S.confetti[SP_CONFETTI[i + 2]];
      ctx.fillRect(Math.round(px), Math.round(py), SP_CONFETTI[i + 3], 2);
    }
  }
}

function SP_layout(g, Wd, Hd) {
  const k = Math.max(1, Math.floor(Math.min(Wd / g.worldW, Hd / g.worldH)));
  const bgW = Math.ceil(Wd / k), bgH = Math.ceil(Hd / k);
  return { k, bgW, bgH, wx: Math.floor((bgW - g.worldW) / 2), wy: Math.floor((bgH - g.worldH) / 2), bg: null, bgKey: '' };
}

function StopPixel({ modelRef, width, height, apiRef }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d');
    const S = SP_sprites();
    let raf, last = null, L = null, sizeKey = '', lastTick = -1, lastShown = null, lastState = null;
    const draw = now => {
      raf = requestAnimationFrame(draw);
      const m = modelRef.current;
      if (!m) return;
      SC_advance(m, last === null ? 0 : now - last);
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const W = canvas.clientWidth, H = canvas.clientHeight, Wd = Math.round(W * dpr), Hd = Math.round(H * dpr);
      let fresh = false;
      if (Wd + 'x' + Hd !== sizeKey) {
        sizeKey = Wd + 'x' + Hd;
        canvas.width = Wd;
        canvas.height = Hd;
        L = SP_layout(m.g, Wd, Hd);
        fresh = true;
      }
      if (L.bgKey !== m.shown.slots) { L.bgKey = m.shown.slots; L.bg = SP_background(S, m.g, L, m.shown.slots, m.state.cells); fresh = true; }
      const tick = Math.floor(m.clock * 5);
      if (!fresh && !SC_busy(m) && tick === lastTick && m.shown === lastShown && m.state === lastState) return;
      lastTick = tick; lastShown = m.shown; lastState = m.state;
      ctx.setTransform(L.k, 0, 0, L.k, 0, 0);
      ctx.imageSmoothingEnabled = false;
      SP_drawScene(ctx, m, S, L);
    };
    raf = requestAnimationFrame(draw);
    const toArt = r => canvas.width / r.width / L.k;
    apiRef.current = {
      kind: 'pixel',
      // the passenger whose cell is under the point
      pick(cx, cy) {
        if (!L) return -1;
        const g = modelRef.current.g, r = canvas.getBoundingClientRect(), f = toArt(r);
        const col = Math.floor(((cx - r.left) * f - L.wx - g.lotLeft) / 16), row = Math.floor(((cy - r.top) * f - L.wy - g.lotTop) / 16);
        if (col < 0 || col >= g.w || row < 0 || row >= g.h) return -1;
        return row * g.w + col;
      },
      screenOf(i) {
        if (!L) return null;
        const g = modelRef.current.g, r = canvas.getBoundingClientRect(), f = toArt(r);
        return [r.left + (L.wx + g.lotLeft + (i % g.w) * 16 + 8) / f, r.top + (L.wy + g.lotTop + Math.floor(i / g.w) * 16 + 8) / f];
      },
      regions() {
        if (!L) return null;
        const m = modelRef.current, g = m.g, r = canvas.getBoundingClientRect(), f = toArt(r);
        const box = (x0, y0, x1, y1) => ({ left: r.left + (L.wx + x0) / f, top: r.top + (L.wy + y0) / f, right: r.left + (L.wx + x1) / f, bottom: r.top + (L.wy + y1) / f });
        const n = m.shown.slots, py = SC_artY(g, SC_PAD_Z);
        return {
          bus: box(g.busLeft, 1, g.smallX[1] + SC_SMALL_W, SC_ROAD_H),
          slots: box(SC_artX(g, SC_padX(0, n)) - 7, py - 16, SC_artX(g, SC_padX(n - 1, n)) + 7, py + 8),
          lot: box(g.lotLeft, g.lotTop, g.lotLeft + g.w * 16, g.lotTop + g.h * 16),
        };
      },
      scale() { const r = canvas.getBoundingClientRect(); return L && { k: L.k, css: L.k * r.width / canvas.width }; },
    };
    return () => { cancelAnimationFrame(raf); apiRef.current = null; };
  }, []);
  return <canvas ref={ref} data-stop-canvas style={{ display: 'block', width, height, touchAction: 'manipulation', imageRendering: 'pixelated' }} />;
}

// Small still picture of a stage's lot for the main screen, drawn with the same sprites at 1 art pixel per device pixel or more.
function StopPreview({ level, size = 132 }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const canvas = ref.current;
    const S = SP_sprites();
    const lv = StopLevel.makeLevel(level);
    const aw = lv.w * 16 + 4, ah = lv.h * 16 + 4;
    const dpr = window.devicePixelRatio || 1;
    const k = Math.max(1, Math.floor((size * dpr) / Math.max(aw, ah)));
    canvas.width = aw * k;
    canvas.height = ah * k;
    canvas.style.width = (aw * k) / dpr + 'px';
    canvas.style.height = (ah * k) / dpr + 'px';
    const art = SP_canvas(aw, ah), x = art.getContext('2d');
    SP_grass(x, S.C, 0, 0, aw, ah);
    SP_lot(x, S, lv.w, lv.h, lv.cells, 2, 2);
    lv.cells.forEach((v, i) => {
      if (!StopRules.isPassenger(v)) return;
      SP_person(x, S, lv.hidden[i] ? S.hidden : S.people[v].idle[0], 2 + (i % lv.w) * 16 + 8, 2 + Math.floor(i / lv.w) * 16 + 8, false);
    });
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, 0, 0, aw * k, ah * k);
  }, [level, size]);
  return <canvas ref={ref} data-preview aria-label={`스테이지 ${level} 미리 보기`} style={{ display: 'block', borderRadius: 8, imageRendering: 'pixelated' }} />;
}

Object.assign(window, { StopPixel, StopPreview, SP_sprites, SP_drawScene, SP_layout, SP_background, SP_lot, SP_person, SP_drawBus, SP_canvas, SP_HATS, SP_BASE });
