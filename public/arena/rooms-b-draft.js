// Draft theatre: light-mapped hall, three LED panels with hidden prospects, moving lights with beams, confetti and the reveal.
import {
  T,
  V,
  OR,
  BL,
  WH,
  DIM,
  canvas,
  text,
  ctex,
  OUT,
  loadRoom,
  place,
  litFactory,
  probe,
  quads,
  pointer,
} from "./rooms-b-kit.js";

const PANEL_V = `attribute vec4 info; varying vec2 u; varying float I; void main(){ u=uv; I=info.y;
#ifdef FLAT
gl_Position=vec4((uv.x+info.y)/3.*2.-1.,uv.y*2.-1.,0.,1.);
#else
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#endif
}`;
const PANEL_F = `
precision highp float; varying vec2 u; varying float I; uniform float t,flip[3],draw[3],hot[3],arc[36]; uniform sampler2D men,front,back; uniform vec3 hue[3];
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float arcAt(int k,float x){ float q=clamp(x,0.,1.)*11.; float a=arc[k*12],b=a; for(int i=0;i<11;i++){ if(q>=float(i)){ a=arc[k*12+i]; b=arc[k*12+i+1]; } } float f=q-min(floor(q),10.); f=f*f*(3.-2.*f); return mix(a,b,f); }
vec3 mystery(vec2 q,int k,vec3 c,float on){ vec2 p=(q-.5)*vec2(1.,1.62); float r=length(p-vec2(0.,.12));
  vec3 o=vec3(.005,.005,.010)+c*(.17*exp(-r*r*9.)+.012); float a=atan(p.x,p.y+.95); o+=c*.10*pow(ns(vec2(a*16.,t*.25+float(k)*7.)),2.)*smoothstep(.95,.1,r);
  vec2 g=q*vec2(9.,14.6); g.x+=.5*step(1.,mod(g.y,2.)); vec2 f=abs(fract(g)-.5); o+=c*.035*exp(-r*r*3.)*smoothstep(.42,.49,max(f.x*.87+f.y*.5,f.y));
  vec2 m=(q-vec2(.5,.13))/vec2(1.04,.845)+vec2(.5,0.); if(m.x>.02&&m.x<.98&&m.y>0.&&m.y<1.){ vec3 s=texture2D(men,vec2((float(k)+m.x)/3.,m.y)).rgb; float sh=smoothstep(.1,.6,s.g); float veil=smoothstep(.0,.2,m.y); float face=1.-.75*exp(-dot((m-vec2(.5,.775))*vec2(1.4,2.),(m-vec2(.5,.775))*vec2(1.4,2.))*260.); o=mix(o,o*.05,sh*veil); float sw=exp(-pow((m.y-fract(t*.16+float(k)*.31)*1.3+.15)*16.,2.)); o+=pow(s.r,1.15)*sh*veil*face*(c*3.4+vec3(.5))*(1.+on*.7); o+=sh*c*sw*.28*veil; }
  vec4 l=texture2D(front,vec2((float(k)+q.x)/3.,q.y)); float pul=.72+.28*sin(t*1.7+float(k)*2.1); float isQ=step(.42,q.y); o=mix(o,l.rgb*mix(1.,pul*1.25,isQ),l.a*mix(1.,.86,isQ));
  float bx=max(abs(q.x-.5)*2.,0.),by=abs(q.y-.5)*2.; float ed=max(smoothstep(.972,.978,bx),smoothstep(.983,.987,by)); o+=c*ed*(.5+on*1.6); return o; }
vec3 reveal(vec2 q,int k,vec3 c,float d){ vec3 o=mix(vec3(.018,.014,.02),c*.17,smoothstep(1.,-.1,q.y)*.8); vec4 l=texture2D(back,vec2((float(k)+q.x)/3.,q.y)); vec2 w=(q-vec2(.1,.235))/vec2(.82,.40);
  if(w.x>-.03&&w.x<1.03&&w.y>-.02&&w.y<1.05){ float y=arcAt(k,w.x),seen=step(w.x,d); o+=.07*step(.94,fract(w.y*4.+.03))+.03*step(.95,fract(w.x*11.+.025)); o+=c*seen*step(w.y,y)*step(0.,w.y)*(.10+.5*w.y*w.y)*(.7+.3*step(.5,fract(w.y*46.))); float e=.004,sl=(arcAt(k,w.x+e)-arcAt(k,w.x-e))/(2.*e)*.79; float ds=abs(w.y-y)*.65/sqrt(1.+sl*sl); o+=seen*((c*1.2+vec3(.7))*(1.-smoothstep(.008,.013,ds))*1.5+c*.6*exp(-ds*32.)); vec2 hd=vec2((w.x-d)*.82,(w.y-arcAt(k,d))*.65); float r=length(hd); o+=((1.-smoothstep(.02,.025,r))*vec3(2.)+c*1.3*exp(-r*17.))*step(.001,d); }
  o=mix(o,l.rgb,l.a); float bx=abs(q.x-.5)*2.,by=abs(q.y-.5)*2.; o+=c*max(smoothstep(.972,.978,bx),smoothstep(.983,.987,by))*1.2; return o; }
void main(){ int k=int(I+.5); vec3 c=hue[k]; vec2 G=vec2(8.,13.),id=floor(u*G),f=fract(u*G); float dl=length((id+.5)/G-vec2(.5,.55))*.9+h2(id+I*9.)*.25; float a=clamp((flip[k]*2.1-dl)/.75,0.,1.); a=a*a*(3.-2.*a)*3.14159; float cs=abs(cos(a)); vec2 g=f; g.x=(f.x-.5)/max(cs,.02)+.5; vec3 o;
  if(g.x<0.||g.x>1.) o=c*.02; else { vec2 q=(id+g)/G; o=a<1.5708?mystery(q,k,c,hot[k]):reveal(q,k,c,draw[k]); o*=.55+.45*cs; o+=c*sin(a)*sin(a)*.9; }
  vec2 px=u*vec2(290.,470.); float fw=fwidth(px.x); vec2 s=abs(fract(px)-.5); o*=mix(1.,1.12-.9*smoothstep(.3,.5,max(s.x,s.y)),clamp(1.-fw*1.4,0.,.7));
  gl_FragColor=vec4(max(o,0.)*GAIN,1.);${OUT}}`;

