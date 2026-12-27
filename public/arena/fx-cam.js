// fx-cam: small, deterministic camera life added on top of the engine's own moves. Nothing here runs with reduced motion on (the engine never calls it).
import { Vector3 } from "three";
const sm = (x, a, b) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

export function createCam({ cam }) {
  const last = new Vector3(1e6, 0, 0),
    f = new Vector3(),
    s = new Vector3(),
    kicks = [];
  let t = 0,
    sp = 0,
    phase = 0,
    calm = 0,
    bob = 0,
    settle = 9,
    onStep = () => {};
  const out = { doorAt: 9, speed: 0 };
  // damped springs evaluated in closed form, so the result does not depend on frame rate
  const spring = (a, w, k) => {
    let y = 0;
    for (const q of kicks)
      if (q.a === a) y += q.m * Math.exp(-q.t * k) * Math.sin(q.t * w);
    return y;
  };
  return Object.assign(out, {
    kick(a, m) {
      kicks.push({ a, m, t: 0 });
      if (kicks.length > 8) kicks.shift();
    },
    arrive() {
      settle = 0;
    },
    step(cb) {
      onStep = cb;
    },
    move(p, l, dt, mode) {
      dt = Math.min(dt, 0.1);
      t += dt;
      settle += dt;
      out.doorAt += dt;
      for (const k of kicks) k.t += dt;
      while (kicks.length && kicks[0].t > 3) kicks.shift();
      const d = p.distanceTo(last),
        v = d > 3 || dt < 1e-3 ? 0 : d / dt;
      if (last.y < 26.9 && p.y >= 26.9 && d < 3) out.doorAt = 0;
      last.copy(p);
      sp += (v - sp) * (1 - Math.exp(-dt * 6));
      out.speed = sp;
      const walk =
        (mode === "room" || p.y > 10.8) && p.z < 2.6 ? sm(sp, 0.4, 2.6) : 0;
      bob += (walk - bob) * (1 - Math.exp(-dt * 4));
      calm += ((sp < 0.25 ? 1 : 0) - calm) * (1 - Math.exp(-dt * 0.8));
      f.subVectors(l, p);
      const L = f.length() || 1;
      f.divideScalar(L);
      s.set(f.y, -f.x, 0).normalize();
      // footsteps: cadence follows speed but tops out at a brisk walk
      const c0 = Math.floor(phase);
      phase += dt * Math.min(2.35, 0.9 + sp * 0.28) * (walk > 0.02 ? 1 : 0);
      if (Math.floor(phase) > c0) onStep(Math.floor(phase) & 1, bob);
      const up = (Math.abs(Math.sin(phase * Math.PI)) - 0.6) * 0.021 * bob,
        sway = Math.sin(phase * Math.PI) * 0.011 * bob;
      // handheld breathing: slow, incommensurate, larger when far away and at rest
      const amp =
          mode === "arena"
            ? 0.01
            : mode === "shot"
              ? 0.0085
              : mode === "chart"
                ? 0.003
                : 0.006,
        bx =
          Math.sin(t * 0.83) * 0.6 +
          Math.sin(t * 1.37 + 1) * 0.3 +
          Math.sin(t * 2.71 + 2) * 0.1,
        bz = Math.sin(t * 1.02 + 4) * 0.65 + Math.sin(t * 1.91 + 0.5) * 0.35;
      p.addScaledVector(s, sway + bx * amp * 0.8);
      p.z += up + bz * amp;
      const lx = bx * amp * 0.16 * L,
        lz =
          (Math.sin(t * 0.71 + 2) * 0.6 + Math.sin(t * 1.63) * 0.4) *
          amp *
          0.13 *
          L;
      l.addScaledVector(s, sway * 0.4 + lx);
      l.z += up * 0.35 + lz;
      if (mode === "arena") {
        p.x += Math.sin(t * 0.075) * 1.15 * calm;
        p.y += Math.sin(t * 0.058 + 1) * 0.4 * calm;
        p.z += Math.sin(t * 0.067 + 2) * 0.3 * calm;
        l.x += Math.sin(t * 0.075 + 0.5) * 0.35 * calm;
      }
      const push = spring("push", 9, 5.2),
        lift = spring("lift", 15, 6.5),
        dip = spring("dip", 11, 4);
      p.addScaledVector(f, push);
      p.z += lift;
      l.z += lift * 1.6 + dip * L * 0.1;
      // arrival: the lens eases back a hand's width and comes to rest
      if (settle < 2.2) {
        const e = Math.exp(-settle * 2.6);
        p.addScaledVector(f, 0.1 * e * sm(settle, 0, 0.25));
        l.z -= 0.05 * e * sm(settle, 0, 0.25);
      }
      cam.up
        .set(0, 0, 1)
        .addScaledVector(
          s,
          (Math.sin(t * 0.47) * 0.0022 +
            Math.sin(phase * Math.PI) * 0.0045 * bob +
            spring("lift", 13, 5) * 0.1) *
            (mode === "chart" ? 0 : 1),
        );
    },
  });
}
