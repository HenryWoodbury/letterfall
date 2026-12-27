export type Rng = () => number;

// A random item, or undefined from an empty list; always draws one number.
export const pick = <T>(rng: Rng, items: ArrayLike<T>): T | undefined =>
  items[Math.floor(rng() * items.length)];

// mulberry32: the same seed yields the same sequence in [0, 1).
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