export async function createDraft(ctx) {
  const { U, quality, R, scene } = ctx,
    small = quality.small,
    group = new T.Group();
  group.name = "draft theatre";
  group.visible = false;
  const tx = (u) =>
      ctx.load.tex(`rooms-b-${u}.webp`, false).then((t) => {
        t.wrapS = t.wrapT = T.RepeatWrapping;
        return t;
      }),
    lt = (u) => ctx.load.tex(`rooms-b-d-${u}.webp`);
  const [room, cloth, carpet, walnut, hard, felt, men, sa, sb, pa, pb, ta, tb] =
    await Promise.all([
      loadRoom("rooms-b-draft.json"),
      ...["cloth", "carpet", "walnut", "hard", "felt"].map(tx),
      ctx.load.tex("rooms-b-prospects.webp"),
      ...["shell-a", "shell-b", "props-a", "props-b", "seat-a", "seat-b"].map(
        lt,
      ),
    ]);
  const HUE = [
      new T.Color(1, 0.36, 0.06),
      new T.Color(1, 0.78, 0.52),
      new T.Color(0.12, 0.42, 1),
    ],
    P = room.screens,
    RT = new T.WebGLRenderTarget(small ? 384 : 768, small ? 208 : 416, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      depthBuffer: false,
    });
  const inv = (s) =>
    new T.Matrix4()
      .set(1 / s.w, 0, 0, 0.5, 0, 1 / s.h, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1)
      .multiply(new T.Matrix4().fromArray(s.m).invert());
  const gain = P.map(() => new T.Color(0.5, 0.5, 0.5)),
    spots = [0, 1, 2, 3].map(() => ({
      p: V(30, 38, 6),
      d: V(0, 0, -1),
      c: new T.Color(0, 0, 0),
      k: new T.Vector2(0.985, 0.9965),
    }));
  const make = litFactory({
    light: {
      shell: { a: sa, b: sb, k: room.lm.shell },
      props: { a: pa, b: pb, k: room.lm.props },
      seat: {
        a: ta,
        b: tb,
        k: { a: room.lm.seat.a * 2.4, b: room.lm.seat.b.map((v) => v * 2) },
      },
    },
    base: new T.Color(2.3, 2.3, 2.3),
    gain,
    box: [V(21.2, 27.2, 0), V(38.8, 44.3, 7.3)],
    probeAt: V(30, 36.5, 3),
    spots,
    mirrors: P.map((s, i) => ({
      tex: RT.texture,
      inv: inv(s),
      g: V(1, 1, 1),
      r: new T.Vector4(i / 3, 0, 1 / 3, 1),
    })),
  });
  const MAT = {
    felt: {
      color: 0x232128,
      roughness: 0.95,
      det: felt,
      scale: 1.6,
      spec: 0.25,
    },
    paint: {
      color: 0x24222a,
      roughness: 0.75,
      det: felt,
      scale: 1.2,
      bump: 0.5,
      spec: 0.4,
    },
    carpet: {
      color: 0x3c2d28,
      roughness: 1,
      det: carpet,
      scale: 1.3,
      bump: 1.4,
      spec: 0.1,
    },
    fin: {
      color: 0x6b4227,
      roughness: 0.55,
      det: walnut,
      scale: 0.9,
      bump: 0.5,
    },
    velvet: {
      color: 0x4a1a12,
      roughness: 0.8,
      det: felt,
      scale: 2.5,
      spec: 0.5,
    },
    stage: {
      color: 0x0b0b0d,
      roughness: 0.13,
      det: hard,
      scale: 0.45,
      bump: 0.1,
      mirror: 1,
      spec: 1.25,
    },
    seatcloth: {
      color: 0x8c3310,
      roughness: 0.85,
      det: cloth,
      scale: 3,
      bump: 1.1,
      spec: 0.5,
    },
    plastic: {
      color: 0x17171a,
      roughness: 0.5,
      det: hard,
      scale: 2,
      bump: 0.4,
    },
    black: {
      color: 0x141417,
      roughness: 0.4,
      det: hard,
      scale: 2,
      bump: 0.3,
      mirror: 0.5,
    },
    gear: {
      color: 0x3d3d42,
      roughness: 0.42,
      metalness: 0.3,
      det: hard,
      scale: 2.4,
      bump: 0.4,
      mirror: 0.5,
    },
    linen: {
      color: 0xbdb3a2,
      roughness: 0.92,
      det: cloth,
      scale: 4,
      bump: 0.5,
      spec: 0.3,
    },
    cloth: {
      color: 0x26252b,
      roughness: 0.92,
      det: cloth,
      scale: 3.2,
      bump: 1.2,
    },
    orange: { color: 0xd4520c, roughness: 0.8, det: cloth, scale: 3.2 },
    white: { color: 0xd8d2c6, roughness: 0.35, mirror: 0.4 },
    alu: { color: 0xa9a9ae, roughness: 0.3, metalness: 0.9, mirror: 0.7 },
    brass: { color: 0xc58a3c, roughness: 0.28, metalness: 1 },
    walnut: {
      color: 0x87532f,
      roughness: 0.42,
      det: walnut,
      scale: 1.2,
      bump: 0.5,
      mirror: 0.6,
    },
    glassy: { color: 0x08080a, roughness: 0.1, mirror: 0.8 },
  };
  const GLOW = {
      glow_orange: [2.6, 0.66, 0.07],
      glow_warm: [2.4, 1.6, 0.85],
      glow_shade: [1.9, 1.02, 0.42],
    },
    seats = small ? room.seats.slice(44) : room.seats,
    off = small ? 44 : 0;
  for (const e of room.meshes) {
    if (e.group === "glow") {
      group.add(
        place(
          e,
          new T.MeshBasicMaterial({ color: new T.Color(...GLOW[e.mat]) }),
        ),
      );
      continue;
    }
    if (e.group !== "seat") {
      group.add(place(e, make(e.group, MAT[e.mat])));
      continue;
    }
    const im = new T.InstancedMesh(
        e.geo,
        make("seat", { ...MAT[e.mat], inst: true }),
        seats.length,
      ),
      o = new T.Object3D(),
      lo = new Float32Array(seats.length * 4),
      [gx, gy] = room.grid;
    seats.forEach(([x, y, r], i) => {
      o.position.set(x, y, 0);
      o.rotation.z = r;
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      const k = i + off;
      lo.set([(k % gx) / gx, Math.floor(k / gx) / gy, 1 / gx, 1 / gy], i * 4);
    });
    e.geo.setAttribute("lofs", new T.InstancedBufferAttribute(lo, 4));
    im.computeBoundingSphere();
    im.name = "seats";
    group.add(im);
  }

  // ---- the class: numbers and careers are made up, and say so
  const CLASS = [
    [
      ["6-5", "6-9", "38 IN"],
      [0.12, 0.2, 0.24, 0.31, 0.42, 0.58, 0.74, 0.86, 0.92, 0.9, 0.8, 0.62],
      "LATE BLOOMER",
    ],
    [
      ["6-10", "7-3", "31 IN"],
      [0.34, 0.55, 0.72, 0.82, 0.84, 0.8, 0.7, 0.55, 0.46, 0.38, 0.3, 0.2],
      "EARLY PEAK",
    ],
    [
      ["6-2", "6-6", "41 IN"],
      [0.2, 0.32, 0.45, 0.52, 0.57, 0.6, 0.62, 0.63, 0.62, 0.6, 0.57, 0.5],
      "STEADY",
    ],
  ];
  const ARCS = [
    ...CLASS.map((c) => [c[1], c[2]]),
    [
      [0.3, 0.5, 0.62, 0.3, 0.36, 0.52, 0.66, 0.74, 0.72, 0.6, 0.48, 0.3],
      "COMEBACK",
    ],
    [
      [0.42, 0.66, 0.84, 0.95, 0.97, 0.96, 0.93, 0.9, 0.84, 0.76, 0.64, 0.5],
      "STAR",
    ],
    [
      [0.3, 0.34, 0.3, 0.26, 0.2, 0.14, 0.1, 0.06, 0.04, 0.03, 0.02, 0.02],
      "SHORT STAY",
    ],
  ];
  const [fc, fx] = canvas(small ? 768 : 1536, small ? 416 : 832),
    [bc, bx] = canvas(fc.width, fc.height),
    ft = ctex(fc),
    bt = ctex(bc),
    arc = new Float32Array(36),
    k0 = fc.width / 1536;
  function card() {
    for (const x of [fx, bx]) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, fc.width, fc.height);
      x.scale(k0, k0);
    }
    for (let i = 0; i < 3; i++) {
      const o = i * 512,
        n = "ABC"[i],
        col = "#" + HUE[i].getHexString();
      text(fx, "?", o + 414, 60, 88, "rgba(0,0,0,.6)", "center");
      text(fx, "?", o + 408, 54, 88, col, "center");
      fx.fillStyle = "rgba(6,5,9,.86)";
      fx.fillRect(o + 22, 622, 468, 188);
      fx.fillStyle = col;
      fx.fillRect(o + 22, 622, 468, 6);
      text(fx, "PROSPECT " + n, o + 256, 646, 30, "#fff", "center");
      ["HEIGHT", "REACH", "JUMP"].forEach((s, j) => {
        const cx = o + 102 + j * 154;
        text(fx, s, cx, 704, 15, DIM, "center");
        text(fx, CLASS[i][0][j], cx, 732, 23, WH, "center");
      });
      text(fx, "SAMPLE", o + 256, 784, 13, DIM, "center");
      text(bx, "PROSPECT " + n, o + 256, 44, 32, "#fff", "center");
      text(bx, "CAREER ARC", o + 256, 96, 22, col, "center");
      text(
        bx,
        S.kind[i],
        o + 256,
        150,
        S.kind[i].length > 11 ? 30 : 34,
        WH,
        "center",
      );
      text(bx, "VALUE", o + 34, 250, 15, DIM);
      text(bx, "YEAR 1", o + 50, 654, 16, DIM);
      text(bx, "YEAR 12", o + 470, 654, 16, DIM, "right");
      bx.fillStyle = "rgba(255,255,255,.12)";
      bx.fillRect(o + 40, 706, 432, 3);
      text(bx, "SAMPLE, NOT", o + 256, 732, 18, DIM, "center");
      text(bx, "A REAL PLAYER", o + 256, 764, 18, DIM, "center");
    }
    ft.needsUpdate = bt.needsUpdate = true;
  }
  const S = { open: [0, 0, 0], kind: [], seen: 0 },
    deal = (first) => {
      const pool = first
        ? [0, 1, 2]
        : [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);
      for (let i = 0; i < 3; i++) {
        arc.set(ARCS[pool[i]][0], i * 12);
        S.kind[i] = ARCS[pool[i]][1];
      }
      card();
    };
  deal(true);
  const FU = {
    t: U.t,
    flip: { value: [0, 0, 0] },
    draw: { value: [0, 0, 0] },
    hot: { value: [0, 0, 0] },
    arc: { value: arc },
    men: { value: men },
    front: { value: ft },
    back: { value: bt },
    hue: { value: HUE },
  };
  const geo = quads(P.map((s, i) => ({ ...s, kind: 0, seed: i }))),
    pm = (flat) =>
      new T.ShaderMaterial({
        uniforms: FU,
        vertexShader: PANEL_V,
        fragmentShader: PANEL_F,
        defines: { GAIN: flat ? "1." : "1.3", ...(flat ? { FLAT: 1 } : {}) },
        ...(flat ? { depthTest: false, side: T.DoubleSide } : {}),
      });
  const panels = new T.Mesh(geo, pm(false));
  panels.name = "panels";
  group.add(panels);
  const flat = new T.Mesh(geo, pm(true)),
    fs = new T.Scene(),
    cam0 = new T.Camera();
  flat.frustumCulled = false;
  fs.add(flat);
  const mirror = () => {
    const r = R.getRenderTarget();
    R.setRenderTarget(RT);
    R.render(fs, cam0);
    R.setRenderTarget(r);
  };

  // ---- clock, ribbon, podium badge, viewfinder
  const flatQuad = (w, h, tex, k = 1.4) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, color: new T.Color(k, k, k) }),
    );
    group.add(m);
    return m;
  };
  const [cc, cx] = canvas(472, 120),
    ct = ctex(cc);
  {
    const c = room.clock,
      m = flatQuad(c.w, c.h, ct, 1.7);
    m.position.fromArray(c.p);
    m.rotation.x = Math.PI / 2;
  }
  const clock = (a, b, col) => {
    cx.fillStyle = "#0a0506";
    cx.fillRect(0, 0, 472, 120);
    text(cx, a, 18, 52, 16, DIM);
    text(cx, b, 456, 34, 52, col, "right");
    ct.needsUpdate = true;
  };
  const [rc, rx] = canvas(2048, 110),
    rt = ctex(rc);
  {
    rx.fillStyle = "#120703";
    rx.fillRect(0, 0, 2048, 110);
    let x = 30;
    for (const [s, c] of [
      ["DRAFT NIGHT", OR],
      ["PREVIEW", WH],
      ["SAMPLE PROSPECTS", OR],
      ["WHO WOULD YOU PICK?", WH],
    ]) {
      text(rx, s, x, 36, 40, c);
      x += s.length * 40 + 30;
      rx.fillStyle = "#d4520c";
      rx.beginPath();
      for (let i = 0; i < 6; i++)
        rx.lineTo(
          x + 14 + 17 * Math.sin(i * 1.047),
          56 + 17 * Math.cos(i * 1.047),
        );
      rx.fill();
      x += 64;
    }
    rt.repeat.x = 0.92;
    rt.wrapS = T.RepeatWrapping;
    const b = room.ribbon,
      m = flatQuad(b.x1 - b.x0, b.z1 - b.z0, rt, 1.15);
    m.position.set((b.x0 + b.x1) / 2, b.y - 0.008, (b.z0 + b.z1) / 2);
    m.rotation.x = Math.PI / 2;
  }
  {
    const [c, x] = canvas(256, 256),
      t = ctex(c);
    x.fillStyle = "#0c0a0d";
    x.fillRect(0, 0, 256, 256);
    x.lineWidth = 12;
    x.strokeStyle = OR;
    x.beginPath();
    for (let i = 0; i < 6; i++)
      x.lineTo(
        128 + 104 * Math.sin(i * 1.047),
        128 + 104 * Math.cos(i * 1.047),
      );
    x.closePath();
    x.stroke();
    text(x, "HOOPS", 130, 88, 30, OR, "center");
    text(x, "LAB", 130, 136, 30, WH, "center");
    const m = flatQuad(room.podium.w, room.podium.h, t, 1.1);
    m.matrixAutoUpdate = false;
    m.matrix.fromArray(room.podium.m);
    const v = flatQuad(room.view.w, room.view.h, RT.texture, 1);
    v.matrixAutoUpdate = false;
    v.matrix.fromArray(room.view.m);
  }

  // ---- moving lights: heads, lenses, beams
  const mv = room.movers.map(([x, y, z, up], i) => ({
      p: V(x, y, z),
      up,
      d: V(0, 0, up ? 1 : -1),
      to: V(0, 0, 0),
      c: new T.Color(),
      i,
    })),
    N = mv.length;
  const prof = [
      [0, -0.16],
      [0.08, -0.16],
      [0.115, -0.11],
      [0.12, 0.1],
      [0.1, 0.15],
      [0.09, 0.15],
      [0.088, 0.12],
      [0, 0.12],
    ].map((q) => new T.Vector2(...q)),
    head = new T.LatheGeometry(prof, 18);
  head.rotateX(Math.PI / 2);
  {
    const n = head.attributes.position.count;
    head.setAttribute(
      "luv",
      new T.BufferAttribute(new Float32Array(n * 2).fill(0.5), 2),
    );
    head.setAttribute("tuv", head.attributes.uv);
  }
  const heads = new T.InstancedMesh(
      head,
      make("props", { color: 0x1b1b1f, roughness: 0.35, spec: 1.3 }),
      N,
    ),
    lens = new T.InstancedMesh(
      new T.CircleGeometry(0.086, 18),
      new T.MeshBasicMaterial(),
      N,
    );
  heads.frustumCulled = lens.frustumCulled = false;
  group.add(heads, lens);
  const cone = new T.CylinderGeometry(1, 0.09, 1, small ? 20 : 36, 6, true);
  cone.translate(0, 0.5, 0);
  cone.rotateX(Math.PI / 2); // +Z is the way the light goes
  const beams = new T.InstancedMesh(
    cone,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { t: U.t },
      vertexShader: `varying vec3 n,v,w,c; varying float z; void main(){ z=position.z; c=instanceColor; mat4 M=modelMatrix*instanceMatrix; vec4 p=M*vec4(position,1.); w=p.xyz; vec3 ax=normalize(M[2].xyz),o=M[3].xyz; vec3 r=p.xyz-o-ax*dot(p.xyz-o,ax); n=normalize(r); v=cameraPosition-w; v-=ax*dot(v,ax); gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `uniform float t; varying vec3 n,v,w,c; varying float z; float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } float ns(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){ float e=abs(dot(normalize(n),normalize(v))); float a=pow(e,2.6); float fall=(1.-smoothstep(.45,1.,z))*(.22+.9*exp(-z*5.)); float s=.5+.75*ns(w*vec3(1.1,1.1,1.6)+vec3(t*.18,0.,-t*.1))+.35*ns(w*3.3-vec3(0.,t*.25,t*.12)); gl_FragColor=vec4(c*a*fall*s,1.);${OUT}}`,
    }),
    N,
  );
  beams.frustumCulled = false;
  beams.renderOrder = 7;
  beams.name = "beams";
  group.add(beams);
  const RUN = [1, 4, 8, 7],
    q0 = new T.Quaternion(),
    q1 = new T.Quaternion(),
    zf = V(0, 0, 1),
    M4 = new T.Matrix4(),
    s3 = V(1, 1, 1),
    tv = V(0, 0, 0),
    pv = V(0, 0, 0),
    tc = new T.Color();
  let focus = -1,
    focusT = 0;
  const mid = P.map((s) => V(s.m[12], s.m[13], s.m[14]));
  function lights(dt, t) {
    const k = quality.reduced ? 0.25 : 1;
    mv.forEach((m, i) => {
      const f = m.p.y < 40,
        side = Math.sign(m.p.x - 30),
        ph = i * 0.9;
      if (m.up)
        tv.set(
          m.p.x + 2.2 * Math.sin(t * 0.33 * k + ph),
          39.5 + 1.8 * Math.sin(t * 0.27 * k + ph * 2),
          7.4,
        );
      else if (focus >= 0 && f)
        tv.copy(mid[focus]).add(
          pv.set((m.p.x - 30) * 0.12, 0, 0.9 * Math.sin(i * 2.4)),
        );
      else if (f)
        tv.set(
          30 + (m.p.x - 30) * 1.25 + 1.1 * Math.sin(t * 0.31 * k + ph),
          40.4 + 1.1 * Math.sin(t * 0.23 * k + ph * 1.7),
          0.95,
        );
      else
        tv.set(
          30 + (m.p.x - 30) * 1.5 + 1.3 * Math.sin(t * 0.37 * k + ph),
          35.6 + 1.6 * Math.cos(t * 0.29 * k + ph),
          0.4,
        );
      tv.sub(m.p).normalize();
      m.d.lerp(tv, Math.min(1, dt * (focus >= 0 ? 5 : 2.4))).normalize();
      tc.copy(
        focus >= 0
          ? HUE[focus]
          : i % 3 === 1
            ? HUE[2]
            : i % 3 === 2
              ? HUE[1]
              : HUE[0],
      );
      m.c.lerp(tc, Math.min(1, dt * 3));
      const L = m.up ? 6.2 : f ? 7.6 : 8.4,
        w = m.up ? 0.5 : 0.62;
      q0.setFromUnitVectors(zf, m.d);
      M4.compose(m.p, q0, s3.set(1, 1, 1));
      heads.setMatrixAt(i, M4);
      M4.compose(pv.copy(m.p).addScaledVector(m.d, 0.135), q0, s3);
      lens.setMatrixAt(i, M4);
      lens.setColorAt(i, tc.copy(m.c).lerp(HUE[1], 0.5).multiplyScalar(2.6));
      M4.compose(pv, q0, s3.set(w, w, L));
      beams.setMatrixAt(i, M4);
      beams.setColorAt(
        i,
        tc
          .copy(m.c)
          .multiplyScalar(m.up ? 0.07 : f ? (focus >= 0 ? 0.11 : 0.085) : 0.06),
      );
      s3.set(1, 1, 1);
    });
    for (const x of [heads, lens, beams]) x.instanceMatrix.needsUpdate = true;
    lens.instanceColor.needsUpdate = beams.instanceColor.needsUpdate = true;
    spots.forEach((s, j) => {
      const m = mv[RUN[j]];
      s.p.copy(m.p);
      s.d.copy(m.d);
      s.c.copy(m.c).multiplyScalar(focus >= 0 && j < 2 ? 16 : 9);
    });
  }
  // ---- lamp halos and dust in the air
  {
    const [c, x] = canvas(64, 64),
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,.28)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const t = new T.CanvasTexture(c),
      pg = new T.BufferGeometry();
    pg.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        room.tables.flatMap(([a, b]) => [a, b, 1.08]),
        3,
      ),
    );
    group.add(
      new T.Points(
        pg,
        new T.PointsMaterial({
          map: t,
          color: new T.Color(0.42, 0.2, 0.07),
          size: 1.5,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      ),
    );
    const n = small ? 90 : 260,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++)
      a.set(
        [
          23 + Math.random() * 14,
          29.5 + Math.random() * 13,
          0.5 + Math.random() * 6,
        ],
        i * 3,
      );
    const dg = new T.BufferGeometry();
    dg.setAttribute("position", new T.BufferAttribute(a, 3));
    const dm = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { t: U.t, px: { value: 1 } },
      vertexShader:
        "uniform float t; varying float a; void main(){ vec3 p=position; float s=p.x*13.+p.y*7.; p+=vec3(sin(t*.11+s)*.5,cos(t*.09+s*1.3)*.5,sin(t*.07+s*.7)*.4); vec4 v=modelViewMatrix*vec4(p,1.); a=smoothstep(.5,2.,-v.z)*(.5+.5*sin(t*.6+s)); gl_Position=projectionMatrix*v; gl_PointSize=clamp(22./-v.z,1.5,7.); }",
      fragmentShader: `varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.72,.45)*a*smoothstep(.5,.0,d)*.35,1.);${OUT}}`,
    });
    const pts = new T.Points(dg, dm);
    pts.frustumCulled = false;
    group.add(pts);
    // a low bank of haze that catches the stage light
    const hz = new T.Mesh(
      new T.PlaneGeometry(17, 5.5),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { t: U.t, g: { value: gain } },
        vertexShader:
          "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `uniform float t; uniform vec3 g[3]; varying vec2 u; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float s=ns(u*vec2(7.,3.)+vec2(t*.07,0.))*.6+ns(u*vec2(17.,8.)-vec2(t*.11,t*.03))*.4; vec3 c=vec3(0.); for(int i=0;i<3;i++){ vec2 p=(u-vec2(.5+(float(i)-1.)*.235,.45))*vec2(3.2,1.6); c+=g[i]*exp(-dot(p,p)*3.); } float e=smoothstep(0.,.25,u.x)*smoothstep(1.,.75,u.x)*smoothstep(0.,.3,u.y)*smoothstep(1.,.55,u.y); gl_FragColor=vec4((c*.07+vec3(.02,.008,.002))*e*s,1.);${OUT}}`,
      }),
    );
    hz.rotation.x = Math.PI / 2;
    hz.position.set(30, 41, 3.0);
    hz.renderOrder = 6;
    group.add(hz);
  }
  // ---- confetti, thrown once per reveal
  const NC = small ? 140 : 420,
    cg = new T.PlaneGeometry(0.055, 0.032),
    seed = new Float32Array(NC * 4),
    CU = { t: { value: 99 }, c: { value: HUE[0] } };
  for (let i = 0; i < NC * 4; i++) seed[i] = Math.random();
  cg.setAttribute("sd", new T.InstancedBufferAttribute(seed, 4));
  {
    const g = new T.InstancedBufferGeometry();
    g.index = cg.index;
    g.setAttribute("position", cg.attributes.position);
    g.setAttribute("sd", cg.attributes.sd);
    g.instanceCount = NC;
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: CU,
        vertexShader: `attribute vec4 sd; uniform float t; varying vec3 k; varying float s; void main(){ float sg=sd.x>.5?1.:-1.,tt=max(0.,t-sd.y*.25); vec3 v=vec3(-sg*(1.4+sd.z*6.5),(fract(sd.w*7.)-.62)*5.,7.+sd.w*7.5); float kk=1.5+sd.z*.6; vec3 p=vec3(30.+sg*4.45,39.2,2.); float e=(1.-exp(-kk*tt))/kk; p+=v*e; p.z-=(.95+sd.y*.5)*(tt-e); p.xy+=vec2(sin(tt*3.+sd.w*40.),cos(tt*2.6+sd.z*40.))*.12*min(1.,tt); float fl=p.y>38.75?.965:.02; float land=step(p.z,fl); p.z=max(p.z,fl+sd.w*.01); float a=tt*(6.+sd.x*9.)*(1.-land)+sd.w*6.; vec3 q=position; float c1=cos(a),s1=sin(a); q=vec3(q.x*c1,q.y,q.x*s1); if(land>.5) q=vec3(position.xy,0.); float b=sd.z*6.3+(1.-land)*tt*2.; q.xy=mat2(cos(b),-sin(b),sin(b),cos(b))*q.xy; k=sd.xyz; s=.55+.45*abs(s1); gl_Position=projectionMatrix*modelViewMatrix*vec4(p+q,1.); }`,
        fragmentShader: `uniform vec3 c; varying vec3 k; varying float s; void main(){ vec3 a=k.x*2.-floor(k.x*2.)<.4?c:k.z<.5?vec3(1.,.9,.75):c*.45+vec3(.12); gl_FragColor=vec4(a*s*.95,1.);${OUT}}`,
      }),
    );
    m.frustumCulled = false;
    m.name = "confetti";
    m.visible = false;
    group.add(m);
    CU.mesh = m;
  }

  // ---- the game
  let say = () => {},
    arrived = false,
    fr = 0,
    probed = false;
  const wait = [];
  const NAME = (i) => "prospect " + "ABC"[i];
  function reveal(i) {
    if (S.open[i]) {
      focus = i;
      focusT = 2.5;
      say(
        `${NAME(i)[0].toUpperCase() + NAME(i).slice(1)}: ${S.kind[i].toLowerCase()}. A made-up career.`,
      );
      return;
    }
    S.open[i] = 1;
    S.seen++;
    focus = i;
    focusT = 6;
    FU.draw.value[i] = 0;
    say(`The lights find ${NAME(i)}.`);
    wait.push(
      [
        quality.reduced ? 0.1 : 0.75,
        () => {
          S.flipOn ??= [0, 0, 0];
          S.flipOn[i] = 1;
          CU.t.value = 0;
          CU.c.value = HUE[i];
          CU.mesh.visible = !quality.reduced;
        },
      ],
      [
        3.6,
        () => {
          say(
            `${S.kind[i][0] + S.kind[i].slice(1).toLowerCase()}. Would you have guessed it from three measurements? Sample data only.`,
          );
          labels();
        },
      ],
    );
    labels();
  }
  function reset() {
    S.open = [0, 0, 0];
    S.flipOn = [0, 0, 0];
    S.seen = 0;
    focus = -1;
    wait.length = 0;
    labels();
    wait.push([
      1.3,
      () => {
        FU.draw.value.fill(0);
        deal(false);
      },
    ]);
    say("A new sample class. Same faces, different careers.");
  }
  const hot = P.map((s, i) => ({
    id: "abc"[i],
    at: V(s.m[12], s.m[13] - 0.1, 1.75),
    label: "",
    run: () => reveal(i),
  }));
  hot.push({
    id: "new",
    at: V(30, 38.7, 0.5),
    label: "New class",
    hidden: true,
    run: reset,
  });
  function labels() {
    for (let i = 0; i < 3; i++)
      hot[i].label = (S.open[i] ? "Spotlight " : "Reveal ") + "ABC"[i];
    hot[3].hidden = S.seen < 3;
  }
  labels();
  const pads = pointer(ctx, () => arrived && group.visible);
  P.forEach((s, i) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(s.w, s.h),
      new T.MeshBasicMaterial(),
    );
    m.matrixAutoUpdate = false;
    m.matrix.fromArray(s.m);
    m.visible = false;
    group.add(m);
    pads.push({
      mesh: m,
      hover: () => {
        over = i;
        overT = 0.15;
        return true;
      },
      down: () => reveal(i),
    });
  });
  let over = -1,
    overT = 0;
  const idle = new T.Color(),
    tierK = { v: 0 };
  ctx.tiers.push((t) => {
    tierK.v = t;
    if (t === 2) {
      beams.count = 8;
    }
  });
  function tick(dt, t) {
    if (!group.visible) return;
    fr++;
    for (let i = wait.length - 1; i >= 0; i--)
      if ((wait[i][0] -= dt) <= 0) wait.splice(i, 1)[0][1]();
    if (focusT > 0 && (focusT -= dt) <= 0) focus = -1;
    if ((overT -= dt) <= 0) over = -1;
    CU.t.value += dt;
    if (CU.t.value > 14) CU.mesh.visible = false;
    for (let i = 0; i < 3; i++) {
      const on = S.flipOn?.[i] || 0;
      FU.flip.value[i] += Math.max(
        -dt / 1.1,
        Math.min(dt / 1.5, on - FU.flip.value[i]),
      );
      if (on && FU.flip.value[i] > 0.85)
        FU.draw.value[i] = Math.min(
          1,
          FU.draw.value[i] + dt / (quality.reduced ? 0.6 : 2.6),
        );
      FU.hot.value[i] +=
        ((over === i || focus === i ? 1 : 0) - FU.hot.value[i]) *
        Math.min(1, dt * 8);
      idle
        .copy(HUE[i])
        .multiplyScalar(on ? 0.85 : 0.42 + 0.5 * FU.hot.value[i]);
      if (on) idle.lerp(HUE[1], 0.15);
      gain[i].lerp(idle, Math.min(1, dt * 3));
    }
    lights(dt, t);
    rt.offset.x = (t * 0.025) % 1;
    const sec = Math.floor(t);
    if (sec !== tick.s) {
      tick.s = sec;
      const c = 299 - (sec % 300);
      focus >= 0
        ? clock("PICK IS IN", "ABC"[focus], "#ffd9a8")
        : clock(
            "ON THE CLOCK",
            `${Math.floor(c / 60)}:${String(c % 60).padStart(2, "0")}`,
            "#ff5a26",
          );
    }
    if (fr % (tierK.v || small ? 4 : 2) === 1) mirror();
    if (!probed) {
      probed = true;
      mirror();
      make.useEnv(probe(R, scene, V(30, 36.5, 3), [beams, heads, lens]));
    }
  }
  return {
    group,
    tick,
    setArrived: (v) => {
      arrived = v;
    },
    room: {
      inside: [
        { p: V(26.05, 28.0, 1.78), l: V(28.6, 41, 2.3), fov: 58 },
        { p: V(27.5, 28.45, 1.95), l: V(29.6, 43, 2.6), fov: 56 },
        { p: V(29.2, 28.75, 2.1), l: V(30, 43.4, 2.85), fov: 53 },
        { p: V(29.75, 28.95, 2.18), l: V(30, 43.5, 2.95), fov: 50 },
      ],
      onEnter() {
        arrived = true;
        say(
          "Preview with sample prospects. Tap a screen to see how a career turned out.",
        );
      },
      hot,
      say(cb) {
        say = cb;
      },
    },
    _reveal: reveal,
  };
}
