// The Hoops Lab arena. /hoops-lab/play is the whole building and /hoops-lab/play/<model id> is that model's room.
import {
  PLACEHOLDER,
  predict,
  TYPES,
  round,
  byId,
  zone,
  loss,
  mean,
} from "./model.js";

const $ = (i) => document.getElementById(i),
  pct = (p) => Math.round(p * 100) + "%",
  reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
// status: 'live' lights a place up. Change one word here when a model ships.
// The ids are also the paths, so keep them in step with lib/hoops-lab/rooms.ts.
export const MODELS = [
  {
    id: "shot-quality",
    name: "Shot Quality",
    full: "Shot Quality Model",
    place: "The court",
    status: "live",
    label: "In progress, playable demo",
    q: "How much better or worse is a player shooting than expected, given shot difficulty?",
  },
  {
    id: "game-prediction",
    name: "Game Prediction",
    full: "Game Prediction Engine",
    place: "The control room",
    status: "planned",
    label: "Planned",
    q: "Can we predict game outcomes better than Vegas using team-level efficiency metrics?",
    d: "Builds directly on the xFG model: team shot quality becomes an input. It explores how much pregame data (pace, offensive and defensive rating, rest days, travel) predicts the final score.",
    b: "Builds on Shot Quality",
    play: "A slate of games comes up on the control room wall. Pick winners and your confidence, then see how you did against the model and the Vegas line.",
  },
  {
    id: "trade-value",
    name: "Trade Value",
    full: "Trade Value Predictor",
    place: "The front office",
    status: "planned",
    label: "Planned",
    q: "What is a player actually worth in a trade, quantitatively?",
    d: "Combines on-court production (informed by the shot-quality work), contract data, age curves and positional scarcity into a single tradeable value score.",
    b: "Builds on Shot Quality and Game Prediction",
    play: "Sit at the table in the front office, build a trade, and watch the value tip from one side to the other as you add players and contracts.",
  },
  {
    id: "play-clustering",
    name: "Play Clustering",
    full: "Play-by-Play Clustering",
    place: "The film room",
    status: "planned",
    label: "Planned",
    q: "What types of possessions actually exist, and which teams and players run them most?",
    d: "Unsupervised clustering on play-by-play sequences to surface possession archetypes: pick-and-roll, isolation, transition.",
    b: "Feeds Game Prediction and Trade Value",
    play: "Possessions replay as moving dots on the film room screen. Sort them into groups yourself, then compare your groups with the ones the model found.",
  },
  {
    id: "draft-projection",
    name: "Draft Projection",
    full: "Draft Class Projection",
    place: "The draft theatre",
    status: "planned",
    label: "Planned",
    q: "Which college and international prospects translate to NBA production, and why?",
    d: "Historical draft-class analysis plus a projection model. The capstone: it needs the full data infrastructure built across the other four projects.",
    b: "Needs all four models before it",
    play: "Take the podium with a past draft class, names hidden. Make your picks from the numbers, then see how the careers turned out.",
  },
];
const model = (id) => MODELS.find((m) => m.id === id);
const HOME = "/hoops-lab/play",
  pathTo = (id) => (id ? `${HOME}/${id}` : HOME);

// ---------- saved results (this browser only)
// lib/hoops-lab/results.ts reads the same key.
const KEY = "hoopslab-v1";
let S;
function restore() {
  S = { done: [], cur: null };
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && Array.isArray(v.done))
      S = {
        done: v.done.filter((x) => byId(x.id) && x.g >= 0 && x.g <= 1),
        cur:
          v.cur &&
          Array.isArray(v.cur.ids) &&
          v.cur.ids.length === 10 &&
          v.cur.ids.every(byId) &&
          Array.isArray(v.cur.g) &&
          v.cur.g.length <= 10 &&
          v.cur.g.every((g) => g >= 0 && g <= 1)
            ? v.cur
            : null,
      };
  } catch {}
}
restore();
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch {}
};
const rows = (a) =>
  a.map((x) => {
    const s = byId(x.id);
    return { g: x.g, m: predict(s).p, y: s.made, s };
  });

// ---------- routing
let where = null,
  practice = null;
