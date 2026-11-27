/** Deterministic randomness helpers for the mock TikTok server. */

/** 32-bit FNV-1a hash of a string. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Uniform [0,1) derived from a key — same key, same value, forever. */
export function unit(...parts: (string | number)[]): number {
  return hashString(parts.join("|")) / 0x1_0000_0000;
}

/** Mulberry32 seeded PRNG. */
export function prng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    pick: <T>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)]!,
    chance: (p: number) => next() < p,
    /** Log-normal-ish sample between min and max, skewed to small values. */
    skewed: (min: number, max: number, skew = 2.6) => min + (max - min) * Math.pow(next(), skew),
  };
}
