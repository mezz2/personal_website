// Core: renderer, court, hoop, net, ball, shot physics, scoreboard and the glue between modules.
// crowd.js, players.js, rooms-a.js, rooms-b.js and fx.js plug in through ctx (see docs/arena.md). Units are metres, Z is up, the hoop is at +X.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { asset } from "./assets.js";

const FT = 0.3048,
  RIM = new T.Vector3(12.75, 0, 3.04),
  RB = 0.119,
  RR = 0.2366,
  G = 9.81,
  EYE = new T.Vector3(0, 0, 3.2);
const V = (x, y, z) => new T.Vector3(x, y, z);
export const shotPos = (s) =>
  V(
    RIM.x - s.dist * FT * Math.cos((s.angle * Math.PI) / 180),
    s.dist * FT * Math.sin((s.angle * Math.PI) / 180) * -1,
    0,
  );

export const PLACES = {
  "shot-quality": {
    pin: V(6.4, -1.5, 0.5),
    cam: V(1.5, -5.6, 3.1),
    look: V(12, 0, 2.6),
  },
  "game-prediction": { pin: V(0, -2.7, 7.7), room: true },
  "trade-value": { pin: V(-5.2, 11.4, 3.4), room: true },
  "play-clustering": { pin: V(5.2, 11.4, 3.4), room: true },
  "draft-projection": { pin: V(0, 11, 1.9), room: true },
};
// building plan, shared by every module (docs/arena.md has the numbers)
export const PLAN = {
  tunnel: { x0: -2, x1: 2, y0: 10.4, y1: 23.4, h: 3.4, roofFrom: 19 },
  corridor: { x0: -22, x1: 30, y0: 23.4, y1: 27, h: 3.2 },
  doors: {
    "trade-value": -14,
    "game-prediction": 0,
    "play-clustering": 12,
    "draft-projection": 26,
  },
};
const LINKS = [
  ["shot-quality", "game-prediction"],
  ["shot-quality", "trade-value"],
  ["game-prediction", "trade-value"],
  ["play-clustering", "game-prediction"],
  ["play-clustering", "trade-value"],
  ["shot-quality", "draft-projection"],
  ["game-prediction", "draft-projection"],
  ["trade-value", "draft-projection"],
  ["play-clustering", "draft-projection"],
];
const OVER = { cam: V(1.2, -16.5, 8.8), look: V(0, 6, 5.9) };

