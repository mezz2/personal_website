// fx: broadcast image, camera life, shot graphics, air and sound. The parts live in fx-*.js; this file wires them to the engine's events.
import { Vector3 } from "three";
import { createPost } from "./fx-post.js";
import { createShot } from "./fx-shot.js";
import { createAir } from "./fx-air.js";
import { createCam } from "./fx-cam.js";
import { createSound } from "./fx-sound.js";

export async function createFx(ctx) {
  const { R, scene, cam, quality, RIM, FT, ball } = ctx,
    { reduced } = quality;
  const post = createPost(ctx),
    shot = createShot(ctx),
    air = createAir(ctx),
    life = createCam(ctx),
    snd = createSound(ctx);
  if (!post) scene.remove(shot.group);
  const P = post?.P || {},
    focus = new Vector3().copy(RIM),
    aimAt = new Vector3();
  let mode = "arena",
    wantDof = 0,
    near = 9,
    defender = null,
    last = null,
    sinceArrive = 9,
    fd = 8,
    camMode = null;
  // the engine keeps the defender's spot to itself, so listen in when players are placed
  let tapped = false;
  const tap = () => {
    const p = ctx.players;
    if (tapped || !p?.setup) return;
    tapped = true;
    if (ctx.crowd?.group) air.own = false;
    const f = p.setup;
    p.setup = function (...a) {
      const r = f.apply(this, a);
      defender = r?.defender || null;
      return r;
    };
  };

  life.step((side, k) =>
    snd.play("step", {
      gain: 0.35 + k * 0.35,
      pan: side ? 0.18 : -0.18,
      rate: 0.94 + Math.random() * 0.12,
    }),
  );
  shot.onContact((c) => {
    const g = Math.min(1, c.v / 7);
    if (c.k === "rim") {
      snd.play("rim", {
        gain: 0.3 + 0.7 * g,
        rate: 0.97 + Math.random() * 0.06,
      });
    } else if (c.k === "glass") snd.play("board", { gain: 0.4 + 0.6 * g });
    else if (c.k === "floor") snd.play("bounce", { gain: 0.25 + 0.5 * g });
    else if (c.k === "net") snd.play("swish", { gain: 0.9 });
  });

  const ev = {
    overview() {
      mode = "arena";
      shot.clear();
      wantDof = 0;
      snd.scene("court");
      snd.crowd("idle");
    },
    aim({ s, p, lk }) {
      mode = "aim";
      const d = new Vector3(RIM.x - p.x, -p.y, 0).normalize();
      shot.aim(p, defender || p.clone().addScaledVector(d, s.def * FT), s.def);
      aimAt.set(p.x, p.y, 1.35);
      wantDof = 1;
      snd.scene("court");
      snd.crowd("anticipate");
      last = s;
    },
    shoot() {
      snd.play("squeak", { gain: 0.5, rate: 0.95 + Math.random() * 0.15 });
    },
    release(d) {
      mode = "flight";
      shot.release(d);
      aimAt.copy(RIM);
      wantDof = 1;
      life.kick("push", 0.16);
      life.kick("lift", 0.012);
      snd.play("flick", { gain: 0.6 });
      snd.crowd("hush");
    },
    rim() {},
    make(run) {
      const s = run?.s || last;
      shot.make(s);
      air.make();
      life.kick("lift", 0.045);
      life.kick("dip", 0.1);
      snd.crowd("make");
      if (s && s.clock <= 2) snd.play("buzzer", { gain: 0.7 });
    },
    miss(run) {
      const s = run?.s || last;
      shot.miss();
      snd.crowd("miss");
      if (s && s.clock <= 2) snd.play("buzzer", { gain: 0.6 });
    },
    walk({ id }) {
      mode = "walk";
      shot.clear();
      wantDof = 0;
      snd.scene("walk", id);
    },
    arrive({ id }) {
      mode = "room";
      sinceArrive = 0;
      life.arrive();
      snd.scene("room", id);
    },
    ui(d) {
      snd.play("ui", { gain: 0.5, rate: d?.rate || 1 });
    },
  };

  // ball bounces outside a simulated flight (dribbles) are heard from its motion
  let z1 = 0,
    z2 = 0,
    lastDoor = 9;
  const tick = (dt) => {
    tap();
    shot.tick(dt);
    air.tick(dt);
    sinceArrive += dt;
    const z = ball.position.z;
    if (
      mode === "aim" &&
      ball.visible &&
      z1 < z2 - 0.004 &&
      z > z1 &&
      z1 < 0.22
    )
      snd.play("dribble", { gain: 0.55, rate: 0.95 + Math.random() * 0.1 });
    z2 = z1;
    z1 = z;
    snd.tick(dt, cam);
    // focus: on the shooter while aiming, racking to the rim after release, off when the view is wide
    const e = (r) => 1 - Math.exp(-dt * r),
      shotView = mode === "aim" || mode === "flight",
      far = cam.position.z > 5.5 || (camMode && camMode !== "shot" && shotView);
    focus.lerp(aimAt, e(mode === "flight" ? 3 : 6));
    let a =
      wantDof && shotView && !far ? (mode === "flight" ? 0.032 : 0.021) : 0;
    if (mode === "room" && sinceArrive < 1.6 && !reduced) {
      a = 0.03;
      fd = 0.9 + 5 * (1 - Math.exp(-sinceArrive * 2.4));
    } else fd += (Math.max(1, focus.distanceTo(cam.position)) - fd) * e(7);
    P.focus = fd;
    P.stage += ((shotView && !far ? 1 : 0) - P.stage) * e(1.8);
    P.aperture += (a - P.aperture) * e(a ? 3.2 : 5);
    // stepping through a door: the room's lights strike, flicker twice and hold
    const d = life.doorAt;
    if (d < 9 && d + 1 < lastDoor) snd.strike?.();
    lastDoor = d;
    let x = 1;
    if (d < 1.5 && !reduced) {
      const on =
        d < 0.1
          ? 0.45
          : d < 0.17
            ? 1.12
            : d < 0.25
              ? 0.5
              : d < 0.31
                ? 1.05
                : d < 0.36
                  ? 0.72
                  : 1 + 0.16 * Math.exp(-(d - 0.36) * 4);
      x = on;
    }
    P.exposure = x;
    const u = Math.min(1, Math.max(0, (cam.position.y - 18) / 6));
    P.room = u * u * (3 - 2 * u);
  };
  ctx.ticks.push(tick);
  ctx.tiers.push((t) => {
    post?.tier(t);
    air.tier(t);
  });

  const fx = {
    render(dt) {
      post ? post.render(dt) : R.render(scene, cam);
    },
    resize() {
      post?.size();
      air.size(R.domElement.height);
    },
    camera(p, l, dt, m) {
      camMode = m;
      life.move(p, l, dt, m);
    },
    event(name, data) {
      try {
        ev[name]?.(data || {});
      } catch (e) {
        console.error("[fx " + name + "]", e);
      }
    },
    sound(cmd) {
      const on = snd.command(cmd);
      fx.isOn = on;
      if (ctx.fx) ctx.fx.isOn = on;
      return on;
    },
    isOn: false,
    _post: post,
    _shot: shot,
    _snd: snd,
  };
  return fx;
}
