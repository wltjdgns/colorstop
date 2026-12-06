// Pixel-art renderer for the magic-school courtyard at dusk: every sprite is a small character matrix painted once per
// colour into an offscreen canvas; each frame only blits them at an integer scale. Colours come from CSS variables.

// ---- students, 14 x 18: front, back and side (facing left; right is the mirror) ----
const SP_FRONT = [
  '..............',
  '..............',
  '..............',
  '..............',
  '....oooooo....',
  '...ohhhhhho...',
  '..ohhhhhhhho..',
  '..ohhsssshho..',
  '..ohsessesho..',
  '..ohsessesho..',
  '..osbsmmsbso..',
  '...osssssso...',
  '..occcccccco..',
  '.orRRRccCCRRo.',
  '.orRRRccCCRRo.',
  '.osRRRccRRRso.',
  '.occcccccccco.',
  '..offo..offo..',
];
const SP_BACK = [
  '..............',
  '..............',
  '..............',
  '..............',
  '....oooooo....',
  '...ohhhhhho...',
  '..ohhhhhhhho..',
  '..ohhhhhhhho..',
  '..ohhhhhhhho..',
  '..ohhhhhhhho..',
  '..ohHhhhhHho..',
  '...ohhhhhho...',
  '..occcccccco..',
  '.orRCCRRRRRRo.',
  '.orRCCRRRRRRo.',
  '.osRRRRRRRRso.',
  '.occcccccccco.',
  '..offo..offo..',
];
const SP_SIDE = [
  '..............',
  '..............',
  '..............',
  '..............',
  '....oooooo....',
  '...ohhhhhho...',
  '..ohhhhhhhho..',
  '..ossshhhhho..',
  '..osesshhhho..',
  '..osesshhhho..',
  '..osbsshhhho..',
  '...ossshhho...',
  '...occcccco...',
  '...ocRRRRCo...',
  '...ocRRRRCo...',
  '...ocRsRRRo...',
  '...occcccco...',
  '...offoffo....',
];
const SP_FEET = { front: ['..offo...oo...', '...oo...offo..'], side: ['..offo.offo...', '....offffo....'] };
const SP_HOP = [
  's.occcccccco.s',
  'coRRRRccCCRRoc',
  '.orRRRccCCRRo.',
  '.oRRRRccRRRRo.',
  '.occcccccccco.',
  '...oo....oo...',
];
// What each colour wears, so colours differ by outline too. rows overlay the head from row y; back defaults to the
// mirrored front, side to the front; icon = overlay rows shown on the carriage plaque.
const SP_HOOD_TOP = ['......y.......', '.....yYy......', '......y.......', '......oo......', '....ooRRoo....', '...orRRRRRo...', '..orRRRRRRRo..'];
const SP_GEAR = [
  null,
  { y: 0, icon: [0, 6], rows: ['.........oo...', '........oRRo..', '.......oRRo...', '.....orRRo....', '....orRRRo....', '...occcccco...', '.oRRRRRRRRRRo.', '..oooooooooo..'] },
  { y: 2, icon: [0, 6], rows: ['....oooooo....', '...orRRRRRo...', '...occcccco...', '.oorRRRRRRRoo.', 'orRRRRRRRRRRRo', 'oRooooooooooRo', 'oo..........oo'] },
  {
    y: 0, icon: [0, 6],
    rows: SP_HOOD_TOP.concat(['.oRRccccccRRo.', '.oRc......cRo.', '.oRc......cRo.', '.oRc......cRo.', 'oRRo......oRRo']),
    back: SP_HOOD_TOP.concat(['.oRRRRRRRRRRo.', '.oRRRRRRRRRRo.', '.oRRRRRRRRRRo.', '.oRRRRRRRRRRo.', 'oRRccccccccRRo']),
    side: SP_HOOD_TOP.concat(['..occRRRRRRo..', '..oc...RRRRRo.', '..oc...RRRRRo.', '..oc...RRRRRo.', '...o..oRRRRRRo']),
  },
  { y: 0, icon: [0, 6], rows: ['.oo...........', 'oLco..........', 'oLco..........', '.oLcooooooo...', '..ocrRRRRRRo..', '.orRRRRRRRRRo.', '..occcccccco..'] },
  {
    y: 0, icon: [0, 5],
    rows: ['...oo....oo...', '...oOooooOo...', '...oWWOOWWo...', '...oWkOOkWo...', '...oOOyyOOo...', '...ooOOOOoo...', '..occcccccco..'],
    back: ['...oo....oo...', '...oOooooOo...', '...oOOOOOOo...', '...oOOOOOOo...', '...oOOOOOOo...', '...ooOOOOoo...', '..occcccccco..'],
  },
  {
    y: 5, icon: [0, 6],
    rows: ['...yy......oo.', '...y......occo', '...yy.....ohho', '...........oho', '...........oho', '...........oho', '............oo'],
    side: ['...........oo.', '..........occo', '..........ohho', '...........oho', '...........oho', '...........oho', '............oo'],
  },
];
const SP_CLOAK = [
  '..............',
  '..............',
  '..............',
  '......oo......',
  '.....oKKo.....',
  '....okKKKo....',
  '...okKKKKKo...',
  '..okKddddKKo..',
  '..okddddddKo..',
  '..oKddddddKo..',
  '..oKddddddKo..',
  '..oKddddddKo..',
  '.oKKddddddKKo.',
  '.okKKKyyKKKKo.',
  '.okKKKKKKKkKo.',
  '.okKKKKKKKkKo.',
  'okKKKKKKKKKkKo',
  'oooooooooooooo',
];
const SP_QMARK = ['.qq.', 'q..q', '..q.', '.q..', '....', '.q..'];

// ---- carriage parts and effects ----
const SP_WHEEL = [
  ['..oooooo..', '.oGGGGGGo.', 'oGWWYYWWGo', 'oGWWYYWWGo', 'oGYYhhYYGo', 'oGYYhhYYGo', 'oGWWYYWWGo', 'oGWWYYWWGo', '.oGGGGGGo.', '..oooooo..'],
  ['..oooooo..', '.oGGGGGGo.', 'oGYWWWWYGo', 'oGWYWWYWGo', 'oGWWhhWWGo', 'oGWWhhWWGo', 'oGWYWWYWGo', 'oGYWWWWYGo', '.oGGGGGGo.', '..oooooo..'],
];
const SP_WHEEL_S = ['.ooo.', 'oGGGo', 'oGhGo', 'oGGGo', '.ooo.'];
const SP_SPARKLE = [
  ['.........', '.........', '.........', '....y....', '...yWy...', '....y....', '.........', '.........', '.........'],
  ['....y....', '....y....', '....W....', '...yWy...', 'yyWWWWWyy', '...yWy...', '....W....', '....y....', '....y....'],
  ['W.......W', '.........', '..y...y..', '.........', '.........', '.........', '..y...y..', '.........', 'W.......W'],
];
const SP_SMOKE = [
  ['.........', '.........', '...ww....', '..wwww...', '..wwwww..', '...www...', '.........', '.........', '.........'],
  ['..ww.ww..', '.wwx.xww.', '.wx...xw.', '.........', '.........', '.wx...xw.', '.wwx.xww.', '..ww.ww..', '.........'],
  ['w.......w', '.........', '..w...w..', '.........', '.........', '.........', '..w...w..', '.........', 'w.......w'],
];
const SP_STAR = ['.y.', 'yWy', '.y.'];
const SP_DOT = ['...', '.W.', '...'];
const SP_LANTERN_FLY = ['..o..', '.ooo.', 'oyyyo', 'oyYyo', 'oYWYo', 'oyYyo', 'oyyyo', '.ooo.', '..y..'];
const SP_STAR_BIG = ['..y..', '.yWy.', 'yWWWy', '.yWy.', '..y..'];
const SP_BUSH = ['....oooooo....', '..ooGGgGGgoo..', '.oGgGGGGGggGo.', 'oGGGyGGGGgGGGo', 'oGgGGGGgGGGGgo', 'oGGGGgGGGGyGGo', '.oggGGGGGGggo.', '..oooooooooo..'];
const SP_BUBBLE = ['.ooooo.', 'owwwwwo', 'owwrwwo', 'owwrwwo', 'owwrwwo', 'owwwwwo', 'owwrwwo', 'owwwwwo', '.ooooo.', '..owo..', '...o...'];
const SP_SHADOW = ['..zzzzzz..', '.zzzzzzzz.', '..zzzzzz..'];
const SP_DIGITS = ['###,#.#,#.#,#.#,###', '.#.,##.,.#.,.#.,###', '###,..#,###,#..,###', '###,..#,.##,..#,###', '#.#,#.#,###,..#,..#',
  '###,#..,###,..#,###', '###,#..,###,#.#,###', '###,..#,.#.,.#.,.#.', '###,#.#,###,#.#,###', '###,#.#,###,..#,###'].map(d => d.split(','));
