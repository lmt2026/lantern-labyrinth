// rng.js — deterministic seeded random numbers, so every maze is
// reproducible from its seed (levels, screenshots and tests all agree).

// Turn any string into a 32-bit seed (FNV-1a).
export function seedFromString(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// mulberry32: small, fast, good-enough distribution for maze carving.
export function makeRng(seed) {
  let state = (typeof seed === "string" ? seedFromString(seed) : seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (n) => Math.floor(next() * n);          // 0 .. n-1
  next.range = (lo, hi) => lo + next() * (hi - lo);  // lo .. hi
  next.pick = (arr) => arr[next.int(arr.length)];
  next.shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = next.int(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  next.chance = (p) => next() < p;
  return next;
}
