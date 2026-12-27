// The people: about 12,000 individual fans. Near ones are skinned low-poly meshes, the rest are cards from an atlas
// that is rendered at start-up from the very same meshes and poses, so the two match. All motion happens in the shaders.
import * as T from "three";
import {
  PIECES,
  at,
  cutsFor,
  lowO,
  lowZ,
  upZ,
  LOW,
  UP,
  LIGHT,
  TAIL,
  rnd,
} from "./crowd-layout.js";
import { rowSeats } from "./crowd-bowl.js";
import {
  poseTexture,
  CLIP,
  NC,
  NF,
  RATE,
  FRAMES,
  PROP,
} from "./crowd-poses.js";

const S2L = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
  hex = (h) =>
    [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((c) => S2L(c / 255));
const pick = (list) => {
  let r = rnd() * list.reduce((a, b) => a + b[1], 0);
  for (const [v, w] of list) if ((r -= w) <= 0) return v;
  return list[0][0];
};
const SHIRTS = [
  [0xff7a1a, 19],
  [0xf26410, 16],
  [0xd4520c, 12],
  [0xff9a45, 7],
  [0x17161a, 15],
  [0x2a2a30, 7],
  [0xe9e4da, 13],
  [0xc9c4bc, 5],
  [0x6b6d74, 6],
  [0x20304f, 5],
  [0x31558c, 3],
  [0x7a1f1c, 3],
  [0x2f4a35, 2.5],
  [0x8a6d4a, 3],
  [0x54331f, 2],
  [0xc9a13b, 1.5],
];
const PANTS = [
  [0x26364f, 30],
  [0x18202e, 24],
  [0x15151a, 26],
  [0x5b6f8f, 8],
  [0x6a5b45, 7],
  [0x3c3c42, 8],
];
const HAIR = [
  [0x14100e, 34],
  [0x2a1a10, 26],
  [0x4a2f1b, 16],
  [0x7a5230, 8],
  [0xb08a52, 7],
  [0x8d8a86, 6],
  [0x6b2f16, 3],
];
const LIGHTSKIN = [
    [0xc98f6b, 5],
    [0xd39d7a, 5],
    [0xb97e5a, 4],
    [0xa66c48, 2],
  ],
  DARKSKIN = [
    [0x6b432c, 5],
    [0x54321f, 5],
    [0x82563a, 4],
    [0x3f2517, 3],
  ],
  MIDSKIN = [
    [0xc08b63, 5],
    [0xad754e, 4],
    [0x90603d, 3],
  ];

// ---- shared GLSL: which clip a fan is playing now, and how far the change has got
const LOGIC = /* glsl */ `
uniform vec4 uEv; uniform float uCalm, uSmall;
const float RATE[${NC}]=float[](${RATE.map((x) => x.toFixed(3))});
float hs(float a,float b){ return fract(sin(a*91.17+b*47.31)*43758.5453); }
// it: x seed, y person, z scale, w role (0 fan, 1 sign, 2 foam finger, 3 towel, 4 phone, 5 scarf, 6 stays seated)
int clipOf(float kind, vec4 it){
  float r=hs(it.x,floor(kind)+1.), q=it.w; bool b=hs(it.x,9.)<.5; int k=int(kind+.5);
  if(q>6.5) return k==2?6:r<.5?4:5;
  if(q>5.5){ if(k==2) return r<.7?7:17; if(k==3) return r<.5?11:2; if(k==1) return r<.6?17:2; if(k==4) return r<.6?7:0; return r<.45?0:r<.75?1:r<.9?2:7; }
  if(k==2){ if(q>.5){ if(q<1.5) return 13; if(q<2.5) return 14; if(q<3.5) return 15; if(q<4.5) return 12; return 18; } return r<.60?8:r<.78?9:r<.96?6:12; }
  if(k==1){ if(q>.5){ if(q<1.5) return 13; if(q<2.5) return 14; if(q<4.5&&q>3.5) return 12; } return r<.52?16:r<.80?17:r<.90?4:2; }
  if(k==3) return r<.46?10:r<.72?11:r<.88?5:1;
  if(k==4){ if(q>.5){ if(q<1.5) return 13; if(q<2.5) return 14; if(q<3.5) return 15; if(q>4.5) return 18; } return r<.50?6:r<.66?8:r<.80?7:r<.92?4:0; }
  if(q>.5&&hs(it.x,floor(uTime*.09+it.x*9.))<.5){ if(q<1.5) return 13; if(q<2.5) return 14; if(q>4.5) return 18; }
  return r<.17?0:r<.29?1:r<.40?2:r<.47?3:r<.53?7:r<.72?4:r<.86?5:r<.97?6:9;
}
float blendOf(vec3 p, float seed){
  float k=uEv.y, d=distance(p.xy,vec2(12.75,0.)), delay=k==2.?d/88.+seed*.16:k==3.?.08+d/140.+seed*.5:k==1.?seed*.8:k==4.?seed*1.8:seed*2.2;
  float dur=k==2.?.30:k==3.?.55:.8; return smoothstep(0.,1.,clamp((uTime-uEv.z-delay)/dur,0.,1.));
}
float phaseOf(int c, float seed){ return uTime*RATE[c]*(.86+.28*hs(seed,5.))*uCalm+seed*17.; }
// people on courtside chairs step aside when a low camera stands behind them
bool inWay(vec3 p){ vec3 c=cameraPosition; return p.z<.01&&c.z<4.5&&abs(c.y)>8.3&&c.y*p.y>0.&&abs(p.x-c.x)<7.5||distance(c.xy,p.xy)<1.2&&c.z-p.z<3.; }
bool stands(int c){ return !(c<=3||c==7||c==11||c==17); }
// hop, sway: x sideways, y up
vec2 motion(int c, float ph, float seed, vec3 p){
  float en=exp(-max(0.,uTime-uEv.z)*.32)*.75+.25, h=0., s=.012*sin(uTime*(.5+seed*.5)*uCalm+seed*40.);
  if(c==8||c==9||c==15||c==18) h=pow(abs(sin(3.14159*ph)),1.4)*(.20+.16*seed)*en*uCalm; if(c==14||c==13) h=abs(sin(3.14159*ph))*.05*uCalm;
  if(c==6||c==4||c==5) s+=.02*sin(uTime*1.1*uCalm+seed*30.); return vec2(s,h);
}
float turnTo(vec4 pv, float seed){ // yaw towards the ball, within what a neck and shoulders allow
  vec2 d=uFocus.xy-pv.xy; float a=atan(d.y,d.x)-1.5707963-pv.w; a=mod(a+3.14159265,6.2831853)-3.14159265; return clamp(a*.72,-.95,.95)+(seed-.5)*.24;
}
`;
const DYE = /* glsl */ `
// mask texture -> cloth, skin, hair, print; rgb corners are the material classes
vec3 dye(vec3 a, vec3 m, vec3 skin, vec3 shirt, vec3 hair, vec3 pants, vec3 print){
  float r=m.r,g=m.g,b=m.b,R=1.-r,G=1.-g,B=1.-b; float l=dot(a,vec3(.33333));
  return a*skin*(r*G*B)+l*(shirt*(R*g*B)+hair*(R*G*b)+print*(r*g*B)+vec3(.62)*(R*g*b)+vec3(.34,.33,.34)*(r*G*b)+pants*(R*G*B));
}
vec3 personLight(vec3 w, vec3 n, float h, float seed){
  float ao=mix(.10,1.,smoothstep(.15,1.30,h))*(.86+.14*n.z); vec3 c=arenaLight(w,n,ao);
  vec3 V=normalize(cameraPosition-w); float rim=pow(1.-max(dot(n,V),0.),3.)*max(0.,n.z*.8+.35); return c+rim*vec3(.55,.62,.85)*.10*uHouse*ao;
}
`;

export async function buildFans(ctx, U, group) {
  const { R, cam, quality } = ctx,
    small = quality.small;
  const [data, ta, tb] = await Promise.all([
    ctx.load.json("crowd-people.json"),
    ctx.load.tex("crowd-people-a.webp", false),
    ctx.load.tex("crowd-people-b.webp", false),
  ]);
  for (const t of [ta, tb]) {
    t.flipY = false;
    t.anisotropy = 4;
    t.needsUpdate = true;
  }
  const people = data.people,
    poses = poseTexture(people),
    dec = (s, A) => {
      const b = atob(s),
        a = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
      return new A(a.buffer);
    };

  // ---- signs: a small sheet of hand-lettered cards
  const sc = document.createElement("canvas");
  sc.width = 512;
  sc.height = 256;
  const sx = sc.getContext("2d");
  [
    ["LET'S", "GO"],
    ["HOOPS", "LAB"],
    ["SPLASH", "!!!"],
    ["MAKE", "NOISE"],
    ["FROM", "DEEP"],
    ["ONE", "MORE"],
    ["BUCKETS", "ONLY"],
    ["HI", "MOM"],
  ].forEach((l, i) => {
    const x0 = (i % 4) * 128,
      y0 = (i >> 2) * 128;
    sx.fillStyle = i % 3 === 1 ? "#222" : "#eee";
    sx.fillRect(x0, y0, 128, 128);
    sx.fillStyle = i % 3 === 1 ? "#fff" : "#191919";
    sx.textAlign = "center";
    sx.textBaseline = "middle";
    l.forEach((w, k) => {
      sx.font = `${Math.min(30, 112 / w.length)}px "Press Start 2P",monospace`;
      sx.fillText(w, x0 + 65, y0 + 42 + k * 46);
    });
  });
  const st = new T.CanvasTexture(sc);
  st.flipY = false;
  st.anisotropy = 4;

  // ---- one geometry per person and detail level, props included and collapsed unless the clip uses them
  function geometry(pi, lod) {
    const L = people[pi].lod[lod],
      J = people[pi].joints,
      P = dec(L.pos, Int16Array),
      N = dec(L.nor, Int8Array),
      W = dec(L.uv, Uint16Array),
      B = dec(L.bone, Uint8Array),
      I = dec(L.idx, Uint16Array);
    const pos = [],
      nor = [],
      uv = [],
      bone = [],
      prop = [],
      idx = Array.from(I);
    for (let i = 0; i < L.n; i++) {
      pos.push(
        (P[i * 3] / 32767) * 2.5,
        (P[i * 3 + 1] / 32767) * 2.5,
        (P[i * 3 + 2] / 32767) * 2.5,
      );
      nor.push(N[i * 3] / 127, N[i * 3 + 1] / 127, N[i * 3 + 2] / 127);
      uv.push(W[i * 2] / 65535, W[i * 2 + 1] / 65535);
      bone.push(B[i * 3], B[i * 3 + 1], B[i * 3 + 2] / 255);
      prop.push(0);
    }
    // hand frames: f along the fingers, r across
    const frame = (s) => {
      const h = new T.Vector3(...J["hand" + s]),
        f = new T.Vector3(...J["fing" + s]).sub(h).normalize(),
        r = new T.Vector3().crossVectors(f, new T.Vector3(0, 0, 1)).normalize(),
        u = new T.Vector3().crossVectors(r, f).normalize();
      return { o: h.addScaledVector(f, 0.1), f, r, u, b: s === "L" ? 8 : 12 };
    };
    const L_ = frame("L"),
      R_ = frame("R");
    const poly = (F, kind, pts, tris, uvs) => {
      // flat shaded triangles in a hand frame: [across, along, up]
      for (const t of tris) {
        const q = t.map((i) =>
            F.o
              .clone()
              .addScaledVector(F.r, pts[i][0])
              .addScaledVector(F.f, pts[i][1])
              .addScaledVector(F.u, pts[i][2]),
          ),
          n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
        q.forEach((v, k) => {
          idx.push(pos.length / 3);
          pos.push(v.x, v.y, v.z);
          nor.push(n.x, n.y, n.z);
          const w = uvs ? uvs[t[k]] : [0, 0];
          uv.push(w[0], w[1]);
          bone.push(F.b, F.b, 1);
          prop.push(kind);
        });
      }
    };
    const box = (F, kind, x0, x1, y0, y1, z0, z1, uvs) => {
      const p = [];
      for (const z of [z0, z1])
        for (const [a, b] of [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ])
          p.push([a, b, z]);
      poly(
        F,
        kind,
        p,
        [
          [0, 2, 1],
          [0, 3, 2],
          [4, 5, 6],
          [4, 6, 7],
          [0, 1, 5],
          [0, 5, 4],
          [1, 2, 6],
          [1, 6, 5],
          [2, 3, 7],
          [2, 7, 6],
          [3, 0, 4],
          [3, 4, 7],
        ],
        uvs,
      );
    };
    // foam finger: big rounded mitt with a pointing finger
    {
      const o = [
          [-0.1, -0.06],
          [0.1, -0.06],
          [0.125, 0.1],
          [0.115, 0.24],
          [0.045, 0.27],
          [0.05, 0.52],
          [0.0, 0.57],
          [-0.045, 0.52],
          [-0.04, 0.27],
          [-0.09, 0.25],
          [-0.15, 0.2],
          [-0.13, 0.08],
        ],
        m = o.length,
        p = [];
      for (const z of [-0.035, 0.035])
        o.forEach((q) => p.push([q[0], q[1], z]));
      const t = [];
      const cap = [
        [0, 1, 2],
        [0, 2, 11],
        [11, 2, 3],
        [11, 3, 9],
        [11, 9, 10],
        [9, 3, 4],
        [9, 4, 8],
        [8, 4, 5],
        [8, 5, 7],
        [7, 5, 6],
      ];
      for (const c of cap) {
        t.push([c[0], c[2], c[1]]);
        t.push(c.map((i) => i + m));
      }
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m;
        t.push([i, j, j + m], [i, j + m, i + m]);
      }
      poly(R_, 1, p, t);
    }
    box(R_, 2, -0.038, 0.038, -0.03, 0.125, 0.02, 0.031);
    {
      const p = [],
        uvs = [];
      for (const z of [0, 0.006])
        for (const [a, b] of [
          [-0.36, 0.02],
          [0.36, 0.02],
          [0.36, 0.5],
          [-0.36, 0.5],
        ]) {
          p.push([a, b, z]);
          uvs.push([
            z ? 0.5 + a / 0.72 : 0.5 - a / 0.72,
            1 - (b - 0.02) / 0.48,
          ]);
        }
      poly(
        R_,
        3,
        p,
        [
          [0, 2, 1],
          [0, 3, 2],
          [4, 5, 6],
          [4, 6, 7],
        ],
        uvs,
      );
    }
    {
      const p = [],
        t = [];
      for (let i = 0; i < 6; i++) {
        const y = 0.02 + i * 0.085,
          w = 0.05 + (0.06 * i) / 5,
          b = 0.05 * Math.sin(i * 1.4);
        p.push(
          [-w + b, y, 0.03 * Math.sin(i * 2)],
          [w + b, y, 0.03 * Math.cos(i * 1.7)],
        );
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 2;
        t.push([a, a + 1, a + 3], [a, a + 3, a + 2]);
      }
      poly(R_, 4, p, t);
    }
    // scarf stretched between the hands
    {
      const z = 0.08;
      const q = [
        [L_, -z],
        [R_, -z],
        [R_, z],
        [L_, z],
      ];
      const base = pos.length / 3;
      q.forEach(([F, w], k) => {
        const v = F.o.clone().addScaledVector(F.f, w);
        pos.push(v.x, v.y, v.z);
        nor.push(0, 1, 0);
        uv.push(k === 1 || k === 2 ? 1 : 0, w > 0 ? 1 : 0);
        bone.push(F.b, F.b, 1);
        prop.push(5);
      });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute(
      "normal",
      new T.BufferAttribute(
        new Int8Array(nor.map((x) => Math.round(x * 127))),
        3,
        true,
      ),
    );
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("bone", new T.Float32BufferAttribute(bone, 3));
    g.setAttribute("prop", new T.BufferAttribute(new Uint8Array(prop), 1));
    g.setIndex(idx);
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    return g;
  }
  const SKIN = /* glsl */ `
  uniform sampler2D poses; attribute vec3 bone; attribute float prop;
  const float PROP[${NC}]=float[](${PROP.map((x) => x.toFixed(1))});
  mat4 boneAt(float who, float b, int c, float ph){ float col=(who*19.+b)*3., v=(float(c)*${NF + 1}.+fract(ph)*${NF}.+.5)/${NC * (NF + 1)}.; const float W=${people.length * 57}.;
    vec4 r0=textureLod(poses,vec2((col+.5)/W,v),0.), r1=textureLod(poses,vec2((col+1.5)/W,v),0.), r2=textureLod(poses,vec2((col+2.5)/W,v),0.); return mat4(vec4(r0.x,r1.x,r2.x,0.),vec4(r0.y,r1.y,r2.y,0.),vec4(r0.z,r1.z,r2.z,0.),vec4(r0.w,r1.w,r2.w,1.)); }
  mat4 skinOf(float who, int c, float ph){ mat4 a=boneAt(who,bone.x,c,ph); return bone.z>.985?a:a*bone.z+boneAt(who,bone.y,c,ph)*(1.-bone.z); }
  `;

  // ---- far-crowd atlas, rendered once from the detailed meshes: person x clip frame x three view angles
  const FR = FRAMES.reduce((a, b) => a + b, 0),
    first = [];
  FRAMES.reduce((a, b) => (first.push(a), a + b), 0);
  const TW = small ? 48 : 96,
    TH = small ? 64 : 128,
    VIEWS = 3,
    YAW = 0.74,
    COLS = Math.floor((small ? 2048 : 4096) / TW),
    COUNT = people.length * FR * VIEWS,
    ROWS = Math.ceil(COUNT / COLS),
    FWID = 1.86,
    FHEI = 2.48,
    FBOT = -0.06;
  const atlas = new T.WebGLRenderTarget(COLS * TW, ROWS * TH, {
    count: 2,
    samples: small ? 0 : 4,
    depthBuffer: true,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
    type: T.UnsignedByteType,
  });
  const signU = { value: st },
    tex = {
      ta: { value: ta },
      tb: { value: tb },
      poses: { value: poses },
      signs: signU,
    };
  const geos = [0, 1].map((l) => people.map((_, i) => geometry(i, l)));
  {
    const mat = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      side: T.DoubleSide,
      uniforms: tex,
      vertexShader:
        SKIN +
        `in vec4 tile; out vec2 u; out vec3 n; out vec2 q; flat out float pr; flat out float who; void main(){ int c=int(tile.y); who=tile.x; pr=prop; u=uv; mat4 m=skinOf(tile.x,c,tile.z); vec3 p=(m*vec4(position,1.)).xyz; if(prop>.5&&abs(prop-PROP[c])>.1) p=vec3(0.,0.,-9.); float a=tile.w*${YAW}; float cs=cos(a),sn=sin(a); mat2 r=mat2(cs,sn,-sn,cs); p.xy=r*p.xy; n=mat3(m)*normal; n.xy=r*n.xy;
      float id=(tile.x*${FR}.+tile.y*0.+position.x*0.); q=vec2(-p.x/${FWID}+.5,(p.z-(${FBOT}))/${FHEI}); gl_Position=vec4(q.x,q.y,.5-p.y*.2,1.); }`,
      fragmentShader: "",
    });
    // tile = person, clip, phase, view ; slot index travels in a second attribute
    mat.vertexShader = mat.vertexShader
      .replace("in vec4 tile;", "in vec4 tile; in float cell;")
      .replace(
        "gl_Position=vec4(q.x,q.y,.5-p.y*.2,1.);",
        `vec2 o=vec2(mod(cell,${COLS}.),floor(cell/${COLS}.)); vec2 s=(o+q)/vec2(${COLS}.,${ROWS}.); gl_Position=vec4(s*2.-1.,-p.y*.25,1.);`,
      );
    mat.fragmentShader = `precision highp float; uniform sampler2D ta,tb,signs; in vec2 u; in vec3 n; in vec2 q; flat in float pr; flat in float who; layout(location=0) out vec4 A; layout(location=1) out vec4 B;
      void main(){ if(any(lessThan(q,vec2(.02)))||any(greaterThan(q,vec2(.98)))) discard; vec3 a=texture(ta,u).rgb, m=texture(tb,u).rgb; float l=dot(a*a,vec3(.3333));
        if(pr>.5){ if(pr<1.5){ m=vec3(0.,1.,0.); l=.66; } else if(pr<2.5){ m=vec3(0.,1.,1.); l=.05; } else if(pr<3.5){ m=vec3(0.,1.,1.); l=texture(signs,vec2((mod(who,4.)+u.x)/4.,(floor(who/4.)+u.y)/2.)).r*.8; } else { m=vec3(1.,1.,0.); l=.62; if(pr>4.5) m=vec3(step(.5,fract(u.x*5.)),1.,0.); } }
        vec3 N=normalize(n); if(N.y<0.) N=-N; A=vec4(m,1.); B=vec4(-N.x*.5+.5,N.z*.5+.5,sqrt(l),1.); }`;
    const sc_ = new T.Scene(),
      cells = people.map(() => []);
    let cell = 0;
    for (let p = 0; p < people.length; p++)
      for (let c = 0; c < NC; c++)
        for (let f = 0; f < FRAMES[c]; f++)
          for (let w = 0; w < VIEWS; w++)
            cells[p].push([
              p,
              c,
              f * 0.5 + 0.001,
              w,
              (p * FR + first[c] + f) * VIEWS + w,
            ]);
    people.forEach((_, p) => {
      const g = geos[0][p].clone(),
        t = cells[p];
      g.setAttribute(
        "tile",
        new T.InstancedBufferAttribute(
          new Float32Array(t.flatMap((x) => x.slice(0, 4))),
          4,
        ),
      );
      g.setAttribute(
        "cell",
        new T.InstancedBufferAttribute(new Float32Array(t.map((x) => x[4])), 1),
      );
      g.instanceCount = t.length;
      const m = new T.Mesh(g, mat);
      m.frustumCulled = false;
      sc_.add(m);
    });
    const old = R.getRenderTarget(),
      cc = R.getClearColor(new T.Color()).clone(),
      ca = R.getClearAlpha(),
      sh = R.shadowMap.autoUpdate;
    R.setClearColor(0, 0);
    R.shadowMap.autoUpdate = false;
    R.setRenderTarget(atlas);
    R.clear();
    R.render(sc_, new T.Camera());
    R.setRenderTarget(old);
    R.setClearColor(cc, ca);
    R.shadowMap.autoUpdate = sh;
    sc_.children.forEach((m) => m.geometry.dispose());
    mat.dispose();
  }

  // ---- cast the crowd
  const pv = [],
    it = [],
    c0 = [],
    c1 = [],
    blocks = [],
    phones = [];
  let block = null,
    key = "";
  const human = (x, y, z, yaw, role, dress) => {
    const w = Math.floor(rnd() * 8),
      seed = rnd(),
      dark = w === 1 || w === 5,
      asian = w === 2 || w === 6;
    const skin = hex(
      pick(
        dark ? DARKSKIN : asian ? MIDSKIN : rnd() < 0.25 ? MIDSKIN : LIGHTSKIN,
      ),
    );
    let shirt = hex(dress ? pick(dress) : pick(SHIRTS));
    const pants = hex(pick(PANTS)),
      hair = hex(pick(dark || asian ? HAIR.slice(0, 2) : HAIR));
    const j = 0.84 + rnd() * 0.3,
      warm = shirt[0] > shirt[2] * 3;
    shirt = shirt.map((c) => Math.min(1, c * j));
    const plain = rnd() < 0.62,
      print = plain
        ? shirt.map((c) => c * (warm ? 0.72 : 0.86) + 0.01)
        : warm
          ? rnd() < 0.6
            ? [0.82, 0.8, 0.76]
            : [0.03, 0.028, 0.03]
          : shirt[0] < 0.05
            ? rnd() < 0.7
              ? [0.9, 0.22, 0.03]
              : [0.6, 0.6, 0.6]
            : rnd() < 0.5
              ? [0.75, 0.16, 0.02]
              : shirt.map((c) => c * 0.8);
    if (role === 2) shirt = hex(0xff7a1a);
    const kid = rnd() < 0.06 && !dress;
    pv.push(x, y, z, yaw);
    it.push(seed, w, (kid ? 0.74 : 0.95) + rnd() * 0.11, role);
    const b = (c) => Math.round(Math.sqrt(Math.min(1, c)) * 255);
    c0.push(...shirt.map(b), b(skin[0]), ...pants.map(b), b(skin[1]));
    c1.push(...hair.map(b), b(skin[2]), ...print.map(b), 0);
    if (role === 4 || rnd() < 0.02) phones.push(x, y, z, seed);
  };
  const role = () => {
    const r = rnd();
    return r < 0.016
      ? 1
      : r < 0.036
        ? 2
        : r < 0.06
          ? 3
          : r < 0.13
            ? 4
            : r < 0.15
              ? 5
              : 0;
  };
  const open = (k) => {
      if (k !== key) {
        key = k;
        block = { a: pv.length / 4, n: 0, c: new T.Vector3(), r: 0 };
        blocks.push(block);
      }
    },
    close = () => {};
  const fill = small ? 0.62 : 0.93;
  for (const [n, Z, up] of [
    [LOW - 1, lowZ, 0],
    [UP, upZ, 1],
  ])
    for (let band = 0; band < n; band += 4)
      PIECES.forEach((P, pi) => {
        const list = [];
        for (let k = band; k < Math.min(n, band + 4); k++)
          for (const [p, c] of rowSeats(P, k, !!up)) list.push([c, p, Z(k)]);
        list.sort((a, b) => a[0] - b[0]);
        for (const [c, p, z] of list) {
          if (rnd() > (up ? fill - 0.06 : fill)) continue;
          open(`${up}/${band}/${pi}/${c}`);
          const j = (rnd() - 0.5) * 0.12;
          human(
            p.x - p.ny * j - p.nx * 0.26,
            p.y + p.nx * j - p.ny * 0.26,
            z,
            Math.atan2(-p.ny, -p.nx) - Math.PI / 2,
            role(),
          );
        }
      });
  const STAFF = [
      [0x17161a, 5],
      [0x2a2a30, 4],
      [0x20304f, 2],
      [0xe9e4da, 2],
    ],
    chairs = [];
  for (const m of [-1, 1]) {
    open("table" + m);
    for (let i = 0; i < 6; i++) {
      const x = m * 5.35 - 2.05 + i * 0.82;
      chairs.push([x, 9.44, 0]);
      human(x, 9.14, 0, Math.PI, 6, STAFF);
    }
    open("far" + m);
    for (let i = 0; i < 9; i++) {
      const x = m * (8.6 + i * 0.62);
      chairs.push([x, 9.44, 0]);
      if (rnd() < 0.94) human(x, 9.02, 0, Math.PI, i < 2 ? 0 : 0);
    }
    open("near" + m);
    for (let i = 0; i < 20; i++) {
      const x = m * (1.4 + i * 0.62);
      chairs.push([x, -9.44, Math.PI]);
      if (rnd() < 0.94) human(x, -9.02, 0, 0, 0);
    }
  }
  open("ushers");
  for (const P of PIECES)
    for (const k of [2, 9, 16])
      for (const c of cutsFor(P, lowO(k))) {
        if ((!P.straight && (c === P.a || c === P.b)) || rnd() < 0.55) continue;
        const p = at(P, c, lowO(k) + 0.3);
        human(p.x, p.y, lowZ(k), Math.atan2(-p.ny, -p.nx) - Math.PI / 2, 7, [
          [0x15151a, 1],
        ]);
      }
  const N = pv.length / 4,
    PV = new Float32Array(pv),
    IT = new Float32Array(it),
    C0 = new Uint8Array(c0),
    C1 = new Uint8Array(c1),
    HIDE = new Uint8Array(N);
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    b.n = (blocks[i + 1]?.a ?? N) - b.a;
    const v = new T.Vector3();
    for (let j = b.a; j < b.a + b.n; j++) b.c.add(v.fromArray(PV, j * 4));
    b.c.divideScalar(b.n);
    b.c.z += 1;
    for (let j = b.a; j < b.a + b.n; j++)
      b.r = Math.max(b.r, b.c.distanceTo(v.fromArray(PV, j * 4)) + 1.2);
  }

  const ev = { value: new T.Vector4(0, 0, -99, 0) },
    FU = {
      ...U,
      uEv: ev,
      uCalm: { value: quality.reduced ? 0.35 : 1 },
      uSmall: { value: small ? 1 : 0 },
    };
  const UNPACK = "vec3 sq(vec3 c){ return c*c; }\n";
  const VARY =
      "varying vec3 vShirt,vPants,vHair,vSkin,vPrint; varying float vSeed;",
    SETV =
      "vShirt=sq(c0.rgb); vSkin=sq(vec3(c0.a,c0b.a,c1.a)); vPants=sq(c0b.rgb); vHair=sq(c1.rgb); vPrint=sq(c1b.rgb); vSeed=it.x;";

  // ---- far crowd: one draw call of upright cards
  const cards = (() => {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0],
        3,
      ),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("pv", new T.InstancedBufferAttribute(PV, 4));
    g.setAttribute("it", new T.InstancedBufferAttribute(IT, 4));
    const A = new T.InstancedInterleavedBuffer(C0, 8),
      B = new T.InstancedInterleavedBuffer(C1, 8);
    g.setAttribute("c0", new T.InterleavedBufferAttribute(A, 4, 0, true));
    g.setAttribute("c0b", new T.InterleavedBufferAttribute(A, 4, 4, true));
    g.setAttribute("c1", new T.InterleavedBufferAttribute(B, 4, 0, true));
    g.setAttribute("c1b", new T.InterleavedBufferAttribute(B, 4, 4, true));
    g.setAttribute(
      "hide",
      new T.InstancedBufferAttribute(HIDE, 1).setUsage(T.DynamicDrawUsage),
    );
    g.instanceCount = N;
    const m = new T.ShaderMaterial({
      uniforms: {
        ...FU,
        tA: { value: atlas.textures[0] },
        tB: { value: atlas.textures[1] },
        uMain: { value: 1 },
      },
      side: T.DoubleSide,
      vertexShader:
        LIGHT +
        LOGIC +
        UNPACK +
        VARY +
        `attribute vec4 pv,it,c0,c0b,c1,c1b; attribute float hide; uniform float uMain; varying vec2 q; flat varying vec2 t0,t1; flat varying vec3 bx,by; varying vec3 w; varying float mixv,h; flat varying float mir;
      const float FIRST[${NC}]=float[](${first.map((x) => x.toFixed(1))}); const float FRAMES[${NC}]=float[](${FRAMES.map((x) => x.toFixed(1))});
      vec2 cellOf(int c, float ph, float vw){ float f=FRAMES[c]>1.5?step(.5,fract(ph)):0.; float id=(it.y*${FR}.+FIRST[c]+f)*3.+vw; return vec2(mod(id,${COLS}.),floor(id/${COLS}.)); }
      void main(){ ${SETV} vec3 p=pv.xyz; float k=blendOf(p,it.x); int a=clipOf(uEv.x,it), b=clipOf(uEv.y,it); float pa=phaseOf(a,it.x), pb=phaseOf(b,it.x); vec2 mo=mix(motion(a,pa,it.x,p),motion(b,pb,it.x,p),k); mixv=k;
        vec2 toC=cameraPosition.xy-p.xy; float dc=length(toC); toC/=max(dc,1e-3); float yaw=pv.w+turnTo(pv,it.x), rel=atan(toC.y,toC.x)-1.5707963-yaw; rel=mod(rel+3.14159265,6.2831853)-3.14159265; float ar=abs(rel); mir=rel>0.?-1.:1.; if(it.w>.5&&it.w<1.5&&ar<1.05){ ar=0.; mir=1.; } float vw=ar<${(YAW * 0.5).toFixed(3)}?0.:ar<${(YAW * 1.5).toFixed(3)}?1.:2.;
        t0=cellOf(a,pa,vw); t1=cellOf(b,pb,vw); vec3 rt=vec3(-toC.y,toC.x,0.); bx=rt; by=vec3(toC,0.); q=vec2(position.x*mir+.5,position.y);
        h=position.y*${FHEI}+(${FBOT}); w=p+rt*(position.x*${FWID}*it.z+mo.x*position.y*2.)+vec3(0.,0.,(h+mo.y)*it.z)+by*.10; h*=it.z;
        if((hide>.5&&uMain>.5)||inWay(p)) w=vec3(0.,0.,-50.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader:
        LIGHT +
        DYE +
        VARY +
        `uniform sampler2D tA,tB; varying vec2 q; flat varying vec2 t0,t1; flat varying vec3 bx,by; varying vec3 w; varying float mixv,h; flat varying float mir;
      void main(){ vec2 g=vec2(${COLS}.,${ROWS}.), qq=clamp(q,.012,.988), dx=dFdx(q)/g, dy=dFdy(q)/g; vec2 px=q*vec2(${TW}.,${TH}.); float lod=min(3.,max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))-.35));
        vec4 A=vec4(0.),B=vec4(0.); if(mixv<.999){ vec2 c=(t0+qq)/g; A+=textureLod(tA,c,lod)*(1.-mixv); B+=textureLod(tB,c,lod)*(1.-mixv); } if(mixv>.001){ vec2 c=(t1+qq)/g; A+=textureLod(tA,c,lod)*mixv; B+=textureLod(tB,c,lod)*mixv; }
        if(A.a<.42) discard; A.rgb/=A.a; B.rgb/=A.a; vec2 m=B.rg*2.-1.; m.x*=mir; vec3 n=normalize(bx*m.x+vec3(0.,0.,1.)*m.y+by*sqrt(max(.02,1.-dot(m,m))));
        vec3 al=dye(vec3(B.b*B.b*1.6),A.rgb,vSkin,vShirt,vHair,vPants,vPrint); gl_FragColor=vec4(haze(al*personLight(w,n,h,vSeed),w),1.);` +
        TAIL +
        "}",
    });
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.onBeforeRender = (r, s, c) => {
      m.uniforms.uMain.value = c === cam ? 1 : 0;
      m.uniformsNeedUpdate = true;
    };
    group.add(o);
    return o;
  })();

  // ---- near crowd: 8 people x 2 detail levels, instance lists refilled only when the camera has moved
  const meshMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...FU, ...tex },
    vertexShader:
      LIGHT +
      LOGIC +
      UNPACK +
      VARY +
      SKIN +
      `attribute vec4 pv,it,c0,c0b,c1,c1b; varying vec2 u; varying vec3 w,n; varying float h; flat varying float vProp; flat varying float vWho;
      void main(){ ${SETV} u=uv; vProp=prop; vWho=floor(it.x*8.); vec3 p=pv.xyz; float k=blendOf(p,it.x); int a=clipOf(uEv.x,it), b=clipOf(uEv.y,it); float pa=phaseOf(a,it.x), pb=phaseOf(b,it.x); vec2 mo=mix(motion(a,pa,it.x,p),motion(b,pb,it.x,p),k);
        mat4 m; if(a==b||k>.999) m=skinOf(it.y,b,pb); else if(k<.001) m=skinOf(it.y,a,pa); else { m=skinOf(it.y,a,pa)*(1.-k)+skinOf(it.y,b,pb)*k; }
        vec3 l=(m*vec4(position,1.)).xyz; if(prop>.5&&abs(prop-PROP[k>.5?b:a])>.1) l=vec3(0.,0.,-60.); n=mat3(m)*normal; l*=it.z; h=l.z; l.x+=mo.x*h; l.z+=mo.y;
        float t=turnTo(pv,it.x), y=pv.w+t*(.35+.65*smoothstep(.3,1.4,h)); if(!stands(k>.5?b:a)) y=pv.w+t*smoothstep(.75,1.35,h); float c=cos(y),s=sin(y); mat2 r=mat2(c,s,-s,c); w=p+vec3(r*l.xy,l.z); n.xy=r*n.xy; if(inWay(p)) w=vec3(0.,0.,-60.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader:
      LIGHT +
      DYE +
      VARY +
      `uniform sampler2D ta,tb,signs; varying vec2 u; varying vec3 w,n; varying float h; flat varying float vProp; flat varying float vWho;
      void main(){ vec3 N=normalize(n); if(!gl_FrontFacing) N=-N; vec3 a=texture2D(ta,u).rgb, m=texture2D(tb,u).rgb; a*=a*1.6; vec3 al=dye(a,m,vSkin,vShirt,vHair,vPants,vPrint), em=vec3(0.);
        if(vProp>.5){ if(vProp<1.5) al=vec3(.9,.22,.03); else if(vProp<2.5) { al=vec3(.03); } else if(vProp<3.5) al=vec3(.82)*texture2D(signs,vec2((mod(vWho,4.)+u.x)/4.,(floor(vWho/4.)+u.y)/2.)).rgb; else if(vProp<4.5) al=vec3(.8,.78,.74); else al=mix(vec3(.9,.22,.03),vec3(.03),step(.5,fract(u.x*5.))); }
        vec3 lt=personLight(w,N,h,vSeed); float skin=m.r*(1.-m.g)*(1.-m.b); vec3 V=normalize(cameraPosition-w), H=normalize(normalize(vec3(-w.xy*.2,16.))+V); lt+=skin*pow(max(dot(N,H),0.),18.)*vec3(.5,.46,.42)*.35*uHouse; gl_FragColor=vec4(haze(al*lt+em,w),1.);` +
      TAIL +
      "}",
  });
  const CAP = small ? [6, 24] : [28, 150],
    near = geos.map((gs, l) =>
      gs.map((g) => {
        const M = CAP[l],
          A = {};
        for (const [k, src, n] of [
          ["pv", PV, 4],
          ["it", IT, 4],
        ]) {
          A[k] = new T.InstancedBufferAttribute(new Float32Array(M * n), n);
          g.setAttribute(k, A[k]);
        }
        for (const [k, names] of [
          ["c0", ["c0", "c0b"]],
          ["c1", ["c1", "c1b"]],
        ]) {
          A[k] = new T.InstancedInterleavedBuffer(new Uint8Array(M * 8), 8);
          names.forEach((q, i) =>
            g.setAttribute(
              q,
              new T.InterleavedBufferAttribute(A[k], 4, i * 4, true),
            ),
          );
        }
        for (const k in A) A[k].setUsage?.(T.DynamicDrawUsage);
        g.instanceCount = 0;
        const o = new T.Mesh(g, meshMat);
        o.frustumCulled = false;
        o.matrixAutoUpdate = false;
        o.layers.set(1);
        o.visible = false;
        group.add(o);
        return { o, g, A, n: 0 };
      }),
    );
  const lp = new T.Vector3(1e9, 0, 0),
    ld = new T.Vector3(),
    d = new T.Vector3(),
    fr = new T.Frustum(),
    pm = new T.Matrix4(),
    sph = new T.Sphere();
  const BUDGETS = small
    ? [
        [8, 40],
        [4, 24],
        [0, 10],
      ]
    : [
        [30, 170],
        [14, 80],
        [0, 30],
      ];
  let budget = BUDGETS[0];
  const reach = small ? [5, 12] : [7, 18];
  function refresh(force) {
    cam.getWorldDirection(d);
    if (
      !force &&
      lp.distanceToSquared(cam.position) < 0.2 &&
      ld.dot(d) > 0.9985
    )
      return;
    lp.copy(cam.position);
    ld.copy(d);
    cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(
      pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    );
    const list = [];
    for (const b of blocks) {
      sph.set(b.c, b.r + 1);
      if (!fr.intersectsSphere(sph)) continue;
      const e = b.c.distanceTo(cam.position) - b.r;
      if (e < reach[1]) list.push([e, b]);
    }
    list.sort((a, b) => a[0] - b[0]);
    const near_ = [];
    let seen = 0;
    for (const [e, b] of list) {
      if (near_.length > budget[1] * 1.25 && e > seen) break;
      for (let i = b.a; i < b.a + b.n; i++) {
        const x = PV[i * 4],
          y = PV[i * 4 + 1],
          z = PV[i * 4 + 2];
        sph.center.set(x, y, z + 1);
        sph.radius = 1.6;
        if (!fr.intersectsSphere(sph)) continue;
        const q = Math.hypot(x - lp.x, y - lp.y, z + 1 - lp.z);
        if (q < reach[1]) near_.push([q, i]);
      }
      if (near_.length > budget[1]) seen = Math.max(seen, e + b.r);
    }
    near_.sort((a, b) => a[0] - b[0]);
    HIDE.fill(0);
    near.flat().forEach((q) => (q.n = 0));
    let hi = 0,
      tot = 0;
    for (const [q, i] of near_) {
      if (tot >= budget[1]) break;
      const w = IT[i * 4 + 1];
      let l = q < reach[0] && hi < budget[0] ? 0 : 1;
      let s = near[l][w];
      if (s.n >= CAP[l]) {
        l = 1;
        s = near[1][w];
        if (s.n >= CAP[1]) continue;
      }
      if (!l) hi++;
      const k = s.n++;
      tot++;
      for (let j = 0; j < 4; j++) {
        s.A.pv.array[k * 4 + j] = PV[i * 4 + j];
        s.A.it.array[k * 4 + j] = IT[i * 4 + j];
      }
      for (let j = 0; j < 8; j++) {
        s.A.c0.array[k * 8 + j] = C0[i * 8 + j];
        s.A.c1.array[k * 8 + j] = C1[i * 8 + j];
      }
      HIDE[i] = 1;
    }
    for (const s of near.flat()) {
      s.g.instanceCount = s.n;
      s.o.visible = s.n > 0;
      if (s.n) for (const k in s.A) s.A[k].needsUpdate = true;
    }
    cards.geometry.attributes.hide.needsUpdate = true;
  }

  // ---- phone lights and camera flashes
  {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute(
      "ip",
      new T.InstancedBufferAttribute(new Float32Array(phones), 4),
    );
    g.instanceCount = phones.length / 4;
    const m = new T.ShaderMaterial({
      uniforms: { ...FU, uFlash: { value: quality.reduced ? 0 : 1 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        LIGHT +
        LOGIC +
        `attribute vec4 ip; uniform float uFlash; varying vec2 u; varying float k,f; void main(){ u=position.xy; vec4 it=vec4(ip.w,0.,1.,4.); float b=blendOf(ip.xyz,ip.w), kind=b>.5?uEv.y:uEv.x, big=kind==2.?exp(-max(0.,uTime-uEv.z)*.45):0.; float slot=floor(uTime*2.6+ip.w*31.), fr=fract(uTime*2.6+ip.w*31.); float go=step(1.-(.006+.20*big+.012*uExcite),hs(ip.w*7.,mod(slot,977.))); f=go*exp(-fr*9.)*uFlash; float on=step(.62,hs(ip.w,3.)); k=f*6.+on*(kind==2.||kind==1.?.34:.16);
        vec3 p=ip.xyz+vec3(0.,0.,1.66); vec3 c=normalize(vec3(0.,0.,1.5)-p); p+=c*.35; vec4 e=viewMatrix*vec4(p,1.); float s=max(.05,-e.z*.0016)*(1.+f*7.); if(k<.01) s=0.; e.xy+=position.xy*s; gl_Position=projectionMatrix*e; }`,
      fragmentShader:
        `varying vec2 u; varying float k,f; void main(){ float r=length(u); float a=exp(-r*r*(5.+f*14.))+f*.12*pow(max(0.,1.-r),2.); a*=smoothstep(1.,.7,r); gl_FragColor=vec4(vec3(.86,.93,1.)*a*k,1.);` +
        TAIL +
        "}",
    });
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.layers.set(1);
    o.renderOrder = 2;
    group.add(o);
  }
  // courtside chairs
  {
    const b = new T.BoxGeometry(0.46, 0.44, 0.05)
        .translate(0, 0, 0.44)
        .toNonIndexed(),
      k = new T.BoxGeometry(0.46, 0.05, 0.46)
        .translate(0, 0.22, 0.74)
        .toNonIndexed(),
      g = new T.BufferGeometry();
    for (const [n, s] of [
      ["position", 3],
      ["normal", 3],
    ])
      g.setAttribute(
        n,
        new T.Float32BufferAttribute(
          [...b.attributes[n].array, ...k.attributes[n].array],
          s,
        ),
      );
    const cm = new T.ShaderMaterial({
      uniforms: { ...FU },
      vertexShader:
        LIGHT +
        LOGIC +
        "varying vec3 w,n; void main(){ vec4 q=instanceMatrix*vec4(position,1.); w=q.xyz; n=mat3(instanceMatrix)*normal; if(inWay(vec3(instanceMatrix[3].xy,0.))) q.z-=60.; gl_Position=projectionMatrix*viewMatrix*q; }",
      fragmentShader:
        LIGHT +
        "varying vec3 w,n; void main(){ vec3 N=normalize(n); gl_FragColor=vec4(haze(vec3(.045,.040,.042)*arenaLight(w,N,.35+.6*smoothstep(.3,1.,w.z)),w),1.);" +
        TAIL +
        "}",
    });
    const o = new T.InstancedMesh(g, cm, chairs.length),
      M = new T.Matrix4();
    chairs.forEach(([x, y, r], i) =>
      o.setMatrixAt(i, M.makeRotationZ(r).setPosition(x, y, 0)),
    );
    o.frustumCulled = false;
    group.add(o);
  }
  ctx.tiers.push((t) => {
    budget = BUDGETS[t];
    lp.x = 1e9;
  });
  return { count: N, ev, refresh, budget };
}
