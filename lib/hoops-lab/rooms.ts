// Each room is a page at /hoops-lab/play/<id>. The same ids are in MODELS in public/arena/app.js.
export const ROOMS = [
  "shot-quality",
  "game-prediction",
  "trade-value",
  "play-clustering",
  "draft-projection",
] as const;

export type Room = (typeof ROOMS)[number];
