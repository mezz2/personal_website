import { describe, expect, it } from "vitest";
import { ARTICLES, articleHref } from "./articles";
import { modeLinks } from "./mode";

describe("modeLinks", () => {
  it("pairs the Hoops Lab page with the whole arena", () => {
    expect(modeLinks("/hoops-lab")?.play).toBe("/hoops-lab/play");
  });

  it("pairs an article with its own room", () => {
    expect(modeLinks("/hoops-lab/shot-quality")?.play).toBe(
      "/hoops-lab/play/shot-quality",
    );
  });

  it("stays off every other page", () => {
    expect(modeLinks("/projects")).toBeNull();
    expect(modeLinks("/hoops-lab/nope")).toBeNull();
  });
});

describe("articleHref", () => {
  it("hides a draft in production only", () => {
    const { draft } = ARTICLES["shot-quality"]!;
    expect(articleHref("shot-quality", false)).toBe("/hoops-lab/shot-quality");
    expect(articleHref("shot-quality", true)).toBe(
      draft ? null : "/hoops-lab/shot-quality",
    );
  });

  it("has nothing to link before an article exists", () => {
    expect(articleHref("trade-value", false)).toBeNull();
  });
});
