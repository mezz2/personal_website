// Front Office: a trade built from sample player cards on a real balance, mirrored on the wall screen.
// Tap a card on the table: it goes to the lighter pan. Tap it again: it crosses over, then comes back to the rack.
import * as T from "three";

const OR = "#ff8c2e",
  BL = "#4a9bff",
  PX = (s) => `${s}px "Press Start 2P",monospace`;
// sample cards only: position, sample value, sample contract
const CARDS = [
  ["PG", 31, 34],
  ["SG", 24, 27],
  ["SF", 38, 45],
  ["PF", 17, 12],
  ["C", 22, 19],
  ["SG", 9, 4],
  ["1ST", 14, 0],
  ["2ND", 4, 0],
];

export function office(a, { V, ctx, tex, small }) {
  const { cam, R, U } = ctx,
    reduced = ctx.quality.reduced,
    g = new T.Group();
  a.group.add(g);
  let say = () => {},
    on = false,
    dirty = 1,
    clock = 0;
  const TX = -14.2,
    TY = 32.7,
    TZ = 0.767,
    bx = TX,
    by = TY + 0.1,
    pz = TZ + 0.656;
  // ---- city outside the window
  const city = new T.MeshBasicMaterial({ color: 0x15131f });
  tex("city", true, false).then((t) => {
    city.map = t;
    city.color.setScalar(1.15);
    city.needsUpdate = true;
  });
  // ---- wall screen
  const cw = small ? 640 : 1280,
    cv = document.createElement("canvas");
  cv.width = cw;
  cv.height = cw / 2;
  const x = cv.getContext("2d"),
    st = new T.CanvasTexture(cv);
  st.colorSpace = T.SRGBColorSpace;
  st.anisotropy = 4;
  const scr = new T.MeshBasicMaterial({ map: st });
  scr.color.setScalar(1.2);
  const swap = () =>
    a.group.traverse((o) => {
      if (o.isMesh && o.name === "city") o.material = city;
      if (o.isMesh && o.name === "screen") o.material = scr;
    });
  swap();

  // ---- cards
  const face = ([pos, val, pay], i) => {
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 264;
    const q = c.getContext("2d"),
      k = [OR, "#3a4050", BL, "#c44814"][i % 4],
      pick = pos.length > 2;
    q.fillStyle = "#f6f1e8";
    q.fillRect(0, 0, 192, 264);
    q.fillStyle = k;
    q.fillRect(10, 10, 172, 150);
    q.fillStyle = "rgba(0,0,0,.13)";
    for (let n = -1; n < 8; n++) {
      q.beginPath();
      q.moveTo(10, 40 * n);
      q.lineTo(182, 40 * n - 50);
      q.lineTo(182, 40 * n - 30);
      q.lineTo(10, 40 * n + 20);
      q.fill();
    }
    q.fillStyle = "#f6f1e8";
    q.fillRect(0, 160, 192, 104);
    q.fillRect(0, 0, 192, 10);
    q.fillStyle = "#1a161a";
    if (pick) {
      q.font = PX(48);
      q.textAlign = "center";
      q.fillText(pos, 98, 108);
    } else {
      q.beginPath();
      q.ellipse(96, 72, 24, 30, 0, 0, 7);
      q.fill();
      q.fillRect(86, 92, 20, 26);
      q.beginPath();
      q.roundRect(44, 110, 104, 50, [26, 26, 0, 0]);
      q.fill();
    }
    q.textAlign = "left";
    q.font = PX(16);
    q.fillStyle = "#1a161a";
    q.fillText(pick ? "PICK" : pos, 16, 192);
    q.textAlign = "right";
    q.font = PX(32);
    q.fillStyle = "#c4480e";
    q.fillText(val, 180, 208);
    q.textAlign = "center";
    q.fillStyle = "#7d746a";
    q.font = PX(12);
    q.fillText("SAMPLE", 96, 246);
    q.fillStyle = k;
    q.fillRect(16, 218, 160 * Math.min(1, val / 40), 6);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const CW = 0.196,
    CH = 0.27,
    geo = new T.PlaneGeometry(CW, CH),
    bg = new T.BoxGeometry(CW + 0.008, CH + 0.008, 0.008),
    edge = new T.MeshStandardMaterial({
      color: 0xd8cfc0,
      roughness: 0.5,
      envMapIntensity: 1.6,
    }),
    ringG = new T.PlaneGeometry(CW + 0.03, CH + 0.03),
    blob = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const q = c.getContext("2d"),
        r = q.createRadialGradient(32, 32, 4, 32, 32, 32);
      r.addColorStop(0, "rgba(0,0,0,.6)");
      r.addColorStop(1, "rgba(0,0,0,0)");
      q.fillStyle = r;
      q.fillRect(0, 0, 64, 64);
      return new T.CanvasTexture(c);
    })();
  const cards = CARDS.map((d, i) => {
    const m = new T.Group(),
      f = new T.Mesh(geo, new T.MeshBasicMaterial({ map: face(d, i) })),
      ring = new T.Mesh(
        ringG,
        new T.MeshBasicMaterial({
          color: 0xff8c2e,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
      sh = new T.Mesh(
        new T.PlaneGeometry(0.32, 0.16),
        new T.MeshBasicMaterial({
          map: blob,
          transparent: true,
          depthWrite: false,
        }),
      );
    f.position.z = 0.0045;
    ring.position.z = -0.006;
    f.material.color.setScalar(0.86);
    m.add(new T.Mesh(bg, edge), f, ring);
    g.add(m, sh);
    const home = V(TX - 1.33 + i * 0.38, TY - 0.6, TZ + 0.158);
    m.position.copy(home);
    m.rotation.set(Math.PI / 2 - 0.22, 0, 0);
    const c = {
      m,
      f,
      ring,
      sh,
      home,
      i,
      val: d[1],
      side: 0,
      slot: 0,
      u: 1,
      from: home.clone(),
      q0: m.quaternion.clone(),
      hq: m.quaternion.clone(),
      hov: 0,
    };
    m.userData.card = c;
    f.userData.card = c;
    return c;
  });

  // ---- balance: a damped pendulum driven by the difference in weight
  const S = { th: 0, w: 0, shown: [0, 0], swing: [0, 0], sw: [0, 0] },
    sum = (s) =>
      cards.reduce((n, c) => n + (c.side === s && c.u >= 1 ? c.val : 0), 0),
    plan = (s) => cards.reduce((n, c) => n + (c.side === s ? c.val : 0), 0);
  const slotAt = (c, out) => {
    const pan = a.parts[c.side < 0 ? "panL" : "panR"],
      n = c.slot,
      r = n ? 0.085 : 0,
      an = n * 2.1 + (c.side < 0 ? 0.4 : 1.1);
    return out
      .set(
        r * Math.cos(an),
        r * Math.sin(an) - 0.02,
        -0.452 + 0.012 + n * 0.021,
      )
      .applyQuaternion(pan.quaternion)
      .add(pan.position);
  };
  function send(c, side) {
    c.from.copy(c.m.position);
    c.q0.copy(c.m.quaternion);
    c.side = side;
    c.slot = side ? cards.filter((o) => o !== c && o.side === side).length : 0;
    c.u = 0;
    ["", ""].forEach(() => {});
    for (const s of [-1, 1])
      cards
        .filter((o) => o.side === s && o !== c)
        .sort((p, q) => p.slot - q.slot)
        .forEach((o, k) => {
          if (o.slot !== k && o.u >= 1) {
            o.slot = k;
          }
        });
    dirty = 1;
    speak();
  }
  function speak() {
    const l = plan(-1),
      r = plan(1),
      d = Math.abs(l - r);
    say(
      !l && !r
        ? "Tap a card to put it on the scales."
        : d === 0
          ? "Dead level. Sample values, not real ones."
          : d <= 3
            ? "Close to fair. The left gives up " + l + ", the right " + r + "."
            : `${l > r ? "Left" : "Right"} side is ${d} points heavier.`,
    );
  }
  const tap = (c) =>
    send(
      c,
      c.side === 0
        ? plan(-1) <= plan(1)
          ? -1
          : 1
        : c.tried
          ? ((c.tried = 0), 0)
          : ((c.tried = 1), -c.side),
    );
  const next = (s) => {
      const c = cards.filter((o) => !o.side)[0];
      if (c) {
        c.tried = 1;
        send(c, s);
      } else say("All eight cards are on the scales.");
    },
    clear = () => {
      cards.forEach((c) => {
        c.tried = 0;
        if (c.side) send(c, 0);
      });
      speak();
    };

  function draw() {
    const W = 1280,
      l = S.shown[0],
      r = S.shown[1],
      k = cw / W;
    x.setTransform(k, 0, 0, k, 0, 0);
    const bgd = x.createLinearGradient(0, 0, 0, 640);
    bgd.addColorStop(0, "#17131b");
    bgd.addColorStop(1, "#0a090d");
    x.fillStyle = bgd;
    x.fillRect(0, 0, W, 640);
    x.strokeStyle = "rgba(255,140,46,.07)";
    x.lineWidth = 2;
    for (const q of [120, 210, 300]) {
      x.beginPath();
      x.arc(640, 660, q * 1.5, 0, 7);
      x.stroke();
    }
    x.textBaseline = "middle";
    x.textAlign = "center";
    x.font = PX(24);
    x.fillStyle = "#fff0e1";
    x.fillText("TRADE DESK", 640, 46);
    x.font = PX(16);
    x.fillStyle = "#a79d92";
    x.fillText("PREVIEW: SAMPLE VALUES", 640, 84);
    for (const [s, X, c, n] of [
      [-1, 210, OR, "LEFT GETS"],
      [1, 1070, BL, "RIGHT GETS"],
    ]) {
      x.fillStyle = "rgba(255,255,255,.045)";
      x.beginPath();
      x.roundRect(X - 180, 120, 360, 270, 14);
      x.fill();
      x.fillStyle = c;
      x.fillRect(X - 180, 120, 360, 6);
      x.font = PX(16);
      x.fillText(s < 0 ? "LEFT SIDE" : "RIGHT SIDE", X, 156);
      const on_ = cards
        .filter((q) => q.side === s)
        .sort((p, q) => p.slot - q.slot);
      on_.slice(0, 8).forEach((q, i) => {
        const cx = X - 132 + (i % 4) * 88,
          cy = 222 + (i >> 2) * 96;
        x.fillStyle = "#f4ede1";
        x.beginPath();
        x.roundRect(cx - 36, cy - 40, 72, 80, 6);
        x.fill();
        x.fillStyle = c;
        x.fillRect(cx - 30, cy - 34, 60, 34);
        x.fillStyle = "#15110f";
        x.font = PX(16);
        x.fillText(CARDS[q.i][0], cx, cy - 16);
        x.font = PX(20);
        x.fillText(q.val, cx, cy + 20);
      });
      if (!on_.length) {
        x.fillStyle = "#6d655d";
        x.font = PX(16);
        x.fillText("EMPTY", X, 262);
      }
      x.font = PX(48);
      x.fillStyle = "#fff0e1";
      x.fillText(Math.round(s < 0 ? l : r), X, 446);
    }
    // beam
    const th = S.th * 1.25;
    x.save();
    x.translate(640, 250);
    x.fillStyle = "#e9ddcc";
    x.beginPath();
    x.moveTo(0, 6);
    x.lineTo(-34, 150);
    x.lineTo(34, 150);
    x.fill();
    x.rotate(-th);
    const gr = x.createLinearGradient(-190, 0, 190, 0);
    gr.addColorStop(0, OR);
    gr.addColorStop(0.48, "#fff0e1");
    gr.addColorStop(0.52, "#fff0e1");
    gr.addColorStop(1, BL);
    x.fillStyle = gr;
    x.beginPath();
    x.roundRect(-190, -9, 380, 18, 9);
    x.fill();
    x.beginPath();
    x.arc(0, 0, 17, 0, 7);
    x.fillStyle = "#0d0b10";
    x.fill();
    x.strokeStyle = "#fff0e1";
    x.lineWidth = 6;
    x.stroke();
    x.restore();
    for (const s of [-1, 1]) {
      const px = 640 + s * 176 * Math.cos(th),
        py = 250 - s * 176 * Math.sin(th);
      x.strokeStyle = "rgba(255,240,225,.7)";
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(px - 38, py + 62);
      x.lineTo(px, py);
      x.lineTo(px + 38, py + 62);
      x.stroke();
      x.fillStyle = s < 0 ? OR : BL;
      x.beginPath();
      x.ellipse(px, py + 62, 46, 11, 0, 0, Math.PI);
      x.fill();
    }
    // share bar
    const tot = l + r,
      sh = tot > 0.5 ? l / tot : 0.5;
    x.fillStyle = BL;
    x.beginPath();
    x.roundRect(30, 502, 1220, 40, 8);
    x.fill();
    x.fillStyle = OR;
    x.beginPath();
    x.roundRect(30, 502, Math.max(10, 1220 * sh), 40, 8);
    x.fill();
    x.fillStyle = "#0a090d";
    x.fillRect(30 + 1220 * sh - 4, 494, 8, 56);
    x.fillStyle = "rgba(255,240,225,.6)";
    x.fillRect(638, 486, 4, 72);
    const d = Math.abs(l - r);
    x.font = PX(24);
    x.fillStyle = "#fff0e1";
    x.fillText(
      tot < 0.5
        ? "TAP A CARD ON THE TABLE"
        : d < 0.6
          ? "LEVEL TRADE"
          : d <= 3.2
            ? "CLOSE TO FAIR"
            : (l > r ? "LEFT" : "RIGHT") + " SIDE HEAVIER BY " + Math.round(d),
      640,
      594,
    );
    st.needsUpdate = true;
  }

  // ---- tapping the cards
  const ray = new T.Raycaster(),
    pt = new T.Vector2();
  let hover = null,
    down = null;
  const el = R.domElement;
  const hit = (e) => {
    const b = el.getBoundingClientRect();
    pt.set(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      1 - ((e.clientY - b.top) / b.height) * 2,
    );
    ray.setFromCamera(pt, cam);
    return (
      ray.intersectObjects(
        cards.map((c) => c.f),
        false,
      )[0]?.object.userData.card || null
    );
  };
  el.addEventListener("pointermove", (e) => {
    if (!on || e.pointerType === "touch") return;
    const h = hit(e);
    if (h !== hover) {
      hover = h;
      el.style.cursor = h ? "pointer" : "";
    }
  });
  el.addEventListener("pointerdown", (e) => {
    if (on) down = [e.clientX, e.clientY];
  });
  el.addEventListener("pointerup", (e) => {
    if (!on || !down) return;
    const d = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
    down = null;
    if (d < 10) {
      const c = hit(e);
      if (c) tap(c);
    }
  });

  const tq = new T.Quaternion(),
    tp = V(0, 0, 0),
    eul = new T.Euler(),
    beam = () => a.parts.beam;
  let touched = false;
  function tick(dt, t) {
    if (!a.parts?.beam) return;
    dt = Math.min(dt, 0.04);
    const L = sum(-1),
      Rr = sum(1),
      I = 1.1 + (L + Rr) * 0.035,
      tq_ = (L - Rr) * 0.62 - Math.sin(S.th) * (4.5 + (L + Rr) * 0.28),
      n = 4;
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      S.w += (tq_ / I - S.w * 1.55) * h * (reduced ? 0.5 : 1);
      S.th += S.w * h;
      if (Math.abs(S.th) > 0.3) {
        S.th = Math.sign(S.th) * 0.3;
        S.w *= -0.28;
      }
    }
    const idle = reduced ? 0 : Math.sin(t * 0.9) * 0.004,
      th = S.th + idle,
      b = beam();
    b.rotation.y = -th; // left heavy: left end drops
    [-1, 1].forEach((s, i) => {
      const p = a.parts[s < 0 ? "panL" : "panR"],
        acc = s * S.w * 1.1;
      S.sw[i] += (-S.swing[i] * 38 - S.sw[i] * 1.9 - acc * 3) * dt;
      S.swing[i] += S.sw[i] * dt;
      p.position.set(
        bx + s * 0.74 * Math.cos(th),
        by - 0.03,
        pz + s * 0.74 * Math.sin(th),
      );
      p.rotation.set(S.swing[i] * 0.25, S.swing[i], 0);
    });
    for (const c of cards) {
      if (c.side) {
        slotAt(c, tp);
        const p = a.parts[c.side < 0 ? "panL" : "panR"];
        tq.copy(p.quaternion).multiply(
          new T.Quaternion().setFromEuler(
            eul.set(0, 0, (((c.i * 1.7) % 1) - 0.5) * 0.9),
          ),
        );
      } else {
        tp.copy(c.home);
        tq.copy(c.hq);
      }
      if (c.u < 1) {
        const was = c.u;
        c.u = Math.min(1, c.u + dt / (reduced ? 0.4 : 0.85));
        const e = c.u < 0.5 ? 4 * c.u ** 3 : 1 - (-2 * c.u + 2) ** 3 / 2;
        c.m.position.lerpVectors(c.from, tp, e);
        c.m.position.z += Math.sin(Math.PI * e) * 0.34;
        c.m.position.y -= Math.sin(Math.PI * e) * 0.22;
        c.m.quaternion.slerpQuaternions(c.q0, tq, e);
        if (!reduced) c.m.rotateX(Math.sin(Math.PI * e) * -0.5);
        if (was < 1 && c.u >= 1 && c.side) {
          S.w += c.side * -0.0 + ((c.side < 0 ? 0.5 : -0.5) * c.val) / 40;
          S.sw[c.side < 0 ? 0 : 1] += 0.7;
          ctx.fx?.sound?.("tick");
        }
        dirty = 1;
      } else {
        c.m.position.copy(tp);
        c.m.quaternion.copy(tq);
      }
      c.hov += ((hover === c ? 1 : 0) - c.hov) * Math.min(1, dt * 12);
      if (!c.side) {
        c.m.position.z += c.hov * 0.035;
        c.m.position.y -= c.hov * 0.03;
      }
      const pulse =
        !touched && !c.side && on
          ? 0.28 + 0.28 * Math.sin(t * 2.4 - c.i * 0.7)
          : 0;
      c.ring.material.opacity = Math.max(
        c.hov * 0.95,
        reduced ? pulse * 0.5 : pulse,
      );
      c.ring.visible = c.ring.material.opacity > 0.02;
      const low = c.side === 0 && c.u >= 1;
      c.sh.visible = low;
      if (low) {
        c.sh.position.set(c.home.x, c.home.y + 0.02, TZ + 0.004);
        c.sh.material.opacity = 0.8 - c.hov * 0.4;
      }
    }
    if (cards.some((c) => c.side)) touched = true;
    for (const [i, s] of [
      [0, -1],
      [1, 1],
    ]) {
      const to = plan(s),
        d = to - S.shown[i];
      if (Math.abs(d) > 0.05) {
        S.shown[i] += d * Math.min(1, dt * 7);
        dirty = 1;
      } else S.shown[i] = to;
    }
    if (Math.abs(S.w) > 0.004) dirty = 1;
    clock += dt;
    if (dirty && clock > (small ? 0.09 : 0.045)) {
      clock = 0;
      dirty = 0;
      draw();
    }
  }
  draw();
  document.fonts
    ?.load('16px "Press Start 2P"')
    .then(() => {
      dirty = 1;
      cards.forEach((c, i) => {
        c.f.material.map = face(CARDS[i], i);
      });
    })
    .catch(() => {});
  a.onEnv = (e) => {
    edge.envMap = e;
    edge.needsUpdate = true;
  };
  const tall = innerWidth / innerHeight < 0.9;
  return {
    tick,
    active(v) {
      on = v;
      if (!v) {
        hover = null;
        el.style.cursor = "";
      }
    },
    tap: (i) => tap(cards[i]),
    room: {
      inside: [
        { p: V(-14, 27.9, 1.72), l: V(-14.6, 34, 1.55), fov: 60 },
        { p: V(-13.3, 28.9, 1.78), l: V(-17.2, 33.6, 1.6), fov: 58 },
        { p: V(-12.9, 29.7, 1.9), l: V(-15.0, 34.2, 1.45), fov: 55 },
        tall
          ? { p: V(-14.1, 29.6, 2.0), l: V(-14.3, 33.6, 1.25), fov: 58 }
          : { p: V(-13.75, 30.15, 1.92), l: V(-14.42, 33.9, 1.36), fov: 52 },
      ],
      onEnter() {
        dirty = 1;
        speak();
      },
      say(cb) {
        say = cb;
      },
      hot: [
        {
          at: V(bx - 0.74, by - 0.1, 1.62),
          label: "Add to left",
          run: () => next(-1),
        },
        {
          at: V(bx + 0.74, by - 0.1, 1.62),
          label: "Add to right",
          run: () => next(1),
        },
        { at: V(bx, by, 2.02), label: "Clear the table", run: clear },
      ],
    },
  };
}
