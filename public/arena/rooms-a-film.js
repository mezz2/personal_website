// Film Room: sample possessions replay as ten dots on the big screen. The visitor sorts each one into a coloured group on the second panel.
// Everything shown is scripted sample movement, not tracking data.
import * as T from "three";

const PX = (s) => `${s}px "Press Start 2P",monospace`,
  GROUPS = [
    ["PICK + ROLL", "#ff8c2e", "pick-and-roll"],
    ["ISOLATION", "#4a9bff", "isolation"],
    ["TRANSITION", "#3ddc97", "transition"],
  ];
const HOOP = [41.75, 0],
  rnd = (a, b) => a + Math.random() * (b - a);

// ---- scripts. Feet, attacking +x. Each player is a list of [t, x, y]; ball is [t, holder] with passes between
function script(kind) {
  const s = Math.random() < 0.5 ? 1 : -1,
    j = () => rnd(-1.2, 1.2),
    k = rnd(0.92, 1.1);
  let o,
    ball,
    D = null,
    lag = 0.26,
    end;
  if (kind === 0) {
    const pop = Math.random() < 0.3;
    end = 5;
    o = [
      [
        [0, 10, 1],
        [1.2, 14, -1],
        [1.9, 16.5, -2],
        [2.7, 21, -10],
        [3.4, 26, -11.5],
        [4.2, 28.5, -12],
        [5, 28, -13],
      ],
      [
        [0, 31, -9],
        [1.1, 23, -7],
        [1.7, 18.8, -4.6],
        [2.5, 18.8, -4.6],
        ...(pop
          ? [
              [3.4, 21, 6],
              [5, 21.5, 7],
            ]
          : [
              [3.3, 27, -2.5],
              [4.2, 36.5, -1],
              [5, 40, 0.5],
            ]),
      ],
      [
        [0, 23, 17],
        [2.5, 22, 18.5],
        [5, 24, 18],
      ],
      [
        [0, 38, 21],
        [5, 38.5, 21.5],
      ],
      [
        [0, 34, -20],
        [2.5, 38.5, -21.5],
        [5, 39, -21.5],
      ],
    ];
    ball = [
      [0, 0],
      [3.5, 1],
    ];
    D = {
      0: [
        [0, 14, 0.8],
        [1.2, 18, -1.6],
        [1.9, 19.6, -3],
        [2.5, 19.5, -5.6],
        [3.3, 23, -8.5],
        [4.2, 27, -9.5],
        [5, 28, -10],
      ],
      1: [
        [0, 34, -7],
        [1.6, 24, -7],
        [2.6, 26, -8.5],
        [3.4, 28.5, -8.6],
        [4.3, 33, -4],
        [5, 37, -1],
      ],
    };
  } else if (kind === 1) {
    end = 5.4;
    o = [
      [
        [0, 19, 12],
        [0.8, 20.5, 12.6],
        [1.3, 19.6, 11.6],
        [1.9, 21, 13.2],
        [2.4, 20, 11],
        [2.9, 21.5, 13],
        [3.5, 27, 9.5],
        [4.2, 33, 6.5],
        [4.8, 34.2, 6],
        [5.4, 34.2, 6],
      ],
      [
        [0, 26, 4],
        [1.2, 33, -13],
        [5.4, 35, -13.5],
      ],
      [
        [0, 17, -7],
        [1.5, 16, -10],
        [5.4, 18, -12],
      ],
      [
        [0, 26, -18],
        [5.4, 25, -19],
      ],
      [
        [0, 38, -21],
        [5.4, 38.5, -21.5],
      ],
    ];
    ball = [[0, 0]];
  } else {
    end = 4.7;
    lag = 0.75;
    o = [
      [
        [0, -27, 4],
        [0.6, -22, 3],
        [1.6, -3, 1],
        [2.6, 16, -1],
        [3.3, 27, -2],
        [4, 33, -2.5],
        [4.7, 36, -3],
      ],
      [
        [0, -24, -15],
        [1, -8, -18.5],
        [2.2, 14, -18],
        [3.2, 31, -13],
        [3.9, 38.5, -4],
        [4.7, 41, -2],
      ],
      [
        [0, -21, 16],
        [1, -5, 20],
        [2.4, 18, 21],
        [3.6, 34, 20.5],
        [4.7, 38, 21],
      ],
      [
        [0, -29, -2],
        [1.4, -18, -3],
        [3, 6, 4],
        [4.7, 21, 6],
      ],
      [
        [0, -30, 9],
        [1.6, -20, 8],
        [3.2, 0, -8],
        [4.7, 17, -12],
      ],
    ];
    ball = [
      [0, 3],
      [0.35, 0],
      [3.3, 1],
    ];
    D = {
      0: [
        [0, -14, 3],
        [1, 4, 2],
        [2, 20, 0],
        [3, 31, -2],
        [3.8, 35, -3],
        [4.7, 37, -3],
      ],
      2: [
        [0, -12, 9],
        [1.2, 6, 10],
        [2.4, 24, 8],
        [3.6, 36, 2],
        [4.7, 39.5, -0.5],
      ],
    };
  }
  const fix = (L) => {
      const q = [j(), j()];
      return L.map(([t, x, y]) => [
        t * k,
        x + q[0] * 0.5,
        (y + q[1] * 0.6) * s,
      ]);
    },
    off = o.map(fix),
    def = {};
  for (const i in D || {}) def[i] = fix(D[i]);
  const seed = Math.random() * 9;
  const at = (L, t) => {
    let i = 0;
    while (i < L.length - 2 && t > L[i + 1][0]) i++;
    const a = L[i],
      b = L[i + 1],
      p = L[i - 1] || a,
      n = L[i + 2] || b,
      u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))),
      h = b[0] - a[0],
      c = (q) => {
        const m0 = ((b[q] - p[q]) / Math.max(0.01, b[0] - p[0])) * h,
          m1 = ((n[q] - a[q]) / Math.max(0.01, n[0] - a[0])) * h,
          u2 = u * u,
          u3 = u2 * u;
        return (
          (2 * u3 - 3 * u2 + 1) * a[q] +
          (u3 - 2 * u2 + u) * m0 +
          (3 * u2 - 2 * u3) * b[q] +
          (u3 - u2) * m1
        );
      };
    return [c(1), c(2)];
  };
  const wob = (i, t, a) => [
    Math.sin(t * 2.1 + i * 2.3 + seed) * a,
    Math.cos(t * 1.7 + i * 1.9 + seed) * a,
  ];
  const pos = (i, t, out) => {
    let p;
    if (i < 5) p = at(off[i], t);
    else {
      const q = i - 5;
      if (def[q]) p = at(def[q], t);
      else {
        const m = at(off[q], Math.max(0, t - lag * (1 + q * 0.12))),
          g = kind === 2 ? 0.1 : q ? 0.24 : 0.12,
          back = kind === 2 ? -4 : 0;
        p = [m[0] + (HOOP[0] - m[0]) * g + back, m[1] + (HOOP[1] - m[1]) * g];
      }
    }
    const w = wob(i, t, i < 5 ? 0.25 : 0.4);
    out[0] = Math.min(46, p[0] + w[0]);
    out[1] = Math.max(-24.4, Math.min(24.4, p[1] + w[1]));
    return out;
  };
  const E = end * k,
    B = ball.map(([t, i]) => [t * k, i]),
    pa = [0, 0],
    pb = [0, 0];
  const ballAt = (t, out) => {
    const shot = E - 0.55;
    let n = 0;
    while (n < B.length - 1 && t >= B[n + 1][0]) n++;
    const hold = (i, t, o) => {
      pos(i, t, o);
      const dx = HOOP[0] - o[0],
        dy = HOOP[1] - o[1],
        l = Math.hypot(dx, dy) || 1,
        side = Math.sin(t * 5) * 0.5;
      o[0] += (dx / l) * 1.1 - (dy / l) * side;
      o[1] += (dy / l) * 1.1 + (dx / l) * side;
      return o;
    };
    if (t > shot) {
      hold(B[n][1], shot, pa);
      const u = Math.min(1, (t - shot) / 0.5);
      out[0] = pa[0] + (HOOP[0] - pa[0]) * u;
      out[1] = pa[1] + (HOOP[1] - pa[1]) * u;
      out[2] = Math.sin(Math.PI * u);
      return out;
    }
    hold(B[n][1], t, out);
    out[2] = 0;
    if (n && t - B[n][0] < 0.32) {
      const u = (t - B[n][0]) / 0.32;
      hold(B[n - 1][1], B[n][0], pb);
      out[0] = pb[0] + (out[0] - pb[0]) * u;
      out[1] = pb[1] + (out[1] - pb[1]) * u;
      out[2] = 0.35 * Math.sin(Math.PI * u);
    }
    return out;
  };
  return { kind, end: E, pos, ballAt };
}

