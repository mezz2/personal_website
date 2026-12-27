// The one file to replace when the real xFG model is trained.
// Keep predict(shot) -> { p, parts } and SHOTS in the same shape and everything else keeps working.
//
// shot = { id, dist (feet), angle (degrees, 0 = straight on, minus = left, plus = right),
//          def (feet to nearest defender), type, clock (seconds on shot clock), made (0 or 1) }

export const PLACEHOLDER = true;

const TYPE = {
  Layup: 0.16,
  Floater: -0.12,
  "Pull-up jumper": -0.1,
  "Catch and shoot": 0.14,
  Fadeaway: -0.34,
};
export const TYPES = Object.keys(TYPE);
const sig = (z) => 1 / (1 + Math.exp(-z));
const distTerm = (d) =>
  1.55 * Math.exp(-d / 4.6) -
  0.021 * Math.max(0, d - 14) -
  0.055 * Math.max(0, d - 26);
const BASE = -0.42;

// Hand-written formula standing in for a fitted logistic regression.
export function predict(s) {
  const parts = {
    Distance: distTerm(s.dist) - distTerm(9),
    Defender: 0.1 * (Math.min(s.def, 9) - 4.2),
    "Shot type": TYPE[s.type] ?? 0,
    "Shot clock": s.clock < 4 ? -0.24 : 0,
    Corner: s.dist > 21 && Math.abs(s.angle) > 68 ? 0.09 : 0,
  };
  const z =
    BASE + distTerm(9) + Object.values(parts).reduce((a, b) => a + b, 0);
  return { p: sig(z), parts };
}

// Simulated shots. Each result is drawn from the formula plus noise it cannot see,
// so the placeholder model is good but not perfect.
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(2026),
  pick = (a) => a[Math.floor(r() * a.length)],
  gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r());
function make(id, zone) {
  let dist,
    angle = Math.round((r() * 2 - 1) * 78),
    type;
  if (zone === "rim") {
    dist = 2 + r() * 4;
    type = "Layup";
  } else if (zone === "short") {
    dist = 7 + r() * 5;
    type = pick(["Floater", "Floater", "Fadeaway"]);
  } else if (zone === "mid") {
    dist = 13 + r() * 7;
    type = pick([
      "Pull-up jumper",
      "Pull-up jumper",
      "Fadeaway",
      "Catch and shoot",
    ]);
  } else if (zone === "corner") {
    dist = 22 + r() * 0.8;
    angle = pick([-1, 1]) * Math.round(80 + r() * 6);
    type = "Catch and shoot";
  } else {
    dist = 24 + r() * 4;
    angle = Math.round((r() * 2 - 1) * 58);
    type = pick(["Catch and shoot", "Catch and shoot", "Pull-up jumper"]);
  }
  const s = {
    id,
    dist: Math.round(dist),
    angle,
    type,
    def: Math.round((1.5 + r() * r() * 9) * 2) / 2,
    clock: r() < 0.18 ? 1 + Math.floor(r() * 3) : 5 + Math.floor(r() * 17),
  };
  const p = predict(s).p,
    z = Math.log(p / (1 - p)) + 0.38 * gauss();
  s.made = r() < sig(z) ? 1 : 0;
  return s;
}
const ZONES = ["rim", "rim", "short", "mid", "mid", "corner", "three", "three"];
export const SHOTS = Array.from({ length: 80 }, (_, i) =>
  make("s" + i, ZONES[i % 8]),
);
export const zone = (s) =>
  s.dist <= 6
    ? "At the rim"
    : s.dist <= 12
      ? "Short range"
      : s.dist < 22
        ? "Mid-range"
        : Math.abs(s.angle) > 68
          ? "Corner three"
          : "Three-pointer";

// A round: ten shots, always a mix of distances.
export function round(avoid = new Set()) {
  const pool = SHOTS.filter((s) => !avoid.has(s.id)),
    src = pool.length >= 20 ? pool : SHOTS,
    out = [];
  const take = (f, n) => {
    const c = src.filter((s) => f(s) && !out.includes(s));
    while (n-- && c.length)
      out.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]);
  };
  take((s) => s.dist <= 6, 2);
  take((s) => s.dist > 6 && s.dist <= 12, 1);
  take((s) => s.dist > 12 && s.dist < 22, 3);
  take((s) => s.dist >= 22, 4);
  take(() => true, 10 - out.length);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.map((s) => s.id);
}
export const byId = (id) => SHOTS.find((s) => s.id === id);

// Log loss for one prediction. Guesses are held between 1% and 99% so no miss is infinitely bad.
export const loss = (p, made) => {
  p = Math.min(0.99, Math.max(0.01, p));
  return -Math.log(made ? p : 1 - p);
};
export const mean = (a) =>
  a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
export function bins(rows, key, n = 5) {
  return Array.from({ length: n }, (_, i) =>
    rows.filter((x) => Math.min(n - 1, Math.floor(x[key] * n)) === i),
  )
    .map((b) => ({
      n: b.length,
      x: mean(b.map((q) => q[key])),
      y: mean(b.map((q) => q.y)),
    }))
    .filter((b) => b.n);
}