export async function createArena(
  canvas,
  { reduced = false, status = {}, onProgress = () => {}, only = null } = {},
) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const R = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  R.toneMapping = T.AgXToneMapping;
  R.toneMappingExposure = 1.22;
  // ---- quality ladder: each rung is a pixel budget and a detail tier. perf.js-style control lives beside the frame loop below.
  const RUNGS = small
    ? [
        [1.25e6, 0],
        [0.9e6, 0],
        [0.65e6, 1],
        [0.45e6, 2],
      ]
    : [
        [2.9e6, 0],
        [2.0e6, 0],
        [1.4e6, 0],
        [1.05e6, 1],
        [0.75e6, 2],
      ];
  let rung = 1,
    ratio = 1;
  try {
    const v = localStorage.getItem("hoopslab-rung");
    if (v !== null && RUNGS[+v]) rung = +v;
  } catch {}
  const scene = new T.Scene();
  scene.background = new T.Color(0x030305);
  const cam = new T.PerspectiveCamera(56, 1, 0.05, 140);
  cam.up.set(0, 0, 1);
  R.shadowMap.enabled = !small;
  R.shadowMap.type = T.PCFSoftShadowMap;
  const U = { t: { value: 0 }, house: { value: 1 }, excite: { value: 0.2 } };
  const b64glb = async (u) => {
    const r = await fetch(asset(u));
    if (!r.ok) throw Error(u + " " + r.status);
    let buf;
    if (u.endsWith(".json")) {
      const j = await r.json(),
        b = atob(j.glb),
        a = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
      buf = a.buffer;
    } else buf = await r.arrayBuffer();
    return new GLTFLoader().parseAsync(buf, "");
  };
  const ctx = {
    T,
    R,
    scene,
    cam,
    U,
    V,
    RIM,
    RB,
    FT,
    PLAN,
    PLACES,
    shotPos,
    status,
    quality: { small, reduced, tier: 0 },
    ticks: [],
    tiers: [],
    load: {
      glb: b64glb,
      json: (u) =>
        fetch(asset(u)).then((r) => {
          if (!r.ok) throw Error(u + " " + r.status);
          return r.json();
        }),
      tex: (u, srgb = true) =>
        new T.TextureLoader().loadAsync(asset(u)).then((t) => {
          if (srgb) t.colorSpace = T.SRGBColorSpace;
          t.anisotropy = 8;
          return t;
        }),
    },
  };
  // optional modules: a missing or broken one falls back to a stub, so the rest still runs
  const plug = async (file, fn, stub) => {
    if (only && !only.includes(file)) return stub;
    try {
      return {
        ...stub,
        ...(await (await import("./" + file + ".js"))[fn](ctx)),
      };
    } catch (e) {
      console.error("[module " + file + "]", e);
      return stub;
    }
  };

  // ---- loading, with real progress
  let got = 0;
  const files = [
    "court.webp",
    "ball.webp",
    "ball-bump.webp",
    "env.jpg",
    "meshes.json",
  ];
  const tick = (x) => {
    onProgress(++got / (files.length + 3));
    return x;
  };
  const tex = (u, srgb = true) =>
    new T.TextureLoader().loadAsync(asset(u)).then((t) => {
      if (srgb) t.colorSpace = T.SRGBColorSpace;
      return tick(t);
    });
  const [courtT, ballT, bumpT, envT, glb] = await Promise.all([
    tex(files[0]),
    tex(files[1]),
    tex(files[2], false),
    tex(files[3]),
    fetch(asset(files[4]))
      .then((r) => {
        if (!r.ok) throw Error("meshes " + r.status);
        return r.json();
      })
      .then((j) => {
        const b = atob(j.glb),
          a = new Uint8Array(b.length);
        for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
        return new GLTFLoader().parseAsync(a.buffer, "");
      })
      .then(tick),
  ]);
  await document.fonts?.load('8px "Press Start 2P"').catch(() => {});
  courtT.anisotropy = R.capabilities.getMaxAnisotropy();
  envT.mapping = T.EquirectangularReflectionMapping;
  const pm = new T.PMREMGenerator(R);
  const envScene = new T.Scene();
  {
    const g = new T.SphereGeometry(10, 48, 24);
    g.scale(-1, 1, 1);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: envT }));
    m.rotation.set(Math.PI / 2, Math.PI, 0);
    envScene.add(m);
  }
  scene.environment = pm.fromScene(envScene).texture;
  scene.environmentIntensity = 1.1;

  // ---- floor: baked court plus live, slightly blurred reflections
  const CW = 34,
    CH = (34 * 2482) / 4096;
  const FU = { house: U.house, heat: { value: 0 } };
  const floor = new Reflector(new T.PlaneGeometry(CW, CH), {
    textureWidth: small ? 256 : 512,
    textureHeight: small ? 256 : 512,
    clipBias: 0.001,
    multisample: 0,
    shader: {
      name: "Court",
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        court: { value: courtT },
        house: { value: 1 },
        eye: { value: V(0, 0, 0) },
      },
      vertexShader:
        "uniform mat4 textureMatrix; varying vec4 r; varying vec2 u; varying vec3 w; void main(){ u=uv; r=textureMatrix*vec4(position,1.); w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `uniform sampler2D tDiffuse,court; uniform float house; varying vec4 r; varying vec2 u; varying vec3 w;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){ vec3 a=texture2D(court,u).rgb; vec3 v=normalize(cameraPosition-w); float F=.035+.80*pow(1.-max(v.z,0.),4.2);
        float row=floor(w.y/.057); vec2 pl=vec2(row,floor(w.x/1.05+h(vec2(row,3.))*9.)); float wood=step(abs(w.y),7.62)*step(abs(w.x),14.32); vec2 j=(vec2(h(pl),h(pl+7.))-.5)*.008*wood;
        float dist=length(cameraPosition-w); vec2 q=r.xy/r.w+j; vec3 s=vec3(0.); float n=0.;
        for(int k=-2;k<=2;k++){ float g=exp(-float(k*k)*.30); s+=min(textureLod(tDiffuse,q+vec2(0.,float(k)*.0052+.0029),1.7).rgb,vec3(4.))*g; n+=g; }
        gl_FragColor=vec4(a*house*.74+s/n*F,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    },
  });
  floor.material.uniforms.court.value = courtT;
  scene.add(floor);
  {
    const t = floor.getRenderTarget().texture;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    const mirror = floor.onBeforeRender;
    floor.onBeforeRender = (...a) => {
      const off = (ctx.roomMods || [])
        .map((m) => m.group)
        .filter((g) => g?.visible);
      off.forEach((g) => (g.visible = false));
      mirror.apply(floor, a);
      off.forEach((g) => (g.visible = true));
    };
  } // rooms never show in the court's reflection

  // ---- lights for the moving things: one shadow-casting key that follows the action, plus fill
  const key = new T.DirectionalLight(0xfff1dd, 2.4);
  key.position.set(4, -8, 20);
  scene.add(key, key.target);
  key.castShadow = !small;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, {
    left: -8,
    right: 8,
    top: 8,
    bottom: -8,
    near: 4,
    far: 40,
  });
  const fill = new T.DirectionalLight(0xffc794, 0.7);
  fill.position.set(-6, 9, 9);
  scene.add(fill);
  const shade = new T.Mesh(
    new T.PlaneGeometry(CW, CH),
    new T.ShadowMaterial({ opacity: 0.42 }),
  );
  shade.position.z = 0.004;
  shade.receiveShadow = true;
  scene.add(shade);
  ctx.lights = { key, fill };
  ctx.aimLight = (p) => {
    key.target.position.set(p.x, p.y, 0);
    key.position.set(p.x + 3, p.y - 7, 18);
  };

  // ---- hoop (both ends)
  const std = (c, r = 0.4, m = 0, x = {}) =>
    new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x });
  const led = std(0x1a0100, 0.4, 0, {
    emissive: 0xff1408,
    emissiveIntensity: 0,
  });
  const mats = {
    G_Backboard_glass: new T.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.13,
      roughness: 0.04,
      clearcoat: 1,
      depthWrite: false,
    }),
    G_Glass_white_print: std(0xf4f4f4, 0.3),
    G_Steel: std(0x9a9aa0, 0.3, 0.9),
    G_Vinyl_padding: std(0x141316, 0.5),
    G_Vinyl_orange: std(0xd4520c, 0.45),
    "G_Powder-coat_black": std(0x101012, 0.45),
    G_Rim_orange: std(0xe8470a, 0.3),
    G_Clock_housing: std(0x08080a, 0.35),
    G_Buzzer_LED: led,
  };
  const hoop = new T.Group();
  glb.scene.updateMatrixWorld(true);
  [...glb.scene.children].forEach((o) =>
    o.traverse((m) => {
      if (!m.isMesh || /^defender/.test(o.name) || /^defender/.test(m.name))
        return;
      const g = m.geometry
        .clone()
        .applyMatrix4(m.matrixWorld)
        .rotateX(Math.PI / 2);
      {
        const k = Object.keys(mats).find(
          (k) =>
            (m.material?.name || "").startsWith(k) ||
            o.name.includes(k.slice(2)),
        );
        hoop.add(new T.Mesh(g, mats[k] || mats.G_Steel));
      }
    }),
  );
  scene.add(hoop);
  {
    const h2 = hoop.clone();
    h2.rotation.z = Math.PI;
    scene.add(h2);
  }

  // ---- net: rope particles, constraint solved each frame
  const NN = 12,
    NK = 8,
    np = [],
    nq = [],
    nr = [],
    ncon = [];
  for (let k = 0; k < NK; k++)
    for (let i = 0; i < NN; i++) {
      const u = k / (NK - 1),
        r = 0.2286 * (1 - u) + 0.128 * u - 0.03 * Math.sin(Math.PI * u),
        a = (2 * Math.PI * (i + 0.5 * (k & 1))) / NN;
      np.push(V(RIM.x + r * Math.cos(a), r * Math.sin(a), 3.034 - 0.44 * u));
    }
  np.forEach((p) => {
    nq.push(p.clone());
    nr.push(p.clone());
  });
  for (let k = 0; k < NK - 1; k++)
    for (let i = 0; i < NN; i++)
      for (const n of k & 1 ? [i, (i + 1) % NN] : [i, (i + NN - 1) % NN]) {
        const a = k * NN + i,
          b = (k + 1) * NN + n;
        ncon.push([a, b, np[a].distanceTo(np[b]) * 1.01]);
      }
  const rope = new T.InstancedMesh(
    new T.CylinderGeometry(0.0034, 0.0034, 1, 5, 1, true),
    std(0xf3efe6, 0.8),
    ncon.length * 2,
  );
  rope.frustumCulled = false;
  scene.add(rope);
  {
    let c = 0;
    const M = new T.Matrix4(),
      q = new T.Quaternion(),
      up = V(0, 1, 0),
      d = V(0, 0, 0),
      m = V(0, 0, 0),
      s = V(1, 1, 1);
    rope.userData.draw = () => {
      for (const flip of [1, -1]) {
        c = flip > 0 ? 0 : ncon.length;
        for (const [a, b] of ncon) {
          const A = flip > 0 ? np[a] : nr[a],
            B = flip > 0 ? np[b] : nr[b];
          d.subVectors(B, A);
          const l = d.length() || 1e-6;
          d.divideScalar(l);
          m.addVectors(A, B).multiplyScalar(0.5);
          if (flip < 0) {
            d.x *= -1;
            m.x *= -1;
          }
          q.setFromUnitVectors(up, d);
          s.set(1, l, 1);
          rope.setMatrixAt(c++, M.compose(m, q, s));
        }
      }
      rope.instanceMatrix.needsUpdate = true;
    };
    rope.userData.draw();
  }
  let netHot = 0;
  function stepNet(dt, b, bv) {
    const n = 4,
      h = dt / n,
      e = V(0, 0, 0);
    for (let s = 0; s < n; s++) {
      for (let i = NN; i < np.length; i++) {
        const p = np[i],
          o = nq[i],
          x = p.x,
          y = p.y,
          z = p.z,
          d = 0.987;
        p.x += (x - o.x) * d + (nr[i].x - x) * 60 * h * h;
        p.y += (y - o.y) * d + (nr[i].y - y) * 60 * h * h;
        p.z += (z - o.z) * d + (nr[i].z - z) * 60 * h * h - 4 * h * h;
        o.set(x, y, z);
      }
      for (let it = 0; it < 5; it++) {
        for (const [a, c, L] of ncon) {
          e.subVectors(np[c], np[a]);
          const l = e.length(),
            f = (l - L) / l;
          if (f < 0 && it) continue;
          const w = a < NN ? 1 : 0.5,
            k = f < 0 ? 0.06 : 1;
          if (a >= NN) np[a].addScaledVector(e, f * 0.5 * k);
          np[c].addScaledVector(e, -f * w * k);
        }
        if (b)
          for (let i = NN; i < np.length; i++) {
            e.subVectors(np[i], b);
            const l = e.length();
            if (l < RB + 0.004) np[i].addScaledVector(e, (RB + 0.004 - l) / l);
          }
      }
    }
  }

  // ---- ball, people, markers
  const ball = new T.Mesh(
    new T.SphereGeometry(RB, 48, 32),
    new T.MeshStandardMaterial({
      map: ballT,
      bumpMap: bumpT,
      bumpScale: 1.4,
      roughness: 0.56,
    }),
  );
  scene.add(ball);
  const blobT = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d"),
      g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, "rgba(0,0,0,.75)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const blob = (r) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(r, r),
      new T.MeshBasicMaterial({
        map: blobT,
        transparent: true,
        depthWrite: false,
      }),
    );
    m.position.z = 0.006;
    scene.add(m);
    return m;
  };
  const ballSh = blob(0.62);
  const dash = (c) => {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { c: { value: new T.Color(c) }, t: U.t, n: { value: 10 } },
      vertexShader:
        "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader:
        "uniform vec3 c; uniform float t,n; varying vec2 u; void main(){ float a=step(.42,fract(u.x*n-t*.55)); gl_FragColor=vec4(c*1.6,a*.95);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
    });
    const p = new T.Mesh(new T.PlaneGeometry(1, 1), m);
    p.visible = false;
    p.userData.set = (a, b, w) => {
      const d = V(b.x - a.x, b.y - a.y, 0),
        l = d.length();
      p.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0.012);
      p.scale.set(l, w, 1);
      p.rotation.z = Math.atan2(d.y, d.x);
      m.uniforms.n.value = Math.max(2, l * 3.2);
      p.visible = l > 0.2;
    };
    scene.add(p);
    return p;
  };
  const lineHoop = dash(0xff9a3c),
    lineDef = dash(0x5aa5ff);
  const hexG = new T.CircleGeometry(0.36, 6),
    hexE = new T.RingGeometry(0.4, 0.47, 6),
    hexes = new T.Group();
  scene.add(hexes);
  function mark(s, live) {
    const p = shotPos(s),
      c = new T.Color(live ? 0xffffff : s.made ? 0xff3a22 : 0x2f7de0);
    const g = new T.Group();
    const o = {
      transparent: true,
      depthWrite: false,
      blending: live ? T.AdditiveBlending : T.NormalBlending,
    };
    if (!live)
      g.add(
        new T.Mesh(
          hexG,
          new T.MeshBasicMaterial({ color: c, opacity: 0.85, ...o }),
        ),
      );
    g.add(
      new T.Mesh(
        hexE,
        new T.MeshBasicMaterial({
          color: c.clone().multiplyScalar(live ? 1.3 : 1.6),
          opacity: 0.9,
          ...o,
        }),
      ),
    );
    g.position.set(p.x, p.y, 0.009);
    hexes.add(g);
    return g;
  }

  // ---- scoreboard
  const bc = document.createElement("canvas");
  bc.width = 320;
  bc.height = 180;
  const bx = bc.getContext("2d"),
    bt = new T.CanvasTexture(bc);
  bt.colorSpace = T.SRGBColorSpace;
  bt.magFilter = T.NearestFilter;
  bt.minFilter = T.LinearFilter;
  bt.generateMipmaps = false;
  function board(lines) {
    bx.fillStyle = "#08070c";
    bx.fillRect(0, 0, 320, 180);
    bx.strokeStyle = "#2c170c";
    for (const r of [50, 80, 115, 150]) {
      bx.beginPath();
      bx.arc(160, 90, r, 0, 7);
      bx.stroke();
    }
    bx.textBaseline = "top";
    for (const [t, y, s, c, al = "center"] of lines) {
      bx.font = `${s}px "Press Start 2P",monospace`;
      bx.textAlign = al;
      const x = al === "left" ? 10 : al === "right" ? 310 : 160;
      if (s > 20) {
        bx.fillStyle = "#78300a";
        bx.fillText(t, x + s / 8, y + s / 8);
      }
      bx.fillStyle = c || "#ff8c2e";
      bx.fillText(t, x, y);
    }
    bt.needsUpdate = true;
  }
  {
    // centre-hung scoreboard: four raked LED walls, a belly ring with moving text, speaker clusters and rigging
    const g = new T.Group(),
      w = 3.45,
      d = 2.6,
      z = 8,
      H = 3.7;
    g.name = "scoreboard";
    const ledMat = (map, gain, cols, scroll) =>
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: {
          map: { value: map },
          t: U.t,
          n: {
            value: new T.Vector2(
              cols,
              (cols * map.image.height) / map.image.width,
            ),
          },
          gain: { value: gain },
          scroll: { value: scroll },
        },
        vertexShader:
          "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader:
          "uniform sampler2D map; uniform vec2 n; uniform float t,gain,scroll; varying vec2 u; void main(){ vec2 q=vec2(u.x+t*scroll,u.y); vec3 c=texture2D(map,q).rgb; vec2 f=fract(u*n)-.5; float px=max(fwidth(u.x*n.x),fwidth(u.y*n.y)); float dotm=mix(smoothstep(.52,.30,length(f))*1.7,1.,smoothstep(.35,1.1,px)); float scan=.97+.03*sin(u.y*n.y*.35-t*5.); gl_FragColor=vec4(c*dotm*gain*scan+vec3(.004,.004,.006),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      });
    const sm = ledMat(bt, 2.1, 320, 0),
      quad = (a, b, c, e, m = sm, uv = [0, 0, 1, 0, 1, 1, 0, 1]) => {
        const q = new T.BufferGeometry();
        q.setAttribute(
          "position",
          new T.Float32BufferAttribute([...a, ...b, ...c, ...e], 3),
        );
        q.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        q.setIndex([0, 1, 2, 0, 2, 3]);
        q.computeVertexNormals();
        const o = new T.Mesh(q, m);
        g.add(o);
        return o;
      };
    const rc = document.createElement("canvas");
    rc.width = 1024;
    rc.height = 32;
    {
      const x = rc.getContext("2d");
      x.fillStyle = "#0b0603";
      x.fillRect(0, 0, 1024, 32);
      x.font = '16px "Press Start 2P",monospace';
      x.textBaseline = "middle";
      x.fillStyle = "#ff8c2e";
      x.fillText("HOOPS LAB", 16, 17);
      x.fillStyle = "#ffe9d2";
      x.fillText("READ THE MODEL", 240, 17);
      x.fillStyle = "#ff8c2e";
      x.fillText("BEAT THE MODEL", 560, 17);
      x.fillStyle = "#6fb1ff";
      x.fillText("xFG", 870, 17);
    }
    const rt = new T.CanvasTexture(rc);
    rt.colorSpace = T.SRGBColorSpace;
    rt.wrapS = T.RepeatWrapping;
    rt.magFilter = T.NearestFilter;
    const rm = ledMat(rt, 1.9, 512, 0.012);
    const bk = std(0x0b0b0e, 0.55, 0.4, { envMapIntensity: 0.35 }),
      tr = std(0x2a2b30, 0.35, 0.9, { envMapIntensity: 0.5 }),
      add = (x, y, h, px, py, pz, m = bk) => {
        const o = new T.Mesh(new T.BoxGeometry(x, y, h), m);
        o.position.set(px, py, pz);
        g.add(o);
        return o;
      };
    const C4 = [
      [-1, -1, 1, -1],
      [1, -1, 1, 1],
      [1, 1, -1, 1],
      [-1, 1, -1, -1],
    ];
    for (const [ax, ay, bx_, by] of C4) {
      quad(
        [ax * w * 0.93, ay * d * 0.93, z],
        [bx_ * w * 0.93, by * d * 0.93, z],
        [bx_ * w * 1.03, by * d * 1.03, z + H],
        [ax * w * 1.03, ay * d * 1.03, z + H],
      );
      quad(
        [ax * w * 1.1, ay * d * 1.12, z + H + 0.22],
        [bx_ * w * 1.1, by * d * 1.12, z + H + 0.22],
        [bx_ * w * 1.13, by * d * 1.15, z + H + 0.86],
        [ax * w * 1.13, ay * d * 1.15, z + H + 0.86],
        rm,
        [0, 0, 0.5, 0, 0.5, 1, 0, 1],
      );
      quad(
        [ax * w * 0.6, ay * d * 0.6, z - 0.62],
        [bx_ * w * 0.6, by * d * 0.6, z - 0.62],
        [bx_ * w * 0.74, by * d * 0.74, z - 0.22],
        [ax * w * 0.74, ay * d * 0.74, z - 0.22],
        rm,
        [0, 0, 0.33, 0, 0.33, 1, 0, 1],
      );
    }
    add(w * 2.16, d * 2.16, 0.12, 0, 0, z + H + 0.08, tr);
    add(w * 1.95, d * 1.95, 0.1, 0, 0, z - 0.06, tr);
    add(w * 2.2, d * 2.24, 0.06, 0, 0, z + H + 0.93, tr);
    add(w * 1.66, d * 1.66, H + 0.7, 0, 0, z + H / 2 + 0.3);
    add(w * 1.4, d * 1.4, 0.3, 0, 0, z - 0.2);
    add(w * 1.16, d * 1.16, 0.05, 0, 0, z - 0.66, tr);
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const p = add(
          0.09,
          0.09,
          H + 0.1,
          sx * w * 0.985,
          sy * d * 0.985,
          z + H / 2,
          tr,
        );
        p.rotation.set(-sy * 0.035, sx * 0.05, 0);
        for (let i = 0; i < 4; i++) {
          const b = add(
            0.55,
            0.34,
            0.3,
            sx * (w * 0.8),
            sy * (d * 0.74),
            z + H + 1.25 + i * 0.33,
          );
          b.rotation.x = sy * (0.1 + i * 0.1);
          b.rotation.z = Math.atan2(sy, sx) * 0.0;
        }
        const c = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 17, 6), tr);
        c.rotation.x = Math.PI / 2;
        c.position.set(sx * 2.2, sy * 1.7, z + H + 9.4);
        g.add(c);
      }
    // belly screen, seen from the floor
    quad(
      [-1.75, -1.3, z - 0.69],
      [1.75, -1.3, z - 0.69],
      [1.75, 1.3, z - 0.69],
      [-1.75, 1.3, z - 0.69],
      sm,
      [0, 1, 1, 1, 1, 0, 0, 0],
    );
    g.updateMatrixWorld(true);
    const by = new Map();
    g.children.forEach((o) => {
      const a = by.get(o.material) || [];
      const q = o.geometry.clone().applyMatrix4(o.matrixWorld);
      a.push(q);
      by.set(o.material, a);
    });
    g.clear();
    by.forEach((a, m) => {
      const o = new T.Mesh(mergeGeometries(a), m);
      o.matrixAutoUpdate = false;
      g.add(o);
    });
    scene.add(g);
    ctx.scoreboard = g;
  }

  // ---- modules
  hoop.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = true;
  });
  ball.castShadow = true;
  Object.assign(ctx, { ball, hoop, board, screenTex: bt, led });
  const crowd = await plug("crowd", "createCrowd", {
    react() {},
    setVisible() {},
  });
  onProgress(++got / (files.length + 3));
  const players = await plug("players", "createPlayers", {
    setup(s) {
      const p = shotPos(s);
      return {
        release: p.clone().setZ(2.36),
        defender: p.clone().add(V(1, 0, 0)),
      };
    },
    shoot: async () => {},
    hold(t) {
      return false;
    },
    react() {},
    hide() {},
  });
  onProgress(++got / (files.length + 3));
  const fx = await plug("fx", "createFx", {
    render: null,
    resize() {},
    camera() {},
    event() {},
    sound() {},
  });
  onProgress(++got / (files.length + 3));
  Object.assign(ctx, { crowd, players, fx });
  // rooms load on first visit, behind the walk down the tunnel
  const ROOMS = {};
  let roomsP;
  const loadRooms = () =>
    (roomsP ||= Promise.all([
      plug("rooms-a", "createRoomsA", { rooms: {}, setActive() {} }),
      plug("rooms-b", "createRoomsB", { rooms: {}, setActive() {} }),
    ]).then((a) => {
      for (const m of a)
        for (const [id, r] of Object.entries(m.rooms))
          ROOMS[id] = { ...r, mod: m };
      ctx.roomMods = a;
      a.forEach((m) => {
        m.setActive(null);
        m.group && warm(m.group);
      });
      return a;
    }));

  // compile shaders and upload textures ahead of need, a little at a time, so nothing stutters on first sight
  const hdrLike = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
  async function warm(root, eager) {
    const old = R.getRenderTarget();
    R.setRenderTarget(hdrLike);
    let p;
    try {
      p = R.compileAsync(root, cam, scene);
    } catch {}
    R.setRenderTarget(old);
    const set = new Set();
    root.traverse((o) => {
      for (const m of [].concat(o.material || [])) {
        for (const k in m) if (m[k]?.isTexture) set.add(m[k]);
        for (const k in m.uniforms || {}) {
          const v = m.uniforms[k]?.value;
          if (v?.isTexture) set.add(v);
        }
      }
    });
    for (const t of set)
      if (t.image && !t.isRenderTargetTexture) {
        R.initTexture(t);
        if (!eager) await new Promise((r) => setTimeout(r, 30));
      }
    await Promise.race([p, new Promise((r) => setTimeout(r, 6000))]);
  }

  // ---- camera rig: eased moves and walked paths
  const C = { p: OVER.cam.clone(), l: OVER.look.clone(), fov: 60 },
    F = { on: false };
  let inset = { right: 0, bottom: 0, top: 0 },
    W = 1,
    H = 1,
    mode = "arena",
    fovT = 60,
    here = null,
    trip = 0;
  const stop = () => {
    if (F.on) {
      F.on = false;
      const d = F.done;
      F.done = null;
      d?.();
    }
  };
  const go = (p, l, d = 1.8, fov = fovT) => {
    stop();
    if (reduced) {
      C.p.copy(p);
      C.l.copy(l);
      C.fov = fovT = fov;
      lens();
      return Promise.resolve();
    }
    Object.assign(F, {
      on: true,
      u: 0,
      d,
      pc: [C.p.clone(), p.clone()],
      lc: [C.l.clone(), l.clone()],
      f0: C.fov,
      f1: fov,
      curve: null,
    });
    fovT = fov;
    return new Promise((r) => (F.done = r));
  };
  // pts: [{ p, l, fov? }] walked at an even speed, looking ahead smoothly
  const follow = (pts, d) => {
    stop();
    const last = pts[pts.length - 1];
    if (reduced || pts.length < 2) return go(last.p, last.l, 0.8, last.fov);
    Object.assign(F, {
      on: true,
      u: 0,
      d,
      curve: new T.CatmullRomCurve3(
        [C.p.clone(), ...pts.map((q) => q.p)],
        false,
        "centripetal",
      ),
      look: new T.CatmullRomCurve3(
        [C.l.clone(), ...pts.map((q) => q.l)],
        false,
        "centripetal",
      ),
      f0: C.fov,
      f1: last.fov || fovT,
    });
    fovT = F.f1;
    return new Promise((r) => (F.done = r));
  };
  function size() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    ratio = Math.max(
      0.6,
      Math.min(devicePixelRatio || 1, 2, Math.sqrt(RUNGS[rung][0] / (W * H))),
    );
    R.setPixelRatio(ratio);
    R.setSize(W, H, false);
    fx.resize(W, H, ratio);
    lens();
  }
  function lens() {
    const w = W - inset.right,
      h = H - inset.bottom - inset.top,
      a = w / h;
    cam.aspect = W / H;
    const vf = C.fov * (a < 0.9 ? 1.24 : 1);
    cam.fov =
      (2 * Math.atan((Math.tan((vf * Math.PI) / 360) * H) / h) * 180) / Math.PI;
    cam.setViewOffset(
      W,
      H,
      inset.right / 2,
      (inset.bottom - inset.top) / 2,
      W,
      H,
    );
    cam.updateProjectionMatrix();
  }

  // ---- shot physics: find a launch whose simulated flight ends the way the shot ended
  function fly(p0, v0) {
    const p = p0.clone(),
      v = v0.clone(),
      h = 1 / 240,
      path = [p.clone()],
      e = V(0, 0, 0);
    let made = false,
      hits = 0,
      tRim = 0,
      bank = false;
    for (let i = 1; i < 240 * 6; i++) {
      v.z -= G * h;
      const z0 = p.z;
      p.addScaledVector(v, h);
      if (
        p.x + RB > 13.105 &&
        p.x < 13.2 &&
        v.x > 0 &&
        Math.abs(p.y) < 0.95 &&
        p.z > 2.88 &&
        p.z < 4
      ) {
        p.x = 13.105 - RB;
        v.x *= -0.62;
        bank = true;
        tRim ||= i;
      }
      const dx = p.x - RIM.x,
        dy = p.y,
        r = Math.hypot(dx, dy) || 1e-6;
      e.set(p.x - (RIM.x + (dx / r) * RR), p.y - (dy / r) * RR, p.z - RIM.z);
      const l = e.length();
      if (l < RB + 0.0085) {
        e.divideScalar(l);
        p.addScaledVector(e, RB + 0.0085 - l);
        const vn = v.dot(e);
        if (vn < 0) {
          v.addScaledVector(e, -1.5 * vn);
          if (vn < -0.3) hits++;
          tRim ||= i;
        }
      }
      if (z0 > RIM.z && p.z <= RIM.z && r < RR - 0.06) {
        made = true;
        tRim ||= i;
      }
      if (made && p.z < RIM.z && p.z > 2.55) {
        v.x *= 0.985;
        v.y *= 0.985;
        v.z *= 0.992;
        p.x += (RIM.x - p.x) * 0.02;
        p.y += -p.y * 0.02;
      }
      if (p.z < RB && v.z < 0) {
        p.z = RB;
        v.z *= -0.72;
        v.x *= 0.85;
        v.y *= 0.85;
      }
      path.push(p.clone());
      if (tRim && i > tRim + 240 * 3.2) break;
    }
    return { path, made, hits, bank, tRim };
  }
  function solve(s, from) {
    const p0 = from.clone(),
      d = V(RIM.x - p0.x, RIM.y - p0.y, 0),
      L = Math.max(0.45, d.length());
    d.normalize();
    let best;
    for (let i = 0; i < 700; i++) {
      const th =
          ((L < 2.2 ? 66 + Math.random() * 17 : 49 + Math.random() * 7) *
            Math.PI) /
          180,
        h = RIM.z - p0.z,
        sp =
          Math.sqrt(
            (G * L * L) / (2 * Math.cos(th) ** 2 * (L * Math.tan(th) - h)),
          ) *
          (1 + (Math.random() - 0.5) * (s.made ? 0.02 : 0.085)),
        a = (Math.random() - 0.5) * (s.made ? 0.02 : 0.06) * (L < 2.2 ? 5 : 1),
        c = Math.cos(a),
        q = Math.sin(a);
      const v = V(
        (d.x * c - d.y * q) * sp * Math.cos(th),
        (d.x * q + d.y * c) * sp * Math.cos(th),
        sp * Math.sin(th),
      );
      if (!isFinite(v.x)) continue;
      const f = fly(p0, v);
      if (f.made !== !!s.made) continue;
      best = f;
      if (s.made || f.hits + f.bank > 0) return f;
    }
    return best;
  }
  let run = null,
    cur = null,
    liveHex = null;
  const spinAx = V(0, 1, 0);
  // where the camera stands for a shot: behind and beside the shooter, always on the open side
  function frameShot(s) {
    const p = shotPos(s),
      d = V(RIM.x - p.x, -p.y, 0).normalize(),
      side = V(-d.y, d.x, 0),
      sg = Math.abs(d.y) > 0.5 ? (side.x > 0 ? -1 : 1) : p.y > 0 ? 1 : -1,
      back = Math.min(4.3, 3.5 + s.dist * 0.03),
      cp = p
        .clone()
        .addScaledVector(d, -back)
        .addScaledVector(side, sg * 1.9);
    cp.z = 2.45;
    cp.y = Math.max(-10, Math.min(10, cp.y));
    const lk = p
      .clone()
      .lerp(V(RIM.x, 0, 0), Math.min(0.75, 4.5 / (s.dist * FT + 3)));
    lk.z = 2.05;
    return { cp, lk, d, side: side.multiplyScalar(sg), p };
  }

  // ---- loop
  let on = false,
    raf = 0,
    last = 0,
    slow = 0,
    frames = 0,
    tier = 0;
  const onFrame = [];
  const setTier = (t) => {
      if (t === tier) return;
      tier = ctx.quality.tier = t;
      ctx.tiers.forEach((f) => f(t));
    },
    setRung = (n) => {
      rung = Math.max(0, Math.min(RUNGS.length - 1, n));
      setTier(RUNGS[rung][1]);
      size();
      try {
        localStorage.setItem("hoopslab-rung", rung);
      } catch {}
    };
  const q0 = V(0, 0, 0),
    q1 = V(0, 0, 0),
    view = new T.Frustum(),
    camM = new T.Matrix4(),
    mouth = new T.Box3(V(-2.6, 10.2, 0), V(2.6, 19.6, 6.6));
  let wasMode = "",
    shadeFor = 20;
  R.shadowMap.autoUpdate = false;
  function step(dt) {
    U.t.value += reduced ? dt * 0.25 : dt;
    const t = U.t.value;
    if (F.on) {
      F.u = Math.min(1, F.u + dt / F.d);
      const u = F.u,
        e = F.curve
          ? u * u * (3 - 2 * u)
          : u < 0.5
            ? 4 * u ** 3
            : 1 - (-2 * u + 2) ** 3 / 2;
      if (F.curve) {
        F.curve.getPoint(e, C.p);
        F.look.getPoint(e, C.l);
      } else {
        C.p.lerpVectors(F.pc[0], F.pc[1], e);
        C.l.lerpVectors(F.lc[0], F.lc[1], e);
      }
      C.fov = F.f0 + (F.f1 - F.f0) * e;
      lens();
      if (u >= 1) stop();
    }
    cam.position.copy(C.p);
    q1.copy(C.l);
    if (!reduced) fx.camera(cam.position, q1, dt, mode);
    cam.lookAt(q1);
    ctx.scoreboard.visible = mode !== "chart";
    const inside = cam.position.y > 20.5;
    crowd.setVisible(!inside);
    floor.visible = shade.visible = !inside;
    cam.updateMatrixWorld();
    const seen = view
        .setFromProjectionMatrix(
          camM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
        )
        .intersectsBox(mouth),
      y = cam.position.y;
    ctx.roomMods?.forEach(
      (m) =>
        m.group &&
        (m.group.visible =
          y > 9.5 ||
          (seen &&
            (m.showFromCourt ||
              (Math.abs(cam.position.x) < 5 && mode !== "shot")))),
    );
    if (mode !== wasMode) {
      wasMode = mode;
      shadeFor = 20;
    }
    if (run) {
      const n = run.f.path.length - 1,
        close = Math.abs(run.i - run.f.tRim) < 55;
      run.i = Math.min(n, run.i + dt * 240 * (close && !reduced ? 0.42 : 1));
      const i = Math.floor(run.i),
        a = run.f.path[i],
        b = run.f.path[Math.min(n, i + 1)];
      ball.position.lerpVectors(a, b, run.i - i);
      ball.rotateOnWorldAxis(spinAx, dt * (run.i < run.f.tRim ? 11 : 4));
      if (ball.position.distanceTo(RIM) < 1.1) netHot = 1.6;
      if (!run.near && run.i > run.f.tRim - 60) {
        run.near = 1;
        fx.event("rim", { made: run.s.made });
      }
      if (!run.said && run.i > run.f.tRim + (run.s.made ? 40 : 60)) {
        run.said = 1;
        led.emissiveIntensity = run.s.made ? 5 : 0;
        const k = run.s.made ? "make" : "miss";
        crowd.react(k);
        players.react(!!run.s.made);
        fx.event(k, run);
        run.hit?.();
      }
      if (!run.told && run.i > run.f.tRim + 270) {
        run.told = 1;
        run.done();
      }
      if (run.i >= n) {
        const r = run;
        run = null;
        r.done();
      }
    } else {
      led.emissiveIntensity *= 0.985;
      if (mode === "shot") players.hold(ball);
    }
    if (netHot > 0) {
      netHot -= dt;
      stepNet(
        Math.min(dt, 0.03) * (run ? 0.6 : 1),
        ball.visible ? ball.position : null,
      );
      rope.userData.draw();
    }
    ballSh.visible = ball.visible;
    ballSh.position.set(ball.position.x, ball.position.y, 0.008);
    const z = ball.position.z;
    ballSh.scale.setScalar(1 + z * 0.35);
    ballSh.material.opacity = Math.max(0.08, 0.9 - z * 0.28);
    if (liveHex) liveHex.scale.setScalar(1 + 0.08 * Math.sin(t * 5));
    for (const f of ctx.ticks) f(dt, t);
    floor.material.uniforms.house.value = U.house.value;
    frames++;
  }
  function draw(dt = 0.016) {
    if (mode === "shot" || shadeFor > 0) {
      R.shadowMap.needsUpdate = true;
      shadeFor--;
    }
    fx.render && tier < 2 ? fx.render(dt) : R.render(scene, cam);
    onFrame.forEach((f) => f(project));
  }
  const pv = V(0, 0, 0);
  function project(p) {
    pv.copy(p).project(cam);
    return {
      x: ((pv.x + 1) / 2) * W,
      y: ((1 - pv.y) / 2) * H,
      on: pv.z < 1 && pv.z > -1,
    };
  }
  // ---- pacing. Fast displays are held near 60 so they do not do double the work; quality follows measured load, not guesses.
  const gl = R.getContext(),
    timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  let query = null,
    waiting = false,
    raw = [],
    every = 1,
    count = 0,
    prevRaf = 0,
    gaps = [],
    gpu = [],
    since = 0,
    calm = 0,
    fails = 0,
    upAt = -1,
    lag = false,
    span = 0,
    hz = 17.4;
  const mid = (a) =>
    a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
  const stats = { fps: 0, gpu: 0 };
  function timed(f) {
    if (!timer) return f();
    if (waiting) {
      if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT))
          gpu.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
        waiting = false;
      }
      return f();
    }
    query ||= gl.createQuery();
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    f();
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    waiting = true;
  }
  let tried = null,
    settled = false; // tried: where a run of step-downs began, to undo it if it did not help
  function judge() {
    const g = mid(gaps),
      u = gpu.length > 4 ? mid(gpu) : 0;
    stats.fps = 1000 / g;
    stats.gpu = u;
    gaps = [];
    gpu = [];
    since++;
    if (since < 3) return; // let loading and shader set-up settle
    const slow = u > 14.5 || (g > 19.5 && !(u && u < 8)); // a low frame rate with an idle graphics chip is the browser or battery saver, not us
    if (slow) {
      calm = 0;
      if (upAt >= 0 && since - upAt < 12) fails++;
      upAt = -1;
      if (settled) return;
      if (tried && tried.n > 1 && g > tried.g * 0.92) {
        settled = true;
        const back = tried.rung;
        tried = null;
        setRung(back);
        return;
      }
      if (rung < RUNGS.length - 1) {
        tried ||= { rung, g, n: 0 };
        tried.n++;
        setRung(rung + ((g > 34 && tried.n > 1) || g > 90 ? 2 : 1));
        since = 1;
      }
      return;
    }
    tried = null;
    calm++;
    if (
      rung > 0 &&
      fails < 2 &&
      (u ? u < 6.8 && calm > 3 : calm > 14 && fails < 1)
    ) {
      calm = 0;
      setRung(rung - 1);
      upAt = since = 3;
    }
  }
  function loop(now) {
    if (!on) return;
    raf = requestAnimationFrame(loop);
    const r = now - prevRaf;
    prevRaf = now;
    if (r > 2 && r < 60) {
      raw.push(r);
      if (raw.length > 40) raw.shift();
    }
    if (raw.length === 40 && count % 40 === 0) {
      hz = Math.min(hz, [...raw].sort((x, y) => x - y)[8]);
      every = Math.max(1, Math.floor(17.4 / hz));
    }
    count++;
    if (every > 1 && now - last < every * hz - hz * 0.4) return; // by the clock, not by counting: a late frame must not cost an extra refresh
    const ms = now - last,
      dt = Math.min(0.05, ms / 1000 || 0.016);
    last = now;
    step(dt);
    timed(() => draw(dt));
    if (ms < 400 || lag) gaps.push(Math.min(ms, 1000));
    lag = ms >= 400;
    span += Math.min(ms, 1000);
    if (gaps.length >= 45 || (gaps.length > 3 && span > 2500)) {
      span = 0;
      judge();
    }
  }
  size();
  addEventListener("resize", () => on && size());

  // ---- walking the building: court <-> tunnel <-> corridor <-> room
  const EYEH = 1.72,
    W0 = [V(0, 6, 2.1), V(0, 10.8, 1.8), V(0, 17, EYEH), V(0, 22, EYEH)];
  const leg = (pts) =>
    pts.map((p, i) => ({
      p,
      l: (pts[i + 1]
        ? pts[i + 1].clone()
        : p.clone().add(p.clone().sub(pts[i - 1]))
      ).lerp(p, -0.6),
    }));
  // route from wherever the camera really is (a walk can be interrupted anywhere) to the corridor
  const toCorridor = () => {
    const p = C.p;
    if (p.y < 23) return W0.filter((q) => q.y > p.y + 0.8);
    if (p.y < 27) return [];
    const id = Object.keys(PLAN.doors).reduce(
        (a, b) =>
          Math.abs(ROOMS[b]?.inside[0].p.x - p.x) <
          Math.abs(ROOMS[a]?.inside[0].p.x - p.x)
            ? b
            : a,
        here && ROOMS[here] ? here : "game-prediction",
      ),
      r = ROOMS[id];
    return [
      ...(r
        ? [...r.inside]
            .reverse()
            .map((q) => q.p)
            .filter((q) => q.y < p.y - 0.3)
        : []),
      V(PLAN.doors[id], 25.2, EYEH),
    ];
  };
  async function walk(id) {
    const n = ++trip;
    here = here || null;
    mode = "room";
    await loadRooms();
    if (n !== trip) return;
    const pts = toCorridor();
    here = id;
    const r = ROOMS[id];
    if (!r) return go(V(0, 6, 2.2), V(0, 24, 1.8), 2, 56);
    const at = pts[pts.length - 1] || C.p,
      x0 = at.y > 23 ? at.x : 0,
      dx = PLAN.doors[id];
    if (Math.abs(dx - x0) > 0.5) {
      const g = Math.sign(dx - x0);
      if (Math.abs(dx - x0) > 4) pts.push(V(x0 + g * 1.6, 25.2, EYEH));
      pts.push(V(dx - g * 1.8, 25.2, EYEH));
    }
    pts.push(V(dx, 26.4, EYEH));
    const path = leg([C.p.clone(), ...pts]).slice(1);
    path.push(...r.inside);
    let len = 0,
      a = C.p;
    for (const q of path) {
      len += a.distanceTo(q.p);
      a = q.p;
    }
    ctx.roomMods.forEach((m) => m.setActive(id));
    fx.event("walk", { id });
    await follow(path, Math.min(9, Math.max(3.2, len / 6.2)));
    if (n === trip) {
      r.onEnter?.();
      fx.event("arrive", { id });
    }
  }
  async function toCourt(p, l, d, fov) {
    ++trip;
    ctx.roomMods?.forEach((m) => m.setActive(null));
    if (C.p.y < 9) {
      here = null;
      return go(p, l, d, fov);
    }
    const pts = C.p.y < 23 ? [] : toCorridor(),
      at = pts[pts.length - 1] || C.p;
    if (C.p.y >= 23 && Math.abs(at.x) > 2)
      pts.push(V(Math.sign(at.x) * 1.4, 25.2, EYEH));
    pts.push(...[...W0].reverse().filter((q) => q.y < C.p.y - 0.8));
    here = null;
    await follow(
      [...leg([C.p.clone(), ...pts]).slice(1), { p, l, fov }],
      C.p.y < 23 ? 3 : 5,
    );
  }

  const tidy = () => {
    lineHoop.visible = lineDef.visible = false;
    if (liveHex) {
      hexes.remove(liveHex);
      liveHex = null;
    }
    if (run) {
      const r = run;
      run = null;
      r.done();
    }
  };
  setTier(RUNGS[rung][1]);
  await warm(scene, true).catch(() => {});

  const api = {
    PLACES,
    project,
    onFrame,
    R,
    ctx,
    _step: step,
    _draw: draw,
    get mode() {
      return mode;
    },
    get room() {
      return here && ROOMS[here];
    },
    start() {
      if (on) return;
      on = true;
      size();
      last = performance.now();
      slow = 0;
      raf = requestAnimationFrame(loop);
    },
    stop() {
      on = false;
      cancelAnimationFrame(raf);
      fx.sound("pause");
    },
    inset(i) {
      inset = { right: 0, bottom: 0, top: 0, ...i };
      lens();
    },
    clear() {
      tidy();
      players.hide();
    },
    overview() {
      mode = "arena";
      tidy();
      players.hide();
      ball.visible = true;
      ball.position.set(4.2, -4.6, RB);
      U.house.value = 1;
      crowd.react("idle");
      toCourt(OVER.cam, OVER.look, 2.2, 60);
      board([
        ["HOOPS", 42, 40],
        ["LAB", 88, 40],
        ["PICK A MODEL", 148, 16, "#fff0e1"],
      ]);
      fx.event("overview");
      setTimeout(loadRooms, 1500);
    },
    place(id) {
      tidy();
      if (PLACES[id].room) {
        players.hide();
        ball.visible = false;
        U.house.value = 0.8;
        return walk(id);
      }
      mode = "place";
      const q = PLACES[id];
      players.hide();
      ball.visible = true;
      ball.position.set(4.2, -4.6, RB);
      U.house.value = 0.8;
      return toCourt(q.cam, q.look, 2, 54);
    },
    highlight() {},
    board,
    mark(s) {
      mark(s);
    },
    unmark() {
      hexes.clear();
      liveHex = null;
    },
    aim(s) {
      tidy();
      mode = "shot";
      U.house.value = 0.66;
      cur = frameShot(s);
      const q = players.setup(s, cur);
      cur.release = q.release;
      ctx.aimLight(cur.p);
      ball.visible = true;
      if (!players.hold(ball)) ball.position.copy(q.release);
      spinAx.set(-cur.d.y, cur.d.x, 0).negate();
      lineHoop.userData.set(cur.p, V(RIM.x, 0, 0), 0.05);
      lineDef.userData.set(cur.p, q.defender, 0.06);
      liveHex = mark(s, true);
      crowd.react("anticipate");
      fx.event("aim", { s, ...cur });
      toCourt(cur.cp, cur.lk, 1.5, 54);
      return { shooter: cur.p.clone(), defender: q.defender.clone() };
    },
    async shoot(s, hit) {
      lineHoop.visible = lineDef.visible = false;
      const c = cur;
      fx.event("shoot", { s, ...c });
      await players.shoot(s);
      if (c !== cur || mode !== "shot") return;
      players.hold(ball);
      const f = solve(s, players.release?.() || c.release);
      if (!f) {
        hit?.();
        return;
      }
      const end = c.p
        .clone()
        .lerp(
          V(RIM.x, 0, 0),
          Math.max(0, 1 - 4.6 / Math.max(4.7, s.dist * FT + 1.2)),
        )
        .addScaledVector(c.side, 1.7);
      end.z = 2.5;
      end.y = Math.max(-9.8, Math.min(9.8, end.y));
      if (s.dist > 8) go(end, V(RIM.x, 0, 2.95), 1.7);
      else go(C.p.clone(), V(RIM.x, 0, 2.7), 0.9);
      fx.event("release", { s, path: f.path, tRim: f.tRim, made: !!s.made });
      return new Promise((done) => {
        run = { f, i: 0, s, hit, done };
      });
    },
    chart() {
      tidy();
      players.hide();
      mode = "chart";
      ball.visible = false;
      U.house.value = 0.75;
      toCourt(V(3.9, -0.01, 13.4), V(7.9, 0, 0), 2, 54);
    },
    view(p, l, fov = 54) {
      mode = "free";
      stop();
      C.p.copy(p);
      C.l.copy(l);
      C.fov = fovT = fov;
      lens();
    },
    loadRooms,
    ROOMS,
    setTier,
    setRung,
    get perf() {
      const d = R.getDrawingBufferSize(new T.Vector2());
      return {
        fps: Math.round(stats.fps),
        gpuMs: +stats.gpu.toFixed(1),
        size: d.x + "x" + d.y,
        rung,
        tier,
        every,
      };
    },
  };
  return api;
}
