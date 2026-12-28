// Crowd: the whole arena bowl and everyone in it. Geometry in crowd-bowl.js, people in crowd-fans.js, poses in crowd-poses.js.
import * as T from "three";
import { buildBowl } from "./crowd-bowl.js";
import { buildFans } from "./crowd-fans.js";

const KIND = { idle: 0, anticipate: 1, make: 2, miss: 3, settle: 4 };

export async function createCrowd(ctx) {
  // layer 0 is also drawn in the floor reflection; layer 1 (near people, seats, steel, step lights) only by the main camera
  ctx.cam.layers.enable(1);
  const U = {
    uHouse: ctx.U.house,
    uTime: ctx.U.t,
    uExcite: ctx.U.excite,
    uFocus: { value: new T.Vector3(4, 0, 1) },
    uShow: { value: new T.Vector2(0, 0) },
  };
  const group = await buildBowl(ctx, U),
    fans = await buildFans(ctx, U, group);
  let kind = "idle",
    since = 0,
    next = null,
    show = 0;
  const f = new T.Vector3();
  function set(k) {
    const e = fans.ev.value;
    if (k === kind && k !== "make") return;
    e.set(e.y, KIND[k], ctx.U.t.value, 0);
    kind = k;
    since = 0;
  }
  function react(k) {
    if (!(k in KIND)) return;
    set(k);
    next =
      k === "make"
        ? ["settle", 4.6]
        : k === "miss"
          ? ["idle", 4.2]
          : k === "settle"
            ? ["idle", 6]
            : null;
    U.uShow.value.set(
      k === "make" ? 1 : k === "miss" ? 2 : k === "anticipate" ? 3 : 0,
      0,
    );
    show = k === "make" ? 4.6 : k === "miss" ? 3.4 : 0;
    ctx.U.excite.value = k === "make" ? 1 : ctx.U.excite.value;
  }
  ctx.ticks.push((dt) => {
    since += dt;
    if (next && since > next[1]) {
      const n = next[0];
      set(n);
      next = n === "settle" ? ["idle", 6] : null;
    }
    if (show > 0 && (show -= dt) <= 0) U.uShow.value.x = 0;
    const want =
      kind === "make"
        ? 1
        : kind === "anticipate"
          ? 0.55
          : kind === "miss"
            ? 0.1
            : 0.2;
    ctx.U.excite.value +=
      (want - ctx.U.excite.value) *
      Math.min(1, dt * (want > ctx.U.excite.value ? 6 : 0.6));
    f.copy(ctx.ball.visible ? ctx.ball.position : f.set(6, 0, 1));
    U.uFocus.value.lerp(f, Math.min(1, dt * 5));
    if (group.visible) fans.refresh();
  });
  ctx.crowdInfo = { fans: fans.count, seats: group.userData.seats };
  return {
    react,
    setVisible(v) {
      group.visible = v;
    },
    group,
  };
}
