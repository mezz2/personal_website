import * as model from "@/public/arena/model.js";

export type Shot = {
  dist: number;
  angle: number;
  def: number;
  type: string;
  clock: number;
};
export type LoggedShot = Shot & { id: string; made: number };
export type Bin = { n: number; x: number; y: number };

// The arena is plain JavaScript served from public/, so its model gets its types here.
export const predict = model.predict as (shot: Shot) => {
  p: number;
  parts: Record<string, number>;
};
export const SHOTS = model.SHOTS as LoggedShot[];
export const TYPES = model.TYPES as string[];
export const byId = model.byId as (id: string) => LoggedShot | undefined;
export const loss = model.loss as (p: number, made: number) => number;
export const mean = model.mean as (values: number[]) => number;
export const bins = model.bins as <K extends string>(
  rows: (Record<K, number> & { y: number })[],
  key: K,
  n?: number,
) => Bin[];

export function autoType(dist: number) {
  if (dist <= 6) return "Layup";
  if (dist <= 12) return "Floater";
  return dist < 22 ? "Pull-up jumper" : "Catch and shoot";
}
