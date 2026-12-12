export type Magnitude = 1 | 2 | 3 | 4;

export interface Star {
  id: string;
  name: string;
  constellation: string;
  x: number;
  y: number;
  magnitude: Magnitude;
  dormant?: boolean;
  label?: { dx: number; dy: number; anchor?: "start" | "middle" | "end" };
  note: string;
  notes90d: number;
  lastNoted: string;
  links?: { label: string; href: string }[];
}

export interface Constellation {
  id: string;
  name: string;
  value: string;
  figure: string[][];
  title: { x: number; y: number; rotate?: number };
}

export const plate = {
  number: "I",
  observed: "12 December 2026",
  current: "mind",
};

export const constellations: Constellation[] = [
  {
    id: "workshop",
    name: "The Workshop",
    value: "Make the thing, then make it better.",
    figure: [["site", "hoops", "models", "projects"], ["hoops", "mind"]],
    title: { x: 205, y: 132, rotate: -4 },
  },
  {
    id: "library",
    name: "The Library",
    value: "Read widely, think slowly, write it down.",
    figure: [["books", "decisions", "writing", "analytics"], ["decisions", "clarity"]],
    title: { x: 690, y: 118, rotate: 3 },
  },
  {
    id: "body",
    name: "The Body",
    value: "Do hard things on purpose.",
    figure: [["training", "dunk", "running"], ["training", "sleep"]],
    title: { x: 980, y: 520, rotate: -6 },
  },
  {
    id: "hearth",
    name: "The Hearth",
    value: "Build a place worth coming home to.",
    figure: [["home", "catio", "cooking", "friends", "home"]],
    title: { x: 300, y: 610, rotate: 5 },
  },
];

export const bridges: [string, string][] = [
  ["analytics", "hoops"],
  ["dunk", "hoops"],
  ["writing", "mind"],
];

