import { ROOMS } from "./rooms";

export const PLAY = "/hoops-lab/play";

export type ModeLinks = { read: string; play: string };

// Null means the page has no Read and Play sides. The arena has its own copy of this switch.
export function modeLinks(pathname: string): ModeLinks | null {
  if (pathname === "/hoops-lab") return { read: pathname, play: PLAY };
  const room = ROOMS.find((id) => pathname === `/hoops-lab/${id}`);
  return room ? { read: pathname, play: `${PLAY}/${room}` } : null;
}
