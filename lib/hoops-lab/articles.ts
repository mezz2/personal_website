import { isPostVisible, type PostMeta } from "@/lib/post-meta";
import type { Room } from "./rooms";

// An article is linked from Hoops Lab as soon as its draft flag is off.
export const ARTICLES: Partial<Record<Room, PostMeta>> = {
  "shot-quality": {
    title: "Shot Quality Model",
    date: "2026-12-27",
    draft: true,
    summary:
      "How much better or worse is a player shooting than expected, given shot difficulty? A draft write-up of an expected field goal model.",
  },
};

export function articleHref(room: Room, isProduction: boolean): string | null {
  const meta = ARTICLES[room];
  return meta && isPostVisible(meta, isProduction) ? `/hoops-lab/${room}` : null;
}