const STOPS = [{ id: "", name: "Whole arena" }, ...MODELS];
$("tabs").innerHTML = STOPS.map(
  (x) => `<a href="${pathTo(x.id)}">${x.name}</a>`,
).join("");
$("pick").innerHTML = STOPS.map(
  (x) => `<option value="${x.id}">${x.name}</option>`,
).join("");
function route() {
  const id = location.pathname.slice(HOME.length + 1);
  where = model(id) ? id : null;
  for (const a of $("tabs").children)
    if (a.pathname === pathTo(where)) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  $("pick").value = where || "";
  $("read").href = `/hoops-lab#${where || "projects"}`;
  $("play").href = pathTo(where);
  $("notice").textContent =
    where && where !== "shot-quality"
      ? "Sample values, not real data"
      : PLACEHOLDER
        ? "Placeholder model, simulated shots"
        : "";
  document.title = `${where ? model(where).name : "Arena"} · Hoops Lab · Riley Meredith`;
  practice = sent() || practice;
  enter();
}
// Moving on also drops an open practice shot.
function visit(path) {
  if (path === location.pathname && !practice) return;
  practice = null;
  if (path !== location.pathname) history.pushState(null, "", path);
  route();
}
$("pick").onchange = (e) => visit(pathTo(e.target.value));
// A practice shot left in sessionStorage by another page of the site, used once.
function sent() {
  try {
    const v = sessionStorage.getItem("hoopslab-try");
    sessionStorage.removeItem("hoopslab-try");
    const s = JSON.parse(v);
    if (
      s &&
      s.dist >= 2 &&
      s.dist <= 31 &&
      Math.abs(s.angle) <= 90 &&
      s.def >= 1 &&
      s.def <= 10 &&
      s.clock > 0 &&
      TYPES.includes(s.type)
    )
      return {
        dist: Math.round(s.dist),
        angle: Math.round(s.angle),
        def: s.def,
        type: s.type,
        clock: s.clock,
        id: "practice",
      };
  } catch {}
  return null;
}
const partBars = (parts) =>
  Object.entries(parts)
    .map(([k, v]) => {
      const w = Math.min(50, (Math.abs(v) / 1.1) * 50);
      return `<div><span>${k}</span><i style="--l:${v < 0 ? 50 - w : 50}%;--w:${w}%;--k:${v < 0 ? "#3f82d2" : "#e0492f"}"></i><b>${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${Math.abs(v).toFixed(2)}</b></div>`;
    })
    .join("");

// ---------- Play
let arena,
  loading,
  busy = false,
  tok = 0;
const P = $("panel");
const inset = () => {
  if (!arena) return;
  const r = P.getBoundingClientRect(),
    w = innerWidth;
  arena.inset(
    w > 860
      ? { right: 400, top: 88 }
      : { bottom: Math.min(r.height, innerHeight * 0.62), top: 88 },
  );
};
const show = (html, bind) => {
  P.innerHTML = html;
  P.scrollTop = 0;
  for (const [i, f] of Object.entries(bind || {})) if ($(i)) $(i).onclick = f;
  inset();
};
let entries = 0;
async function enter() {
  const entry = ++entries;
  if (!arena) {
    $("load").hidden = false;
    loading ||= import("./core.js")
      .then((m) =>
        m.createArena($("gl"), {
          reduced,
          status: Object.fromEntries(MODELS.map((m) => [m.id, m.status])),
          onProgress: (p) => $("loadb").style.setProperty("--p", p * 100 + "%"),
        }),
      )
      .then((a) => {
        a.onFrame.push(labels);
        return a;
      });
    try {
      arena = await loading;
    } catch (e) {
      console.error(e);
      arena = {
        flat: true,
        ctx: { fx: { sound() {}, event() {} } },
        stop() {},
        start() {},
        inset() {},
        clear() {},
        overview() {},
        async place() {},
        board() {},
        mark() {},
        unmark() {},
        aim() {
          return null;
        },
        shoot: async (s, hit) => hit?.(),
        chart() {},
      };
      $("loadt").textContent =
        "3D could not start in this browser. You can still play below.";
      $("loadb").hidden = true;
      $("load").classList.add("flat");
    }
    if (!arena.flat) $("load").hidden = true;
  }
  if (entry !== entries) return;
  arena.start();
  if (soundOn) arena.ctx.fx.sound("on");
  tok++;
  busy = false;
  tags = [];
  hot = [];
  $("note").textContent = "";
  P.classList.remove("slim");
  if (!where) return overview();
  if (where === "shot-quality") return practice ? tryShot() : game();
  station(model(where));
}
let tags = [],
  pinned = false,
  hot = [],
  hotKey = "";
