import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { VERSION } from "@/public/arena/assets.js";
import { ROOMS } from "./rooms";

const root = join(process.cwd(), "public/arena");
const read = (path: string) => readFileSync(join(root, path));
const scripts = readdirSync(root).filter((name) => name.endsWith(".js"));

describe("arena files", () => {
  it("bumps the asset version when a cached file changes", () => {
    const hash = createHash("sha256");
    for (const name of readdirSync(join(root, "assets")).sort()) {
      hash.update(name).update(read(`assets/${name}`));
    }
    expect(VERSION, "Set VERSION in public/arena/assets.js to this value").toBe(
      hash.digest("hex").slice(0, 10),
    );
  });

  it("gives every model in the arena its own path", () => {
    const models = read("app.js").toString().split("export const MODELS")[1];
    const ids = [...models.split("\n];")[0].matchAll(/\bid: "([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(ids).toEqual([...ROOMS]);
  });

  it("loads nothing from other sites", () => {
    for (const name of ["index.html", ...scripts]) {
      const urls =
        read(name)
          .toString()
          .match(/https?:\/\/[^\s"'`)]+/g) ?? [];
      expect(
        urls.filter((url) => !url.startsWith("https://rileymezz.com/")),
        name,
      ).toEqual([]);
    }
  });

  it("only imports modules that exist", () => {
    const vendor = "vendor/three-0.170.0/addons/";
    for (const name of scripts) {
      const source = read(name).toString();
      for (const [, path] of source
        .matchAll(
          /(?:from|import)\s*\(?\s*["'](\.\/|three\/addons\/)([^"']+\.js)["']/g,
        )
        .map((m) => [m[0], (m[1] === "./" ? "" : vendor) + m[2]] as const)) {
        expect(existsSync(join(root, path)), `${name} imports ${path}`).toBe(
          true,
        );
      }
    }
  });
});