export const stars: Star[] = [
  {
    id: "site",
    name: "This site",
    constellation: "workshop",
    x: 150,
    y: 230,
    magnitude: 2,
    label: { dx: -12, dy: 4, anchor: "end" },
    note: "A home on the internet that I keep rebuilding. Paper, ink, one blue.",
    notes90d: 14,
    lastNoted: "2026-12-09",
    links: [{ label: "Landing", href: "/" }],
  },
  {
    id: "hoops",
    name: "Hoops Lab",
    constellation: "workshop",
    x: 290,
    y: 290,
    magnitude: 1,
    label: { dx: 16, dy: -10 },
    note: "Basketball, modelled. The place where the sport and the spreadsheets meet.",
    notes90d: 22,
    lastNoted: "2026-12-05",
    links: [{ label: "Hoops Lab", href: "/hoops-lab" }],
  },
  {
    id: "models",
    name: "Data models",
    constellation: "workshop",
    x: 245,
    y: 400,
    magnitude: 3,
    label: { dx: -12, dy: 4, anchor: "end" },
    note: "Why box scores lie, and what to build instead.",
    notes90d: 6,
    lastNoted: "2026-11-21",
  },
  {
    id: "projects",
    name: "Side projects",
    constellation: "workshop",
    x: 120,
    y: 440,
    magnitude: 3,
    label: { dx: 0, dy: 20, anchor: "middle" },
    note: "Small things, shipped. Most of them are excuses to learn something.",
    notes90d: 5,
    lastNoted: "2026-11-30",
    links: [{ label: "Projects", href: "/projects" }],
  },
  {
    id: "mind",
    name: "This chart",
    constellation: "workshop",
    x: 470,
    y: 360,
    magnitude: 2,
    label: { dx: 14, dy: 22 },
    note: "Thinking out loud about how to show a mind without curating it to death.",
    notes90d: 9,
    lastNoted: "2026-12-12",
  },
  {
    id: "books",
    name: "Books",
    constellation: "library",
    x: 600,
    y: 200,
    magnitude: 2,
    label: { dx: -12, dy: 4, anchor: "end" },
    note: "The shelf: what I'm reading, what stuck, what I'd hand to a friend.",
    notes90d: 11,
    lastNoted: "2026-12-07",
    links: [{ label: "The shelf", href: "/books" }],
  },
  {
    id: "decisions",
    name: "Decision-making",
    constellation: "library",
    x: 720,
    y: 250,
    magnitude: 2,
    label: { dx: -12, dy: -8, anchor: "end" },
    note: "Kahneman has me noticing every lazy assumption I make.",
    notes90d: 10,
    lastNoted: "2026-12-10",
    links: [{ label: "Reading now", href: "/books" }],
  },
  {
    id: "writing",
    name: "Writing",
    constellation: "library",
    x: 800,
    y: 340,
    magnitude: 1,
    label: { dx: 21, dy: 4 },
    note: "A notebook habit, started this month. Clarity comes from the pen, not the head.",
    notes90d: 19,
    lastNoted: "2026-12-12",
    links: [{ label: "Words", href: "/words" }],
  },
  {
    id: "analytics",
    name: "Basketball analytics",
    constellation: "library",
    x: 640,
    y: 410,
    magnitude: 4,
    label: { dx: 0, dy: 18, anchor: "middle" },
    note: "Where reading feeds the lab.",
    notes90d: 3,
    lastNoted: "2026-11-14",
  },
  {
    id: "clarity",
    name: "Clarity of thought",
    constellation: "library",
    x: 900,
    y: 190,
    magnitude: 3,
    label: { dx: 12, dy: 4 },
    note: "The quiet goal underneath everything else here.",
    notes90d: 7,
    lastNoted: "2026-12-11",
  },
  {
    id: "training",
    name: "Training",
    constellation: "body",
    x: 960,
    y: 410,
    magnitude: 2,
    label: { dx: 12, dy: -10 },
    note: "Lifting and jumping, three days a week when life allows.",
    notes90d: 12,
    lastNoted: "2026-12-08",
  },
  {
    id: "dunk",
    name: "Dunk",
    constellation: "body",
    x: 860,
    y: 560,
    magnitude: 3,
    label: { dx: -12, dy: 4, anchor: "end" },
    note: "A someday goal with a very specific height requirement.",
    notes90d: 4,
    lastNoted: "2026-11-28",
    links: [{ label: "Someday", href: "/someday" }],
  },
  {
    id: "running",
    name: "Running",
    constellation: "body",
    x: 1010,
    y: 640,
    magnitude: 4,
    dormant: true,
    label: { dx: 14, dy: 4 },
    note: "Marathon idea, currently shelved. Still on the chart so I don't pretend otherwise.",
    notes90d: 0,
    lastNoted: "2026-08-02",
  },
  {
    id: "sleep",
    name: "Sleep",
    constellation: "body",
    x: 1090,
    y: 340,
    magnitude: 4,
    label: { dx: 0, dy: -12, anchor: "middle" },
    note: "The unglamorous multiplier.",
    notes90d: 2,
    lastNoted: "2026-11-19",
  },
  {
    id: "home",
    name: "Home",
    constellation: "hearth",
    x: 200,
    y: 560,
    magnitude: 2,
    label: { dx: -12, dy: 4, anchor: "end" },
    note: "Finding the right house, then making it mine.",
    notes90d: 8,
    lastNoted: "2026-12-03",
    links: [{ label: "Someday", href: "/someday" }],
  },
  {
    id: "catio",
    name: "The cat",
    constellation: "hearth",
    x: 330,
    y: 520,
    magnitude: 3,
    label: { dx: 12, dy: -6 },
    note: "Plans for a catio, so she can touch grass safely.",
    notes90d: 4,
    lastNoted: "2026-11-25",
  },
  {
    id: "cooking",
    name: "Cooking",
    constellation: "hearth",
    x: 420,
    y: 660,
    magnitude: 3,
    label: { dx: 12, dy: 4 },
    note: "Stock from scratch. Dumplings, eventually.",
    notes90d: 5,
    lastNoted: "2026-12-01",
  },
  {
    id: "friends",
    name: "People",
    constellation: "hearth",
    x: 250,
    y: 700,
    magnitude: 2,
    label: { dx: 0, dy: 20, anchor: "middle" },
    note: "The ones who'd notice if the site went quiet.",
    notes90d: 9,
    lastNoted: "2026-12-06",
  },
];

export const attention: { week: string; star: string }[] = [
  { week: "Oct 20", star: "training" },
  { week: "Oct 27", star: "dunk" },
  { week: "Nov 3", star: "hoops" },
  { week: "Nov 10", star: "analytics" },
  { week: "Nov 17", star: "decisions" },
  { week: "Nov 24", star: "books" },
  { week: "Dec 1", star: "writing" },
  { week: "Dec 8", star: "mind" },
];