const sizes = new WeakMap();
let sizeKey = 0;
const wide = (el) => {
  const k = el.textContent + innerWidth,
    v = sizes.get(el);
  if (v && v.k === k && v.w) return v.w;
  const w = el.offsetWidth;
  sizes.set(el, { k, w });
  return w;
};
let panelH = 0;
new ResizeObserver((e) => {
  panelH = P.offsetHeight;
}).observe(P);
function labels(project) {
  const box = $("pins");
  if (!pinned) {
    pinned = true;
    box.innerHTML =
      MODELS.map(
        (m, i) =>
          `<a class="pin ${m.status}" href="${pathTo(m.id)}" data-id="${m.id}" aria-label="${m.name}: ${m.label}">${i + 1} <span>${m.name}</span><small>${m.status === "live" ? "Play" : "Planned"}</small></a>`,
      ).join("") + '<div class="tag h"></div><div class="tag d"></div>';
  }
  const over = arena?.mode === "arena",
    W = innerWidth,
    H = innerHeight;
  const used = [];
  box.querySelectorAll(".pin").forEach((p) => {
    const q = project(
        arena?.PLACES[p.dataset.id].pin || { x: 0, y: 0, z: 0, copy() {} },
      ),
      v = over && q.on;
    p.style.display = v ? "" : "none";
    if (!v) return;
    const w = wide(p),
      free = W > 860 ? W - 412 : W;
    let x = Math.max(8, Math.min(free - w - 8, q.x - w / 2)),
      y = Math.max(94, Math.min((W > 860 ? H : H - panelH) - 52, q.y - 22));
    for (const u of used)
      if (Math.abs(u.y - y) < 48 && x < u.x + u.w + 6 && x + w + 6 > u.x)
        y = u.y + 50;
    used.push({ x, y, w });
    p.style.transform = `translate(${x}px,${y}px)`;
  });
  const dock = W <= 860 && $("hots"),
    hk = hot.map((h) => h.label).join("|") + !!dock;
  if (hk !== hotKey) {
    hotKey = hk;
    document.querySelectorAll(".hot").forEach((x) => x.remove());
    hot.forEach((h, i) => {
      const b = document.createElement("button");
      b.className = "hot";
      b.textContent = h.label;
      b.onclick = () => {
        arena.ctx.fx.event("ui");
        h.run();
      };
      b.dataset.i = i;
      (dock || box).append(b);
    });
  }
  document.querySelectorAll(".hot").forEach((b) => {
    const h = hot[b.dataset.i];
    if (!h) return;
    if (dock) {
      b.style.display = !h.hidden && h.label ? "" : "none";
      b.style.transform = "";
      return;
    }
    const q = project(h.at),
      v = q.on && !h.hidden && h.label;
    b.style.display = v ? "" : "none";
    if (v) {
      const w = wide(b),
        y = Math.max(94, Math.min((W > 860 ? H : H - panelH) - 50, q.y - 22));
      b.style.transform = `translate(${Math.max(8, Math.min((W > 860 ? W - 412 : W) - w - 8, q.x - w / 2))}px,${y}px)`;
    }
  });
  let lastTag = null;
  box.querySelectorAll(".tag").forEach((t, i) => {
    const g = tags[i];
    t.style.display = g ? "" : "none";
    if (g) {
      const q = project(g.at);
      if (t.textContent !== g.text) t.textContent = g.text;
      const w = wide(t),
        x = Math.max(6, Math.min(W - w - 6, q.x - w / 2));
      let y = Math.max(94, q.y - 14);
      if (
        lastTag &&
        Math.abs(lastTag.y - y) < 36 &&
        x < lastTag.x + lastTag.w + 6 &&
        x + w + 6 > lastTag.x
      )
        y = lastTag.y - 38;
      lastTag = { x, y, w };
      t.style.transform = `translate(${x}px,${y}px)`;
    }
  });
}
function overview() {
  arena.unmark();
  arena.overview();
  show(
    `<h2>PICK A MODEL</h2><p>Each model has its own place in the building. Play the court now, or walk down the tunnel and look round the rooms being built.</p><div class="row"><a class="btn or" href="${pathTo("shot-quality")}">Play Shot Quality</a></div>`,
  );
}
async function station(m) {
  arena.unmark();
  const n = MODELS[(MODELS.indexOf(m) + 1) % MODELS.length],
    t = tok;
  hot = [];
  $("note").textContent = "";
  P.classList.add("slim");
  show(`<h3 style="margin:0">Walking to ${m.place.toLowerCase()}</h3>`);
  await arena.loadRooms?.();
  arena.ROOMS?.[m.id]?.say?.((x) => {
    if (t === tok) $("note").textContent = x;
  });
  if (t !== tok) return;
  await arena.place(m.id);
  if (t !== tok) return;
  P.classList.remove("slim");
  const r = arena.room;
  hot = r?.hot || [];
  show(
    `<h2>${m.place.toUpperCase()}</h2><h3>${m.full}</h3><p>${m.q}</p><div id="hots"></div><p class="long"><b>What you will do here.</b> ${m.play}</p>${hot.length ? '<p class="long">For now, try the preview in the room. It uses sample values.</p>' : ""}<p class="fine" style="margin:0 0 16px!important">${m.label}. ${m.b}.</p><div class="row"><a class="btn or" href="/hoops-lab#${m.id}">Read the plan</a><a class="btn line" href="${pathTo(n.id)}">Next: ${n.name}</a></div>`,
  );
}
const facts = (s) =>
  `<dl class="facts"><div><dt>Shot</dt><dd>${s.type}</dd></div><div><dt>Distance</dt><dd>${s.dist} ft</dd></div><div><dt>Nearest defender</dt><dd>${s.def} ft</dd></div><div><dt>Shot clock</dt><dd>${s.clock} s left</dd></div></dl>`;
