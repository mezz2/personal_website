// Files in assets/ are cached for a year, so their address carries a fingerprint of their contents.
// lib/hoops-lab/arena.test.ts fails and prints the new value when an asset changes.
export const VERSION = "c653e0ee63";
export const asset = (name) =>
  new URL(`./assets/${name}?v=${VERSION}`, import.meta.url).href;