const SP_READY = ['...YYYYYY...', '.YYyyyyyyYY.', 'YyyyyyyyyyyY', '.YYyyyyyyYY.', '...YYYYYY...'];

// ---- courtyard furniture (16 x 16) and decorations ----
const SP_CAULDRON = [
  '................', '......b....b....', '...b.....b......', '..oooooooooooo..', '.oiBBbBBBBBbBIo.', '.oiiIIIIIIIIIIo.',
  '..oiIIIIIIIIIo..', '.oiIIIIIIIIIIIo.', '.oiIIIIIIIIIIIo.', '.oiIIIIIIIIIIIo.', '.oiIIIIIIIIIIIo.', '..oiIIIIIIIIIo..',
  '...oIIIIIIIIo...', '...oIo....oIo...', '...oo......oo...', '................',
];
const SP_BOOKS = [
  '................', '........y.......', '.......yWy......', '.......oWo......', '.......oWo......', '..ooooooooooooo.',
  '..o111111111PPo.', '.oooooooooooooo.', '.oPP2222222222o.', '.ooooooooooooooo', '..o3333333333PPo', '..o3y333333y3PPo',
  '..o3333333333PPo', '..oooooooooooooo', '................', '................',
];
const SP_TRUNK = [
  '................', '................', '................', '................', '................', '................',
  '..oooooooooooo..', '.oLLbLLLLLLbLLo.', '.owwbwwwwwwbwwo.', '.ooooooYYoooooo.', '.owwbwwYYwwbwwo.', '.owwbwwwwwwbwwo.',
  '.owwbwwwwwwbwwo.', '.oddbddddddbddo.', '.oooooooooooooo.', '................',
];
const SP_ORB = [
  '................', '................', '......oooo......', '.....oWCCCo.....', '....oCWCCCCo....', '....oCCCCCCo....',
  '....oCCCCCdo....', '.....oCCCdo.....', '....oooooooo....', '....ogGGGGgo....', '.....oSSSSo.....', '..oooooooooooo..',
  '..oLLLLLLLLLLo..', '..oSSSSSSSSSSo..', '..oDDDDDDDDDDo..', '..oooooooooooo..',
];
const SP_LAMP = ['....o....', '...oIo...', '..ooooo..', '.oIIIIIo.', '.oyYYYyo.', '.oyYWYyo.', '.oyYYYyo.', '.ooooooo.']
  .concat(Array(15).fill('...oIo...'), ['..oIIIo..', '..ooooo..']);
const SP_SIGN = ['.ooooooooo.', 'oWWWWWWWWWo', 'oWWWWyWWWWo', 'oWWWyyyWWWo', 'oWWWWyWWWWo', 'oDDDDDDDDDo', '.ooooooooo.', '....oWo....',
  '....oWoooo.', '....oWo.ooo', '....oWo.oyo', '....oWo.oyo', '....oWo.ooo'].concat(Array(5).fill('....oWo....'), ['...oWWWo...', '...ooooo...']);
const SP_BANNERS = [
  ['ooooooo', 'oGGGGGo', 'oBBBBBo', 'oBBGBBo', 'oBGGGBo', 'oBBGBBo', 'oBBBBBo', 'oBBBBBo', 'oBBBBBo', 'oBBoBBo', 'oBo.oBo', 'oo...oo'],
  ['ooooooo', 'oGGGGGo', 'oBBBBBo', 'oBBGGBo', 'oBGBBBo', 'oBGBBBo', 'oBBGGBo', 'oBBBBBo', 'oBBBBBo', 'oBBoBBo', 'oBo.oBo', 'oo...oo'],
];
const SP_WALL_LANTERN = ['..o..', '.ooo.', 'oyYyo', 'oYWYo', 'oyYyo', '.ooo.', '..o..'];
const SP_WINDOW = ['.ooo.', 'oyyyo', 'oyYyo', 'oyyyo', 'oyyyo', 'ooooo'];

// ---- colours and painting ----
let SP_cache = null, SP_cacheTheme = null;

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

const SP_COLOR_NAMES = ['outline', 'white', 'sparkle', 'shadow', 'ready', 'ready-edge', 'sky', 'sky-mid', 'sky-low', 'star', 'moon', 'stone',
  'stone-dark', 'stone-light', 'stone-deep', 'roof', 'banner', 'gold', 'gold-dark', 'lantern', 'glow', 'cobble', 'cobble-dark', 'cobble-light',
  'walk', 'walk-line', 'flag', 'flag-light', 'flag-dark', 'flag-line', 'moss', 'rune', 'rune-dark', 'rune-glow', 'lawn', 'lawn-dark', 'lawn-light',
  'flower', 'hedge', 'hedge-dark', 'hedge-light', 'wood', 'wood-dark', 'wood-light', 'iron', 'iron-light', 'brew', 'brew-dark', 'book-1', 'book-2',
  'book-3', 'page', 'orb', 'orb-dark', 'coach-trim', 'coach-inside', 'glass', 'glass-dark', 'wheel', 'wheel-glow', 'bubble', 'bubble-ink', 'puff',
  'puff-dark', 'skin', 'blush', 'mouth', 'hair', 'hair-light', 'robe', 'robe-light', 'shoe', 'owl', 'owl-light', 'cloak', 'cloak-light',
  'cloak-dark', 'cloak-2', 'mark'];

function SP_readColors() {
  const css = getComputedStyle(document.documentElement);
  const get = n => css.getPropertyValue('--' + n).trim();
  const c = {};
  for (const n of SP_COLOR_NAMES) c[n] = get(n);
  c.trims = [c.cloak];
  for (let i = 1; i <= 6; i++) c.trims.push(get('trim-' + i));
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
function SP_flip(img) {
  const c = SP_canvas(img.width, img.height), x = c.getContext('2d');
  x.scale(-1, 1);
  x.drawImage(img, -img.width, 0);
  return c;
}
const SP_rect = (ctx, col, x, y, w, h) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };

// ---- students ----
function SP_overlay(base, rows, y0, flip) {
  const g = base.map(r => r.split(''));
  rows.forEach((r, y) => {
    const s = flip ? r.split('').reverse().join('') : r;
    for (let x = 0; x < s.length; x++) if (s[x] !== '.') g[y0 + y][x] = s[x];
  });
  return g.map(r => r.join(''));
}

function SP_walkSet(rows, feet, pal) {
  const stand = SP_sprite(rows, pal);
  return [SP_sprite(rows.slice(0, 17).concat([feet[0]]), pal), stand, SP_sprite(rows.slice(0, 17).concat([feet[1]]), pal), stand];
}

function SP_students(C, ctx) {
  const out = [null];
  for (let n = 1; n <= 6; n++) {
    const trim = C.trims[n], gear = SP_GEAR[n];
    const dark = SP_mix(ctx, trim, C.outline, 0.3), light = SP_mix(ctx, trim, C.white, 0.45);
    const pal = {
      o: C.outline, e: C.outline, h: C.hair, H: C['hair-light'], s: C.skin, b: C.blush, m: C.mouth, R: C.robe, r: C['robe-light'], f: C.shoe,
      c: trim, C: dark, L: light, y: C.gold, Y: C.sparkle, O: C.owl, W: C['owl-light'], k: C.outline,
    };
    const front = SP_overlay(SP_FRONT, gear.rows, gear.y, false);
    const back = SP_overlay(SP_BACK, gear.back || gear.rows, gear.y, !gear.back);
    const side = SP_overlay(SP_SIDE, gear.side || gear.rows, gear.y, false);
    const stand = SP_sprite(front, pal);
    const left = SP_walkSet(side, SP_FEET.side, pal);
    const head = SP_canvas(8, 8);
    head.getContext('2d').drawImage(stand, 3, 4, 8, 8, 0, 0, 8, 8);
    const bust = SP_canvas(12, 12);
    bust.getContext('2d').drawImage(stand, 1, 2, 12, 12, 0, 0, 12, 12);
    out.push({
      idle: [stand, SP_sprite(['.'.repeat(14)].concat(front.slice(0, 15), front.slice(16)), pal)],
      walk: {
        front: SP_walkSet(front, SP_FEET.front, pal), back: SP_walkSet(back, SP_FEET.front, pal),
        left, right: left.map(SP_flip), side: SP_sprite(side, pal),
      },
      hop: SP_sprite(front.slice(0, 12).concat(SP_HOP), pal), head, bust, icon: SP_gearIcon(gear, pal), dark, light,
    });
  }
  return out;
}

