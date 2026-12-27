// The walk through the building: players' tunnel, corridor and doors, plus the Front Office and the Film Room.
// Geometry and light come baked from Blender (src/rooms-a). Everything that moves or answers a tap is built here and in rooms-a-office.js / rooms-a-film.js.
import * as T from "three";
import { office } from "./rooms-a-office.js";
import { film } from "./rooms-a-film.js";

const A = "./rooms-a-",
  V = (x, y, z) => new T.Vector3(x, y, z);

export async function createRoomsA(ctx) {
  const { R, scene, cam, U, PLAN } = ctx,
    small = ctx.quality.small,
    group = new T.Group();
  group.name = "roomsA";
  const shrink = (t, s) => {
    if (!small) return t;
    const i = t.image,
      c = document.createElement("canvas");
    c.width = i.width / s;
    c.height = i.height / s;
    c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
    t.image = c;
    t.needsUpdate = true;
    return t;
  };
  const tex = async (n, srgb = true, wrap = true) => {
    const t = await ctx.load.tex(A + n + ".webp", srgb);
    if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = small ? 2 : 8;
    return shrink(t, 2);
  };

  // ---- textures: name -> [tile width m, tile height m, has a normal map, normal strength]
  const TILE = {
      block: [1.6, 1.6, 1, 0.8],
      concrete: [4, 4],
      wood: [2.4, 1.2],
      leather: [0.4, 0.4, 1, 0.7],
      carpet: [1, 1],
      fabric: [0.25, 0.25],
      rubber: [0.4, 0.4, 1, 1],
    },
    maps = {};
  const [prints] = await Promise.all([
    tex("prints", true, false),
    ...Object.entries(TILE).map(async ([k, [w, h, n]]) => {
      const m = await tex(k);
      m.repeat.set(1 / w, 1 / h);
      const o = (maps[k] = { map: m });
      if (n && !small) {
        o.normalMap = await tex(k + "-n", false);
        o.normalMap.repeat.copy(m.repeat);
      }
    }),
  ]);
  maps.bball = { map: await ctx.load.tex("ball.webp") };
  maps.prints = { map: prints };
  prints.minFilter = T.LinearMipmapLinearFilter;

  // ---- material: standard shading where the diffuse part comes from the lightmap and the reflections from a cube of the room itself
  const LB = T.ShaderChunk.lights_fragment_begin
    .replace(
      /#if \( NUM_(DIR|SPOT|POINT|RECT_AREA|HEMI)_LIGHTS > 0 \)/g,
      "#if ( 0 > 0 )",
    )
    .replace(/NUM_HEMI_LIGHTS > 0/g, "0 > 0");
  const LMf =
    T.ShaderChunk.lights_fragment_maps.replace(
      "defined( STANDARD ) &&",
      "! defined( USE_LIGHTMAP ) && defined( STANDARD ) &&",
    ) +
    `
  #if defined( RE_IndirectSpecular ) && defined( USE_LIGHTMAP )
    radiance *= clamp( dot( lightMapTexel.rgb, vec3( .4 ) ) * lightMapIntensity * .55 + .10, 0., 1. );
  #endif`;
  const ENV = T.ShaderChunk.envmap_physical_pars_fragment.replace(
    "reflectVec = inverseTransformDirection( reflectVec, viewMatrix );",
    `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
    { vec3 wp = cameraPosition - ( vec4( vViewPosition, 0. ) * viewMatrix ).xyz; vec3 a = ( bMax - wp ) / reflectVec, b = ( bMin - wp ) / reflectVec, m = max( a, b ); float d = min( min( m.x, m.y ), m.z ); if ( d > 0. ) reflectVec = wp + reflectVec * d - bPos; }`,
  );
  const patch = (m, box) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        bMin: { value: box.min },
        bMax: { value: box.max },
        bPos: { value: box.at },
      });
      s.vertexShader = s.vertexShader.replace(
        "#include <color_vertex>",
        "#include <color_vertex>\n#ifdef USE_COLOR_ALPHA\n vColor = pow( vColor, vec4( 2.2 ) );\n#endif",
      );
      s.fragmentShader =
        "uniform vec3 bMin, bMax, bPos;\n" +
        s.fragmentShader
          .replace("#include <envmap_physical_pars_fragment>", ENV)
          .replace("#include <lights_fragment_begin>", LB)
          .replace("#include <lights_fragment_maps>", LMf)
          .replace(
            "#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\n#ifdef USE_COLOR_ALPHA\n roughnessFactor = vColor.a;\n#endif",
          );
    };
    m.customProgramCacheKey = () => "ra";
    return m;
  };
  const glow = new T.MeshBasicMaterial({ vertexColors: true });
  glow.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      "#include <color_vertex>",
      "#include <color_vertex>\n vColor = pow( vColor, vec4( 2.2 ) ); { float mx = max( vColor.r, max( vColor.g, vColor.b ) ), st = 1. - min( vColor.r, min( vColor.g, vColor.b ) ) / max( mx, .001 ); vColor.rgb *= vColor.a * mix( 8., 3.4, smoothstep( .75, 1., st ) ); }",
    );
  };
  const shine = new T.MeshBasicMaterial({ map: prints });
  shine.color.setScalar(1.25);
  // an area: its own lightmap, reflection box and materials
  const area = (name, box, env0 = 1, metalI = 1.6) => {
    const mats = {},
      a = {
        name,
        box,
        group: new T.Group(),
        mats,
        lm: null,
        lmI: 1,
        env: scene.environment,
        mat(k, lm = true, extra) {
          const envI =
            k === "metal"
              ? metalI
              : k === "prints" || k === "fabric" || k === "carpet"
                ? 0.35 * env0
                : env0;
          const id = k + lm;
          if (!extra && mats[id]) return mats[id];
          if (k === "glow") return glow;
          if (k === "shine") return shine;
          const o = {
            vertexColors: true,
            envMap: a.env,
            envMapIntensity: envI,
            ...(maps[k] || {}),
            ...extra,
          };
          if (k === "metal") o.metalness = 1;
          if (k === "glass")
            Object.assign(o, {
              transparent: true,
              opacity: 0.1,
              roughness: 0.04,
              color: 0xbfd4e6,
              vertexColors: false,
              depthWrite: false,
              side: T.DoubleSide,
              envMapIntensity: envI * 1.6,
            });
          if (o.normalMap)
            o.normalScale = new T.Vector2(1, 1).multiplyScalar(TILE[k][3]);
          if (lm && a.lm) {
            o.lightMap = a.lm;
            o.lightMapIntensity = a.lmI * Math.PI;
          }
          const m = patch(new T.MeshStandardMaterial(o), box);
          m.name = name + ":" + k;
          if (!extra) mats[id] = m;
          return m;
        },
      };
    group.add(a.group);
    return a;
  };

  // ---- reader for the packed geometry
  const inflate = async (b64) => {
    const b = atob(b64),
      a = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return new Response(
      new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
  };
  async function build(a, custom = {}) {
    const [j, lm] = await Promise.all([
      ctx.load.json(A + a.name + ".json"),
      tex(a.name + "-lm", true, false),
    ]);
    lm.channel = 1;
    lm.generateMipmaps = false;
    lm.minFilter = T.LinearFilter;
    a.lm = lm;
    a.lmI = j.lm;
    const buf = await inflate(j.gz);
    a.parts = {};
    for (const p of j.parts) {
      const g = new T.Group();
      g.position.fromArray(p.pivot);
      a.parts[p.name] = g;
      a.group.add(g);
    }
    for (const m of j.mesh) {
      let at = m.at;
      const n = m.nv,
        u16 = (k) => {
          const x = new Uint16Array(buf.slice(at, at + n * 2));
          at += n * 2;
          let s = 0;
          for (let i = 0; i < n; i++) x[i] = s = (s + x[i]) & 65535;
          return x;
        },
        u8 = (k) => {
          const x = new Uint8Array(buf, at, n * k);
          at += n * k;
          return x;
        };
      const px = u16(),
        py = u16(),
        pz = u16(),
        N = u8(3),
        u = u16(),
        v = u16(),
        lu = u16(),
        lv = u16(),
        C = u8(4);
      at += -(at - m.at) & 3;
      const wide = n >= 65536,
        d = wide
          ? new Int32Array(buf, at, m.ni)
          : new Uint16Array(buf, at, m.ni),
        I = wide ? new Uint32Array(m.ni) : new Uint16Array(m.ni);
      let s = 0;
      for (let i = 0; i < m.ni; i++)
        I[i] = s = wide ? s + d[i] : (s + d[i]) & 65535;
      const P = new Float32Array(n * 3),
        NN = new Int8Array(n * 4),
        UV = new Float32Array(n * 2),
        L = new Uint16Array(n * 2),
        CC = new Uint8Array(n * 4),
        k = m.ps / 65535,
        q = m.us / 65535;
      for (let i = 0; i < n; i++) {
        P[i * 3] = px[i] * k + m.p0[0];
        P[i * 3 + 1] = py[i] * k + m.p0[1];
        P[i * 3 + 2] = pz[i] * k + m.p0[2];
        for (let c = 0; c < 3; c++) NN[i * 4 + c] = N[i + c * n] - 128;
        UV[i * 2] = u[i] * q + m.u0[0];
        UV[i * 2 + 1] = v[i] * q + m.u0[1];
        L[i * 2] = lu[i];
        L[i * 2 + 1] = lv[i];
        for (let c = 0; c < 4; c++) CC[i * 4 + c] = C[i + c * n];
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(P, 3));
      g.setAttribute("normal", new T.BufferAttribute(NN, 4, true));
      g.setAttribute("uv", new T.BufferAttribute(UV, 2));
      g.setAttribute("uv1", new T.BufferAttribute(L, 2, true));
      g.setAttribute("color", new T.BufferAttribute(CC, 4, true));
      g.setIndex(new T.BufferAttribute(I, 1));
      g.computeBoundingSphere();
      const mesh = new T.Mesh(g, custom[m.mat] || a.mat(m.mat, m.lm));
      mesh.name = m.mat;
      mesh.matrixAutoUpdate = true;
      if (m.mat === "glass") mesh.renderOrder = 5;
      a.parts[j.parts[m.part].name].add(mesh);
    }
    return a;
  }

  // ---- corridor floor: lightmapped concrete with blurred reflections of the real ceiling and walls, taken once as three long pictures
  const strip = () =>
      new T.WebGLRenderTarget(small ? 1024 : 2048, 256, {
        type: T.HalfFloatType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      }),
    S = [strip(), strip(), strip()],
    hallBox = {
      min: V(-22, 23.4, 0),
      max: V(30, 27, 3.05),
      at: V(0, 25.2, 1.7),
    };
  const floorM = new T.ShaderMaterial({
    uniforms: {
      alb: { value: maps.concrete.map },
      lm: { value: null },
      k: { value: 1 },
      up: { value: S[0].texture },
      far: { value: S[1].texture },
      near: { value: S[2].texture },
    },
    vertexShader:
      "attribute vec2 uv1; varying vec2 u,l; varying vec3 w; void main(){ u=uv*.25; l=uv1; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform sampler2D alb,lm,up,far,near; uniform float k; varying vec2 u,l; varying vec3 w;
    void main(){ vec3 a=texture2D(alb,u).rgb, big=texture2D(alb,u*.23+.31).rgb; float m=a.g*.6+big.g*.4; vec3 v=normalize(w-cameraPosition), n=normalize(vec3((texture2D(alb,u*2.7).g-.5)*.035,(texture2D(alb,u*2.7+.4).g-.5)*.035,1.)), r=reflect(v,n);
      float tc=(3.02-w.z)/max(r.z,.001), ty=r.y>0.?(27.-w.y)/max(r.y,1e-4):(23.4-w.y)/min(r.y,-1e-4), t=min(tc,ty); vec3 h=w+r*t; float x=(h.x+22.)/52., ends=smoothstep(-.005,.0,x)*(1.-smoothstep(1.,1.005,x)); x=clamp(x,.001,.999);
      float rough=mix(.05,.115,smoothstep(.42,.6,m)), lod=clamp(log2(max(t*rough*39.4,1.)),1.,6.5); vec3 s=tc<ty?textureLod(up,vec2(1.-x,(h.y-23.4)/3.6),lod).rgb:r.y>0.?textureLod(far,vec2(x,h.z/3.2),lod).rgb:textureLod(near,vec2(1.-x,h.z/3.2),lod).rgb;
      float F=.05+.75*pow(1.-max(-v.z,0.),3.6); gl_FragColor=vec4(a*vec3(.92,.88,.84)*texture2D(lm,l).rgb*k+min(s,vec3(6.))*F*ends*(1.15-rough*3.),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const hall = area("hall", hallBox, 1),
    off = area(
      "office",
      { min: V(-20.5, 27.2, 0), max: V(-7.5, 38, 3.6), at: V(-14, 31.2, 1.5) },
      1,
      4,
    ),
    flm = area(
      "film",
      { min: V(7, 27.2, 0), max: V(18.5, 38, 3.8), at: V(12, 32.5, 1.7) },
      1,
    );
  await Promise.all([
    build(hall, { floor: floorM }),
    build(off).catch((e) => console.error("office", e)),
    build(flm).catch((e) => console.error("film", e)),
  ]);
  floorM.uniforms.lm.value = hall.lm;
  floorM.uniforms.k.value = hall.lmI;
  scene.add(group);
  const env = { T, V, ctx, prints, maps, tex, A, scene, small, group };
  const O = office(off, env),
    F = film(flm, env);

  // ---- reflections: photograph each area from inside itself, once
  const snap = (areas, draw) => {
    const vis = scene.children.map((c) => [c, c.visible]);
    for (const c of scene.children)
      if (!c.isLight && c !== group) c.visible = false;
    const was = [hall, off, flm].map((a) => a.group.visible),
      bg = scene.background;
    scene.background = null;
    [hall, off, flm].forEach((a) => (a.group.visible = areas.includes(a)));
    const rt = R.getRenderTarget(),
      sh = R.shadowMap.autoUpdate;
    R.shadowMap.autoUpdate = false;
    draw();
    R.setRenderTarget(rt);
    R.shadowMap.autoUpdate = sh;
    [hall, off, flm].forEach((a, i) => (a.group.visible = was[i]));
    vis.forEach(([c, v]) => (c.visible = v));
    scene.background = bg;
  };
  const pm = new T.PMREMGenerator(R);
  for (const a of [hall, off, flm]) {
    const rt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType }),
      cc = new T.CubeCamera(0.1, 60, rt);
    cc.position.copy(a.box.at);
    snap([a], () => cc.update(R, scene));
    const e = pm.fromCubemap(rt.texture).texture;
    a.env = e;
    Object.values(a.mats).forEach((m) => (m.envMap = e));
    a.onEnv?.(e);
    rt.dispose();
  }
  {
    const c = new T.OrthographicCamera(-26, 26, 1.8, -1.8, 0.01, 2.5);
    const look = (p, d, up) => {
      c.position.copy(p);
      c.up.copy(up);
      c.lookAt(p.clone().add(d));
    };
    const clr = R.getClearAlpha();
    const fl = hall.parts.static.children.find((m) => m.name === "floor");
    fl.visible = false;
    snap([hall], () => {
      look(V(4, 25.2, 1.2), V(0, 0, 1), V(0, 1, 0));
      R.setRenderTarget(S[0]);
      R.clear();
      R.render(scene, c);
      c.top = 1.6;
      c.bottom = -1.6;
      c.far = 2;
      c.updateProjectionMatrix();
      look(V(4, 25.2, 1.6), V(0, 1, 0), V(0, 0, 1));
      R.setRenderTarget(S[1]);
      R.clear();
      R.render(scene, c);
      look(V(4, 25.2, 1.6), V(0, -1, 0), V(0, 0, 1));
      R.setRenderTarget(S[2]);
      R.clear();
      R.render(scene, c);
    });
    fl.visible = true;
  }

  // ---- court end of the tunnel seen from inside: a bloom of arena light that clears as you walk out
  const haze = new T.Mesh(
    new T.PlaneGeometry(9, 9),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { a: { value: 0 } },
      vertexShader:
        "varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader:
        "uniform float a; varying vec2 u; void main(){ float d=length(u*vec2(.9,1.)); gl_FragColor=vec4(mix(vec3(2.6,1.55,.75),vec3(4.2,3.6,2.9),exp(-d*d*3.)),a*(1.-smoothstep(.55,1.,d)*.35));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
    }),
  );
  haze.position.set(0, 9.6, 3.2);
  haze.rotation.x = Math.PI / 2;
  haze.renderOrder = 9;
  group.add(haze);

  // ---- doors and what is worth drawing
  const doors = {
      "trade-value": [-14, 1.62],
      "game-prediction": [0, 0],
      "play-clustering": [12, 1.62],
      "draft-projection": [26, 1.62],
    },
    open = {};
  for (const id in doors) open[id] = { v: 0, s: 0 };
  let active = null,
    seen = null;
  const spring = (o, to, dt) => {
    const n = 3;
    for (let i = 0; i < n; i++) {
      o.s += (((to - o.v) * 26 - o.s * 9.5) * dt) / n;
      o.v += (o.s * dt) / n;
    }
  };
  ctx.ticks.push((dt, t) => {
    if (!group.visible && !active) return;
    const c = cam.position,
      inHall = c.y > 9 && c.y < 27.3;
    for (const id in doors) {
      const [x, ang] = doors[id],
        dx = Math.abs(c.x - x),
        inside = c.y > 26.3 && dx < (id === "draft-projection" ? 14 : 7),
        near = active === id && Math.hypot(dx, c.y - 27) < 6.2,
        o = open[id];
      spring(o, inside || near ? 1 : 0, dt);
      const k = Math.max(0, o.v),
        L = hall.parts[`door${x}L`],
        Q = hall.parts[`door${x}R`];
      if (!L) continue;
      if (ang) {
        L.rotation.z = k * ang;
        Q.rotation.z = -k * ang;
      } else {
        L.position.x = x - 0.87 - k * 0.84;
        Q.position.x = x + 0.87 + k * 0.84;
      }
    }
    off.group.visible =
      c.y > 9 && (open["trade-value"].v > 0.01 || inRoom(c, -14));
    flm.group.visible =
      c.y > 9 && (open["play-clustering"].v > 0.01 || inRoom(c, 12));
    hall.group.visible = c.y < 27.4 || c.y < 34 || true;
    const h = haze.material.uniforms.a;
    h.value = T.MathUtils.smoothstep(c.y, 14, 20.4) * (c.y < 28 ? 1 : 0);
    haze.visible = h.value > 0.01;
    if (off.group.visible) O.tick(dt, t);
    if (flm.group.visible) F.tick(dt, t);
  });
  const inRoom = (c, x) => c.y > 27 && Math.abs(c.x - x) < 7.2;
  ctx.tiers.push((t) => {
    if (t > 0) {
      hall.mats.blocktrue &&
        ((hall.mats.blocktrue.normalMap = null),
        (hall.mats.blocktrue.needsUpdate = true));
    }
    O.tier?.(t);
    F.tier?.(t);
  });
  return {
    group,
    showFromCourt: true,
    setActive(id) {
      active = id;
      O.active(id === "trade-value");
      F.active(id === "play-clustering");
    },
    rooms: { "trade-value": O.room, "play-clustering": F.room },
    _dbg: { hall, off, flm, open, O, F },
  };
}
