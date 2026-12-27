// The two rooms off the corridor that this file adds: the broadcast control room (Game Prediction) and the draft theatre (Draft Projection).
import * as T from "three";
import { createControl } from "./rooms-b-control.js";

export async function createRoomsB(ctx) {
  const group = new T.Group(),
    rooms = {},
    parts = {};
  group.name = "rooms-b";
  ctx.scene.add(group);
  const add = async (id, make) => {
    try {
      const p = await make(ctx);
      parts[id] = p;
      rooms[id] = p.room;
      group.add(p.group);
    } catch (e) {
      console.error("[rooms-b " + id + "]", e);
    }
  };
  await add("game-prediction", createControl);
  await import("./rooms-b-draft.js")
    .then((m) => add("draft-projection", m.createDraft))
    .catch((e) => console.error("[rooms-b draft]", e));
  let active = null;
  ctx.ticks.push((dt, t) => {
    if (!group.visible) return;
    const x = ctx.cam.position.x,
      y = ctx.cam.position.y,
      C = parts["game-prediction"],
      D = parts["draft-projection"];
    // the control room is on show from the court end of the tunnel; the theatre only from its end of the corridor
    if (C) {
      C.group.visible =
        Math.abs(x) < 9.5 && (y > 27.2 ? Math.abs(x) < 6.2 : true);
      C.tick(dt, t);
    }
    if (D) {
      D.group.visible = x > 15;
      D.tick(dt, t);
    }
  });
  return {
    group,
    rooms,
    setActive(id) {
      active = id;
      for (const [k, p] of Object.entries(parts))
        if (k !== id) p.setArrived(false);
    },
  };
}