function SP_gearIcon(gear, pal) {
  const rows = gear.rows.slice(gear.icon[0], gear.icon[1] + 1);
  let x0 = 99, x1 = -1;
  rows.forEach(r => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } });
  return SP_sprite(rows.map(r => r.slice(x0, x1 + 1)), pal);
}

function SP_cloakSprite(C, cloak) {
  const g = SP_CLOAK.map(r => r.split(''));
  SP_QMARK.forEach((r, y) => { for (let x = 0; x < 4; x++) if (r[x] !== '.') g[7 + y][5 + x] = 'q'; });
  return SP_sprite(g.map(r => r.join('')), { o: C.outline, K: cloak, k: C['cloak-light'], d: C['cloak-dark'], y: C.gold, q: C.mark });
}

// ---- carriages ----
// Paints a rounded silhouette row by row: span(y) = [left, right] or null, fill(y) = colour inside the outline.
function SP_shape(x, o, y0, y1, span, fill) {
  let prev = null;
  for (let y = y0; y <= y1; y++) {
    const [a, b] = span(y);
    SP_rect(x, o, a, y, b - a + 1, 1);
    if (y > y0 && y < y1) SP_rect(x, fill(y), a + 1, y, b - a - 1, 1);
    if (prev && a < prev[0]) { SP_rect(x, o, a, y, prev[0] - a + 1, 1); SP_rect(x, o, prev[1], y, b - prev[1] + 1, 1); }
    if (prev && a > prev[0]) { SP_rect(x, o, prev[0], y, a - prev[0], 1); SP_rect(x, o, b + 1, y, prev[1] - b, 1); }
    prev = [a, b];
  }
}

// Big coach 54 x 28 facing left: domed roof, lantern post at the front, door (centre SC_DOOR_COL), three lit arched
// windows, a luggage rack at the back and a belly between the glowing wheels with a plaque showing the colour's gear.
// A big coach (four seats) is one window longer.
function SP_coach(C, P, seats = 3) {
  const e = 9 * (seats - 3), W = SC_BUS_W + e;
  const c = SP_canvas(W, SC_BUS_H), x = c.getContext('2d'), o = C.outline;
  const spans = [[17, 37 + e], [12, 42 + e], [9, 45 + e], [7, 47 + e]];
  SP_shape(x, o, 0, 23, y => spans[y] || (y <= 17 ? [5, 49 + e] : y === 18 ? [6, 48 + e] : y <= 22 ? [11, 43 + e] : [12, 42 + e]),
    y => (y < 4 ? P.dark : y === 4 || y === 15 ? C['coach-trim'] : y === 5 ? P.light : y > 15 ? P.dark : P.body));
  SP_rect(x, P.light, 18, 1, 19 + e, 1);
  SP_rect(x, C.gold, 27 + e / 2, 0, 1, 2);
  for (const gx of [11, 43 + e]) SP_rect(x, C.gold, gx, 3, 1, 1);
  // lantern post at the front
  SP_rect(x, o, 2, 6, 1, 12);
  SP_rect(x, o, 0, 1, 5, 6);
  SP_rect(x, C.lantern, 1, 2, 3, 4);
  SP_rect(x, C.sparkle, 2, 3, 1, 2);
  // luggage rack at the back
  SP_rect(x, o, 49 + e, 7, 5, 10);
  SP_rect(x, C['wood-dark'], 50 + e, 8, 3, 8);
  SP_rect(x, C.gold, 50 + e, 11, 3, 1);
  // door
  SP_rect(x, o, 8, 5, 9, 18);
  SP_rect(x, P.dark, 9, 6, 7, 16);
  SP_rect(x, C.glass, 10, 7, 5, 5);
  SP_rect(x, o, 10, 7, 1, 1);
  SP_rect(x, o, 14, 7, 1, 1);
  SP_rect(x, C.gold, 14, 14, 1, 1);
  // windows (arched, lit from inside)
  for (let k = 0; k < seats; k++) {
    const wx = 19 + 9 * k;
    SP_rect(x, o, wx - 1, 5, 10, 10);
    SP_rect(x, C.glass, wx, 6, 8, 8);
    SP_rect(x, C['glass-dark'], wx, 11, 8, 3);
    SP_rect(x, o, wx, 6, 2, 1);
    SP_rect(x, o, wx, 7, 1, 1);
    SP_rect(x, o, wx + 6, 6, 2, 1);
    SP_rect(x, o, wx + 7, 7, 1, 1);
    SP_rect(x, C.white, wx + 2, 7, 2, 1);
  }
  // plaque with the gear icon
  SP_rect(x, o, 18 + e / 2, 15, 18, 9);
  SP_rect(x, C['coach-trim'], 19 + e / 2, 16, 16, 7);
  x.drawImage(P.icon, 27 + e / 2 - Math.floor(P.icon.width / 2), 16 + Math.floor((7 - P.icon.height) / 2));
  return c;
}

// Queued coach; a big one is wider with four narrower windows.
function SP_smallCoach(C, P, wheel, seats = 3) {
  const e = seats > 3 ? SC_SMALL_BIG_W - SC_SMALL_W : 0;
  const c = SP_canvas(SC_SMALL_W + e, SC_SMALL_H), x = c.getContext('2d'), o = C.outline;
  // pennant in the coach colour and a plaque with the gear icon on the roof
  SP_rect(x, o, 2, 0, 1, 10);
  for (let k = 0; k < 4; k++) {
    SP_rect(x, P.body, 3, k, 4 - k, 1);
    SP_rect(x, o, 7 - k, k, 1, 1);
  }
  SP_rect(x, o, 3, 0, 4, 1);
  SP_rect(x, o, 3, 4, 1, 1);
  SP_rect(x, o, 9 + e / 2, 0, 17, 9);
  SP_rect(x, C['coach-trim'], 10 + e / 2, 1, 15, 7);
  x.drawImage(P.icon, 17 + e / 2 - Math.floor(P.icon.width / 2), 1 + Math.floor((7 - P.icon.height) / 2));
  const spans = [[8, 21 + e], [4, 25 + e], [2, 27 + e]];
  SP_shape(x, o, 9, 23, y => spans[y - 9] || (y <= 19 ? [1, 28 + e] : y <= 22 ? [5, 24 + e] : [6, 23 + e]),
    y => (y < 12 ? P.dark : y === 12 ? C['coach-trim'] : y >= 19 ? P.dark : P.body));
  const step = seats > 3 ? 7 : 8, fw = step - 1;
  for (let k = 0; k < seats; k++) {
    SP_rect(x, o, 4 + step * k, 13, fw, 6);
    SP_rect(x, C.glass, 5 + step * k, 14, fw - 2, 4);
    SP_rect(x, o, 5 + step * k, 14, 1, 1);
    SP_rect(x, o, 3 + step * k + fw - 1, 14, 1, 1);
  }
  x.drawImage(wheel, 3, 21);
  x.drawImage(wheel, 21 + e, 21);
  return c;
}

// Secret gate, 16 x 20 (drawn 4 art pixels above its cell): a gilded arch with a rune keystone around a dark doorway
// lit by rune sparks, or shut wooden doors once nobody is left inside.
function SP_doorRows(shut) {
  const rows = [];
  for (let y = 0; y < 20; y++) {
    let r = '';
    for (let x = 0; x < 16; x++) {
      const d = y < 8 ? Math.hypot(x + 0.5 - 8, y + 0.5 - 8) : Math.abs(x + 0.5 - 8);
      let ch = d <= 5.2 ? 'i' : d <= 7.2 ? 'S' : d <= 8.1 ? 'o' : '.';
      if (ch === 'S' && (d > 6.4 || y >= 17)) ch = 'L';
      if (ch === 'i') {
        if (shut) ch = y === 9 || y === 14 ? 'n' : (x === 8 && y > 1) || (x + 1) % 3 === 0 ? 'W' : 'w';
        else ch = y >= 15 ? 'k' : 'd';
      }
      if (y === 19) ch = 'o';
      else if (y === 18 && ch !== '.') ch = ch === 'o' ? 'o' : 'D';
      r += ch;
    }
    rows.push(r.split(''));
  }
  const set = (x, y, ch) => { rows[y][x] = ch; };
  set(7, 0, 'g'); set(8, 0, 'g'); set(7, 1, 'g'); set(8, 1, 'g');
  if (shut) { set(6, 11, 'g'); set(9, 11, 'g'); }
  else for (const [x, y] of [[5, 6], [10, 9], [6, 13], [11, 15], [4, 16], [9, 16]]) set(x, y, 'r');
  return rows.map(r => r.join(''));
}

function SP_ellipse(w, h, ring, fill) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    let r = '';
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2), d = dx * dx + dy * dy;
      r += d > 1 ? '.' : d > 0.55 ? ring : fill;
    }
    rows.push(r);
  }
  return rows;
}

