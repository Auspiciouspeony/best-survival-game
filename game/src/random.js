// A small seeded random generator (mulberry32), so a screenshot seed always
// grows the same vale, and the same play always stages the same frame.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a generator. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one item from an array. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** A value that wobbles smoothly: used for fire flicker and water shimmer. */
export function wobble(time, speed, phase) {
  return Math.sin(time * speed + phase) * 0.5 + Math.sin(time * speed * 2.7 + phase * 2.1) * 0.5;
}