export function film(a, { V, ctx, small }) {
  const { cam, R } = ctx,
    reduced = ctx.quality.reduced,
    g = new T.Group();
  a.group.add(g);
  let say = () => {},
    on = false;
  const Y = 37.885,
    K = 0.0562,
    OX = 10.55 - 2.65 + 0.93 + 30 * K,
    OZ = 1.8,
    wx = (x) => OX + x * K,
    wz = (y) => OZ + y * K,
    RINGS = [
      [14.52, 2.16],
      [16.18, 2.16],
      [15.35, 0.92],
    ].map((p) => V(p[0], Y - 0.02, p[1])),
    RR = 0.56;
  // ---- the two screens
  const canvas = (w, h) => {
    const c = document.createElement("canvas"),
      k = small ? 0.5 : 1;
    c.width = w * k;
    c.height = h * k;
    const x = c.getContext("2d");
    x.scale(k, k);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return { c, x, t };
  };
  const M = canvas(1424, 800),
    S = canvas(940, 800),
    mm = new T.MeshBasicMaterial({ map: M.t }),
    sm = new T.MeshBasicMaterial({ map: S.t });
  mm.color.setScalar(1.3);
  sm.color.setScalar(1.15);
  a.group.traverse((o) => {
    if (o.name === "screen_main") o.material = mm;
    if (o.name === "screen_side") o.material = sm;
  });
  const st = {
    n: 1,
    play: null,
    t: 0,
    hold: 0,
    mode: "play",
    fly: 0,
    to: 0,
    sorted: [[], [], []],
    hover: -1,
    auto: 0,
    told: null,
  };
  function drawMain() {
    const { x, t } = M,
      m = 1424 / 5.3,
      X = (f) => (wx(f) - (10.55 - 2.65)) * m,
      Z = (f) => (1.86 + 1.49 - wz(f)) * m,
      f = K * m;
    x.fillStyle = "#e9d9bf";
    const gr = x.createRadialGradient(840, 400, 80, 840, 400, 900);
    gr.addColorStop(0, "#1c1a26");
    gr.addColorStop(1, "#0c0b12");
    x.fillStyle = gr;
    x.fillRect(0, 0, 1424, 800);
    x.save();
    x.beginPath();
    x.rect(X(-30), 0, 1424, 800);
    x.clip();
    x.fillStyle = "rgba(255,140,46,.035)";
    x.fillRect(X(-30), Z(25), X(47) - X(-30), 50 * f);
    x.fillStyle = "rgba(255,140,46,.10)";
    x.fillRect(X(28), Z(8), 19 * f, 16 * f);
    x.strokeStyle = "rgba(255,226,196,.62)";
    x.lineWidth = 3.5;
    const line = (...p) => {
        x.beginPath();
        p.forEach(([u, v], i) =>
          i ? x.lineTo(X(u), Z(v)) : x.moveTo(X(u), Z(v)),
        );
        x.stroke();
      },
      arc = (u, v, r, p, q) => {
        x.beginPath();
        x.arc(X(u), Z(v), r * f, p, q);
        x.stroke();
      };
    line([-31, 25], [47, 25], [47, -25], [-31, -25]);
    line([0, 25], [0, -25]);
    arc(0, 0, 6, 0, 7);
    line([47, 8], [28, 8], [28, -8], [47, -8]);
    arc(28, 0, 6, Math.PI / 2, Math.PI * 1.5);
    line([47, 22], [33, 22]);
    line([47, -22], [33, -22]);
    {
      const an = Math.asin(22 / 23.75);
      arc(41.75, 0, 23.75, Math.PI - an, Math.PI + an);
    }
    arc(41.75, 0, 4, Math.PI / 2, Math.PI * 1.5);
    line([43, 3], [43, -3]);
    x.strokeStyle = "#ff8c2e";
    arc(41.75, 0, 0.9, 0, 7);
    x.restore();
    x.fillStyle = "rgba(8,6,10,.72)";
    x.fillRect(0, 0, 226, 800);
    x.fillStyle = "#ff8c2e";
    x.fillRect(222, 0, 4, 800);
    x.textAlign = "left";
    x.textBaseline = "top";
    x.font = PX(16);
    x.fillStyle = "#b9aca0";
    x.fillText("POSSESSION", 24, 44);
    x.font = PX(64);
    x.fillStyle = "#fff0e1";
    x.fillText(String(st.n).padStart(2, "0"), 24, 78);
    x.font = PX(16);
    x.fillStyle = "#ff8c2e";
    x.fillText("SAMPLE", 24, 164);
    x.fillText("PREVIEW", 24, 190);
    x.fillStyle = "#b9aca0";
    x.fillText("OFFENCE", 58, 604);
    x.fillText("DEFENCE", 58, 648);
    x.fillText("BALL", 58, 692);
    for (const [c, y] of [
      ["#ff8c2e", 612],
      ["#4a9bff", 656],
      ["#fff6ea", 700],
    ]) {
      x.fillStyle = c;
      x.beginPath();
      x.arc(34, y, 10, 0, 7);
      x.fill();
    }
    if (st.told != null) {
      x.fillStyle = GROUPS[st.told][1];
      x.font = PX(16);
      x.fillStyle = "#b9aca0";
      x.fillText("SCRIPTED", 24, 300);
      x.fillText("AS", 24, 326);
      x.fillStyle = GROUPS[st.told][1];
      GROUPS[st.told][0]
        .split(" ")
        .forEach((w, i) => x.fillText(w, 24, 362 + i * 26));
    } else {
      x.fillStyle = "#fff0e1";
      x.font = PX(16);
      ["WHICH", "GROUP", "IS IT?"].forEach((w, i) =>
        x.fillText(w, 24, 300 + i * 28),
      );
    }
    t.needsUpdate = true;
  }
  function drawSide() {
    const { x, t } = S,
      m = 940 / 3.5;
    const gr = x.createLinearGradient(0, 0, 0, 800);
    gr.addColorStop(0, "#131019");
    gr.addColorStop(1, "#0a0810");
    x.fillStyle = gr;
    x.fillRect(0, 0, 940, 800);
    x.strokeStyle = "rgba(255,255,255,.045)";
    x.lineWidth = 2;
    for (let i = 1; i < 12; i++) {
      x.beginPath();
      x.moveTo(i * 80, 0);
      x.lineTo(i * 80, 800);
      x.moveTo(0, i * 80);
      x.lineTo(940, i * 80);
      x.stroke();
    }
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.font = PX(24);
    x.fillStyle = "#fff0e1";
    x.fillText("YOUR GROUPS", 470, 46);
    GROUPS.forEach(([n, c], i) => {
      const X = (RINGS[i].x - 13.6) * m,
        Z = (3.35 - RINGS[i].z) * m,
        r = RR * m;
      const h = x.createRadialGradient(X, Z, 10, X, Z, r * 1.25);
      h.addColorStop(0, c + (st.hover === i ? "66" : "3a"));
      h.addColorStop(1, c + "00");
      x.fillStyle = h;
      x.fillRect(X - 220, Z - 220, 440, 440);
      x.strokeStyle = c;
      x.lineWidth = st.hover === i ? 8 : 4;
      x.setLineDash([16, 12]);
      x.beginPath();
      x.arc(X, Z, r, 0, 7);
      x.stroke();
      x.setLineDash([]);
      x.font = PX(16);
      const w = x.measureText(n).width + 24;
      x.fillStyle = "#0a0810";
      x.fillRect(X - w / 2, Z + r - 15, w, 32);
      x.fillStyle = c;
      x.fillText(n, X, Z + r + 2);
      x.textAlign = "center";
      const k = st.sorted[i].length;
      x.fillStyle = "#fff0e1";
      x.fillText(k + (k === 1 ? " PLAY" : " PLAYS"), X, Z + r + 30);
    });
    t.needsUpdate = true;
  }

  // ---- dots, trails, sorted marks: small shaders on one instanced quad each
  const N = 11,
    MARKS = 90,
    quad = new T.PlaneGeometry(2, 2);
  const dotM = (extra) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "attribute vec4 pr; varying vec2 u; varying vec3 c; varying vec4 p; void main(){ u=position.xy; c=instanceColor; p=pr; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position.x,0.,position.y,1.); }", // pr: ring, glow, alpha
      fragmentShader: `varying vec2 u; varying vec3 c; varying vec4 p; void main(){ float d=length(u), w=fwidth(d), core=1.-smoothstep(.40-w,.40+w,d), ring=(smoothstep(.50-w,.50+w,d)-smoothstep(.60-w,.60+w,d))*p.x, halo=exp(-d*d*5.)*(1.-smoothstep(.7,1.,d))*p.y; vec3 col=mix(c*1.7+halo*c*.6,vec3(2.4),core*smoothstep(.4,.0,length(u-vec2(-.12,.14)))*.45); col=mix(col,vec3(2.2,1.9,1.6),ring); float a=max(max(core,ring),halo*.55)*p.z; if(a<.004) discard; gl_FragColor=vec4(col,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
    });
  const inst = (n) => {
    const m = new T.InstancedMesh(quad.clone(), dotM(), n);
    m.instanceColor = new T.InstancedBufferAttribute(
      new Float32Array(n * 3),
      3,
    );
    m.geometry.setAttribute(
      "pr",
      new T.InstancedBufferAttribute(new Float32Array(n * 4), 4),
    );
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  const dots = inst(N),
    marks = inst(MARKS);
  dots.renderOrder = 3;
  marks.renderOrder = 2;
  const Mx = new T.Matrix4(),
    qI = new T.Quaternion(),
    sc = V(1, 1, 1),
    P = V(0, 0, 0),
    col = new T.Color(),
    CO = new T.Color("#ff7a1a"),
    CD = new T.Color("#2f86ff"),
    CB = new T.Color("#fff2df"),
    GC = GROUPS.map((q) => new T.Color(q[1]));
  const put = (m, i, p, r, c, ring, halo, al) => {
      Mx.compose(p, qI, sc.set(r, r, r));
      m.setMatrixAt(i, Mx);
      m.setColorAt(i, c);
      m.geometry.attributes.pr.setXYZW(i, ring, halo, al, 0);
    },
    flush = (m) => {
      m.instanceMatrix.needsUpdate =
        m.instanceColor.needsUpdate =
        m.geometry.attributes.pr.needsUpdate =
          true;
    };
  const SEG = small ? 14 : 26,
    tg = new T.BufferGeometry(),
    tP = new Float32Array(N * (SEG + 1) * 2 * 3),
    tC = new Float32Array(N * (SEG + 1) * 2 * 4),
    tI = [];
  for (let i = 0; i < N; i++)
    for (let s = 0; s < SEG; s++) {
      const q = (i * (SEG + 1) + s) * 2;
      tI.push(q, q + 1, q + 3, q, q + 3, q + 2);
    }
  tg.setIndex(tI);
  tg.setAttribute("position", new T.BufferAttribute(tP, 3));
  tg.setAttribute("color", new T.BufferAttribute(tC, 4));
  const trail = new T.Mesh(
    tg,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  trail.frustumCulled = false;
  trail.renderOrder = 1;
  g.add(trail);
  const bar = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ color: 0xff7a1a }),
  );
  bar.rotation.x = Math.PI / 2;
  g.add(bar);
  const pulse = new T.Mesh(
    new T.RingGeometry(0.86, 1, 40),
    new T.MeshBasicMaterial({
      color: 0xffb060,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  pulse.rotation.x = Math.PI / 2;
  g.add(pulse);

  const spot = (gI, k) => {
    const r = 0.085 * Math.sqrt(k + 0.4),
      an = k * 2.39996;
    return [
      RINGS[gI].x + r * Math.cos(an) * 1.05,
      RINGS[gI].z + r * Math.sin(an),
    ];
  };
  function drawMarks() {
    let i = 0;
    st.sorted.forEach((L, gI) =>
      L.forEach((m, k) => {
        if (i >= MARKS) return;
        const [x, z] = spot(gI, k);
        P.set(x, Y - 0.012, z);
        put(
          marks,
          i++,
          P,
          0.085 * (m.pop ?? 1),
          GC[gI],
          m.ok ? 0.9 : 0,
          0.5,
          1,
        );
      }),
    );
    for (; i < MARKS; i++) {
      P.set(0, 0, -50);
      put(marks, i, P, 0.001, CB, 0, 0, 0);
    }
    flush(marks);
  }
  let bag = [];
  const next = () => {
    if (!bag.length) bag = [0, 1, 2, 0, 1, 2].sort(() => Math.random() - 0.5);
    st.play = script(bag.pop());
    st.t = 0;
    st.hold = 0;
    st.mode = "play";
    st.told = null;
    drawMain();
  };
  const skip = () => {
    if (st.mode === "fly") return;
    st.n++;
    next();
    say("New possession. Which group does it belong to?");
  };
  function sort(i) {
    if (st.mode === "fly" || st.mode === "told") return;
    st.mode = "fly";
    st.fly = 0;
    st.to = i;
    const k = st.play.kind;
    st.told = k;
    drawMain();
    say(
      k === i
        ? `Match: this sample was scripted as ${GROUPS[k][2]}.`
        : `You said ${GROUPS[i][2]}. This sample was scripted as ${GROUPS[k][2]}.`,
    );
  }

  // ---- projector beam: slices of the picture hanging in the dust, plus motes
  const LENS = V(12, 31.93, 3.16),
    n = small ? 7 : 16,
    bg = new T.BufferGeometry(),
    bp = [],
    bu = [],
    bi = [];
  for (let i = 0; i < n; i++) {
    const f = 0.05 + (0.9 * (i + 0.5)) / n;
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([u, v]) => {
      const e = V(10.55 + u * 2.65, Y, 1.86 + v * 1.49).lerp(LENS, 1 - f);
      bp.push(e.x, e.y, e.z);
      bu.push(u, v, f);
    });
    const q = i * 4;
    bi.push(q, q + 1, q + 2, q, q + 2, q + 3);
  }
  bg.setAttribute("position", new T.Float32BufferAttribute(bp, 3));
  bg.setAttribute("b", new T.Float32BufferAttribute(bu, 3));
  bg.setIndex(bi);
  const beam = new T.Mesh(
    bg,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { t: ctx.U.t, k: { value: 0.42 / n } },
      vertexShader:
        "attribute vec3 b; varying vec3 q,w; void main(){ q=b; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `uniform float t,k; varying vec3 q,w;
    float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } float no(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){ vec2 e=smoothstep(vec2(1.),vec2(.72),abs(q.xy)); float s=no(vec3(w.x*1.3+t*.07,w.y*.7-t*.05,w.z*1.5+t*.03))*.7+no(vec3(w.x*3.7-t*.05,w.y*2.,w.z*3.9))*.3; float rays=.75+.5*no(vec3(q.x*7.,q.y*5.,t*.12)); float a=e.x*e.y*(.25+1.1*s*s)*rays*k*mix(.95,.02,sqrt(q.z)); gl_FragColor=vec4(vec3(1.,.72,.46)*a,1.);
    #include <colorspace_fragment>
    }`,
    }),
  );
  beam.renderOrder = 6;
  beam.frustumCulled = false;
  g.add(beam);
  const motes = small ? 90 : 320,
    mp = new Float32Array(motes * 3),
    ms = new Float32Array(motes);
  for (let i = 0; i < motes; i++) {
    const f = 0.06 + 0.7 * Math.random(),
      u = rnd(-0.95, 0.95),
      v = rnd(-0.95, 0.95),
      e = V(10.55 + u * 2.65, Y, 1.86 + v * 1.49).lerp(LENS, 1 - f);
    mp.set([e.x, e.y, e.z], i * 3);
    ms[i] = Math.random();
  }
  const mg = new T.BufferGeometry();
  mg.setAttribute("position", new T.BufferAttribute(mp, 3));
  mg.setAttribute("s", new T.BufferAttribute(ms, 1));
  const dust = new T.Points(
    mg,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { t: ctx.U.t, px: { value: 1 } },
      vertexShader:
        "attribute float s; uniform float t,px; varying float a; void main(){ vec3 p=position+vec3(sin(t*.21+s*40.)*.16,cos(t*.17+s*31.)*.14,sin(t*.13+s*57.)*.12); a=(.35+.65*pow(.5+.5*sin(t*(.5+s)+s*90.),3.)); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(px*(.006+.010*s)/-m.z,1.2,7.); a*=smoothstep(.25,1.,-m.z); }",
      fragmentShader:
        "varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.78,.52)*a*exp(-d*d*3.)*.85,1.);\n#include <colorspace_fragment>\n}",
    }),
  );
  dust.frustumCulled = false;
  dust.renderOrder = 7;
  g.add(dust);

  // ---- tapping the panels
  const ray = new T.Raycaster(),
    pt = new T.Vector2(),
    pl = new T.Plane(V(0, -1, 0), Y),
    hp = V(0, 0, 0),
    el = R.domElement;
  let down = null;
  const at = (e) => {
    const b = el.getBoundingClientRect();
    pt.set(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      1 - ((e.clientY - b.top) / b.height) * 2,
    );
    ray.setFromCamera(pt, cam);
    if (!ray.ray.intersectPlane(pl, hp)) return -1;
    for (let i = 0; i < 3; i++)
      if (Math.hypot(hp.x - RINGS[i].x, hp.z - RINGS[i].z) < RR + 0.12)
        return i;
    return Math.abs(hp.x - 10.55) < 2.65 && Math.abs(hp.z - 1.86) < 1.5
      ? 3
      : -1;
  };
  el.addEventListener("pointermove", (e) => {
    if (!on || e.pointerType === "touch") return;
    const h = at(e);
    if (h !== st.hover) {
      const b = st.hover;
      st.hover = h;
      el.style.cursor = h >= 0 ? "pointer" : "";
      if (h < 3 || b < 3) drawSide();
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
      const h = at(e);
      if (h === 3) skip();
      else if (h >= 0) sort(h);
    }
  });

  const q = [0, 0],
    b3 = [0, 0, 0],
    F = [],
    tgt = V(0, 0, 0);
  for (let i = 0; i < N; i++) F.push(V(0, 0, 0));
  function tick(dt) {
    if (!st.play) return;
    const pl_ = st.play;
    dust.material.uniforms.px.value = R.domElement.height * 1.1;
    if (st.mode === "play") {
      st.t += dt * (reduced ? 0.6 : 1);
      if (st.t > pl_.end + 1.1) st.t = 0;
    }
    const t = Math.min(st.t, pl_.end);
    if (st.mode === "told") {
      st.hold -= dt;
      if (st.hold <= 0) {
        st.n++;
        next();
        return;
      }
    }
    const flying = st.mode === "fly",
      gone = st.mode === "told";
    if (flying) {
      st.fly += dt / (reduced ? 0.7 : 1.5);
      if (st.fly >= 1) {
        st.mode = "told";
        st.hold = 1.5;
        st.sorted[st.to].push({ ok: st.told === st.to, pop: 0 });
        drawSide();
        ctx.fx?.sound?.("tick");
      }
    }
    const [gx, gz] = flying ? spot(st.to, st.sorted[st.to].length) : [0, 0];
    let holder = -1,
      best = 9;
    pl_.ballAt(t, b3);
    for (let i = 0; i < 5; i++) {
      pl_.pos(i, t, q);
      const d = Math.hypot(q[0] - b3[0], q[1] - b3[1]);
      if (d < best) {
        best = d;
        holder = i;
      }
    }
    if (best > 2) holder = -1;
    for (let i = 0; i < N; i++) {
      const isB = i === 10;
      let r = isB ? 0.085 + 0.06 * b3[2] : 0.165,
        c = isB ? CB : i < 5 ? CO : CD;
      if (isB) P.set(wx(b3[0]), Y - 0.02 - 0.1 * b3[2], wz(b3[1]));
      else {
        pl_.pos(i, t, q);
        P.set(wx(q[0]), Y - 0.01, wz(q[1]));
      }
      let al = 1;
      if (flying) {
        const u = Math.max(0, Math.min(1, st.fly * 1.5 - i * 0.045)),
          e = u * u * (3 - 2 * u);
        F[i].copy(P);
        tgt.set(gx, Y - 0.03, gz);
        const an = i * 0.57 + st.fly * 7,
          rr = 0.34 * Math.sin(Math.PI * e);
        P.lerp(tgt, e);
        P.x += Math.cos(an) * rr;
        P.z += Math.sin(an) * rr + Math.sin(Math.PI * e) * 0.25;
        P.y -= Math.sin(Math.PI * e) * 1.15;
        r *= 1 - 0.45 * e;
        c = col.copy(c).lerp(GC[st.to], e);
        al = 1;
      }
      if (gone) al = 0;
      put(dots, i, P, r, c, i === holder && !flying ? 1 : 0, 1, al);
      // trail: the last stretch of the same path
      const span = isB ? 0.55 : 1.5,
        tr = isB ? CB : i < 5 ? CO : CD,
        fade = gone ? 0 : flying ? Math.max(0, 1 - st.fly * 2.5) : 1;
      let lx = 0,
        lz = 0,
        nx = 0,
        nz = 1;
      for (let s = 0; s <= SEG; s++) {
        const tt = Math.max(0, t - (span * s) / SEG);
        if (isB) pl_.ballAt(tt, b3);
        else pl_.pos(i, tt, q);
        const x = wx(isB ? b3[0] : q[0]),
          z = wz(isB ? b3[1] : q[1]);
        if (s) {
          const dx = x - lx,
            dz = z - lz,
            l = Math.hypot(dx, dz);
          if (l > 1e-5) {
            nx = -dz / l;
            nz = dx / l;
          }
        }
        lx = x;
        lz = z;
        const v = (i * (SEG + 1) + s) * 2,
          w = (isB ? 0.026 : 0.05) * (1 - s / SEG),
          k = (1 - s / SEG) ** 1.6 * fade * 0.9;
        tP.set(
          [
            x + nx * w,
            Y - 0.006,
            z + nz * w,
            x - nx * w,
            Y - 0.006,
            z - nz * w,
          ],
          v * 3,
        );
        tC.set([tr.r, tr.g, tr.b, k, tr.r, tr.g, tr.b, k], v * 4);
      }
      if (isB) pl_.ballAt(t, b3);
    }
    flush(dots);
    tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
    let popping = false;
    for (const L of st.sorted)
      for (const m of L)
        if (m.pop < 1) {
          m.pop = Math.min(1, m.pop + dt * 3.2);
          popping = true;
        }
    if (popping) drawMarks();
    const p = t / pl_.end,
      W = 5.3 - 0.93;
    bar.scale.set(W * p, 0.018, 1);
    bar.position.set(10.55 - 2.65 + 0.93 + (W * p) / 2, Y - 0.004, 0.395);
    const sh = Math.max(0, st.t - pl_.end) / 0.7;
    pulse.visible = sh > 0 && sh < 1 && !flying && !gone;
    pulse.position.set(wx(HOOP[0]), Y - 0.01, wz(0));
    pulse.scale.setScalar(0.06 + 0.32 * sh);
    pulse.material.opacity = 1 - sh;
  }
  for (const [i, k] of [
    [0, 4],
    [1, 3],
    [2, 4],
  ])
    for (let n = 0; n < k; n++)
      st.sorted[i].push({ ok: true, seed: true, pop: 1 });
  next();
  drawSide();
  drawMarks();
  document.fonts
    ?.load('16px "Press Start 2P"')
    .then(() => {
      drawMain();
      drawSide();
    })
    .catch(() => {});
  const tall = innerWidth / innerHeight < 0.9;
  return {
    tick,
    sort,
    skip,
    st,
    tier(t) {
      if (t > 1) {
        dust.visible = false;
        bg.setDrawRange(0, 0);
      }
    },
    active(v) {
      on = v;
      if (!v) {
        st.hover = -1;
        el.style.cursor = "";
      }
    },
    room: {
      inside: [
        { p: V(12, 27.9, 1.72), l: V(11.6, 34, 1.7), fov: 60 },
        { p: V(12, 29.4, 1.72), l: V(9.4, 34.6, 1.45), fov: 58 },
        { p: V(12.05, 30.2, 1.9), l: V(11.4, 38, 1.8), fov: 55 },
        tall
          ? { p: V(12.2, 29.3, 2.15), l: V(12.3, 38, 1.9), fov: 62 }
          : { p: V(12.3, 29.35, 2.12), l: V(12.35, 38, 1.92), fov: 53 },
      ],
      onEnter() {
        if (st.mode === "play") {
          st.t = 0;
        }
        say("Watch the dots, then pick a group.");
      },
      say(cb) {
        say = cb;
      },
      hot: [
        { at: V(9.0, Y, 3.3), label: "Next possession", run: skip },
        ...GROUPS.map((n, i) => ({
          at: V(RINGS[i].x, Y, RINGS[i].z),
          label: ["Pick and roll", "Isolation", "Transition"][i],
          run: () => sort(i),
        })),
      ],
    },
  };
}
