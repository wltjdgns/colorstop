(function (root) {
  const fresh = () => ({ level: 1, playCount: 0 });

  // Winning the open stage opens the next one; every finished stage counts as a play.
  const applyResult = (p, r) => ({
    level: r.won && r.level === p.level ? p.level + 1 : p.level,
    playCount: p.playCount + 1,
  });

  const int = (v, lo, hi, dflt) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : dflt);
  function normalize(x) {
    const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    return { level: int(o.level, 1, 1e6, 1), playCount: int(o.playCount, 0, Number.MAX_SAFE_INTEGER, 0) };
  }

  const api = { fresh, applyResult, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StopProgress = api;
})(typeof window !== 'undefined' ? window : globalThis);
