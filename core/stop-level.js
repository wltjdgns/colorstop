// 스테이지 만들기와 풀이기. 같은 번호는 늘 같은 판이다.
(function (root) {
  'use strict';
  const Rules = typeof module !== 'undefined' && module.exports ? require('./stop-rules.js') : root.StopRules;
  const LEVEL_VERSION = 1;
  const WALL = 7, CAP = 3, SLOTS = 5;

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

  // Size, colours and special pieces by stage.
  function spec(n) {
    return {
      w: Math.min(9, 5 + Math.floor((n - 1) / 5)),
      h: Math.min(11, 5 + Math.floor((n - 1) / 3)),
      colors: n <= 4 ? 3 : n <= 8 ? 4 : n <= 17 ? 5 : 6,
      walls: n < 4 ? 0 : Math.min(0.14, 0.03 + (n - 4) * 0.005),
      corridor: n >= 8 && n % 2 === 0,
      hidden: n < 6 ? 0 : Math.min(0.35, 0.1 + (n - 6) * 0.01),
      // buried targets the intended order has to dig out; every fifth stage is a breather without one
      digs: n < 10 || n % 5 === 0 ? 0 : n < 30 || n % 3 ? 1 : 2,
      depth: n < 40 ? 1 : 2,
      keep: n < 30 ? 3 : 4,
      people: [9, 12, 12, 18, 24][n - 1] || 999,
    };
  }

  // ---- lean simulation shared by the solver and the test players ----
  // st: { cells: Uint8Array, qi, seated, waiting: number[], left }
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

  function leanFrom(s) {
    const buses = s.bus ? [s.bus.color, ...s.queue] : [];
    return { G: { w: s.w, h: s.h, buses, slots: s.slots }, st: { cells: Uint8Array.from(s.cells), qi: 0, seated: s.bus ? s.bus.seated : 0, waiting: s.waiting.slice(), left: s.left } };
  }

  // null = the waiting slots overflowed
  function leanTap(G, st, idx) {
    const c = st.cells[idx], nb = G.buses.length;
    const cells = st.cells.slice();
    cells[idx] = 0;
    let qi = st.qi, seated = st.seated, waiting = st.waiting;
    if (qi < nb && G.buses[qi] === c) seated++;
    else { if (waiting.length >= G.slots) return null; waiting = waiting.concat(c); }
    while (qi < nb && seated === CAP) {
      qi++;
      seated = 0;
      if (qi < nb) {
        const col = G.buses[qi];
        if (waiting.includes(col)) {
          const rest = [];
          for (const x of waiting) { if (x === col && seated < CAP) seated++; else rest.push(x); }
          waiting = rest;
        }
      }
    }
    return { cells, qi, seated, waiting, left: st.left - 1 };
  }

  const keyOf = st => String.fromCharCode.apply(null, st.cells) + '|' + st.qi + ',' + st.seated + '|' + st.waiting.slice().sort().join('');

  // Depth-first search over tap orders with a memo of dead states; moves are ordered: current bus colour first,
  // then the colours whose bus comes soonest. Bounded by `limit` expanded nodes.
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
      for (const i of open) {
        const c = st.cells[i];
        if (c === cur) moves.push([0, i]);
        else if (!full) moves.push([1 + nextBus(st.qi, c), i]);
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

  const SOLVE_LIMIT = 4000;
  function solveState(s, limit = SOLVE_LIMIT) {
    if (s.status === 'won') return [];
    if (s.status !== 'playing') return null;
    const { G, st } = leanFrom(s);
    return search(G, st, limit);
  }
  const solve = (level, limit) => solveState(Rules.create(level), limit);

  // ---- test players ----
  function randomPlay(G, st, rand) {
    while (st && st.left > 0) {
      const open = openIn(G.w, G.h, st.cells);
      st = leanTap(G, st, open[Math.floor(rand() * open.length)]);
    }
    return !!st;
  }
  function randomWinRate(level, games, seed = 1) {
    const rand = mulberry(seed);
    const { G, st } = leanFrom(Rules.create(level));
    let won = 0;
    for (let g = 0; g < games; g++) if (randomPlay(G, st, rand)) won++;
    return won / games;
  }

  // Current bus colour, else the next bus colour, else the colour needed soonest; ties go to the cell nearest the exit.
  function greedyWins(level) {
    const { G } = leanFrom(Rules.create(level));
    let { st } = leanFrom(Rules.create(level));
    const nb = G.buses.length;
    while (st && st.left > 0) {
      const open = openIn(G.w, G.h, st.cells);
      let best = -1, bestScore = Infinity;
      for (const i of open) {
        const c = st.cells[i];
        let d = 99;
        for (let k = st.qi; k < nb; k++) if (G.buses[k] === c) { d = k - st.qi; break; }
        if (d < bestScore) { bestScore = d; best = i; }
      }
      st = leanTap(G, st, best);
    }
    return !!st;
  }

  // ---- construction ----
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
    return sealed(w, h, cells) ? null : cells;
  }

  function sealed(w, h, cells) {
    const n = w * h, seen = new Uint8Array(n), q = [];
    for (let x = 0; x < w; x++) if (cells[x] !== WALL) { seen[x] = 1; q.push(x); }
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % w;
      for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
        if (j >= 0 && j < n && !seen[j] && cells[j] !== WALL) { seen[j] = 1; q.push(j); }
      }
    }
    for (let i = 0; i < n; i++) if (cells[i] !== WALL && !seen[i]) return true;
    return false;
  }

  // Cheapest way (fewest passengers to remove first) from the exit to each cell, with the blocking cells on the way.
  function digCosts(w, h, todo) {
    const n = w * h, cost = new Int32Array(n).fill(1e9), from = new Int32Array(n).fill(-1);
    const dq = [];
    for (let x = 0; x < w; x++) if (todo[x] !== WALL) { cost[x] = 0; dq.push(x); }
    // ponytail: plain Bellman-style relaxation; boards are at most 99 cells
    for (let changed = true; changed;) {
      changed = false;
      for (let i = 0; i < n; i++) {
        if (todo[i] === WALL || cost[i] >= 1e9) continue;
        const step = cost[i] + (todo[i] === 1 ? 1 : 0), x = i % w;
        for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
          if (j >= 0 && j < n && todo[j] !== WALL && step < cost[j]) { cost[j] = step; from[j] = i; changed = true; }
        }
      }
    }
    return { cost, from };
  }

  // Walks a removal order through the board and paints each passenger as it is removed, so that order wins:
  // mostly the current bus colour, sometimes a buried target whose blockers are painted with upcoming colours.
  function paint(sp, wallsCells, rand) {
    const { w, h } = sp, n = w * h;
    const open = [];
    for (let i = 0; i < n; i++) if (wallsCells[i] !== WALL) open.push(i);
    const total = Math.min(sp.people, Math.floor(open.length / 3) * 3);
    const cells = wallsCells.slice();
    // The spare cells stay empty, taken from the top rows (a few spare cells in the top row, at random).
    const spare = open.length - total;
    const empties = spare < w ? shuffle(rand, open.filter(i => i < w)).slice(0, spare) : open.slice(0, spare);
    const todo = new Uint8Array(n);
    for (const i of open) todo[i] = empties.includes(i) ? 0 : 1;
    for (let i = 0; i < n; i++) if (cells[i] === WALL) todo[i] = WALL;
    const buses = [];
    const per = total / 3;
    for (let k = 0; k < per; k++) buses.push(1 + (k % sp.colors));
    shuffle(rand, buses);
    const budget = new Array(7).fill(0);
    for (const b of buses) budget[b] += 3;
    const G = { w, h, buses, slots: SLOTS };
    let st = { cells: new Uint8Array(n), qi: 0, seated: 0, waiting: [], left: total };
    const order = [];
    let digsLeft = sp.digs;
    const digFrom = new Set();
    while (digFrom.size < sp.digs && total > 12) digFrom.add(3 + Math.floor(rand() * (total - 9)));
    const digStart = Math.min(...digFrom);
    const take = (i, c) => {
      todo[i] = 0;
      cells[i] = c;
      budget[c]--;
      st = leanTap(G, { ...st, cells: Uint8Array.of(c) }, 0);
      st.cells = null;
      order.push(i);
    };
    const playOpen = () => openIn(w, h, todo);
    while (order.length < total) {
      const cur = buses[st.qi];
      const room = sp.keep - st.waiting.length;
      const others = [1, 2, 3, 4, 5, 6].filter(c => c !== cur && budget[c] > 0);
      let done = false;
      if (digsLeft > 0 && room > 0 && others.length && order.length >= digStart && (digFrom.has(order.length) || digsLeft > [...digFrom].filter(k => k > order.length).length)) {
        const { cost, from } = digCosts(w, h, todo);
        const frontier = new Set(playOpen());
        const targets = [];
        for (let i = 0; i < n; i++) if (todo[i] === 1 && !frontier.has(i) && cost[i] >= 1 && cost[i] <= Math.min(room, sp.depth || 9)) targets.push(i);
        if (targets.length) {
          const t = pick(rand, targets);
          const path = [];
          for (let j = from[t]; j >= 0; j = from[j]) if (todo[j] === 1) path.push(j);
          path.reverse();
          for (const j of path) {
            const choices = [1, 2, 3, 4, 5, 6].filter(c => c !== buses[st.qi] && budget[c] > 0);
            if (!choices.length || st.waiting.length >= sp.keep) break;
            // upcoming colours board sooner and free the slot again
            const soon = choices.filter(c => buses.indexOf(c, st.qi + 1) >= 0 && buses.indexOf(c, st.qi + 1) <= st.qi + 3);
            take(j, pick(rand, soon.length && rand() < 0.7 ? soon : choices));
          }
          if (openIn(w, h, todo).includes(t)) { take(t, buses[st.qi]); done = true; digsLeft--; }
        }
      }
      if (!done) take(pick(rand, playOpen()), buses[st.qi]);
    }
    const hidden = cells.map((v, i) => i >= w && v >= 1 && v <= 6 && rand() < sp.hidden);
    return { w, h, cells, hidden, buses, capacity: CAP, slots: SLOTS, order };
  }

  // Each colour has exactly three passengers per bus of that colour, so the current bus's colour can never run out.
  function checkCounts(lv) {
    for (let c = 1; c <= 6; c++) {
      if (lv.cells.filter(v => v === c).length !== 3 * lv.buses.filter(b => b === c).length) throw new Error('colour count mismatch ' + c);
    }
    if (sealed(lv.w, lv.h, lv.cells)) throw new Error('sealed passenger');
  }

  const RANDOM_GAMES = 60;
  // Stages 1-3 keep the candidate a random player wins most; from 6 the one it loses most.
  function makeLevel(n) {
    const sp = api.spec(n);
    let best = null, bestScore = -1;
    for (let attempt = 0; attempt < 40; attempt++) {
      const rand = mulberry(seedOf(LEVEL_VERSION, n, attempt));
      const walls = layout(sp, rand);
      if (!walls) continue;
      const lv = paint(sp, walls, rand);
      delete lv.order;
      checkCounts(lv);
      if (!solve(lv)) continue;
      if (n === 4 || n === 5) return lv;
      const rate = randomWinRate(lv, n <= 3 ? 200 : RANDOM_GAMES, seedOf(n, attempt, 7));
      const score = n <= 3 ? rate : 1 - rate;
      if (score > bestScore) { best = lv; bestScore = score; }
      if (score >= 0.85) break;
    }
    if (!best) throw new Error('no level for stage ' + n);
    return best;
  }

  // A different order of the buses still to come that can be finished from this state.
  function shuffleSolvable(s, rand) {
    if (s.status !== 'playing' || s.queue.length < 2 || new Set(s.queue).size < 2) return null;
    for (let tries = 0; tries < 24; tries++) {
      const order = shuffle(rand, s.queue.slice());
      if (order.join() === s.queue.join()) continue;
      if (solveState({ ...s, queue: order }, 1500)) return order;
    }
    return null;
  }

  const api = { LEVEL_VERSION, makeLevel, solve, solveState, shuffleSolvable, randomWinRate, greedyWins, spec, mulberry };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StopLevel = api;
})(typeof window !== 'undefined' ? window : globalThis);