function SP_build() {
  const C = SP_readColors();
  const tmp = SP_canvas(1, 1).getContext('2d');
  C.flag2 = SP_mix(tmp, C.flag, C['flag-dark'], 0.35);
  const students = SP_students(C, tmp);
  const wheelPal = { o: C.outline, G: C['wheel-glow'], W: C.wheel, Y: C.gold, h: C.gold };
  const wheelS = SP_sprite(SP_WHEEL_S, wheelPal);
  const coach = [null], small = [null], coach4 = [null], small4 = [null];
  for (let n = 1; n <= 6; n++) {
    const P = { body: C.trims[n], dark: students[n].dark, light: students[n].light, icon: students[n].icon };
    coach.push(SP_coach(C, P));
    small.push(SP_smallCoach(C, P, wheelS));
    coach4.push(SP_coach(C, P, 4));
    small4.push(SP_smallCoach(C, P, wheelS, 4));
  }
  const mystery = SP_smallCoach(C, { body: C.cloak, dark: C['cloak-dark'], light: C['cloak-light'], icon: SP_sprite(SP_QMARK, { q: C['cloak-dark'] }) }, wheelS);
  const doorPal = { o: C.outline, S: C['gold-dark'], L: C.gold, D: C['stone-dark'], d: C['cloak-dark'], k: C.cloak, r: C.rune, g: C.rune, w: C.wood, W: C['wood-dark'], n: C.iron };
  const digits = SP_DIGITS.map(d => SP_sprite(d.map(r => r.replace(/#/g, 'o')), { o: C.outline }));
  const doorOpen = SP_canvas(7, 16), dx = doorOpen.getContext('2d');
  SP_rect(dx, C['coach-inside'], 0, 0, 7, 16);
  SP_rect(dx, C.glass, 0, 0, 1, 16);
  const rune = SP_ellipse(14, 8, 'R', 'g').map(r => r.split(''));
  [[3, 4], [10, 4], [7, 1], [6, 6]].forEach(([x, y]) => { rune[y][x] = 'r'; });
  const lit = { o: C.outline, y: C.lantern, Y: C.sparkle, W: C.white, I: C.iron };
  const star = c => SP_sprite(SP_STAR, { y: c, W: C.white });
  return {
    C, students, coach, small, coach4, small4, mystery, doorOpen, digits,
    door: SP_sprite(SP_doorRows(false), doorPal), doorShut: SP_sprite(SP_doorRows(true), doorPal),
    doorFrame: SP_sprite(SP_doorRows(false).map(r => r.replace(/[dkr]/g, '.')), doorPal),
    hidden: [SP_cloakSprite(C, C.cloak), SP_cloakSprite(C, C['cloak-2'])],
    wheel: SP_WHEEL.map(r => SP_sprite(r, wheelPal)),
    sparkle: SP_SPARKLE.map(r => SP_sprite(r, { y: C.gold, W: C.sparkle })),
    smoke: SP_SMOKE.map(r => SP_sprite(r, { w: C.puff, x: C['puff-dark'] })),
    marker: [star(C.gold), SP_sprite(SP_DOT, { W: C.sparkle })],
    stars: [C.gold, C.sparkle].concat(C.trims.slice(1)).map(star),
    bigStars: [C.gold, C.sparkle].concat(C.trims.slice(1)).map(c => SP_sprite(SP_STAR_BIG, { y: c, W: C.white })),
    bush: SP_sprite(SP_BUSH, { o: C.outline, G: C.hedge, g: C['hedge-dark'], y: C.lantern }),
    lanternFly: SP_sprite(SP_LANTERN_FLY, lit),
    bubble: SP_sprite(SP_BUBBLE, { o: C.outline, w: C.bubble, r: C['bubble-ink'] }),
    shadow: SP_sprite(SP_SHADOW, { z: C.shadow }),
    ready: SP_sprite(SP_READY, { y: C.ready, Y: C['ready-edge'] }),
    rune: SP_sprite(rune.map(r => r.join('')), { R: C.rune, g: C['rune-glow'], r: C['rune-dark'] }),
    furniture: {
      cauldron: SP_sprite(SP_CAULDRON, { o: C.outline, i: C['iron-light'], I: C.iron, B: C['brew-dark'], b: C.brew }),
      books: SP_sprite(SP_BOOKS, { o: C.outline, 1: C['book-1'], 2: C['book-2'], 3: C['book-3'], P: C.page, y: C.lantern, W: C.white }),
      trunk: SP_sprite(SP_TRUNK, { o: C.outline, L: C['wood-light'], w: C.wood, d: C['wood-dark'], b: C['gold-dark'], Y: C.gold }),
      orb: SP_sprite(SP_ORB, { o: C.outline, C: C.orb, d: C['orb-dark'], W: C.white, G: C.gold, g: C['gold-dark'], S: C.stone, L: C['stone-light'], D: C['stone-dark'] }),
      lamp: SP_sprite(SP_LAMP, lit),
      sign: SP_sprite(SP_SIGN, { o: C.outline, W: C.wood, D: C['wood-dark'], y: C.lantern }),
      banners: SP_BANNERS.map(r => SP_sprite(r, { o: C.outline, B: C.banner, G: C.moon })),
      wallLantern: SP_sprite(SP_WALL_LANTERN, lit),
      window: SP_sprite(SP_WINDOW, lit),
    },
  };
}
// 스프라이트는 CSS 변수 색으로 그리므로 테마(html data-theme)가 바뀌면 다시 만든다.
const SP_theme = () => document.documentElement.getAttribute('data-theme');
function SP_sprites() {
  if (!SP_cache || SP_cacheTheme !== SP_theme()) { SP_cacheTheme = SP_theme(); SP_cache = SP_build(); }
  return SP_cache;
}
function SP_useTheme() {
  const [theme, setTheme] = React.useState(SP_theme);
  React.useEffect(() => {
    const on = () => setTheme(SP_theme());
    window.addEventListener('jikeho-theme', on);
    return () => window.removeEventListener('jikeho-theme', on);
  }, []);
  return theme;
}

// ---- static ground ----
const SP_hash = (a, b) => (Math.imul(a + 1, 73856093) ^ Math.imul(b + 7, 19349663)) >>> 0;

function SP_lawn(ctx, C, x0, y0, w, h) {
  SP_rect(ctx, C.lawn, x0, y0, w, h);
  for (let y = y0; y < y0 + h - 2; y += 5) {
    for (let x = x0; x < x0 + w - 4; x += 6) {
      const v = SP_hash(x, y) % 9;
      if (v > 2) continue;
      const tx = x + (SP_hash(y, x) % 3);
      if (v === 2) { if (SP_hash(x + 3, y) % 3 === 0) SP_rect(ctx, C.flower, tx + 1, y + 1, 1, 1); continue; }
      SP_rect(ctx, C['lawn-dark'], tx, y + 1, 1, 2);
      SP_rect(ctx, C['lawn-dark'], tx + 2, y, 1, 3);
      SP_rect(ctx, v ? C['lawn-dark'] : C['lawn-light'], tx + 4, y + 1, 1, 2);
    }
  }
}

// Paved walkway with joints (platform and the side column).
function SP_walk(ctx, C, x0, y0, w, h) {
  SP_rect(ctx, C.walk, x0, y0, w, h);
  for (let y = y0; y < y0 + h; y += 8) {
    SP_rect(ctx, C['walk-line'], x0, y, w, 1);
    for (let x = x0 + ((y / 8) & 1) * 6; x < x0 + w; x += 12) SP_rect(ctx, C['walk-line'], x, y, 1, Math.min(8, y0 + h - y));
  }
}

function SP_cobbles(ctx, C, x0, y0, w, h) {
  SP_rect(ctx, C.cobble, x0, y0, w, h);
  for (let y = y0, r = 0; y < y0 + h; y += 4, r++) {
    for (let x = x0 - (r & 1) * 3; x < x0 + w; x += 6) {
      const L = Math.max(x, x0), R = Math.min(x + 6, x0 + w);
      if (R <= L) continue;
      SP_rect(ctx, C['cobble-dark'], L, y + 3, R - L, 1);
      if (x + 5 < x0 + w && x + 5 >= x0) SP_rect(ctx, C['cobble-dark'], x + 5, y, 1, 3);
      if (x + 1 >= x0 && x + 3 <= x0 + w) SP_rect(ctx, C['cobble-light'], x + 1, y, 2, 1);
    }
  }
}

function SP_glow(ctx, C, cx, cy, r) {
  ctx.fillStyle = C.glow;
  ctx.fillRect(cx - r, cy - r + 2, 2 * r + 1, 2 * r - 3);
  ctx.fillRect(cx - r + 2, cy - r, 2 * r - 3, 2 * r + 1);
}

// Dusk sky and the school wall (crenellations, lit windows, banners, wall lanterns, a gate) in the band 0..top.
function SP_facade(ctx, S, W, top, gateX, stars) {
  const C = S.C, F = S.furniture, wallH = Math.min(top, 30), wy = top - wallH;
  SP_rect(ctx, C.sky, 0, 0, W, wy);
  if (wy > 0) {
    SP_rect(ctx, C['sky-mid'], 0, Math.max(0, wy - 14), W, Math.min(14, wy));
    SP_rect(ctx, C['sky-low'], 0, Math.max(0, wy - 6), W, Math.min(6, wy));
    for (let x = 0; x < W; x += 2) {
      if (wy >= 15) SP_rect(ctx, C.sky, x + ((wy >> 1) & 1), wy - 15, 1, 1);
      if (wy >= 7) SP_rect(ctx, C['sky-mid'], x + 1, wy - 7, 1, 1);
    }
  }
  // stars (twinkled per frame) and a crescent moon
  for (let y = 1; y < wy - 9; y += 3) {
    for (let x = 2; x < W - 2; x += 7) {
      const v = SP_hash(x, y) % 23;
      if (v > 1) continue;
      const sx = x + (SP_hash(y, x) % 5);
      SP_rect(ctx, v ? C['sky-low'] : C.star, sx, y, 1, 1);
      if (!v) stars.push(sx, y);
    }
  }
  if (wy >= 16) {
    const mx = W - 26, my = 3;
    SP_rect(ctx, C.moon, mx + 1, my, 4, 7);
    SP_rect(ctx, C.moon, mx, my + 1, 6, 5);
    SP_rect(ctx, C.sky, mx + 3, my, 4, 5);
    SP_rect(ctx, C.sky, mx + 4, my + 5, 2, 1);
  }
  // the school's skyline behind the wall: a hall with lit windows between two towers
  if (wy >= 18) {
    const hw = Math.min(Math.round(W * 0.36), 84), hh = Math.min(wy - 12, 34), hx = Math.round(gateX - hw / 2);
    SP_rect(ctx, C['stone-deep'], hx, wy - hh, hw, hh);
    for (let r = 0; r < 8; r++) SP_rect(ctx, C.roof, hx - 2 + 8 - r, wy - hh - 8 + r, hw + 4 - 2 * (8 - r), 1);
    for (let y = wy - hh + 4; y < wy - 5; y += 10) for (let x = hx + 5; x < hx + hw - 5; x += 9) SP_rect(ctx, C.lantern, x, y, 2, 3);
    for (const tx of [hx - 13, hx + hw + 1]) {
      const th = Math.min(wy - 6, hh + 14), top = wy - th;
      SP_rect(ctx, C['stone-deep'], tx, top, 12, th);
      for (let r = 0; r < 12; r++) { const half = Math.round(r * 0.55); SP_rect(ctx, C.roof, tx + 5 - half, top - 12 + r, 2 + 2 * half, 1); }
      SP_rect(ctx, C.gold, tx + 5, top - 14, 2, 2);
      SP_rect(ctx, C.lantern, tx + 5, top + 5, 2, 3);
    }
  }
  // the wall
  SP_rect(ctx, C.stone, 0, wy, W, wallH);
  for (let y = wy + 4, r = 0; y < top; y += 5, r++) {
    SP_rect(ctx, C['stone-dark'], 0, y, W, 1);
    for (let x = (r & 1) * 5; x < W; x += 10) {
      SP_rect(ctx, C['stone-dark'], x, y - 4, 1, 4);
      SP_rect(ctx, C['stone-light'], x + 1, y - 4, 3, 1);
    }
  }
  for (let x = -2; x < W; x += 10) {
    SP_rect(ctx, C.outline, x, wy - 5, 7, 1);
    SP_rect(ctx, C.stone, x, wy - 4, 7, 4);
    SP_rect(ctx, C['stone-light'], x, wy - 4, 7, 1);
    SP_rect(ctx, C['stone-dark'], x + 6, wy - 4, 1, 4);
  }
  SP_rect(ctx, C['stone-light'], 0, wy, W, 1);
  SP_rect(ctx, C['stone-deep'], 0, top - 2, W, 2);
  if (wallH >= 20) {
    const gw = 22, gh = Math.min(wallH - 3, 22), gx = Math.round(gateX - gw / 2), gy = top - gh;
    SP_rect(ctx, C['stone-light'], gx - 2, gy - 2, gw + 4, gh + 2);
    SP_rect(ctx, C.outline, gx - 1, gy - 1, gw + 2, gh + 1);
    SP_rect(ctx, C['wood-dark'], gx, gy + 2, gw, gh - 2);
    SP_rect(ctx, C['wood-dark'], gx + 3, gy, gw - 6, 2);
    for (let x = gx + 2; x < gx + gw; x += 4) SP_rect(ctx, C.wood, x, gy + 3, 2, gh - 3);
    SP_rect(ctx, C.outline, gx + gw / 2, gy, 1, gh);
    for (const yy of [gy + 6, gy + gh - 5]) SP_rect(ctx, C.iron, gx, yy, gw, 1);
    SP_rect(ctx, C.gold, gx + gw / 2 - 2, gy + gh / 2, 1, 2);
    SP_rect(ctx, C.gold, gx + gw / 2 + 2, gy + gh / 2, 1, 2);
  }
  for (let x = 14, k = 0; x < W - 6; x += 26, k++) {
    if (wallH >= 20 && Math.abs(x + 3 - gateX) < 20) continue;
    if (k % 2 === 0 && wallH >= 16) ctx.drawImage(F.banners[(k >> 1) & 1], x, wy + 1);
    else if (k % 2 === 1 && wallH >= 12) {
      SP_glow(ctx, C, x + 2, wy + 6, 5);
      ctx.drawImage(F.wallLantern, x, wy + 3);
      if (wallH >= 24) ctx.drawImage(F.window, x, wy + 13);
    }
  }
}

// One wall cell. Joined walls form a hedge bed in a stone planter; a lone wall becomes a cauldron, a stack of spell
// books with a candle, a trunk or a crystal orb on a plinth.
function SP_wall(ctx, S, cells, w, i, x0, y0) {
  const C = S.C, F = S.furniture, col = i % w, row = Math.floor(i / w), WALL = StopRules.WALL;
  const at = (c, r) => c >= 0 && c < w && r >= 0 && r * w + c < cells.length && cells[r * w + c] === WALL;
  const N = at(col, row - 1), E = at(col + 1, row), Sd = at(col, row + 1), W = at(col - 1, row);
  if (!N && !E && !Sd && !W) {
    ctx.drawImage([F.cauldron, F.books, F.trunk, F.orb][SP_hash(col, row) % 4], x0, y0);
    return;
  }
  SP_rect(ctx, C.hedge, x0, y0, 16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const v = SP_hash(x0 + x, y0 + y) % 13;
      if (v === 0) SP_rect(ctx, C['hedge-light'], x0 + x, y0 + y, 1, 1);
      else if (v === 1) SP_rect(ctx, C['hedge-dark'], x0 + x, y0 + y, 1, 1);
    }
  }
  if (SP_hash(row, col) % 2 === 0) {
    const fx = x0 + 4 + (SP_hash(col, row + 3) % 7), fy = y0 + 4 + (SP_hash(col + 5, row) % 5);
    SP_rect(ctx, C.lantern, fx, fy, 1, 1);
    SP_rect(ctx, C.flower, fx + 3, fy + 2, 1, 1);
  }
  if (!N) { SP_rect(ctx, C.outline, x0, y0, 16, 1); SP_rect(ctx, C['stone-light'], x0, y0 + 1, 16, 1); SP_rect(ctx, C['hedge-dark'], x0, y0 + 2, 16, 1); }
  if (!W) { SP_rect(ctx, C.outline, x0, y0, 1, 16); SP_rect(ctx, C['stone-light'], x0 + 1, y0 + (N ? 0 : 1), 1, 16); }
  if (!E) { SP_rect(ctx, C.outline, x0 + 15, y0, 1, 16); SP_rect(ctx, C.stone, x0 + 14, y0 + (N ? 0 : 1), 1, 16); }
  if (!Sd) {
    SP_rect(ctx, C['stone-light'], x0, y0 + 11, 16, 1);
    SP_rect(ctx, C.stone, x0, y0 + 12, 16, 3);
    SP_rect(ctx, C['stone-dark'], x0 + ((x0 >> 4) & 1) * 4 + 3, y0 + 12, 1, 3);
    SP_rect(ctx, C['stone-dark'], x0 + ((x0 >> 4) & 1) * 4 + 11, y0 + 12, 1, 3);
    SP_rect(ctx, C.outline, x0, y0 + 15, 16, 1);
    if (!W) SP_rect(ctx, C.outline, x0, y0 + 11, 1, 5);
    if (!E) SP_rect(ctx, C.outline, x0 + 15, y0 + 11, 1, 5);
  }
}

// The flagstone courtyard with its furniture at (x0, y0), shared by the game and the main-screen preview.
function SP_lot(ctx, S, w, h, cells, x0, y0) {
  const C = S.C;
  SP_rect(ctx, C.outline, x0 - 2, y0 - 2, w * 16 + 4, h * 16 + 4);
  SP_rect(ctx, C['stone-light'], x0 - 1, y0 - 1, w * 16 + 2, h * 16 + 2);
  for (let i = 0; i < w * h; i++) {
    const cx = x0 + (i % w) * 16, cy = y0 + Math.floor(i / w) * 16, hs = SP_hash(i, w);
    SP_rect(ctx, C['flag-line'], cx, cy, 16, 16);
    SP_rect(ctx, hs % 5 === 0 ? C.flag2 : C.flag, cx, cy, 15, 15);
    SP_rect(ctx, C['flag-light'], cx, cy, 15, 1);
    SP_rect(ctx, C['flag-light'], cx, cy, 1, 15);
    SP_rect(ctx, C['flag-dark'], cx + 3 + (hs % 9), cy + 3 + ((hs >> 4) % 9), 1, 1);
    SP_rect(ctx, C['flag-dark'], cx + 2 + ((hs >> 8) % 10), cy + 4 + ((hs >> 12) % 8), 2, 1);
    if (hs % 7 === 0) { SP_rect(ctx, C.moss, cx + 12, cy + 13, 2, 1); SP_rect(ctx, C.moss, cx + 13, cy + 12, 1, 1); }
  }
  for (let i = 0; i < cells.length; i++) if (cells[i] === StopRules.WALL) SP_wall(ctx, S, cells, w, i, x0 + (i % w) * 16, y0 + Math.floor(i / w) * 16);
}

function SP_lampAt(ctx, S, x, y) {
  SP_glow(ctx, S.C, x + 4, y + 5, 6);
  ctx.drawImage(S.furniture.lamp, x, y);
}

function SP_background(S, g, L, slots, cells) {
  const C = S.C, F = S.furniture, bg = SP_canvas(L.bgW, L.bgH), x = bg.getContext('2d');
  const ox = L.wx, oy = L.wy, W = L.bgW;
  L.stars = [];
  SP_lawn(x, C, 0, 0, W, L.bgH);
  const lx = ox + g.lotLeft, ly = oy + g.lotTop;
  if (!g.side) {
    if (oy > 0) SP_facade(x, S, W, oy, ox + g.worldW / 2, L.stars);
    SP_cobbles(x, C, 0, oy, W, SC_ROAD_H);
    SP_rect(x, C['stone-deep'], 0, oy, W, 1);
    const py = oy + SC_ROAD_H;
    SP_walk(x, C, 0, py, W, SC_PLAT_H);
    SP_rect(x, C['stone-light'], 0, py, W, 2);
    SP_rect(x, C['stone-dark'], 0, py + 2, W, 1);
    let padL = Infinity, padR = -Infinity;
    for (let k = 0; k < slots; k++) {
      const [px, pyy] = g.pad(k, slots);
      x.drawImage(S.rune, ox + Math.round(px) - 7, oy + pyy + 1);
      padL = Math.min(padL, ox + px - 7);
      padR = Math.max(padR, ox + px + 7);
    }
    if (padL - ox > 14) x.drawImage(F.sign, ox + 2, py + 2);
    if (ox + g.worldW - padR > 18) x.drawImage(F.cauldron, ox + g.worldW - 17, py + 6);
  } else {
    if (oy > 0) SP_facade(x, S, W, oy, ox + g.worldW / 2, L.stars);
    SP_rect(x, C['stone-dark'], ox - 1, oy, lx - ox, g.worldH + 1);
    SP_walk(x, C, ox, oy, lx - 2 - ox, g.worldH);
    SP_walk(x, C, ox, oy, g.worldW, g.lotTop);
    SP_cobbles(x, C, ox, oy, SC_SIDE_W - 6, 60);
    SP_rect(x, C['stone-light'], ox, oy + 60, SC_SIDE_W - 6, 1);
    SP_rect(x, C['stone-light'], ox + SC_SIDE_W - 6, oy, 1, 61);
    for (let k = 0; k < slots; k++) {
      const [px, pyy] = g.pad(k, slots);
      x.drawImage(S.rune, ox + px - 7, oy + pyy + 1);
    }
    if (g.worldH >= 132) x.drawImage(F.sign, ox + 60, oy + g.worldH - 22);
  }
  SP_lot(x, S, g.w, g.h, cells, lx, ly);
  const below = oy + g.worldH;
  if (L.bgH - below >= 14) for (let bx = ((ox % 34) + 34) % 34 - 10; bx < W; bx += 34) x.drawImage(S.bush, bx + (SP_hash(bx, 1) % 6), below + 3 + (SP_hash(1, bx) % 4));
  if (lx >= 10) {
    SP_lampAt(x, S, lx - 11, ly + 4);
    if (g.h > 4) SP_lampAt(x, S, lx + g.w * 16 + 2, ly + Math.min(g.h * 16 - 26, 4 + 16 * 3));
  }
  return bg;
}

// ---- per-frame drawing ----
const SP_BURST = (() => {
  const n = 40, a = new Float32Array(n * 4);
  let s = 12345;
  const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const ang = rnd() * Math.PI * 2, sp = 50 + rnd() * 90;
    a[i * 4] = Math.cos(ang) * sp; a[i * 4 + 1] = Math.sin(ang) * sp - 30; a[i * 4 + 2] = Math.floor(rnd() * 8); a[i * 4 + 3] = rnd() < 0.5 ? 1 : 0;
  }
  return a;
})();

// Glowing trail behind a moving coach (dir = -1 trail to the left, 1 to the right, 2 below).
function SP_trail(ctx, S, x, y, dir, t) {
  const f = Math.floor(t * 20);
  for (let i = 0; i < 4; i++) {
    const px = dir === 2 ? x + 10 + i * 10 : dir > 0 ? x + SC_BUS_W + 1 + i * 5 : x - 4 - i * 5;
    const py = dir === 2 ? y + SC_BUS_H + 1 + ((f + i * 3) % 5) * 2 : y + 4 + ((f + i * 5) % 7) * 3;
    ctx.drawImage(S.marker[(f + i) & 1], px - 1, py - 1);
  }
}

function SP_drawCoach(ctx, S, x, y, color, seated, open, wf, cap = 3) {
  ctx.drawImage((cap > 3 ? S.coach4 : S.coach)[color], x, y);
  const head = S.students[color].head;
  for (let k = 0; k < seated; k++) ctx.drawImage(head, x + 19 + 9 * k, y + 6);
  if (open) ctx.drawImage(S.doorOpen, x + 9, y + 6);
  ctx.drawImage(S.wheel[wf], x + 1, y + 18);
  ctx.drawImage(S.wheel[wf], x + 42 + 9 * (cap - 3), y + 18);
}

// A gate in its cell: the arch; its plate (how many students are still inside) is drawn over the students.
function SP_drawGate(ctx, S, X, Y, open, inside, plate = true) {
  ctx.drawImage(open ? S.door : S.doorShut, X, Y - 4);
  if (plate) SP_gatePlate(ctx, S, X, Y, open ? inside : 0);
}
// The arch drawn again over the doorway student so it stands inside the doorway, then the plate.
function SP_gatePlate(ctx, S, X, Y, inside, open = true) {
  if (open) ctx.drawImage(S.doorFrame, X, Y - 4);
  if (inside <= 0) return;
  ctx.fillStyle = S.C.outline;
  ctx.fillRect(X + 10, Y - 7, 7, 9);
  ctx.fillStyle = S.C.rune;
  ctx.fillRect(X + 11, Y - 6, 5, 7);
  ctx.drawImage(S.digits[Math.min(9, inside)], X + 12, Y - 5);
}

// Students seen by peeking: half-size busts on their own colour in dark frames along the bottom of the gate's own cell, so a tap on
// them is a tap on the gate cell. A gate that can be chosen for a peek gets a blinking gold frame.
function SP_peekChips(ctx, S, X, Y, colors) {
  for (let j = 0; j < colors.length; j++) {
    const x = X + 8 * j, y = Y + 8;
    SP_rect(ctx, S.C.outline, x, y, 8, 8);
    SP_rect(ctx, S.C.trims[colors[j]], x + 1, y + 1, 6, 6);
    ctx.drawImage(S.students[colors[j]].bust, x + 1, y + 1, 6, 6);
  }
}
function SP_chooseFrame(ctx, S, X, Y, tick) {
  const c = tick & 1 ? S.C.gold : S.C.sparkle;
  SP_rect(ctx, c, X - 1, Y - 6, 18, 2);
  SP_rect(ctx, c, X - 1, Y + 15, 18, 2);
  SP_rect(ctx, c, X - 1, Y - 6, 2, 23);
  SP_rect(ctx, c, X + 15, Y - 6, 2, 23);
}

const SP_smallW = cap => (cap > 3 ? SC_SMALL_BIG_W : SC_SMALL_W);

function SP_person(ctx, S, img, X, Y, lit) {
  if (lit) ctx.drawImage(S.ready, X - 6, Y + 3);
  else ctx.drawImage(S.shadow, X - 5, Y + 4);
  ctx.drawImage(img, X - 7, Y - 12);
}

function SP_drawScene(ctx, m, S, L) {
  const g = m.g, sh = m.shown, s = m.state, t = m.clock, tick = Math.floor(t * 5);
  const ox = L.wx, oy = L.wy;
  ctx.drawImage(L.bg, 0, 0);
  for (let i = 0; i < L.stars.length; i += 2) if (((i >> 1) + tick) % 5 === 0) ctx.drawImage(S.marker[1], L.stars[i] - 1, L.stars[i + 1] - 1);
  // coaches: two queued small ones, the one at the stop (gliding in after a departure), the ones leaving
  let doorOpen = t - m.puffAt < 0.25;
  for (let n = 0; n < m.walkers.length; n++) {
    const wk = m.walkers[n];
    if (wk.onBus && (t - wk.t0) / Math.max(1e-3, wk.t1 - wk.t0) > 0.7) doorOpen = true;
  }
  if (sh.bus) {
    const u = SC_ease((t - m.busSince) / SC_SLIDE);
    // queued coaches line up after the one at the stop (beside it, or below it in the side layout); with a one-coach
    // preview the second is a shrouded coach with a question mark
    const big = !g.side && sh.bus.cap > 3 ? SC_BIG_W - SC_BUS_W : 0;
    const q0 = sh.queue[0], q1 = sh.queue[1];
    const slotX = [g.small[0][0] + big, 0, 0];
    slotX[1] = g.side ? Math.max(g.small[1][0], slotX[0] + (q0 ? SP_smallW(q0.cap) : SC_SMALL_W) + 3) : slotX[0] + (q0 ? SP_smallW(q0.cap) : SC_SMALL_W) + 3;
    slotX[2] = g.side ? g.small[2][0] : slotX[1] + (q1 ? SP_smallW(q1.cap) : SC_SMALL_W) + 3;
    for (let j = 1; j >= 0; j--) {
      if (j >= sh.queue.length) continue;
      const a = g.small[j + 1], b = g.small[j], xa = slotX[j + 1], xb = slotX[j];
      const img = j >= sh.preview ? S.mystery : (sh.queue[j].cap > 3 ? S.small4 : S.small)[sh.queue[j].color];
      ctx.drawImage(img, ox + Math.round(xa + (xb - xa) * u), oy + Math.round(a[1] + (b[1] - a[1]) * u) + (((tick >> 1) + j) & 1));
    }
    const from = g.side ? -ox - SC_BUS_W - 4 : L.bgW - ox;
    const bx = Math.round(from + (g.busX - from) * u), still = u >= 1;
    const by = oy + g.busY + (still ? (tick >> 1) & 1 : 0);
    if (!still) SP_trail(ctx, S, ox + bx, by, g.side ? -1 : 1, t);
    SP_drawCoach(ctx, S, ox + bx, by, sh.bus.color, sh.bus.seated, still && doorOpen, still ? 0 : (bx >> 2) & 1, sh.bus.cap);
  }
  for (let n = 0; n < m.outgoing.length; n++) {
    const o = m.outgoing[n];
    if (t < o.t0) continue;
    const d = Math.round((t - o.t0) ** 2 * 150);
    const bx = ox + g.busX - (g.side ? 0 : d), by = oy + g.busY - (g.side ? d : 0);
    SP_trail(ctx, S, bx, by, g.side ? 2 : 1, t);
    SP_drawCoach(ctx, S, bx, by, o.color, o.cap, false, (d >> 2) & 1, o.cap);
  }
  // students waiting on the rune circles
  for (let k = 0; k < sh.waiting.length; k++) {
    const P = S.students[sh.waiting[k]], [px, py] = g.pad(k, sh.slots);
    SP_person(ctx, S, P.idle[((tick >> 1) + k) & 1], ox + Math.round(px), oy + py, false);
  }
  // gates, then the courtyard, back row first; a student stepping out of a gate rises from the doorway
  for (let k = 0; k < s.gates.length; k++) {
    const gi = s.gates[k].idx;
    SP_drawGate(ctx, S, ox + g.lotLeft + (gi % g.w) * 16, oy + g.lotTop + Math.floor(gi / g.w) * 16, s.cells[gi] !== StopRules.SHUT, s.gates[k].queue.length, false);
  }
  for (let i = 0; i < s.cells.length; i++) {
    const v = s.cells[i];
    if (v < 1 || v > 6) continue;
    let X = ox + g.lotLeft + (i % g.w) * 16 + 8;
    let Y = oy + g.lotTop + Math.floor(i / g.w) * 16 + 8;
    const step = m.steps.get(i);
    if (step !== undefined && t - step < SC_STEP) {
      const u = (t - step) / SC_STEP;
      if (u < 0.3) continue;
      Y -= Math.round((1 - SC_ease((u - 0.3) / 0.7)) * 5);
      ctx.drawImage(S.sparkle[Math.min(2, Math.floor(u * 3))], X - 4, Y - 14);
    }
    if (i === m.shake && t - m.shakeAt < SC_SHAKE) X += Math.round(Math.sin((t - m.shakeAt) * 55) * 1.6);
    if (s.hidden[i]) { SP_person(ctx, S, S.hidden[SP_hash(i, 3) & 1], X, Y, false); continue; }
    const lit = m.tapSet[i] === 1;
    const f = lit ? (tick + i) & 1 : 0;
    SP_person(ctx, S, S.students[v].idle[f], X, Y - (lit && f === 0 ? 1 : 0), lit);
    if (lit) ctx.drawImage(S.marker[((tick >> 1) + i) & 1], X + 4, Y - 10);
  }
  for (let k = 0; k < s.gates.length; k++) {
    const gi = s.gates[k].idx;
    const X = ox + g.lotLeft + (gi % g.w) * 16, Y = oy + g.lotTop + Math.floor(gi / g.w) * 16;
    SP_gatePlate(ctx, S, X, Y, s.gates[k].queue.length, s.cells[gi] !== StopRules.SHUT);
    if (m.choose && m.choose.includes(gi)) SP_chooseFrame(ctx, S, X, Y, tick);
    SP_peekChips(ctx, S, X, Y, StopRules.peeked(s, k));
  }
  // walkers face the way they go
  for (let n = 0; n < m.walkers.length; n++) {
    const wk = m.walkers[n];
    const u = Math.min(1, Math.max(0, (t - wk.t0) / Math.max(1e-3, wk.t1 - wk.t0)));
    const d = u * wk.len;
    let k = 1;
    while (k < wk.lens.length - 1 && wk.lens[k] < d) k++;
    const seg = wk.lens[k] - wk.lens[k - 1] || 1, f = Math.min(1, Math.max(0, (d - wk.lens[k - 1]) / seg));
    const dx = wk.pts[2 * k] - wk.pts[2 * k - 2], dy = wk.pts[2 * k + 1] - wk.pts[2 * k - 1];
    const X = ox + Math.round(wk.pts[2 * k - 2] + dx * f), Y = oy + Math.round(wk.pts[2 * k - 1] + dy * f);
    const P = S.students[wk.color];
    if (wk.onBus && u > 0.82) {
      const hy = Y - Math.round(Math.sin(((u - 0.82) / 0.18) * Math.PI) * 5);
      SP_person(ctx, S, P.hop, X, hy, false);
      ctx.drawImage(S.marker[0], X + 5, hy - 13);
      ctx.drawImage(S.marker[1], X - 8, hy - 9);
    } else {
      const fr = Math.floor(d / 6.4) & 3;
      const set = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? P.walk.left : P.walk.right) : dy < 0 ? P.walk.back : P.walk.front;
      SP_person(ctx, S, set[fr], X, Y - (fr & 1), false);
    }
  }
  // effects: star sparkle when boarding, "!" over a blocked student, grey puff on a failure, stars and lanterns on a win
  if (t - m.puffAt < SC_PUFF) {
    const f = Math.min(2, Math.floor(((t - m.puffAt) / SC_PUFF) * 3));
    ctx.drawImage(S.sparkle[f], ox + g.busX + SC_DOOR_COL - 4, oy + g.busY + 10);
  }
  if (t - m.failAt < SC_FAIL) {
    const f = Math.min(2, Math.floor(((t - m.failAt) / SC_FAIL) * 3));
    ctx.drawImage(S.smoke[f], ox + Math.round(m.failX) - 4, oy + m.failY - 8);
  }
  if (m.shake >= 0 && t - m.shakeAt < SC_BUBBLE && StopRules.isPassenger(s.cells[m.shake])) {
    ctx.drawImage(S.bubble, ox + g.lotLeft + (m.shake % g.w) * 16 + 5, oy + g.lotTop + Math.floor(m.shake / g.w) * 16 - 14);
  }
  const ct = t - m.cheerAt;
  if (ct >= 0 && ct < SC_CHEER) {
    const cx = ox + g.lotLeft + g.w * 8, cy = oy + g.lotTop + g.h * 8, lotW = g.w * 16, lotH = g.h * 16;
    for (let i = 0; i < 7; i++) {
      const lxp = ox + g.lotLeft + Math.round(((i + 0.5) / 7) * lotW + Math.sin(ct * 4 + i) * 2) - 2;
      const lyp = oy + g.lotTop + lotH - 12 - Math.round(ct * (60 + (i % 4) * 9)) - (i % 3) * 16;
      SP_glow(ctx, S.C, lxp + 2, lyp + 4, 6);
      ctx.drawImage(S.lanternFly, lxp, lyp);
    }
    for (let i = 0; i < SP_BURST.length; i += 4) {
      const px = cx + SP_BURST[i] * ct, py = cy + SP_BURST[i + 1] * ct + 40 * ct * ct;
      if (SP_BURST[i + 3]) ctx.drawImage((i & 4 ? S.bigStars : S.stars)[SP_BURST[i + 2]], Math.round(px) - 2, Math.round(py) - 2);
      else { ctx.fillStyle = S.C.sparkle; ctx.fillRect(Math.round(px), Math.round(py), 1, 1); }
    }
  }
}

function SP_layout(g, Wd, Hd) {
  const k = Math.max(1, Math.floor(Math.min(Wd / g.worldW, Hd / g.worldH)));
  const bgW = Math.ceil(Wd / k), bgH = Math.ceil(Hd / k);
  return { k, bgW, bgH, wx: Math.floor((bgW - g.worldW) / 2), wy: Math.floor((bgH - g.worldH) * 0.62), bg: null, bgKey: '', stars: [] };
}

function StopPixel({ modelRef, width, height, apiRef, side = false }) {
  const ref = React.useRef(null);
  const sideRef = React.useRef(side);
  sideRef.current = side;
  React.useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d');
    let S = SP_sprites();
    let raf, last = null, L = null, sizeKey = '', lastTick = -1, lastShown = null, lastState = null;
    const onTheme = () => { S = SP_sprites(); sizeKey = ''; };
    window.addEventListener('jikeho-theme', onTheme);
    const draw = now => {
      raf = requestAnimationFrame(draw);
      const m = modelRef.current;
      if (!m) return;
      SC_setSide(m, sideRef.current);
      SC_advance(m, last === null ? 0 : now - last);
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const W = canvas.clientWidth, H = canvas.clientHeight, Wd = Math.round(W * dpr), Hd = Math.round(H * dpr);
      let fresh = false;
      const key = Wd + 'x' + Hd + (m.g.side ? 's' : 't');
      if (key !== sizeKey) {
        sizeKey = key;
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
      // the student whose cell is under the point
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
        const n = m.shown.slots;
        let l = Infinity, tp = Infinity, rt = -Infinity, bt = -Infinity;
        for (let k = 0; k < n; k++) {
          const [px, py] = g.pad(k, n);
          l = Math.min(l, px - 7); rt = Math.max(rt, px + 7); tp = Math.min(tp, py - 16); bt = Math.max(bt, py + 8);
        }
        return {
          bus: box(g.busX, g.busY, Math.max(g.busX + SC_BIG_W, g.small[1][0] + (g.side ? SC_SMALL_BIG_W : SC_SMALL_W + 9)), Math.max(g.busY + SC_BUS_H, g.small[1][1] + SC_SMALL_H)),
          slots: box(l, tp, rt, bt),
          lot: box(g.lotLeft, g.lotTop, g.lotLeft + g.w * 16, g.lotTop + g.h * 16),
        };
      },
      scale() { const r = canvas.getBoundingClientRect(); return L && { k: L.k, css: L.k * r.width / canvas.width, side: modelRef.current.g.side }; },
    };
    return () => { cancelAnimationFrame(raf); window.removeEventListener('jikeho-theme', onTheme); apiRef.current = null; };
  }, []);
  return <canvas ref={ref} data-stop-canvas style={{ display: 'block', width, height, touchAction: 'manipulation', imageRendering: 'pixelated' }} />;
}

