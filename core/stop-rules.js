// 색깔 정류장 규칙: 누른 순서만으로 결정되는 순수 함수. 상태는 바꾸지 않고 새로 만든다.
// "무엇을 누를 수 있는가"(tappable/path)만 판 종류에 따라 다르고, 마차·대기 칸 부분은 다른 게임과 같이 쓴다.
// 비밀 문: 문 칸에는 문 앞 학생(cells 값)이 서 있고, 그가 떠나면 문 안 줄(gates[k].queue)의 다음 학생이 나온다.
// 줄이 비면 그 칸은 닫힌 문(SHUT)이 된다. 문 칸은 지나갈 수 없다.
(function (root) {
  'use strict';
  const WALL = 7;
  const SHUT = 8;
  const CAPACITY = 3;
  const isPassenger = v => v >= 1 && v <= 6;

  // Empty cells connected to the exit (the edge above row 0) through empty cells.
  function reach(w, h, cells) {
    const seen = new Uint8Array(w * h);
    const stack = [];
    for (let x = 0; x < w; x++) if (cells[x] === 0) { seen[x] = 1; stack.push(x); }
    while (stack.length) {
      const i = stack.pop(), x = i % w;
      const nb = [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1];
      for (const j of nb) if (j >= 0 && j < w * h && !seen[j] && cells[j] === 0) { seen[j] = 1; stack.push(j); }
    }
    return seen;
  }

  function tappableIn(w, h, cells) {
    const seen = reach(w, h, cells);
    const out = [];
    for (let i = 0; i < w * h; i++) {
      if (!isPassenger(cells[i])) continue;
      const x = i % w;
      if (i < w || seen[i - w] || (i + w < w * h && seen[i + w]) || (x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1])) out.push(i);
    }
    return out;
  }

  const tappable = s => tappableIn(s.w, s.h, s.cells);

  // Shortest walk from a tappable passenger to the top row through empty cells: [idx, ..., top-row cell].
  function path(s, idx) {
    const { w, h, cells } = s;
    if (!isPassenger(cells[idx]) || !tappable(s).includes(idx)) return [];
    const from = new Int32Array(w * h).fill(-2);
    from[idx] = -1;
    const q = [idx];
    for (let k = 0; k < q.length; k++) {
      const i = q[k];
      if (i < w) {
        const out = [];
        for (let j = i; j !== -1; j = from[j]) out.push(j);
        return out.reverse();
      }
      const x = i % w;
      for (const j of [i - w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i + w]) {
        if (j >= 0 && j < w * h && from[j] === -2 && cells[j] === 0) { from[j] = i; q.push(j); }
      }
    }
    return [];
  }

  const reveal = (w, h, cells, hidden) => {
    const open = tappableIn(w, h, cells);
    if (!open.some(i => hidden[i])) return hidden;
    const next = hidden.slice();
    for (const i of open) next[i] = false;
    return next;
  };

  // A full carriage leaves and the next one arrives; waiting passengers of its colour board in arrival order.
  // bus = { color, cap, seated }, queue = [{ color, cap }].
  function settle(bus, queue, waiting) {
    let departed = 0;
    while (bus && bus.seated >= bus.cap) {
      departed++;
      if (!queue.length) { bus = null; break; }
      const { color, cap } = queue[0];
      queue = queue.slice(1);
      let seated = 0;
      const rest = [];
      for (const c of waiting) {
        if (c === color && seated < cap) seated++;
        else rest.push(c);
      }
      waiting = rest;
      bus = { color, cap, seated };
    }
    return { bus, queue, waiting, departed };
  }

  const gateAt = (gates, idx) => gates.findIndex(g => g.idx === idx);

  function create(level) {
    const cells = level.cells.slice();
    const caps = level.caps || level.buses.map(() => CAPACITY);
    const line = level.buses.map((color, k) => ({ color, cap: caps[k] }));
    const gates = (level.gates || []).map(g => ({ idx: g.idx, queue: g.queue.slice() }));
    const left = cells.filter(isPassenger).length + gates.reduce((n, g) => n + g.queue.length, 0);
    const bus = line.length ? { ...line[0], seated: 0 } : null;
    return {
      w: level.w, h: level.h, cells, gates,
      hidden: reveal(level.w, level.h, cells, (level.hidden || cells.map(() => false)).slice()),
      queue: line.slice(1), bus, waiting: [], slots: level.slots || 5, preview: level.preview || 2,
      moves: 0, status: left === 0 && !bus ? 'won' : 'playing', lastMove: null,
      left, prev: null, extraSlot: false, shuffled: false, peek: {},
    };
  }

  // Colour counts match the carriages (sum of capacities per colour) and waiting never holds the current colour after
  // settle, so the current colour is always still somewhere (courtyard or a gate); walls and gates never seal anyone in
  // (the generator checks this), so the only way to lose is to overflow the waiting slots.
  function tap(s, idx) {
    if (s.status !== 'playing') return s;
    const color = s.cells[idx];
    if (!isPassenger(color) || !tappable(s).includes(idx)) return s;
    const cells = s.cells.slice();
    let gates = s.gates, stepOut = 0;
    const k = gateAt(gates, idx);
    if (k >= 0) {
      const q = gates[k].queue;
      cells[idx] = q.length ? q[0] : SHUT;
      stepOut = q.length ? q[0] : 0;
      gates = gates.slice();
      gates[k] = { idx, queue: q.slice(1) };
    } else cells[idx] = 0;
    let { bus, waiting } = s, to, status = 'playing';
    if (bus && bus.color === color) { bus = { ...bus, seated: bus.seated + 1 }; to = 'bus'; }
    else if (waiting.length >= s.slots) { status = 'lost'; to = 'overflow'; }
    else { waiting = waiting.concat(color); to = 'wait'; }
    const settled = status === 'lost' ? { bus, queue: s.queue, waiting, departed: 0 } : settle(bus, s.queue, waiting);
    const left = s.left - 1;
    if (status === 'playing' && left === 0 && !settled.waiting.length && !settled.bus) status = 'won';
    return {
      ...s, cells, gates, hidden: reveal(s.w, s.h, cells, s.hidden),
      bus: settled.bus, queue: settled.queue, waiting: settled.waiting,
      moves: s.moves + 1, status, left,
      lastMove: { idx, color, to, departed: settled.departed, gate: k >= 0, stepOut },
      prev: s.prev ? { ...s, prev: null } : s,
    };
  }

  const withExtraSlot = s => (s.status !== 'playing' || s.extraSlot ? s : { ...s, slots: s.slots + 1, extraSlot: true });

  function undo(s) {
    if (s.status !== 'playing' || !s.prev) return s;
    return { ...s.prev, slots: s.slots, extraSlot: s.extraSlot, shuffled: s.shuffled, peek: s.peek, prev: null, lastMove: null };
  }

  // Peeking at a gate: peek[idx] = how many students at the back of its queue are still unknown. Counting from the back
  // keeps the answer right as students step out (and step back in on undo). Only the next two are ever shown.
  const PEEK = 2;
  function peeked(s, k) {
    const g = s.gates[k], back = (s.peek || {})[g.idx];
    return back === undefined ? [] : g.queue.slice(0, Math.min(PEEK, Math.max(0, g.queue.length - back)));
  }
  const peekable = s => (s.status !== 'playing' ? [] : s.gates.filter((g, k) => peeked(s, k).length < Math.min(PEEK, g.queue.length)).map(g => g.idx));
  function peekGate(s, idx) {
    if (!peekable(s).includes(idx)) return s;
    const q = s.gates[gateAt(s.gates, idx)].queue;
    return { ...s, peek: { ...s.peek, [idx]: Math.max(0, q.length - PEEK) } };
  }

  const carKey = b => b.color + ':' + b.cap;
  const sameBag = (a, b) => a.length === b.length && a.map(carKey).sort().join() === b.map(carKey).sort().join();
  function reshuffleQueue(s, order) {
    if (s.status !== 'playing' || s.shuffled || !Array.isArray(order) || !sameBag(order, s.queue) || order.map(carKey).join() === s.queue.map(carKey).join()) return s;
    return { ...s, queue: order.map(b => ({ color: b.color, cap: b.cap })), shuffled: true, prev: null };
  }

  const api = { WALL, SHUT, CAPACITY, isPassenger, create, tappable, tappableIn, path, tap, withExtraSlot, undo, reshuffleQueue, settle, peeked, peekable, peekGate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StopRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
