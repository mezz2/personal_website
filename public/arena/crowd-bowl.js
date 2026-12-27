// The building around the court: stepped stands, aisles with lights, barrier, rails, seats, suites, LED ribbons, roof steel, lamps and beams.
import * as T from "three";
import {
  PIECES,
  at,
  metres,
  slot,
  cutsFor,
  lowO,
  lowZ,
  upO,
  upZ,
  LOW,
  UP,
  UPO,
  UPZ,
  HX,
  HY,
  R0,
  LIGHT,
  TAIL,
  rnd,
} from "./crowd-layout.js";

// a growing triangle soup: position, normal, info (kind, u, v, ao)
class Soup {
  constructor() {
    this.p = [];
    this.n = [];
    this.k = [];
  }
  tri(a, b, c, n, ia, ib, ic) {
    this.p.push(...a, ...b, ...c);
    this.n.push(...n[0], ...n[1], ...n[2]);
    this.k.push(...ia, ...ib, ...ic);
  }
  // quad a b c d; na normal at a,d ; nb normal at b,c ; info per corner
  quad(a, b, c, d, na, nb, ia, ib, ic, id) {
    this.tri(a, b, c, [na, nb, nb], ia, ib, ic);
    this.tri(a, c, d, [na, nb, na], ia, ic, id);
  }
  box(c, x, y, z, ax, kind, ao = 1) {
    // centre, half sizes, ax = [tangent, normal] in plan
    const [t, n] = ax,
      P = (i, j, k) => [
        c[0] + t[0] * x * i + n[0] * y * j,
        c[1] + t[1] * x * i + n[1] * y * j,
        c[2] + z * k,
      ];
    const f = (a, b, c_, d, nn, w, h) =>
      this.quad(
        a,
        b,
        c_,
        d,
        nn,
        nn,
        [kind, 0, 0, ao],
        [kind, w, 0, ao],
        [kind, w, h, ao],
        [kind, 0, h, ao],
      );
    f(
      P(-1, -1, 1),
      P(1, -1, 1),
      P(1, 1, 1),
      P(-1, 1, 1),
      [0, 0, 1],
      2 * x,
      2 * y,
    );
    f(
      P(1, -1, -1),
      P(-1, -1, -1),
      P(-1, -1, 1),
      P(1, -1, 1),
      [-n[0], -n[1], 0],
      2 * x,
      2 * z,
    );
    f(
      P(-1, 1, -1),
      P(1, 1, -1),
      P(1, 1, 1),
      P(-1, 1, 1),
      [n[0], n[1], 0],
      2 * x,
      2 * z,
    );
    f(
      P(-1, -1, -1),
      P(-1, 1, -1),
      P(-1, 1, 1),
      P(-1, -1, 1),
      [-t[0], -t[1], 0],
      2 * y,
      2 * z,
    );
    f(
      P(1, 1, -1),
      P(1, -1, -1),
      P(1, -1, 1),
      P(1, 1, 1),
      [t[0], t[1], 0],
      2 * y,
      2 * z,
    );
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute("info", new T.Float32BufferAttribute(this.k, 4));
    g.computeBoundingSphere();
    return g;
  }
}

// kinds in the shared stand material
const CONC = 0,
  DARK = 1,
  EDGE = 2,
  RAIL = 3,
  PADS = 4,
  STEP = 5,
  GLOW = 6,
  WOOD = 7,
  SCREEN = 8;

