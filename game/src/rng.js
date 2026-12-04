// rng.js — one job: a small seeded random generator so the starfield,
// nebula and surface details render the same way on every load.
// mulberry32 is a tiny public-domain-style PRNG algorithm; the code here
// is written for this game.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Build a deterministic scatter of points inside a disc of the given radius.
export function scatterPoints(rand, count, radius) {
  const points = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * radius;
    points.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      size: 0.7 + rand() * 2.2,
      bright: 0.45 + rand() * 0.55,
      twinkle: rand() * Math.PI * 2,
    });
  }
  return points;
}

// A few soft nebula blobs, fixed once per seed.
export function nebulaBlobs(rand, count, radius) {
  const blobs = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 600 + rand() * (radius - 900);
    blobs.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      r: 320 + rand() * 520,
      hue: [262, 198, 24, 318, 172][i % 5],
      alpha: 0.07 + rand() * 0.07,
    });
  }
  return blobs;
}
