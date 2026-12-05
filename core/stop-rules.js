// 색깔 정류장 규칙: 누른 순서만으로 결정되는 순수 함수. 상태는 바꾸지 않고 새로 만든다.
// "무엇을 누를 수 있는가"(tappable/path)만 판 종류에 따라 다르고, 버스·대기 칸 부분은 다른 게임과 같이 쓴다.
(function (root) {
  'use strict';
  const WALL = 7;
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

  // A full bus leaves and the next one arrives; waiting passengers of its colour board in arrival order.
  function settle(bus, queue, waiting) {
    let departed = 0;
    while (bus && bus.seated >= CAPACITY) {
      departed++;
      if (!queue.length) { bus = null; break; }
      const color = queue[0];
      queue = queue.slice(1);
      let seated = 0;
      const rest = [];
      for (const c of waiting) {
        if (c === color && seated < CAPACITY) seated++;
        else rest.push(c);
      }
      waiting = rest;
      bus = { color, seated };
    }
    return { bus, queue, waiting, departed };
  }

  function create(level) {
    const cells = level.cells.slice();
    const buses = level.buses.slice();
    const left = cells.filter(isPassenger).length;
    const bus = buses.length ? { color: buses[0], seated: 0 } : null;
    return {
      w: level.w, h: level.h, cells,
      hidden: reveal(level.w, level.h, cells, (level.hidden || cells.map(() => false)).slice()),
      queue: buses.slice(1), bus, waiting: [], slots: level.slots || 5,
      moves: 0, status: left === 0 && !bus ? 'won' : 'playing', lastMove: null,
      left, prev: null, extraSlot: false, shuffled: false,
    };
  }

  // The colour of the current bus always still exists among the remaining passengers (counts match the buses and
  // waiting never holds the current colour after settle), and every passenger is connected to the exit by
  // non-wall cells (the generator checks this), so the only way to get stuck is to overflow the waiting slots.
  function tap(s, idx) {
    if (s.status !== 'playing') return s;
    const color = s.cells[idx];
    if (!isPassenger(color) || !tappable(s).includes(idx)) return s;
    const cells = s.cells.slice();
    cells[idx] = 0;
    let { bus, waiting } = s, to, status = 'playing';
    if (bus && bus.color === color) { bus = { color, seated: bus.seated + 1 }; to = 'bus'; }
    else if (waiting.length >= s.slots) { status = 'lost'; to = 'overflow'; }
    else { waiting = waiting.concat(color); to = 'wait'; }
    const settled = status === 'lost' ? { bus, queue: s.queue, waiting, departed: 0 } : settle(bus, s.queue, waiting);
    const left = s.left - 1;
    if (status === 'playing' && left === 0 && !settled.waiting.length && !settled.bus) status = 'won';
    return {
      ...s, cells, hidden: reveal(s.w, s.h, cells, s.hidden),
      bus: settled.bus, queue: settled.queue, waiting: settled.waiting,
      moves: s.moves + 1, status, left,
      lastMove: { idx, color, to, departed: settled.departed },
      prev: s.prev ? { ...s, prev: null } : s,
    };
  }

  const withExtraSlot = s => (s.status !== 'playing' || s.extraSlot ? s : { ...s, slots: s.slots + 1, extraSlot: true });

  function undo(s) {
    if (s.status !== 'playing' || !s.prev) return s;
    return { ...s.prev, slots: s.slots, extraSlot: s.extraSlot, shuffled: s.shuffled, prev: null, lastMove: null };
  }

  const sameBag = (a, b) => a.length === b.length && a.slice().sort().join() === b.slice().sort().join();
  function reshuffleQueue(s, order) {
    if (s.status !== 'playing' || s.shuffled || !Array.isArray(order) || !sameBag(order, s.queue) || order.join() === s.queue.join()) return s;
    return { ...s, queue: order.slice(), shuffled: true, prev: null };
  }

  const api = { WALL, CAPACITY, isPassenger, create, tappable, tappableIn, path, tap, withExtraSlot, undo, reshuffleQueue, settle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StopRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
