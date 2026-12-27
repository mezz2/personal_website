import { describe, expect, it } from "vitest";
import { averageLoss, clearedResults, parseResults } from "./results";
import { SHOTS, TYPES, autoType, bins, loss, predict } from "./xfg";

const shot = { dist: 18, angle: 0, def: 4, type: "Pull-up jumper", clock: 12 };

// These describe any xFG model, so they should still pass once the trained one replaces the placeholder.
describe("xFG model", () => {
  it("returns a probability for every shot in the set", () => {
    for (const s of SHOTS) {
      const { p } = predict(s);
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThan(1);
      expect(TYPES).toContain(s.type);
    }
  });

  it("likes an open shot more than a contested one", () => {
    expect(predict({ ...shot, def: 8 }).p).toBeGreaterThan(
      predict({ ...shot, def: 1 }).p,
    );
  });

  it("only suggests shot types the model knows", () => {
    for (const dist of [2, 6, 10, 18, 25, 31]) {
      expect(TYPES).toContain(autoType(dist));
    }
  });
});

describe("log loss", () => {
  it("scores a coin flip at 0.693 either way", () => {
    expect(loss(0.5, 1)).toBeCloseTo(0.693, 3);
    expect(loss(0.5, 0)).toBeCloseTo(0.693, 3);
  });

  it("never becomes infinite", () => {
    expect(loss(0, 1)).toBeCloseTo(-Math.log(0.01));
  });
});

describe("bins", () => {
  it("averages predictions and makes within each group", () => {
    const rows = [
      { p: 0.1, y: 0 },
      { p: 0.9, y: 1 },
      { p: 0.98, y: 0 },
    ];
    const [low, high] = bins(rows, "p");
    expect(low).toEqual({ n: 1, x: 0.1, y: 0 });
    expect(high.n).toBe(2);
    expect(high.x).toBeCloseTo(0.94);
    expect(high.y).toBe(0.5);
  });
});

describe("saved results", () => {
  const good = { id: SHOTS[0].id, g: 0.6 };

  it("reads what the arena saved and drops anything malformed", () => {
    const raw = JSON.stringify({
      done: [good, { id: "gone", g: 0.5 }, { id: good.id, g: 7 }, null],
      cur: null,
    });
    const calls = parseResults(raw);
    expect(calls).toHaveLength(1);
    expect(averageLoss(calls, "guess")).toBeCloseTo(loss(0.6, SHOTS[0].made));
  });

  it("survives empty or broken storage", () => {
    expect(parseResults(null)).toEqual([]);
    expect(parseResults("{oops")).toEqual([]);
    expect(parseResults('{"done":3}')).toEqual([]);
  });

  it("clears finished rounds but keeps the one in progress", () => {
    const cur = { ids: [good.id], g: [] };
    expect(
      JSON.parse(clearedResults(JSON.stringify({ done: [good], cur }))),
    ).toEqual({ done: [], cur });
  });
});