// Small still picture of a stage's courtyard for the main screen, drawn with the same sprites at 1 art pixel per device pixel or more.
function StopPreview({ level, size = 132 }) {
  const ref = React.useRef(null);
  const theme = SP_useTheme();
  React.useEffect(() => {
    const canvas = ref.current;
    const S = SP_sprites();
    const lv = StopLevel.makeLevel(level);
    const aw = lv.w * 16 + 6, ah = lv.h * 16 + 10;
    const dpr = window.devicePixelRatio || 1;
    const k = Math.max(1, Math.floor((size * dpr) / Math.max(aw, ah)));
    canvas.width = aw * k;
    canvas.height = ah * k;
    canvas.style.width = (aw * k) / dpr + 'px';
    canvas.style.height = (ah * k) / dpr + 'px';
    const art = SP_canvas(aw, ah), x = art.getContext('2d');
    SP_lawn(x, S.C, 0, 0, aw, ah);
    SP_lot(x, S, lv.w, lv.h, lv.cells, 3, 7);
    lv.gates.forEach(gt => SP_drawGate(x, S, 3 + (gt.idx % lv.w) * 16, 7 + Math.floor(gt.idx / lv.w) * 16, true, gt.queue.length, false));
    lv.cells.forEach((v, i) => {
      if (!StopRules.isPassenger(v)) return;
      SP_person(x, S, lv.hidden[i] ? S.hidden[SP_hash(i, 3) & 1] : S.students[v].idle[0], 3 + (i % lv.w) * 16 + 8, 7 + Math.floor(i / lv.w) * 16 + 8, false);
    });
    lv.gates.forEach(gt => SP_gatePlate(x, S, 3 + (gt.idx % lv.w) * 16, 7 + Math.floor(gt.idx / lv.w) * 16, gt.queue.length));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, 0, 0, aw * k, ah * k);
  }, [level, size, theme]);
  return <canvas ref={ref} data-preview aria-label={`스테이지 ${level} 미리 보기`} style={{ display: 'block', borderRadius: 8, imageRendering: 'pixelated' }} />;
}

