// 스테이지 만들기, 풀이기, 시험용 플레이어. 같은 번호는 늘 같은 판이다.
(function (root) {
  'use strict';
  const Rules = typeof module !== 'undefined' && module.exports ? require('./stop-rules.js') : root.StopRules;
  const LEVEL_VERSION = 2;
  const WALL = 7, SHUT = 8;

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const seedOf = (...xs) => xs.reduce((h, x) => Math.imul(h ^ (x >>> 0), 0x9e3779b1) ^ (h >>> 15), 0x811c9dc5) >>> 0;
  const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];
  function shuffle(rand, arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }

  // Size, colours, resources and special pieces by stage.
  function spec(n) {
    const late = n >= 40;
    return {
      w: Math.min(9, 5 + Math.floor((n - 1) / 5)),
      h: Math.min(11, 5 + Math.floor((n - 1) / 3)),
      colors: n <= 4 ? 3 : n <= 8 ? 4 : n <= 17 ? 5 : 6,
      walls: n < 4 ? 0 : Math.min(0.12, 0.03 + (n - 4) * 0.005),
      corridor: n >= 8 && n % 2 === 0,
      slots: n < 6 ? 5 : late ? 3 : 4,
      preview: n < 60 ? 2 : 1,
      // lengths of the hidden queues (doorway student included), one entry per gate
      gates: n < 4 ? [] : n < 10 ? [3] : n < 20 ? (n % 2 ? [4] : [3, 3]) : n < 100 ? [4, 3] : n % 2 ? [4, 4] : [5, 3],
      big: n < 12 ? 0 : n === 12 ? 0.5 : Math.min(0.4, 0.15 + (n - 12) * 0.005),
      hidden: n < 8 ? 0 : Math.min(0.5, 0.25 + (n - 8) * 0.005),
      dig: n < 6 ? 0 : late ? 0.08 : 0.15,
      depth: n < 100 ? 1 : 2,
      people: [9, 12, 12, 18, 24][n - 1] || 999,
    };
  }

  // One-line inline explanation on the stage that introduces something.
  const INTRO = {
    4: '비밀 문: 문 앞 학생이 떠나면 안에서 다음 학생이 나와요. 문 위 숫자는 안에 남은 학생 수예요.',
    6: '이제 대기 칸이 4개예요. 아무나 내보내면 금방 넘쳐요.',
    8: '가려진 학생은 길이 뚫려야 옷 색이 보여요.',
    12: '큰 마차는 창이 4개라 4명이 타야 떠나요.',
    40: '이제 대기 칸이 3개뿐이에요.',
    60: '이제 다음 마차는 한 대만 미리 보여요.',
  };
  const intro = n => INTRO[n] || null;

  // ---- lean simulation shared by the solver and the construction ----
  // G: { w, h, buses: colours, caps, slots, gates: [{ idx, colors }], gateOf: Int16Array }
  // st: { cells: Uint8Array, gp: number[] (students already out of each gate's queue), qi, seated, waiting, left }
  function openIn(w, h, cells) {
    const n = w * h, seen = new Uint8Array(n), stack = [];
    for (let x = 0; x < w; x++) if (cells[x] === 0) { seen[x] = 1; stack.push(x); }
    while (stack.length) {
      const i = stack.pop(), x = i % w;
      if (i >= w && !seen[i - w] && cells[i - w] === 0) { seen[i - w] = 1; stack.push(i - w); }
      if (i + w < n && !seen[i + w] && cells[i + w] === 0) { seen[i + w] = 1; stack.push(i + w); }
      if (x > 0 && !seen[i - 1] && cells[i - 1] === 0) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < w - 1 && !seen[i + 1] && cells[i + 1] === 0) { seen[i + 1] = 1; stack.push(i + 1); }
    }
    const out = [];
    for (let i = 0; i < n; i++) {
      const v = cells[i];
      if (v < 1 || v > 6) continue;
      const x = i % w;
      if (i < w || seen[i - w] || (i + w < n && seen[i + w]) || (x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1])) out.push(i);
    }
    return out;
  }

  function gameOf(w, h, buses, caps, slots, gates) {
    const gateOf = new Int16Array(w * h).fill(-1);
    gates.forEach((g, k) => { gateOf[g.idx] = k; });
    return { w, h, buses, caps, slots, gates, gateOf };
  }

  function leanFrom(s) {
    const line = s.bus ? [s.bus, ...s.queue] : [];
    const G = gameOf(s.w, s.h, line.map(b => b.color), line.map(b => b.cap), s.slots, s.gates.map(g => ({ idx: g.idx, colors: g.queue })));
    return { G, st: { cells: Uint8Array.from(s.cells), gp: s.gates.map(() => 0), qi: 0, seated: s.bus ? s.bus.seated : 0, waiting: s.waiting.slice(), left: s.left } };
  }

  // One more passenger of colour c arrives at the stop; null = the waiting slots overflowed.
  function board(G, qi, seated, waiting, c) {
    const nb = G.buses.length;
    if (qi < nb && G.buses[qi] === c) seated++;
    else { if (waiting.length >= G.slots) return null; waiting = waiting.concat(c); }
    while (qi < nb && seated >= G.caps[qi]) {
      qi++;
      seated = 0;
      if (qi < nb) {
        const col = G.buses[qi], cap = G.caps[qi];
        if (waiting.includes(col)) {
          const rest = [];
          for (const x of waiting) { if (x === col && seated < cap) seated++; else rest.push(x); }
          waiting = rest;
        }
      }
    }
    return { qi, seated, waiting };
  }

  function leanTap(G, st, idx) {
    const c = st.cells[idx];
    const b = board(G, st.qi, st.seated, st.waiting, c);
    if (!b) return null;
    const cells = st.cells.slice();
    let gp = st.gp;
    const k = G.gateOf[idx];
    if (k >= 0) {
      const col = G.gates[k].colors;
      gp = gp.slice();
      cells[idx] = gp[k] < col.length ? col[gp[k]++] : SHUT;
    } else cells[idx] = 0;
    return { cells, gp, qi: b.qi, seated: b.seated, waiting: b.waiting, left: st.left - 1 };
  }

  const keyOf = st => String.fromCharCode.apply(null, st.cells) + '|' + st.gp.join(',') + '|' + st.qi + ',' + st.seated + '|' + st.waiting.slice().sort().join('');

  // How many students stand between each cell and the nearest buried student of colour `cur` (that student not
  // counted): a multi-source 0-1 search from those students through occupied or empty, non-gate cells.
  function digDistance(G, cells, cur, open) {
    const n = G.w * G.h, w = G.w, d = new Int16Array(n).fill(999), dq = new Int32Array(4 * n);
    let head = 2 * n, tail = 2 * n;
    const isOpen = new Uint8Array(n);
    for (const i of open) isOpen[i] = 1;
    for (let i = 0; i < n; i++) if (cells[i] === cur && !isOpen[i] && G.gateOf[i] < 0) { d[i] = 0; dq[tail++] = i; }
    while (head < tail) {
      const i = dq[head++], x = i % w;
      for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
        if (j < 0 || j >= n || G.gateOf[j] >= 0) continue;
        const v = cells[j];
        if (v !== 0 && (v < 1 || v > 6)) continue;
        const c = d[i] + (v ? 1 : 0);
        if (c < d[j]) { d[j] = c; if (v) dq[tail++] = j; else dq[--head] = j; }
      }
    }
    return d;
  }

  // Depth-first search over tap orders with a memo of dead states. Moves are ordered: the current carriage colour,
  // then the students in front of the nearest buried one of that colour (or a gate holding it soonest), then the
  // colours whose carriage comes soonest. Bounded by `limit` expanded nodes.
  function search(G, st0, limit) {
    const dead = new Set();
    const nb = G.buses.length;
    let nodes = 0;
    const seq = [];
    const nextBus = (qi, c) => { for (let k = qi; k < nb; k++) if (G.buses[k] === c) return k - qi; return 99; };
    function go(st) {
      if (st.left === 0) return true;
      if (++nodes > limit) return false;
      const key = keyOf(st);
      if (dead.has(key)) return false;
      const cur = G.buses[st.qi];
      const open = openIn(G.w, G.h, st.cells);
      const full = st.waiting.length >= G.slots;
      const moves = [];
      let dist = null;
      for (const i of open) {
        const c = st.cells[i];
        if (c === cur) { moves.push([0, i]); continue; }
        if (full) continue;
        const k = G.gateOf[i];
        let depth;
        if (k >= 0) {
          const col = G.gates[k].colors, at = col.indexOf(cur, st.gp[k]);
          depth = at < 0 ? 99 : at - st.gp[k] + 1;
        } else depth = (dist || (dist = digDistance(G, st.cells, cur, open)))[i];
        moves.push([1 + Math.min(depth, 20) * 10 + nextBus(st.qi, c), i]);
      }
      moves.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (const [, i] of moves) {
        const next = leanTap(G, st, i);
        if (!next) continue;
        seq.push(i);
        if (go(next)) return true;
        seq.pop();
        if (nodes > limit) return false;
      }
      dead.add(key);
      return false;
    }
    return go(st0) ? seq.slice() : null;
  }

  const SOLVE_LIMIT = 20000;
  function solveState(s, limit = SOLVE_LIMIT) {
    if (s.status === 'won') return [];
    if (s.status !== 'playing') return null;
    const { G, st } = leanFrom(s);
    return search(G, st, limit);
  }
  const solve = (level, limit) => solveState(Rules.create(level), limit);

  // ---- test players (they see only what the screen shows) ----
  function play(level, chooser) {
    let s = Rules.create(level);
    while (s.status === 'playing') s = Rules.tap(s, chooser(s));
    return s.status === 'won';
  }

  // (a) the current carriage colour if any, else the first tappable one; (b) plain reading order.
  function naivePick(s, kind) {
    const t = Rules.tappable(s);
    const m = kind === 'a' ? t.filter(i => s.cells[i] === s.bus.color) : [];
    return Math.min(...(m.length ? m : t));
  }
  const naiveWins = (level, kind) => play(level, s => naivePick(s, kind));

  function randomWinRate(level, games, seed = 1) {
    const rand = mulberry(seed);
    let won = 0;
    for (let g = 0; g < games; g++) if (play(level, s => pick(rand, Rules.tappable(s)))) won++;
    return won / games;
  }

  // A careful player who sees only the screen: visible colours, the previewed carriages, the waiting slots and how many
  // students each gate still holds. It boards the current colour when it can (choosing the one that opens up the most),
  // otherwise digs towards the cheapest visible student of that colour if the blockers fit into the free slots
  // (blockers of the previewed colours count less), otherwise parks the least harmful student it can see.
  function carefulPick(s) {
    const { w, h, cells, hidden } = s, n = w * h;
    const open = Rules.tappable(s);
    const cur = s.bus.color;
    const soon = s.queue.slice(0, s.preview).map(b => b.color);
    const free = s.slots - s.waiting.length;
    const isGate = new Uint8Array(n);
    for (const g of s.gates) isGate[g.idx] = 1;
    const opens = i => { const c = cells.slice(); c[i] = isGate[i] ? SHUT : 0; return Rules.tappableIn(w, h, c).length; };
    const match = open.filter(i => cells[i] === cur);
    if (match.length) {
      let best = match[0], most = -1;
      for (const i of match) { const v = opens(i) + (isGate[i] ? 0.5 : 0); if (v > most) { most = v; best = i; } }
      return best;
    }
    const weight = i => (hidden[i] ? 1 : cells[i] === cur ? 0 : soon.includes(cells[i]) ? 0.6 : 1);
    // cheapest way to clear a path from the exit into each cell (passengers on the way are removed, gates are solid)
    const cost = new Float64Array(n).fill(Infinity), parks = new Int16Array(n), from = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    for (let x = 0; x < w; x++) if (cells[x] === 0 || (Rules.isPassenger(cells[x]) && !isGate[x])) { cost[x] = cells[x] ? weight(x) : 0; parks[x] = cells[x] && cells[x] !== cur ? 1 : 0; }
    for (;;) {
      let i = -1;
      for (let j = 0; j < n; j++) if (!done[j] && cost[j] < Infinity && (i < 0 || cost[j] < cost[i])) i = j;
      if (i < 0) break;
      done[i] = 1;
      const x = i % w;
      for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
        if (j < 0 || j >= n || done[j] || isGate[j] || (cells[j] !== 0 && !Rules.isPassenger(cells[j]))) continue;
        const c = cost[i] + (cells[j] ? weight(j) : 0);
        if (c < cost[j]) { cost[j] = c; from[j] = i; parks[j] = parks[i] + (cells[j] && cells[j] !== cur ? 1 : 0); }
      }
    }
    const tapSet = new Uint8Array(n);
    for (const i of open) tapSet[i] = 1;
    let target = -1, tc = Infinity, viaFrom = -1;
    for (let i = 0; i < n; i++) {
      if (cells[i] !== cur || hidden[i] || tapSet[i]) continue;
      const x = i % w;
      for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
        if (j < 0 || j >= n || cost[j] === Infinity || isGate[j]) continue;
        if (parks[j] <= free && parks[j] <= (free > 1 ? free - 1 : 1) && cost[j] < tc) { tc = cost[j]; target = i; viaFrom = j; }
      }
    }
    if (target >= 0) {
      let j = viaFrom, first = -1;
      for (; j >= 0; j = from[j]) if (tapSet[j]) first = j;
      if (first >= 0) return first;
    }
    // the current colour is nowhere in sight: it is behind a gate or under a hood, so look there first
    let seen = false;
    for (let i = 0; i < n; i++) if (cells[i] === cur && !hidden[i]) seen = true;
    const nearHidden = i => { const x = i % w; return [i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1].some(j => j >= 0 && j < n && hidden[j]); };
    let best = open[0], bestScore = -Infinity;
    for (const i of open) {
      const c = cells[i];
      let v = c === soon[0] ? 3 : c === soon[1] ? 2 : s.waiting.includes(c) ? 1 : 0;
      if (free <= 1) v -= 10;
      if (isGate[i]) v += free >= 2 ? (seen ? 0.3 : 1.5) : -2;
      else if (!seen && nearHidden(i)) v += 1;
      v += opens(i) * 0.01;
      if (v > bestScore) { bestScore = v; best = i; }
    }
    return best;
  }
  const carefulWins = level => play(level, carefulPick);

  // ---- construction ----
  function sealedBy(w, h, cells, solid) {
    const n = w * h, seen = new Uint8Array(n), q = [];
    for (let x = 0; x < w; x++) if (!solid(cells[x])) { seen[x] = 1; q.push(x); }
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % w;
      for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
        if (j >= 0 && j < n && !seen[j] && !solid(cells[j])) { seen[j] = 1; q.push(j); }
      }
    }
    for (let i = 0; i < n; i++) if (!solid(cells[i]) && !seen[i]) return true;
    return false;
  }
  const GATE_MARK = 9;
  const sealed = (w, h, cells) => sealedBy(w, h, cells, v => v === WALL || v === GATE_MARK);

  function layout(sp, rand) {
    const { w, h } = sp, n = w * h;
    const cells = new Array(n).fill(0);
    if (sp.corridor) {
      const x = 1 + Math.floor(rand() * (w - 2));
      const y0 = 1 + Math.floor(rand() * 2), y1 = Math.min(h - 2, y0 + 3 + Math.floor(rand() * 3));
      for (let y = y0; y <= y1; y++) {
        if (x - 1 >= 0) cells[y * w + x - 1] = WALL;
        if (x + 1 < w) cells[y * w + x + 1] = WALL;
      }
    }
    let walls = Math.round(sp.walls * n);
    for (let tries = 0; walls > 0 && tries < 200; tries++) {
      const i = w + Math.floor(rand() * (n - w));
      if (cells[i] === WALL) continue;
      cells[i] = WALL;
      if (sealed(w, h, cells)) cells[i] = 0;
      else walls--;
    }
    // gates sit in the courtyard's side or bottom edge, never next to each other, always touching a walkable cell
    const edge = [];
    for (let i = 2 * w; i < n; i++) { const x = i % w; if (x === 0 || x === w - 1 || i >= n - w) edge.push(i); }
    shuffle(rand, edge);
    let placed = 0;
    for (const i of edge) {
      if (placed >= sp.gates.length) break;
      const x = i % w, nb = [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1].filter(j => j >= 0 && j < n);
      if (cells[i] !== 0 || nb.some(j => cells[j] === GATE_MARK) || !nb.some(j => cells[j] === 0)) continue;
      cells[i] = GATE_MARK;
      if (sealed(w, h, cells)) { cells[i] = 0; continue; }
      placed++;
    }
    if (placed < sp.gates.length || sealed(w, h, cells)) return null;
    return cells;
  }

  // Cheapest way (fewest passengers to remove first) from the exit to each cell, with the blocking cells on the way.
  // todo: 0 empty, 1 occupied (a gate with students left counts as occupied but cannot be walked through), else solid.
  function digCosts(w, h, todo, isGate) {
    const n = w * h, cost = new Int32Array(n).fill(1e9), from = new Int32Array(n).fill(-1);
    const passable = j => todo[j] === 0 || (todo[j] === 1 && !isGate[j]);
    for (let x = 0; x < w; x++) if (passable(x)) cost[x] = todo[x] === 1 ? 1 : 0;
    // ponytail: plain Bellman-style relaxation; boards are at most 99 cells
    for (let changed = true; changed;) {
      changed = false;
      for (let i = 0; i < n; i++) {
        if (!passable(i) || cost[i] >= 1e9) continue;
        const x = i % w;
        for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
          if (j < 0 || j >= n || !passable(j)) continue;
          const c = cost[i] + (todo[j] === 1 ? 1 : 0);
          if (c < cost[j]) { cost[j] = c; from[j] = i; changed = true; }
        }
      }
    }
    return { cost, from };
  }

  // Carriage capacities (3, some 4) adding up to `total`; returns the caps and how many students did not fit.
  function capsFor(total, big, rand) {
    const nBig = Math.round((big * total) / (3 + big));
    const rest = total - 4 * nBig;
    const caps = new Array(Math.floor(rest / 3)).fill(3).concat(new Array(nBig).fill(4));
    return { caps: shuffle(rand, caps), spare: rest % 3 };
  }

  // Walks a removal order through the board and paints each student as it leaves, so that order wins. Most removals
  // board the current carriage, taken from the back and right of the open front (so the front-left students, the
  // ones a hurried player taps first, leave late and wear late colours). Some removals dig: the blockers in front of a
  // buried student (or the first students out of a gate) are painted with the previewed colours and wait in the
  // slots, then the buried one boards.
  function paint(sp, base, rand) {
    const { w, h } = sp, n = w * h;
    const isGate = new Uint8Array(n);
    const gateIdx = [];
    for (let i = 0; i < n; i++) if (base[i] === GATE_MARK) { isGate[i] = 1; gateIdx.push(i); }
    const open = [];
    for (let i = 0; i < n; i++) if (base[i] === 0) open.push(i);
    const gateLen = gateIdx.map((_, k) => sp.gates[k]);
    const inGates = gateLen.reduce((a, b) => a + b, 0);
    let total = Math.min(sp.people, open.length + inGates);
    const { caps, spare: extra } = capsFor(total, sp.big, rand);
    total -= extra;
    const spare = open.length + inGates - total;
    const cells = base.map(v => (v === GATE_MARK ? 0 : v));
    const empties = spare < w ? shuffle(rand, open.filter(i => i < w)).slice(0, spare) : open.slice(0, spare);
    const todo = new Uint8Array(n);
    for (const i of open) todo[i] = empties.includes(i) ? 0 : 1;
    for (let i = 0; i < n; i++) if (base[i] === WALL) todo[i] = WALL;
    const gateLeft = new Int16Array(n), gateColors = {};
    gateIdx.forEach((i, k) => { todo[i] = 1; gateLeft[i] = gateLen[k]; gateColors[i] = []; });
    const buses = caps.map((_, k) => 1 + (k % sp.colors));
    shuffle(rand, buses);
    const budget = new Array(7).fill(0);
    buses.forEach((b, k) => { budget[b] += caps[k]; });
    const G = gameOf(w, h, buses, caps, sp.slots, []);
    let qi = 0, seated = 0, waiting = [];
    const keep = sp.slots - (sp.slots >= 4 ? 1 : 0);
    const order = [];
    const take = (i, c) => {
      if (isGate[i]) { gateColors[i].push(c); todo[i] = --gateLeft[i] > 0 ? 1 : SHUT; }
      else { cells[i] = c; todo[i] = 0; }
      budget[c]--;
      const b = board(G, qi, seated, waiting, c);
      qi = b.qi; seated = b.seated; waiting = b.waiting;
      order.push(i);
    };
    const others = () => {
      const cur = buses[qi], ok = [1, 2, 3, 4, 5, 6].filter(c => c !== cur && budget[c] > 0);
      const soon = ok.filter(c => buses.slice(qi + 1, qi + 1 + sp.preview).includes(c));
      return soon.length && rand() < 0.75 ? soon : ok;
    };
    // the back-right end of the front is preferred
    const backFirst = list => { list.sort((a, b) => b - a); let k = 0; while (k < list.length - 1 && rand() < 0.45) k++; return list[k]; };
    while (order.length < total) {
      const cur = buses[qi];
      const room = keep - waiting.length;
      const front = openIn(w, h, todo);
      let done = false;
      if (room > 0 && rand() < sp.dig) {
        const { cost, from } = digCosts(w, h, todo, isGate);
        const frontSet = new Set(front);
        const targets = [];
        for (let i = 0; i < n; i++) {
          if (todo[i] !== 1 || frontSet.has(i)) continue;
          if (isGate[i]) continue;
          if (cost[i] - 1 >= 1 && cost[i] - 1 <= Math.min(room, sp.depth)) targets.push(i);
        }
        const gatesHere = front.filter(i => isGate[i] && gateLeft[i] >= 2);
        if (gatesHere.length && (rand() < 0.4 || !targets.length)) {
          const g = pick(rand, gatesHere), k = 1 + Math.floor(rand() * Math.min(room, gateLeft[g] - 1, sp.depth));
          for (let j = 0; j < k && waiting.length < keep; j++) { const ch = others(); if (!ch.length) break; take(g, pick(rand, ch)); }
          if (buses[qi] === cur && openIn(w, h, todo).includes(g)) { take(g, cur); done = true; }
        } else if (targets.length) {
          const t = pick(rand, targets);
          const path = [];
          for (let j = from[t]; j >= 0; j = from[j]) if (todo[j] === 1) path.push(j);
          path.reverse();
          for (const j of path) {
            const ch = others();
            if (!ch.length || waiting.length >= keep) break;
            take(j, pick(rand, ch));
          }
          if (openIn(w, h, todo).includes(t)) { take(t, buses[qi]); done = true; }
        }
      }
      if (!done && order.length < total) take(backFirst(openIn(w, h, todo)), buses[qi]);
    }
    const start = digCosts(w, h, todo.map((v, i) => (base[i] === WALL ? WALL : empties.includes(i) ? 0 : 1)), isGate).cost;
    const hidden = cells.map((v, i) => i >= w && !isGate[i] && v >= 1 && v <= 6 && start[i] >= 3 && rand() < sp.hidden);
    const gates = gateIdx.map(i => ({ idx: i, queue: gateColors[i].slice(1) }));
    for (const i of gateIdx) cells[i] = gateColors[i][0];
    return { w, h, cells, hidden, buses, caps, slots: sp.slots, preview: sp.preview, gates, order };
  }

  // Each colour has exactly as many students as its carriages have seats, and nobody is sealed in.
  function checkCounts(lv) {
    const all = lv.cells.concat(...lv.gates.map(g => g.queue));
    for (let c = 1; c <= 6; c++) {
      const seats = lv.buses.reduce((a, b, k) => a + (b === c ? lv.caps[k] : 0), 0);
      if (all.filter(v => v === c).length !== seats) throw new Error('colour count mismatch ' + c);
    }
    const marked = lv.cells.slice();
    for (const g of lv.gates) marked[g.idx] = GATE_MARK;
    if (sealed(lv.w, lv.h, marked)) throw new Error('sealed passenger');
  }

  function candidate(sp, n, attempt) {
    const rand = mulberry(seedOf(LEVEL_VERSION, n, attempt));
    const walls = layout(sp, rand);
    if (!walls) return null;
    const lv = paint(sp, walls, rand);
    delete lv.order;
    checkCounts(lv);
    return lv;
  }

  // Share of stages (by a fixed per-stage draw) that must be winnable by the careful player; after 100 the rest are
  // meant to be beyond it (they take a retry or two: the layout and the gates' contents stay the same).
  const carefulShare = n => (n <= 30 ? 0.85 : n <= 100 ? 0.7 : 0.5);

  // Stages 1-3 keep the candidate a random player wins most; 4-5 one the careful player wins (4 also the hurried
  // one); from 6 one both hurried players lose and, on most stages, the careful player wins. Cheap checks first, the
  // solver only for a candidate that would be kept.
  function makeLevelUncached(n) {
    const sp = api.spec(n);
    const wantCareful = n <= 5 || seedOf(n, 99) % 1000 < carefulShare(n) * 1000;
    const top = n <= 3 ? 0.85 : 3;
    let best = null, bestScore = -1;
    for (let attempt = 0; attempt < 40; attempt++) {
      const lv = candidate(sp, n, attempt);
      if (!lv) continue;
      let score;
      if (n <= 3) score = randomWinRate(lv, 200, seedOf(n, attempt, 7));
      else if (n <= 5) score = 2 * carefulWins(lv) + (n === 4 ? naiveWins(lv, 'a') : 1);
      else score = !naiveWins(lv, 'a') + !naiveWins(lv, 'b') + (wantCareful ? carefulWins(lv) : n > 100 ? !carefulWins(lv) : 1);
      if (score <= bestScore || !solve(lv, 8000)) continue;
      best = lv;
      bestScore = score;
      if (score >= top) break;
    }
    if (!best) throw new Error('no level for stage ' + n);
    return best;
  }
  const levelCache = new Map();
  function makeLevel(n) {
    if (!levelCache.has(n)) levelCache.set(n, makeLevelUncached(n));
    return JSON.parse(JSON.stringify(levelCache.get(n)));
  }

  // A different order of the carriages still to come that can be finished from this state.
  function shuffleSolvable(s, rand) {
    const keyQ = q => q.map(b => b.color + ':' + b.cap).join();
    if (s.status !== 'playing' || s.queue.length < 2 || new Set(s.queue.map(b => b.color + ':' + b.cap)).size < 2) return null;
    for (let tries = 0; tries < 24; tries++) {
      const order = shuffle(rand, s.queue.slice());
      if (keyQ(order) === keyQ(s.queue)) continue;
      if (solveState({ ...s, queue: order }, 3000)) return order;
    }
    return null;
  }

  const api = {
    LEVEL_VERSION, makeLevel, solve, solveState, shuffleSolvable, randomWinRate, naiveWins, carefulWins, carefulPick, naivePick,
    spec, intro, mulberry,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StopLevel = api;
})(typeof window !== 'undefined' ? window : globalThis);
