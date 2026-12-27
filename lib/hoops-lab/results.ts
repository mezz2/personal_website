import { byId, loss, mean, predict } from "./xfg";

// Written by public/arena/app.js after each ten-shot round.
export const RESULTS_KEY = "hoopslab-v1";
export const TRY_SHOT_KEY = "hoopslab-try";

export type Call = { guess: number; model: number; y: number };

export function parseResults(raw: string | null): Call[] {
  if (!raw) return [];
  try {
    const { done } = JSON.parse(raw) as { done?: unknown };
    if (!Array.isArray(done)) return [];
    return done.flatMap((item: { id?: unknown; g?: unknown } | null) => {
      const shot = byId(String(item?.id));
      const guess = item?.g;
      if (!shot || typeof guess !== "number" || guess < 0 || guess > 1) {
        return [];
      }
      return [{ guess, model: predict(shot).p, y: shot.made }];
    });
  } catch {
    return [];
  }
}

export function clearedResults(raw: string | null): string {
  try {
    return JSON.stringify({ ...JSON.parse(raw ?? "{}"), done: [] });
  } catch {
    return JSON.stringify({ done: [], cur: null });
  }
}

export function averageLoss(calls: Call[], who: "guess" | "model") {
  return mean(calls.map((call) => loss(call[who], call.y)));
}