// How-to picture for the main screen: a student, an arrow, and the coach of the same colour.
function StopHowToArt({ colour = 4, scale = 2 }) {
  const ref = React.useRef(null);
  const theme = SP_useTheme();
  React.useEffect(() => {
    const canvas = ref.current;
    const S = SP_sprites();
    const kid = S.students[colour].idle[0], coach = S.small[colour];
    const aw = kid.width + 14 + coach.width, ah = Math.max(kid.height, coach.height);
    const art = SP_canvas(aw, ah), x = art.getContext('2d');
    x.drawImage(kid, 0, ah - kid.height);
    const ay = Math.round(ah / 2), ax = kid.width + 3;
    SP_rect(x, S.C.gold, ax, ay, 7, 1);
    [0, 1, 2, 3].forEach(d => SP_rect(x, S.C.gold, ax + 7 - d, ay - d, 1, 2 * d + 1));
    x.drawImage(coach, kid.width + 14, ah - coach.height);
    const dpr = window.devicePixelRatio || 1, k = Math.max(1, Math.round(scale * dpr));
    canvas.width = aw * k;
    canvas.height = ah * k;
    canvas.style.width = (aw * k) / dpr + 'px';
    canvas.style.height = (ah * k) / dpr + 'px';
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, 0, 0, aw * k, ah * k);
  }, [colour, scale, theme]);
  return <canvas ref={ref} aria-hidden="true" style={{ display: 'block', flexShrink: 0, imageRendering: 'pixelated' }} />;
}

Object.assign(window, {
  StopPixel, StopPreview, StopHowToArt, SP_sprites, SP_drawScene, SP_layout, SP_background, SP_lot, SP_person, SP_drawCoach, SP_drawGate, SP_gatePlate, SP_canvas, SP_GEAR, SP_FRONT,
});