const NOTE =
  '<p class="fine">Placeholder model and simulated shots, not NBA data.</p>';
const score = (a) => (a.length ? mean(a).toFixed(2) : "--");
function pips(c, i) {
  return `<ol class="pips" aria-label="Shot ${Math.min(i + 1, 10)} of 10">${c.ids
    .map((id, k) => {
      let k2 = "";
      if (k < c.g.length) {
        const s = byId(id),
          a = loss(c.g[k], s.made),
          b = loss(predict(s).p, s.made);
        k2 = Math.abs(a - b) < 0.005 ? "t" : a < b ? "y" : "m";
      } else if (k === i) k2 = "now";
      return `<li class="${k2}"></li>`;
    })
    .join("")}</ol>`;
}
function hud(c, l3) {
  const r = rows(
    c.ids.slice(0, c.g.length).map((id, i) => ({ id, g: c.g[i] })),
  );
  arena.board([
    ["YOU", 14, 16, "#ff8c2e", "left"],
    ["MODEL", 14, 16, "#6fb1ff", "right"],
    [score(r.map((x) => loss(x.g, x.y))), 40, 32, "#fff0e1", "left"],
    [score(r.map((x) => loss(x.m, x.y))), 40, 32, "#fff0e1", "right"],
    ...(l3 || [
      [`SHOT ${Math.min(c.g.length + 1, 10)}/10`, 100, 24],
      ["LOW SCORE WINS", 150, 16, "#c9c2b8"],
    ]),
  ]);
}
function redraw(c) {
  arena.unmark();
  c.ids.slice(0, c.g.length).forEach((id) => arena.mark(byId(id)));
}
function newRound() {
  S.cur = {
    ids: round(new Set(S.done.slice(-40).map((x) => x.id))),
    g: [],
  };
  save();
  arena.unmark();
  ask();
}
function game() {
  if (S.cur && S.cur.g.length >= 10)
    return results(S.cur.ids.map((id, i) => ({ id, g: S.cur.g[i] })));
  if (S.cur) {
    redraw(S.cur);
    return ask();
  }
  arena.unmark();
  arena.place("shot-quality");
  arena.board([
    ["YOU", 34, 40],
    ["VS", 84, 16, "#fff0e1"],
    ["MODEL", 108, 40, "#6fb1ff"],
  ]);
  show(
    `<h2>YOU VS THE MODEL</h2><p>Ten shots. For each one, say how likely it is to go in. Then the model shows its number and the ball goes up.</p><p>You are scored on how good your probabilities were, not on makes and misses. Being sure and wrong costs the most. Lowest score wins.</p><div class="row"><button class="btn or" id="go">Start</button></div>${NOTE}`,
    { go: newRound },
  );
}
const LAST = { v: 50 };
function guessUI(extra) {
  return `<div class="guess"><label for="gs">Chance it goes in</label><output id="go2" aria-live="off">${LAST.v}%</output></div><input type="range" id="gs" min="1" max="99" value="${LAST.v}" aria-valuetext="${LAST.v}%">${extra}`;
}
const wire = () => {
  $("gs").oninput = (e) => {
    LAST.v = +e.target.value;
    $("go2").textContent = LAST.v + "%";
    e.target.setAttribute("aria-valuetext", LAST.v + "%");
  };
  $("gs").onkeydown = (e) => {
    if (e.key === "Enter") $("lock")?.click();
  };
};
function aim(s) {
  const a = arena.aim(s);
  if (!a) return;
  const mid = a.shooter.clone();
  mid.x += (12.75 - mid.x) * 0.5;
  mid.y *= 0.5;
  const df = a.defender.clone();
  df.z = 0.02;
  mid.z = 0.1;
  tags = [
    { at: mid, text: s.dist + " ft" },
    { at: df, text: "Defender, " + s.def + " ft" },
  ];
}
function ask() {
  const c = S.cur,
    i = c.g.length,
    s = byId(c.ids[i]);
  LAST.v = 50;
  aim(s);
  hud(c);
  show(
    `${pips(c, i)}<h3 style="margin-bottom:12px">Shot ${i + 1} of 10: ${zone(s).toLowerCase()}</h3>${facts(s)}${guessUI('<button class="btn or" id="lock" style="width:100%;margin-top:6px">Lock it in</button>')}`,
    { lock: () => lock(s) },
  );
  wire();
  $("gs").focus({ preventScroll: true });
}
const vs = (g, m) =>
  `<div class="vs"><div><span>You</span><i style="--k:#ff8c2e;--w:${g * 100}%"></i><b>${pct(g)}</b></div><div><span>Model</span><i style="--k:#4a9bff;--w:${m * 100}%"></i><b>${pct(m)}</b></div></div>`;