export async function buildBowl(ctx, U) {
  const { scene, quality } = ctx,
    small = quality.small,
    group = new T.Group(),
    far = 1;
  scene.add(group);
  const s = new Soup(),
    fine = new Soup(); // s: seen in the floor reflection too, fine: main view only
  const samples = (P, a, b) => {
    if (P.straight) return [a, b];
    const n = Math.max(1, Math.round((b - a) / (small ? 0.2 : 0.131)));
    return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  };
  // sweep one profile edge (o0,z0)->(o1,z1) along the loop; the way it faces is right of travel
  function edge(out, o0, z0, o1, z1, kind, ao0, ao1, skip) {
    const dl = Math.hypot(o1 - o0, z1 - z0),
      no = -(z1 - z0) / dl,
      nz = (o1 - o0) / dl;
    let run = 0;
    for (const P of PIECES) {
      const list =
        P.straight && P.q === 1 && skip
          ? [
              [P.a, -2.4],
              [2.4, P.b],
            ]
          : [[P.a, P.b]];
      for (const [a, b] of list) {
        const q = samples(P, a, b);
        for (let i = 0; i < q.length - 1; i++) {
          const A = at(P, q[i], o0),
            B = at(P, q[i + 1], o0),
            C = at(P, q[i + 1], o1),
            D = at(P, q[i], o1),
            w = (q[i + 1] - q[i]) * metres(P, (o0 + o1) / 2);
          const N = (X) => [X.nx * no, X.ny * no, nz];
          out.quad(
            [A.x, A.y, z0],
            [B.x, B.y, z0],
            [C.x, C.y, z1],
            [D.x, D.y, z1],
            N(A),
            N(B),
            [kind, run, 0, ao0],
            [kind, run + w, 0, ao0],
            [kind, run + w, dl, ao1],
            [kind, run, dl, ao1],
          );
          run += w;
        }
      }
    }
  }
  // lower bowl
  for (let k = 0; k < LOW; k++) {
    const cut = slot(PIECES[2], k),
      z = lowZ(k),
      z0 = k ? lowZ(k - 1) : 0;
    edge(s, lowO(k), z0, lowO(k), z - 0.035, CONC, 0.28, 0.62, cut);
    edge(s, lowO(k), z - 0.035, lowO(k), z, EDGE, 0.9, 0.9, cut);
    edge(s, lowO(k), z, lowO(k) + 0.05, z, EDGE, 0.95, 0.95, cut);
    edge(s, lowO(k) + 0.05, z, lowO(k + 1), z, CONC, 0.7, 0.2, cut);
  }
  const topZ = lowZ(LOW - 1);
  edge(s, 18.92, topZ, 18.92, 10.22, DARK, 0.5, 0.5);
  edge(s, 18.92, 11.12, 19.5, 11.12, DARK, 0.5, 0.5);
  // sides of the players' tunnel slot
  for (const x of [-2.4, 2.4]) {
    const n = [-Math.sign(x), 0, 0];
    for (let k = 0; slot(PIECES[2], k); k++) {
      const y0 = 10.4 + lowO(k),
        y1 = 10.4 + lowO(k + 1),
        z = lowZ(k) + 0.5;
      const q = [
        [x, y0, 0],
        [x, y1, 0],
        [x, y1, z],
        [x, y0, z],
      ];
      if (x > 0)
        s.quad(
          q[0],
          q[3],
          q[2],
          q[1],
          n,
          n,
          [DARK, 0, 0, 0.5],
          [DARK, 0, z, 0.8],
          [DARK, 0.86, z, 0.8],
          [DARK, 0.86, 0, 0.5],
        );
      else
        s.quad(
          q[0],
          q[1],
          q[2],
          q[3],
          n,
          n,
          [DARK, 0, 0, 0.5],
          [DARK, 0.86, 0, 0.5],
          [DARK, 0.86, z, 0.8],
          [DARK, 0, z, 0.8],
        );
      fine.box(
        [x + Math.sign(x) * 0.05, (y0 + y1) / 2, lowZ(k) + 0.53],
        0.05,
        0.43,
        0.03,
        [
          [1, 0],
          [0, 1],
        ],
        EDGE,
        1,
      );
    }
  }
  // upper bowl
  edge(s, 19.32, 14.12, 19.62, 14.12, DARK, 0.3, 0.3);
  edge(s, 19.32, 15.08, 19.5, 15.08, RAIL, 1, 1);
  for (let k = 0; k < UP; k++) {
    const z = upZ(k);
    if (k) {
      edge(s, upO(k), upZ(k - 1), upO(k), z, CONC, 0.22, 0.6);
    }
    edge(s, upO(k), z, upO(k) + 0.05, z, EDGE, 0.95, 0.95);
    edge(s, upO(k) + 0.05, z, upO(k + 1), z, CONC, 0.6, 0.2);
  }
  const backO = upO(UP),
    backZ = upZ(UP - 1);
  edge(s, backO, backZ, backO, 27.4, DARK, 0.6, 0.35);
  edge(s, backO - 0.02, 26.2, backO - 0.02, 26.32, GLOW, 0.5, 0.5);
  edge(s, backO, 27.4, backO - 4.4, 31, DARK, 0.3, 0.15);
  for (const P of PIECES)
    for (const c of cutsFor(P, 30)) {
      if (!P.straight && (c === P.a || c === P.b)) continue;
      const A = at(P, c, backO - 0.03),
        t = [-A.ny, A.nx],
        n = [-A.nx, -A.ny, 0],
        q = (u, z) => [A.x + t[0] * u, A.y + t[1] * u, z],
        i = (u, v) => [9, u, v, 1];
      s.quad(
        q(-1.1, backZ),
        q(1.1, backZ),
        q(1.1, backZ + 2.5),
        q(-1.1, backZ + 2.5),
        n,
        n,
        i(-1.1, 0),
        i(1.1, 0),
        i(1.1, 2.5),
        i(-1.1, 2.5),
      );
    }
  {
    const w = 52,
      r = [
        [-w, 40],
        [w, 40],
        [w, -40],
        [-w, -40],
      ].map(([x, y]) => [x, y, 31]),
      d = [0, 0, -1],
      i = [DARK, 0, 0, 0.12];
    s.quad(...r, d, d, i, i, i, i);
  }

  // aisles: half steps, step lights, handrails
  const lights = [];
  for (const P of PIECES)
    for (const [n, O, Z, dep] of [
      [LOW, lowO, lowZ, 0.86],
      [UP, upO, upZ, 0.84],
    ])
      for (let k = 0; k < n; k++) {
        const o = O(k),
          z = Z(k),
          rise = Z(k + 1) - z;
        if (n === LOW && k > 20) continue;
        for (const c of cutsFor(P, o)) {
          if (!P.straight && (c === P.a || c === P.b)) continue;
          const A = at(P, c, o + dep - 0.2),
            B = at(P, c, o - 0.006),
            t = [-A.ny, A.nx],
            nn = [A.nx, A.ny];
          if (slot(P, k, c)) continue;
          fine.box(
            [A.x, A.y, z + rise / 4],
            0.52,
            0.2,
            rise / 4,
            [t, nn],
            CONC,
            0.75,
          );
          for (const e of [-0.5, 0.5])
            lights.push([
              B.x + t[0] * e,
              B.y + t[1] * e,
              z - 0.06,
              Math.atan2(nn[1], nn[0]),
              n === LOW ? 0 : 1,
            ]);
          lights.push([
            at(P, c, o + dep - 0.407).x,
            at(P, c, o + dep - 0.407).y,
            z + rise / 2 - 0.035,
            Math.atan2(nn[1], nn[0]),
            2,
          ]);
          if (k % 4 === 1 && k < n - 2) {
            const q = at(P, c, o + 1.2),
              zz = Z(k + 1);
            fine.box([q.x, q.y, zz + 0.45], 0.018, 0.018, 0.5, [t, nn], RAIL);
            const q2 = at(P, c, o + 2.0),
              z2 = Z(k + 2);
            fine.box([q2.x, q2.y, z2 + 0.45], 0.018, 0.018, 0.5, [t, nn], RAIL);
            const m = 6;
            for (let i = 0; i < m; i++) {
              const u = i / m,
                r = [
                  q.x + (q2.x - q.x) * u,
                  q.y + (q2.y - q.y) * u,
                  zz + 0.95 + (z2 - zz) * u,
                ],
                r2 = [
                  q.x + (q2.x - q.x) * (u + 1 / m),
                  q.y + (q2.y - q.y) * (u + 1 / m),
                  zz + 0.95 + (z2 - zz) * (u + 1 / m),
                ];
              const a = 0.02,
                T1 = [t[0] * a, t[1] * a];
              fine.quad(
                [r[0] - T1[0], r[1] - T1[1], r[2]],
                [r[0] + T1[0], r[1] + T1[1], r[2]],
                [r2[0] + T1[0], r2[1] + T1[1], r2[2]],
                [r2[0] - T1[0], r2[1] - T1[1], r2[2]],
                [0, 0, 1],
                [0, 0, 1],
                [RAIL, 0, 0, 1],
                [RAIL, 0, 0, 1],
                [RAIL, 0, 0, 1],
                [RAIL, 0, 0, 1],
              );
              fine.quad(
                [r[0], r[1], r[2] - a],
                [r2[0], r2[1], r2[2] - a],
                [r2[0], r2[1], r2[2] + a],
                [r[0], r[1], r[2] + a],
                [t[0], t[1], 0],
                [t[0], t[1], 0],
                [RAIL, 0, 0, 1],
                [RAIL, 0, 0, 1],
                [RAIL, 0, 0, 1],
                [RAIL, 0, 0, 1],
              );
            }
          }
        }
      }
  // courtside barrier: padded wall with a cap, LED face added below
  edge(s, -0.16, 0, -0.16, 0.14, PADS, 0.7, 0.8, true);
  edge(s, -0.16, 0.14, -0.16, 0.8, DARK, 0.9, 0.9, true);
  edge(s, -0.16, 0.8, -0.16, 0.9, PADS, 1, 1, true);
  edge(s, -0.16, 0.9, -0.02, 0.9, PADS, 1.1, 1.1, true);
  edge(s, 0.0, 0.9, 0.0, 0.18, DARK, 0.4, 0.4, true);
  for (const x of [-2.4, 2.4])
    s.box(
      [x, 10.33, 0.45],
      0.02,
      0.08,
      0.45,
      [
        [1, 0],
        [0, 1],
      ],
      PADS,
    );
  // scorer's tables either side of the tunnel, with screens, chairs come with the people
  for (const m of [-1, 1]) {
    s.box(
      [m * 5.35, 8.72, 0.735],
      2.45,
      0.33,
      0.025,
      [
        [1, 0],
        [0, 1],
      ],
      WOOD,
    );
    s.box(
      [m * 5.35, 8.44, 0.37],
      2.45,
      0.03,
      0.36,
      [
        [1, 0],
        [0, 1],
      ],
      DARK,
    );
    for (const e of [-1, 1])
      s.box(
        [m * 5.35 + e * 2.42, 8.72, 0.36],
        0.03,
        0.32,
        0.36,
        [
          [1, 0],
          [0, 1],
        ],
        DARK,
      );
    for (let i = 0; i < 6; i++) {
      const x = m * 5.35 - 2.05 + i * 0.82;
      fine.box(
        [x, 8.72, 0.9],
        0.17,
        0.012,
        0.11,
        [
          [1, 0],
          [0, 1],
        ],
        DARK,
      );
      const y = 8.735,
        w = 0.16,
        h = 0.1;
      fine.quad(
        [x + w, y, 0.9 - h],
        [x - w, y, 0.9 - h],
        [x - w, y, 0.9 + h],
        [x + w, y, 0.9 + h],
        [0, 1, 0],
        [0, 1, 0],
        [SCREEN, 0, i, 1],
        [SCREEN, 1, i, 1],
        [SCREEN, 1, i + 0.99, 1],
        [SCREEN, 0, i + 0.99, 1],
      );
    }
  }

  const common = { ...U, side: T.DoubleSide };
  const stand = new T.ShaderMaterial({
    uniforms: { ...U },
    side: T.DoubleSide,
    vertexShader:
      "attribute vec4 info; varying vec3 w,n; varying vec4 k; void main(){ w=position; n=normal; k=info; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }",
    fragmentShader:
      LIGHT +
      `varying vec3 w,n; varying vec4 k;
    float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.)); vec4 l=fract(sin(a)*43758.5),h=fract(sin(a+113.)*43758.5); vec4 m=mix(l,h,f.z); vec2 r=mix(m.xz,m.yw,f.x); return mix(r.x,r.y,f.y); }
    void main(){ vec3 N=normalize(n); if(dot(N,cameraPosition-w)<0.) N=-N; float K=floor(k.x+.5), d=length(cameraPosition-w), g=vn(w*vec3(3.,3.,9.))*.6+vn(w*21.)*.4*exp(-d*.08);
      vec3 al=vec3(.052,.046,.046)*(.72+.5*g), em=vec3(0.); float spec=0.;
      if(K==1.) al=vec3(.020,.018,.020)*(.8+.4*g); else if(K==2.) al=vec3(.115,.094,.080)*(.8+.3*g); else if(K==3.) { al=vec3(.10,.10,.11); spec=.6; }
      else if(K==4.) { float s=smoothstep(.0,.02,abs(fract(k.y/1.2)-.5)*1.2-.0)*1.; al=vec3(.034,.031,.033)*(.4+.6*s); spec=.25; } else if(K==6.) { em=vec3(1.,.40,.08)*.55; al=vec3(0.); } else if(K==7.) { al=vec3(.05,.045,.045); spec=.4; }
      else if(K==8.) { vec2 q=vec2(k.y,fract(k.z)); float r=floor(q.y*9.), bar=step(.12,q.x)*step(q.x,.2+.65*hash1(r+floor(k.z)*7.+floor(uTime*.4)))*step(.3,fract(q.y*9.))*step(.5,mod(r,8.)); em=mix(vec3(.05,.10,.17),mix(vec3(1.,.5,.15),vec3(.45,.7,1.),step(.5,hash1(r+3.))),bar)*.7; al=vec3(0.); }
      else if(K==9.) { al=vec3(0.); float e=smoothstep(1.1,.98,abs(k.y))*smoothstep(2.5,2.4,k.z); em=mix(vec3(.012),vec3(1.,.42,.10)*(.16+.30*smoothstep(0.,2.4,k.z))*smoothstep(1.4,.2,abs(k.y)),e); if(k.z>2.12&&abs(k.y)<.3) em=vec3(1.,.10,.03)*.7; }
      vec3 V=normalize(cameraPosition-w), c=al*arenaLight(w,N,k.w); if(spec>0.){ vec3 L=normalize(vec3(w.xy*.3,26.)-w), H=normalize(L+V); c+=spec*pow(max(dot(N,H),0.),36.)*vec3(.5,.45,.4)*uHouse; vec3 L2=normalize(vec3(clamp(w.x,-10.,10.)*.7,0.,2.)-w); c+=spec*pow(max(dot(N,normalize(L2+V)),0.),14.)*vec3(.16,.11,.07)*uHouse; }
      gl_FragColor=vec4(haze(c+em,w),1.);` +
      TAIL +
      "}",
  });
  const add = (g, m, layer = 0) => {
    const o = new T.Mesh(g, m);
    o.layers.set(layer);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    group.add(o);
    return o;
  };
  add(s.geo(), stand);
  add(fine.geo(), stand, 1);

  // step lights: tiny warm strips on every aisle step
  {
    const g = new T.InstancedBufferGeometry(),
      q = new T.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute("position", q.attributes.position);
    g.setAttribute("uv", q.attributes.uv);
    const a = new Float32Array(lights.length * 4),
      b = new Float32Array(lights.length);
    lights.forEach((l, i) => {
      a.set(l.slice(0, 4), i * 4);
      b[i] = l[4];
    });
    g.setAttribute("ia", new T.InstancedBufferAttribute(a, 4));
    g.setAttribute("ib", new T.InstancedBufferAttribute(b, 1));
    add(
      g,
      new T.ShaderMaterial({
        uniforms: { ...U },
        side: T.DoubleSide,
        vertexShader: `attribute vec4 ia; attribute float ib; varying vec2 u; varying vec3 w; varying float k; void main(){ u=uv; k=ib; float wd=ib>1.5?.9:.07; vec2 t=vec2(-sin(ia.w),cos(ia.w)); float d=distance(cameraPosition,ia.xyz), hgt=max(.024,d*.0009); w=vec3(ia.xy+t*position.x*wd,ia.z+position.y*hgt); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z-=.00002*gl_Position.w; }`,
        fragmentShader:
          LIGHT +
          `varying vec2 u; varying vec3 w; varying float k; void main(){ vec3 c=k>1.5?vec3(1.,.45,.12)*.30:vec3(1.,.55,.20)*.95; float e=smoothstep(0.,.12,min(u.x,1.-u.x)); gl_FragColor=vec4(haze(c*e*(.45+.55*uHouse),w),1.);` +
          TAIL +
          "}",
      }),
      1,
    );
  }

  // ---- LED ribbons: one dot per pixel, text drawn at its native 8 px and scrolled in whole pixels
  const lines = [
    "HOOPS LAB  +  EVERY SHOT TELLS A STORY  +  DATA SCIENCE FROM THE CHEAP SEATS  +  PRESS START  +  ",
    "BUCKET!   +++   BUCKET!   +++   ",
    "NO GOOD . . .   NEXT ONE   . . .   ",
    "SHOT IS UP  >>>  SHOT IS UP  >>>  ",
  ];
  const cw = 1024,
    cv = document.createElement("canvas");
  cv.width = cw;
  cv.height = 64;
  const x = cv.getContext("2d", { willReadFrequently: true });
  x.font = '8px "Press Start 2P",monospace';
  x.textBaseline = "top";
  x.fillStyle = "#fff";
  const len = lines.map((l, i) => {
    x.fillText(l, 0, i * 16 + 4);
    return Math.min(cw, l.length * 8);
  });
  const id = x.getImageData(0, 0, cw, 64),
    px = new Uint8Array(cw * 64);
  for (let i = 0; i < px.length; i++)
    px[i] = id.data[i * 4 + 3] > 110 ? 255 : 0;
  const lt = new T.DataTexture(px, cw, 64, T.RedFormat);
  lt.minFilter = lt.magFilter = T.NearestFilter;
  lt.wrapS = T.RepeatWrapping;
  lt.unpackAlignment = 1;
  lt.needsUpdate = true;
  const ribbon = (o0, z0, o1, z1, gain, dir, cut, off) => {
    const q = new Soup();
    edge(q, o0, z0, o1, z1, 0, 0, 0, cut);
    const m = new T.ShaderMaterial({
      uniforms: {
        ...U,
        led: { value: lt },
        len: { value: new T.Vector4(...len) },
        H: { value: Math.hypot(o1 - o0, z1 - z0) },
        gain: { value: gain },
        dir: { value: dir },
        off: { value: off },
      },
      side: T.DoubleSide,
      vertexShader:
        "attribute vec4 info; varying vec3 w; varying vec2 u; void main(){ w=position; u=info.yz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }",
      fragmentShader:
        LIGHT +
        `uniform sampler2D led; uniform vec4 len, uShow; uniform float H,gain,dir,off; varying vec3 w; varying vec2 u;
      float dotAt(vec2 c){ float r=uShow.x, L=r<.5?len.x:r<1.5?len.y:r<2.5?len.z:len.w; float x=mod(-c.x*1.+off+floor(uTime*(r<.5?9.:22.))*dir*-1.,L); return texelFetch(led,ivec2(int(x),int(r)*16+15-int(c.y)),0).r; }
      void main(){ float s=16./H; vec2 g=u*s, fw=max(fwidth(g),vec2(1e-4)); float lod=max(fw.x,fw.y); vec3 on=mix(vec3(1.,.27,.02),vec3(1.,.62,.28),uShow.y);
        // box filter over a few dots when they get smaller than a screen pixel: steady, no shimmer
        float v=0.; const int N=4; for(int i=0;i<N;i++)for(int j=0;j<N;j++){ vec2 q=g+(vec2(float(i),float(j))+.5-2.)/float(N)*fw; float in_=step(0.,q.y)*step(q.y,16.); vec2 f=fract(q)-.5; float m=mix(smoothstep(.5,.34,length(f)),.62,smoothstep(.25,.7,lod)); v+=in_*m*dotAt(vec2(floor(q.x),clamp(floor(q.y),0.,15.))); } v/=float(N*N);
        float ed=smoothstep(0.,.05,min(u.y,H-u.y)); float wave=uShow.x>.5&&uShow.x<1.5?.75+.5*step(.5,fract(u.x*.12-uTime*2.2)):1.;
        vec3 c=on*v*gain*wave*1.2+on*vec3(.017,.010,.008)*(gain*.7+.3)*ed*wave; gl_FragColor=vec4(haze(c,w),1.);` +
        TAIL +
        "}",
    });
    m.uniforms.uShow = U.uShow;
    return add(q.geo(), m);
  };
  ribbon(19.3, 14.16, 19.24, 15.08, 1, 1, false, 0);
  ribbon(18.9, 10.24, 18.88, 11.1, 0.62, -1, false, 211);
  ribbon(-0.172, 0.17, -0.172, 0.77, 0.55, 1, true, 77);
  {
    const g = new Soup();
    for (const m of [-1, 1]) {
      const a = m * 5.35 - 2.4,
        b = m * 5.35 + 2.4;
      g.quad(
        [b, 8.405, 0.1],
        [a, 8.405, 0.1],
        [a, 8.405, 0.66],
        [b, 8.405, 0.66],
        [0, -1, 0],
        [0, -1, 0],
        [0, a, 0, 1],
        [0, b, 0, 1],
        [0, b, 0.56, 1],
        [0, a, 0.56, 1],
      );
    }
    const m = group.children.at(-1).material.clone();
    for (const k in U) m.uniforms[k] = U[k];
    m.uniforms.led.value = lt;
    m.uniforms.H.value = 0.56;
    m.uniforms.gain.value = 0.5;
    add(g.geo(), m);
  }

  // ---- suites: lit rooms with real depth, traced in the pixel shader behind the glass
  {
    const q = new Soup();
    edge(q, 19.5, 11.16, 19.5, 14.14, 0, 0, 0);
    add(
      q.geo(),
      new T.ShaderMaterial({
        uniforms: { ...U },
        side: T.DoubleSide,
        vertexShader:
          "attribute vec4 info; varying vec3 w,n; varying vec2 u; void main(){ w=position; n=normal; u=info.yz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }",
        fragmentShader:
          LIGHT +
          `varying vec3 w,n; varying vec2 u;
      float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
      void main(){ vec3 N=normalize(-n), V=normalize(w-cameraPosition), t=normalize(vec3(n.y,-n.x,0.)); if(dot(N,V)<0.) N=-N; const float RW=3.3; float id=floor(u.x/RW), x=mod(u.x,RW), fw=fwidth(u.x)+.0005; float r1=hash1(id+3.), r2=hash1(id+17.), r3=hash1(id+31.);
        vec3 d=vec3(dot(V,t),V.z,max(dot(V,N),.05)); vec3 o=vec3(x,u.y,0.); const vec3 S=vec3(RW,2.98,3.);
        vec3 iv=1./d, t1=(step(0.,d)*S-o)*iv; float tt=min(t1.x,min(t1.y,t1.z)); vec3 h=o+d*tt; float dep=h.z/S.z;
        vec3 warm=mix(vec3(1.,.36,.055),vec3(1.,.48,.12),r1)*.60, c; if(tt==t1.z){ c=warm*(.20+.55*exp(-pow(distance(h.xy,vec2(RW*.5,2.6))/1.3,2.))); vec2 q=(h.xy-vec2(RW*(.3+.4*r2),1.75))/vec2(.62,.36); float scr=step(max(abs(q.x),abs(q.y)),1.); c=mix(c,mix(vec3(.03,.07,.16),vec3(.75,.24,.03),step(.55,hash1(floor(q.x*4.)+floor(q.y*3.)*5.+floor(uTime*.5)+id)))*.8,scr*step(.35,r3)); c*=smoothstep(0.,.5,h.y)*.6+.4; }
        else if(tt==t1.y) { if(d.y>0.){ vec2 q=vec2(abs(fract(h.x/1.1)-.5)*1.1,abs(fract(h.z/1.5)-.5)*1.5); c=warm*(.22+2.6*smoothstep(.12,.07,length(q))); } else c=warm*vec3(.16,.12,.10)*(1.-.4*dep); } else c=warm*(.20+.22*smoothstep(0.,2.6,h.y))*(1.-.3*dep);
        // guests at the glass and further in
        for(int k=0;k<5;k++){ float fk=float(k), a=hash1(id*7.3+fk*3.1); if(a<.22) continue; float z=.35+fk*.42; vec3 p=o+d*(z*iv.z); float px=RW*(.12+.76*hash1(id*3.7+fk*9.)), ht=k<2?1.12:1.62; ht*=.92+.14*hash1(fk+id); vec2 q=vec2(p.x-px+.02*sin(uTime*(.6+a)+fk),p.y); float b=min(cap(q,vec2(0.,0.),vec2(0.,ht-.42),.17),min(cap(q,vec2(-.14,ht-.42),vec2(.14,ht-.42),.09),length(q-vec2(0.,ht-.12))-.105)); float e=smoothstep(.012,-.012,b); vec3 sh=mix(vec3(.55,.20,.05),vec3(.12,.12,.16),step(.45,hash1(a*9.)))*(.22+.25*a); if(q.y>ht-.24) sh=vec3(.30,.18,.12)*(.3+.6*hash1(a*5.)); if(p.y>0.&&z<h.z) c=mix(c,sh*warm*1.1,e); }
        float mull=min(x,RW-x); c*=smoothstep(.045,.045+fw,mull); c*=.45+.75*r2; c=mix(c,vec3(.012),1.-smoothstep(.10,.10+fwidth(u.y),min(u.y,2.98-u.y)));
        float rail=smoothstep(.02+fwidth(u.y),.02,abs(u.y-.95)); c=mix(c,vec3(.10,.075,.055),rail*.8); if(u.y<.95) c=c*.62+vec3(.010,.009,.011);
        float F=pow(1.-abs(dot(N,V)),3.); c+=vec3(.05,.036,.025)*F; gl_FragColor=vec4(haze(c*1.05*(.55+.45*uHouse),w),1.);` +
          TAIL +
          "}",
      }),
    );
  }

  // ---- seats
  for (const close of [1, 0]) {
    const g = new T.InstancedBufferGeometry(),
      q = new Soup(),
      I = [
        [1, 0],
        [0, 1],
      ]; // local: x along the row, -y towards the court
    q.box([0, 0.2, 0.66], 0.235, 0.025, 0.27, I, 0);
    q.box([0, -0.02, 0.43], 0.225, 0.2, 0.03, I, 1);
    if (!small) q.box([0, 0.16, 0.22], 0.03, 0.03, 0.2, I, 2);
    let b = q.geo();
    if (!close) {
      // from across the arena only the front and top of a seat can ever be seen
      const src = b.index ? b.toNonIndexed() : b,
        n = src.attributes.normal,
        keep = [];
      for (let i = 0; i < n.count; i += 3)
        if (n.getY(i) < -0.5 || n.getZ(i) > 0.5) keep.push(i, i + 1, i + 2);
      const c = new T.BufferGeometry();
      for (const k of ["position", "normal", "info"]) {
        const a = src.attributes[k],
          out = new Float32Array(keep.length * a.itemSize);
        keep.forEach((i, j) => {
          for (let m = 0; m < a.itemSize; m++)
            out[j * a.itemSize + m] =
              a.array[i * a.itemSize + m] * (a.normalized ? 1 / 127 : 1);
        });
        c.setAttribute(k, new T.BufferAttribute(out, a.itemSize));
      }
      b = c;
    }
    for (const k of ["position", "normal", "info"])
      g.setAttribute(k, b.attributes[k]);
    if (b.index) g.setIndex(b.index);
    const list = [],
      beside = (p) => p.y > 9 && Math.abs(p.x) < 7;
    for (const P of PIECES)
      for (const [n, O, Z] of [
        [LOW - 1, lowO, lowZ],
        [UP, upO, upZ],
      ])
        for (let k = 0; k < n; k++)
          for (const [p, o] of rowSeats(P, k, n === UP))
            if (beside(p) === !!close)
              list.push(p.x, p.y, Z(k), Math.atan2(p.ny, p.nx) - Math.PI / 2);
    g.setAttribute(
      "ia",
      new T.InstancedBufferAttribute(new Float32Array(list), 4),
    );
    g.instanceCount = list.length / 4;
    group.userData.seats = (group.userData.seats || 0) + g.instanceCount;
    add(
      g,
      new T.ShaderMaterial({
        uniforms: { ...U },
        vertexShader: `attribute vec4 ia, info; varying vec3 w,n; varying float a; varying float q; void main(){ float c=cos(ia.w),s=sin(ia.w); mat2 m=mat2(c,s,-s,c); w=vec3(ia.xy+m*position.xy,ia.z+position.z); n=vec3(m*normal.xy,normal.z); a=smoothstep(.0,.95,position.z); q=fract(sin(dot(ia.xy,vec2(12.9,78.2)))*43758.5); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
        fragmentShader:
          LIGHT +
          `varying vec3 w,n; varying float a,q; void main(){ vec3 N=normalize(n); vec3 al=mix(vec3(.052,.050,.058),vec3(.06,.050,.050),q); gl_FragColor=vec4(haze(al*arenaLight(w,N,.12+.55*a*a),w),1.);` +
          TAIL +
          "}",
      }),
      1,
    );
  }

  // ---- roof steel, catwalks, lamps, beams
  {
    const r = new Soup(),
      I = [
        [1, 0],
        [0, 1],
      ],
      J = [
        [0, 1],
        [-1, 0],
      ],
      bar = (a, b, w) => {
        // slim square bar between two points
        const d = new T.Vector3().subVectors(b, a),
          l = d.length();
        d.normalize();
        const u = new T.Vector3(0, 0, 1);
        if (Math.abs(d.z) > 0.9) u.set(1, 0, 0);
        const e = new T.Vector3()
            .crossVectors(d, u)
            .normalize()
            .multiplyScalar(w),
          f = new T.Vector3().crossVectors(d, e).normalize().multiplyScalar(w);
        const c = [
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ].map(([i, j]) => [
          e.x * i + f.x * j,
          e.y * i + f.y * j,
          e.z * i + f.z * j,
        ]);
        for (let i = 0; i < 4; i++) {
          const p = c[i],
            q = c[(i + 1) % 4],
            n = new T.Vector3(p[0] + q[0], p[1] + q[1], p[2] + q[2])
              .normalize()
              .toArray(),
            z = [RAIL, 0, 0, 0.5],
            A = (v) => [a.x + v[0], a.y + v[1], a.z + v[2]],
            B = (v) => [b.x + v[0], b.y + v[1], b.z + v[2]];
          r.quad(A(p), A(q), B(q), B(p), n, n, z, z, z, z);
        }
      };
    const truss = (x0, y0, x1, y1, z, h, w, n) => {
      const A = new T.Vector3(x0, y0, z),
        B = new T.Vector3(x1, y1, z),
        d = B.clone().sub(A),
        side = new T.Vector3(-d.y, d.x, 0).normalize().multiplyScalar(w);
      const P = (u, s, t) =>
        A.clone()
          .addScaledVector(d, u)
          .addScaledVector(side, s)
          .add(new T.Vector3(0, 0, t));
      bar(P(0, -1, 0), P(1, -1, 0), 0.07);
      bar(P(0, 1, 0), P(1, 1, 0), 0.07);
      bar(P(0, 0, h), P(1, 0, h), 0.09);
      for (let i = 0; i < n; i++) {
        const a = i / n,
          b = (i + 0.5) / n,
          c = (i + 1) / n;
        for (const s of [-1, 1]) {
          bar(P(a, s, 0), P(b, 0, h), 0.035);
          bar(P(b, 0, h), P(c, s, 0), 0.035);
        }
        bar(P(a, -1, 0), P(a, 1, 0), 0.035);
      }
    };
    for (let x = -36; x <= 36; x += 9)
      truss(x, -36, x, 36, 28.2, 2.2, 0.7, small ? 8 : 16);
    for (const y of [-27, -13.5, 13.5, 27])
      truss(-40, y, 40, y, 27.2, 1.2, 0.45, small ? 10 : 20);
    for (const y of [-19, 19]) {
      r.box([0, y, 25.4], 30, 0.6, 0.05, I, RAIL, 0.4);
      for (const e of [-0.6, 0.6])
        for (const z of [0.55, 1.05])
          r.box([0, y + e, 25.4 + z], 30, 0.02, 0.02, I, RAIL, 0.6);
      for (let x = -30; x <= 30; x += 3)
        for (const e of [-0.6, 0.6]) {
          r.box([x, y + e, 26], 0.025, 0.025, 0.6, I, RAIL, 0.6);
          if (x % 6 === 0)
            r.box([x, y + e, 27.2], 0.02, 0.02, 1.4, I, RAIL, 0.4);
        }
    }
    // lamps: [x,y,z, aim x,y, colour, strength]
    const lamps = [];
    for (const y of [-13.5, 13.5])
      for (let i = 0; i < 12; i++) {
        const x = -26.4 + i * 4.8;
        lamps.push([x, y, 26.6, x * 0.42, y * 0.12, 0, 1]);
      }
    for (const y of [-27, 27])
      for (let i = 0; i < 9; i++) {
        const x = -28 + i * 7;
        lamps.push([x, y, 26.6, x * 0.45, y * 0.2, 0, 0.9]);
      }
    for (const x of [-34, 34])
      for (const y of [-9, -3, 3, 9])
        lamps.push([x, y, 27.4, x * 0.35, y * 0.5, 1, 0.9]);
    for (const [x, y, z] of lamps) {
      r.box([x, y, z - 0.15], 0.26, 0.26, 0.3, I, DARK, 0.6);
      r.box([x, y, z + 0.35], 0.03, 0.03, 0.3, I, RAIL, 0.6);
    }
    add(r.geo(), stand, 1);
    const L = lamps.length,
      P = new Float32Array(L * 4),
      A = new Float32Array(L * 4);
    lamps.forEach((l, i) => {
      P.set([l[0], l[1], l[2] - 0.5, l[6]], i * 4);
      const d = new T.Vector3(l[3] - l[0], l[4] - l[1], -l[2]).normalize();
      A.set([d.x, d.y, d.z, l[5]], i * 4);
    });
    const inst = (g0) => {
      const g = new T.InstancedBufferGeometry();
      g.index = g0.index;
      for (const k of ["position", "uv"]) g.setAttribute(k, g0.attributes[k]);
      g.setAttribute("ip", new T.InstancedBufferAttribute(P, 4));
      g.setAttribute("ia", new T.InstancedBufferAttribute(A, 4));
      g.instanceCount = L;
      return g;
    };
    const additive = {
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    };
    add(
      inst(new T.PlaneGeometry(2, 2)),
      new T.ShaderMaterial({
        uniforms: { ...U },
        ...additive,
        vertexShader: `attribute vec4 ip,ia; varying vec2 u; varying float k; varying float c; void main(){ u=position.xy; c=ia.w; vec3 V=normalize(cameraPosition-ip.xyz); float f=max(0.,dot(V,ia.xyz)); k=ip.w*(.10+1.7*pow(f,3.)); vec4 p=viewMatrix*vec4(ip.xyz,1.); float s=.42+1.5*pow(f,2.); p.xy+=position.xy*s; gl_Position=projectionMatrix*p; gl_Position.z-=.0004*gl_Position.w; }`,
        fragmentShader:
          `uniform float uHouse; varying vec2 u; varying float k,c; void main(){ float r=length(u), a=smoothstep(.20,.10,r)*4.+exp(-r*r*14.)*.55+pow(max(0.,1.-r),3.)*.10; vec3 t=mix(vec3(1.,.90,.74),vec3(1.,.58,.24),c); gl_FragColor=vec4(t*a*k*uHouse,1.);` +
          TAIL +
          "}",
      }),
      1,
    );
    const cone = new T.CylinderGeometry(0.14, 1, 1, 20, 1, true);
    cone.translate(0, -0.5, 0); // apex up, along -Y
    const beams = add(
      inst(cone),
      new T.ShaderMaterial({
        uniforms: { ...U },
        ...additive,
        side: T.FrontSide,
        vertexShader: `attribute vec4 ip,ia; varying float v,k; varying vec3 w,n,ax; void main(){ vec3 d=ia.xyz, e=normalize(cross(d,vec3(0.,1.,.01))), f=cross(d,e); v=-position.y; float len=19.; w=ip.xyz+d*(v*len)+(e*position.x+f*position.z)*2.5; n=normalize(e*position.x+f*position.z); ax=d; k=ip.w*mix(1.,.8,ia.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
        fragmentShader:
          `uniform float uHouse,uTime,uExcite; varying float v,k; varying vec3 w,n,ax; void main(){ vec3 V=normalize(cameraPosition-w); V=normalize(V-ax*dot(V,ax)); float f=max(0.,dot(normalize(n),V)); float s=.8+.2*sin(w.x*.6+w.z*.9+uTime*.25)*sin(w.y*.5-uTime*.18); float a=pow(f,3.)*pow(1.-v,1.6)*smoothstep(0.,.05,v)*s; gl_FragColor=vec4(vec3(1.,.80,.56)*a*k*.040*uHouse,1.);` +
          TAIL +
          "}",
      }),
      1,
    );
    ctx.tiers.push((t) => {
      beams.visible = t < 2;
    });
  }
  return group;
}

// seat positions of one row, section by section; shared with the people
export function rowSeats(P, k, upper) {
  const o = upper ? upO(k) : lowO(k),
    m = metres(P, o + 0.5),
    cuts = cutsFor(P, o),
    out = [];
  for (let c = 0; c < cuts.length - 1; c++) {
    const a = cuts[c] + 0.62 / m,
      b = cuts[c + 1] - 0.62 / m,
      L = (b - a) * m,
      n = Math.floor(L / 0.53);
    if (!upper && slot(P, k, (a + b) / 2)) continue;
    for (let i = 0; i < n; i++) {
      const s = a + ((i + 0.5) * (b - a)) / n;
      out.push([at(P, s, o + 0.52), c]);
    }
  }
  return out;
}
