// A tiny seeded generator: every battle roll can be replayed from its seed,
// which is also what makes the staged screenshots deterministic.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    range(lo, hi) { return lo + next() * (hi - lo); },
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    chance(pct) { return next() * 100 < pct; },
    // Stable hash noise for tile decoration, independent of roll order.
    hash(x, y, salt = 0) {
      let h = (x * 374761393 + y * 668265263 + salt * 1274126177) >>> 0;
      h = (h ^ (h >> 13)) * 1274126177 >>> 0;
      return ((h ^ (h >> 16)) >>> 0) / 4294967296;
    },
  };
}