async function lock(s) {
  if (busy) return;
  busy = true;
  const t = tok,
    c = S.cur,
    g = LAST.v / 100,
    m = predict(s).p;
  tags = [];
  show(
    `${pips(c, c.g.length)}<h3 style="margin-bottom:14px">The ball is up</h3>${vs(g, m)}`,
  );
  await arena.shoot(s, () =>
    hud(c, [
      [s.made ? "GOOD!" : "MISS", 96, 40, s.made ? "#ff8c2e" : "#6fb1ff"],
    ]),
  );
  if (t !== tok || S.cur !== c) return;
  busy = false;
  c.g.push(g);
  if (c.g.length === 10)
    S.done.push(...c.ids.map((id, i) => ({ id, g: c.g[i] })));
  save();
  arena.mark(s);
  const a = loss(g, s.made),
    b = loss(m, s.made),
    r =
      Math.abs(a - b) < 0.005
        ? "Level on that one."
        : a < b
          ? "You were closer."
          : "The model was closer.",
    last = c.g.length === 10;
  hud(c);
  show(
    `${pips(c, 99)}<p class="res ${s.made ? "in" : "out"}">${s.made ? "IT WENT IN" : "MISSED"}</p>${vs(g, m)}<p>${r} Your penalty was ${a.toFixed(2)}, the model's was ${b.toFixed(2)}.</p><details style="margin-bottom:16px"><summary style="cursor:pointer;min-height:32px">Why did the model say ${pct(m)}?</summary><div class="bars">${partBars(predict(s).parts)}</div></details><button class="btn or" id="nx" style="width:100%">${last ? "See your results" : "Next shot"}</button>`,
    { nx: () => (last ? game() : ask()) },
  );
  $("nx").focus({ preventScroll: true });
  P.querySelector("details").ontoggle = inset;
}
function results(cur) {
  redraw({ ids: cur.map((x) => x.id), g: cur });
  arena.chart();
  tags = [];
  const r = rows(cur),
    y = mean(r.map((x) => loss(x.g, x.y))),
    m = mean(r.map((x) => loss(x.m, x.y))),
    w =
      Math.abs(y - m) < 0.005 ? "DEAD LEVEL" : y < m ? "YOU WIN" : "MODEL WINS",
    cl = r.filter((x) => loss(x.g, x.y) < loss(x.m, x.y) - 0.005).length;
  arena.board([
    [w, 40, 32],
    [`${y.toFixed(3)} V ${m.toFixed(3)}`, 104, 16, "#fff0e1"],
  ]);
  show(
    `<h2>${w}</h2><div class="sum"><div><span>You</span><b style="color:#ff8c2e">${y.toFixed(3)}</b></div><div><span>Model</span><b style="color:#6fb1ff">${m.toFixed(3)}</b></div><div><span>Always 50%</span><b>0.693</b></div></div><p>Average log loss, lower is better. You were closer on ${cl} of 10 shots, and ${r.filter((x) => x.y).length} went in.</p><p>Ten shots is mostly luck, so play a few rounds before you trust the score.</p><div class="row"><button class="btn or" id="again">Play again</button><a class="btn line" href="${HOME}" id="leave">Whole arena</a></div><p class="fine">On the court: red hexes went in, blue missed. Placeholder model, simulated shots.</p>`,
    {
      again: newRound,
      leave: () => {
        S.cur = null;
        save();
      },
    },
  );
}
// practice only, never scored
function tryShot() {
  const s = practice;
  arena.unmark();
  aim(s);
  arena.board([
    ["PRACTICE", 50, 32],
    ["NOT SCORED", 110, 16, "#c9c2b8"],
  ]);
  const m = predict(s).p;
  const ui = (made) => {
    show(
      `${made == null ? '<h3 style="margin-bottom:12px">Your shot</h3>' : `<p class="res ${made ? "in" : "out"}">${made ? "IT WENT IN" : "MISSED"}</p>`}${facts(s)}<div class="vs"><div><span>Model</span><i style="--k:#4a9bff;--w:${m * 100}%"></i><b>${pct(m)}</b></div></div><div class="row"><button class="btn or" id="sh">${made == null ? "Shoot" : "Shoot again"}</button><button class="btn line" id="gm">Play the scored game</button></div>`,
      {
        sh: fire,
        gm: () => {
          practice = null;
          tags = [];
          tok++;
          game();
        },
      },
    );
  };
  async function fire() {
    if (busy) return;
    busy = true;
    const t = tok;
    if (!tags.length) aim(s);
    tags = [];
    s.made = Math.random() < m ? 1 : 0;
    $("sh").disabled = true;
    $("sh").textContent = "In the air";
    await arena.shoot(s, () =>
      arena.board([
        [s.made ? "GOOD!" : "MISS", 64, 48, s.made ? "#ff8c2e" : "#6fb1ff"],
      ]),
    );
    if (t !== tok) return;
    busy = false;
    ui(s.made);
    setTimeout(() => {
      if (t === tok && practice === s && !busy) aim(s);
    }, 700);
  }
  ui();
}
$("snd").onclick = (e) => {
  const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
  e.currentTarget.setAttribute("aria-pressed", on);
  e.currentTarget.textContent = on ? "Sound on" : "Sound off";
  soundOn = on;
  arena?.ctx.fx.sound(on ? "on" : "off");
};
let soundOn = false;
// press F for a live speed readout
let meter = 0;
addEventListener("keydown", (e) => {
  if (
    (e.key !== "f" && e.key !== "F") ||
    e.metaKey ||
    e.ctrlKey ||
    e.target === $("pick") ||
    !arena?.perf
  )
    return;
  if (meter) {
    clearInterval(meter);
    meter = 0;
    $("fps").textContent = "";
    return;
  }
  const show = () => {
    const p = arena.perf;
    $("fps").textContent =
      `${p.fps || "--"} fps${p.gpuMs ? `, graphics ${p.gpuMs} ms` : ""}, ${p.size}, quality step ${p.rung + 1}`;
  };
  show();
  meter = setInterval(show, 700);
});
addEventListener("pageshow", (e) => {
  if (e.persisted) {
    restore();
    route();
  }
}); // the back button can bring this page back with old results
addEventListener("resize", inset);
addEventListener("popstate", () => {
  practice = null;
  route();
});
addEventListener("visibilitychange", () => {
  if (arena) document.hidden ? arena.stop() : arena.start();
});
// Links to other rooms change the address without reloading the arena.
document.addEventListener("click", (e) => {
  const a = e.target.closest?.("a");
  if (
    !a ||
    e.button ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey ||
    !STOPS.some((x) => a.pathname === pathTo(x.id))
  )
    return;
  e.preventDefault();
  visit(a.pathname);
  if (!a.closest(".top")) P.focus({ preventScroll: true }); // the link just went away
});
route();
window.hoopsLab = {
  get arena() {
    return arena;
  },
}; // handy in the console
