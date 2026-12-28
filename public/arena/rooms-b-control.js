// Broadcast control room: light-mapped set, live monitor feeds, and the pick-a-winner slate on the video wall.
import {
  T,
  V,
  PX,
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

const FEEDS = `
precision highp float; varying vec2 u; varying vec4 I; varying vec2 W; uniform float t,take,head,win; uniform sampler2D cams,board,run,labs,mainT,line; uniform vec3 cH,cA;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
float ln(float d,float w){ float f=fwidth(d); return 1.-smoothstep(w-f,w+f,abs(d)); } float dot_(float d,float r){ float f=fwidth(d)+1e-5; return 1.-smoothstep(r-f,r+f,d); }
vec3 cam(vec2 q,float s){ float k=floor(t*.11+s*.37); float id=mod(s+k*3.,8.); vec2 z=(q-.5)*(.9-.05*sin(t*.13+s))+.5+vec2(.03*sin(t*.17+s*2.),.02*cos(t*.12+s)); vec2 a=(vec2(mod(id,4.),1.-floor(id/4.))+clamp(z,.01,.99))/vec2(4.,2.); vec3 c=texture2D(cams,a).rgb; return c*1.15+.02*(h2(q*400.+fract(t))-.5); }
// half court, hoop at the right. x 0..14, y -7.5..7.5
float court(vec2 p){ float l=0.; l+=ln(max(abs(p.x-7.),abs(p.y)-.3)-7.,.045); l+=ln(max(abs(p.x-11.1)-2.9,abs(p.y)-2.45),.04); vec2 r=p-vec2(12.75,0.); l+=ln(length(p-vec2(8.2,0.))-1.8,.04); float th=length(r)-6.75; l+=ln(th,.045)*step(abs(p.y),6.6)*step(p.x,11.7); l+=ln(abs(p.y)-6.6,.045)*step(11.2,p.x)*step(p.x,14.); l+=ln(length(p)-1.8,.045); l+=ln(length(r)-.3,.05)*1.5; l+=ln(max(abs(p.x-7.)-7.,abs(p.y)-7.5),.05); return min(l,1.); }
vec2 man(float i,float s){ float k=t*.22+i*1.7+s*3.; return vec2(3.+10.*n1(k),-6.+12.*n1(k*.83+40.)); }
vec3 play(vec2 q,float s){ vec2 p=vec2(q.x*15.6-.8,(q.y-.5)*16.6); vec3 c=vec3(.035,.026,.022)+.02*step(.5,fract(p.y*.5)); c+=court(p)*vec3(.55,.45,.36); vec2 pv=man(0.,s); for(int i=0;i<5;i++){ vec2 a=man(float(i),s),b=a+vec2(1.3,0.)+.7*vec2(sin(t+float(i)),cos(t*.8+float(i))); c+=dot_(seg(p,a,b),.03)*.25; c=mix(c,cH*1.4,dot_(length(p-a),.42)); c=mix(c,cA*1.4,dot_(length(p-b),.36)); if(i>0){ float d=seg(p,pv,a); c+=cH*.55*(1.-smoothstep(.03,.07,d))*step(.45,fract(length(p-pv)*.9-t*1.5)); } pv=a; } return c; }
vec3 wave(vec2 q,float s){ vec3 c=vec3(.012,.018,.026)+.03*(step(.985,fract(q.x*12.))+step(.97,fract(q.y*8.))); for(int k=0;k<3;k++){ float f=float(k),y=.78-.28*f,a=0.; float x=floor(q.x*90.)/90.; a=(.02+.11*pow(n1(x*14.-t*1.6+f*31.+s*9.),2.)*(.4+.6*n1(x*90.+floor(t*9.)+f))); float on=step(abs(q.y-y),a)*step(.25,fract(q.x*90.)); c+=on*(k==0?cH:k==1?cA:vec3(.9,.82,.7)); } return c; }
vec3 meters(vec2 q,float s){ vec3 c=vec3(.014); float i=floor(q.x*14.),v=.25+.6*n1(t*3.2+i*17.+s*5.); float y=(q.y-.08)/.84; float on=step(.22,fract(q.x*14.))*step(.3,fract(y*22.))*step(0.,y)*step(y,1.); vec3 k=y>.86?vec3(1.,.12,.05):y>.66?cH:vec3(.2,.75,.42); return c+on*k*(floor(y*22.)/22.<v?1.1:.09); }
vec3 hexes(vec2 q,float s){ vec2 p=vec2(q.x*15.6-.8,(q.y-.5)*16.6); vec3 c=vec3(.02,.018,.026)+court(p)*.4; vec2 r=vec2(1.,1.732)*.62,a=mod(p,r)-r*.5,b=mod(p-r*.5,r)-r*.5; vec2 g=dot(a,a)<dot(b,b)?a:b,id=p-g; vec2 ix=floor(id/(r*.5)+.5); float d=length(id-vec2(12.75,0.)),v=h2(ix+s); float on=step(d,8.2)*step(.35,v)*step(abs(id.y),7.)*step(id.x,13.6); float sz=.12+.17*h2(ix+3.); vec3 k=mix(cA,cH,smoothstep(.2,.9,h2(ix+7.)*.6+.4*exp(-d*.3))); float w=smoothstep(0.,1.,sin(t*.5+d*.5)*.5+.6); return mix(c,k*1.15,on*dot_(max(abs(g.x)*.866+abs(g.y)*.5,abs(g.y)),sz)*w); }
vec3 scope(vec2 q,float s){ vec2 p=(q-.5)*vec2(1.78,1.); float r=length(p); vec3 c=vec3(.01,.018,.016); c+=(ln(r-.4,.004)+ln(r-.2,.003)+ln(p.x,.002)*step(r,.4)+ln(p.y,.002)*step(r,.4))*.2; float a=atan(p.y,p.x); float e=.08+.22*n1(a*3.+t*.7+s)*n1(a*11.-t); c+=vec3(.3,1.,.55)*exp(-abs(r-e)*70.)*.8; return c; }
vec3 chart(vec2 w){ float p=texture2D(line,vec2(min(w.x,head),.5)).r; float y=(w.y-.1)/.8; vec3 c=vec3(.012,.011,.018); c+=.05*step(.965,fract(w.x*32.))+.045*step(.93,fract(y*8.)); for(int i=1;i<4;i++) c+=.22*(1.-smoothstep(.0008,.0016,abs(w.x-float(i)*.25))); c+=.35*(1.-smoothstep(.004,.008,abs(y-.5)))*step(.5,fract(w.x*60.));
  float seen=step(w.x,head); bool up=p>.5; float in_=up?step(.5,y)*step(y,p):step(y,.5)*step(p,y); vec3 k=up?cH:cA; c+=k*in_*seen*(.12+.5*abs(y-.5)*1.4); float e=1./512.,p2=texture2D(line,vec2(min(w.x+e,head),.5)).r; float sl=(p2-p)/e*.195; float d=abs(y-p)/sqrt(1.+sl*sl); c+=seen*(mix(k,vec3(1.),.5)*2.2*(1.-smoothstep(.012,.02,d))+k*.7*exp(-d*26.)); vec2 hd=vec2((w.x-head)*5.1,y-p); float r=length(hd); c+=(1.-smoothstep(.03,.036,r))*vec3(2.4)+k*1.4*exp(-r*9.); return c; }
void main(){ vec2 q=u; float s=I.y; int k=int(I.x+.5); vec3 c;
  if(k==0) c=cam(q,s); else if(k==1) c=play(q,s); else if(k==2) c=wave(q,s); else if(k==3) c=texture2D(board,q).rgb*1.2; else if(k==4) c=meters(q,s); else if(k==5) c=hexes(q,s); else if(k==6){ vec2 g=floor(q*2.),f=fract(q*2.); c=cam(f,s+g.x+g.y*2.); float b=min(min(f.x,1.-f.x),min(f.y,1.-f.y)*.56); float on=step(.5,1.-abs(g.x+g.y*2.-mod(floor(t*.4+s),4.))); c=mix(c,on>.5?vec3(1.,.1,.04):vec3(.1),step(b,.022)); } else if(k==7) c=texture2D(run,q).rgb; else if(k==8) c=scope(q,s); else c=texture2D(mainT,q).rgb*1.05;
  if(k==0){ float b=min(min(q.x,1.-q.x)*I.z,min(q.y,1.-q.y)); float live=step(.5,1.-abs(mod(s,6.)-mod(floor(t*.21),6.))); c=mix(c,vec3(1.,.12,.04)*1.2,step(b,.028)*live); vec2 l=(q-vec2(.05,.07))/vec2(.4,.13); if(l.x>0.&&l.x<1.&&l.y>0.&&l.y<1.) c=mix(c,texture2D(labs,vec2(l.x,1.-(mod(s,12.)+1.-l.y)/12.)).rgb,.85); }
  if(I.w>.5&&take>0.){ vec3 m=chart(W); if(k==9) m+=texture2D(mainT,q).rgb*1.3; c=mix(c,m,take); }
  c*=.93+.07*smoothstep(0.,.06,min(q.x,1.-q.x))*1.; gl_FragColor=vec4(pow(max(c,0.),vec3(1.04))*GAIN,1.);${OUT}}`;
const FV = `attribute vec4 info; attribute vec2 wuv; varying vec2 u; varying vec4 I; varying vec2 W; void main(){ u=uv; I=info; W=wuv;
#ifdef FLAT
gl_Position=info.w>.5?vec4(wuv*2.-1.,0.,1.):vec4(2.,2.,2.,1.);
#else
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#endif
}`;

export async function createControl(ctx) {
  const { U, quality, R, scene } = ctx,
    small = quality.small,
    group = new T.Group();
  group.name = "control room";
  const tx = (u, srgb) =>
    ctx.load.tex(u, srgb).then((t) => {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      return t;
    });
  const [room, cloth, carpet, walnut, hard, felt, cams, sa, sb, pa, pb] =
    await Promise.all([
      loadRoom("rooms-b-control.json"),
      ...["cloth", "carpet", "walnut", "hard", "felt"].map((n) =>
        tx(`rooms-b-${n}.webp`, false),
      ),
      ctx.load.tex("rooms-b-cams.webp"),
      ctx.load.tex("rooms-b-c-shell-a.webp"),
      ctx.load.tex("rooms-b-c-shell-b.webp"),
      ctx.load.tex("rooms-b-c-props-a.webp"),
      ctx.load.tex("rooms-b-c-props-b.webp"),
    ]);
  const wallRect = { x0: -5.62, x1: 5.62, z0: 0.72, z1: 3.52 },
    RT = new T.WebGLRenderTarget(small ? 512 : 1024, small ? 128 : 256, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      depthBuffer: false,
    });
  const gain = [
    new T.Color(1, 0.8, 0.6),
    new T.Color(0.62, 0.8, 1),
    new T.Color(1, 0.05, 0.02),
  ];
  const make = litFactory({
    light: {
      shell: { a: sa, b: sb, k: room.lm.shell },
      props: { a: pa, b: pb, k: room.lm.props },
      tiny: { a: pa, b: pb, k: room.lm.props },
    },
    base: new T.Color(2.1, 2.1, 2.1),
    gain,
    box: [V(-6, 27.2, 0), V(6, 36.2, 3.7)],
    probeAt: V(0, 32, 1.9),
    mirrors: [
      {
        tex: RT.texture,
        inv: new T.Matrix4().set(
          1 / 11.24,
          0,
          0,
          0.5,
          0,
          0,
          1 / 2.8,
          -0.72 / 2.8,
          0,
          -1,
          0,
          36.265,
          0,
          0,
          0,
          1,
        ),
        g: new T.Vector3(1, 1, 1),
        r: new T.Vector4(0, 0, 1, 1),
      },
    ],
  });
  const MAT = {
    felt: {
      color: 0x24242a,
      roughness: 0.95,
      det: felt,
      scale: 2.2,
      spec: 0.3,
    },
    paint: {
      color: 0x26262b,
      roughness: 0.6,
      det: hard,
      scale: 1.2,
      bump: 0.5,
      spec: 0.6,
    },
    floor: {
      color: 0x2c2b2d,
      roughness: 0.22,
      det: hard,
      scale: 0.55,
      bump: 0.25,
      mirror: 1,
    },
    carpet: {
      color: 0x2b2a2f,
      roughness: 1,
      det: carpet,
      scale: 1.7,
      bump: 1.4,
      spec: 0.1,
    },
    walnut: {
      color: 0x87532f,
      roughness: 0.48,
      det: walnut,
      scale: 1.1,
      bump: 0.5,
      mirror: 0.5,
    },
    top: {
      color: 0x2e2c30,
      roughness: 0.34,
      det: hard,
      scale: 1.6,
      bump: 0.35,
      mirror: 0.8,
    },
    black: {
      color: 0x141417,
      roughness: 0.42,
      det: hard,
      scale: 2,
      bump: 0.3,
      mirror: 0.5,
    },
    gear: {
      color: 0x3d3d42,
      roughness: 0.45,
      metalness: 0.35,
      det: hard,
      scale: 2.4,
      bump: 0.4,
      mirror: 0.5,
    },
    fabric: {
      color: 0x34363e,
      roughness: 0.92,
      det: cloth,
      scale: 3.2,
      bump: 1.2,
      spec: 0.35,
    },
    orange: {
      color: 0xd4520c,
      roughness: 0.8,
      det: cloth,
      scale: 3.2,
      bump: 1,
      spec: 0.4,
    },
    white: {
      color: 0xd8d2c6,
      roughness: 0.42,
      det: hard,
      scale: 3,
      bump: 0.2,
      tint: 0.5,
    },
    alu: {
      color: 0xa6a6ab,
      roughness: 0.34,
      metalness: 0.9,
      det: hard,
      scale: 3,
      bump: 0.3,
      mirror: 0.7,
    },
    glassy: { color: 0x08080a, roughness: 0.12, mirror: 0.6 },
  };
  const GLOW = {
    glow_orange: [2.4, 0.62, 0.07],
    glow_warm: [2.5, 1.75, 1.05],
    glow_red: [2, 0.1, 0.05],
  };
  for (const e of room.meshes)
    group.add(
      place(
        e,
        e.group === "glow"
          ? new T.MeshBasicMaterial({ color: new T.Color(...GLOW[e.mat]) })
          : make(e.group, MAT[e.mat]),
      ),
    );

  // ---- feeds. what every screen shows: wall cells 0..11, desk monitors 100+
  const KW = [0, 3, 2, 1, 4, 0, 0, 5, 7, 6, 0, 8],
    KD = [0, 1, 4, 7, 6, 0, 3, 2, 5, 0, 8, 6, 2, 0, 5, 1];
  const list = room.screens.map((s, i) => ({
    ...s,
    kind:
      s.c === "main"
        ? 9
        : s.wall
          ? KW[s.c]
          : KD[(s.c * 7 + (s.c > 119 ? 3 : 0)) % 16],
    seed: s.c === "main" ? 0 : s.c % 100,
  }));
  const geo = quads(list, wallRect);
  const [bc, bx] = canvas(256, 144),
    [rc, rx] = canvas(384, 216),
    [lc, lx] = canvas(256, 384),
    [mc, mx] = canvas(1280, 720),
    bt = ctex(bc),
    rt = ctex(rc),
    lt = ctex(lc),
    mt = ctex(mc);
  bt.magFilter = T.NearestFilter;
  lx.fillStyle = "#08070c";
  lx.fillRect(0, 0, 256, 384);
  for (let i = 0; i < 12; i++)
    text(
      lx,
      ["CAM", "JIB", "RAIL", "NET", "WIDE", "TUNNEL"][i % 6] + " " + (i + 1),
      8,
      i * 32 + 6,
      20,
      WH,
    );
  {
    rx.fillStyle = "#0a0910";
    rx.fillRect(0, 0, 384, 216);
    text(rx, "RUN OF SHOW", 12, 12, 14, OR);
    ["OPEN", "TIP OFF", "REPLAY PKG", "HALF", "MODEL SEG", "CLOSE"].forEach(
      (s, i) => {
        rx.fillStyle = i === 2 ? "#7a2f08" : i & 1 ? "#15131b" : "#100e15";
        rx.fillRect(8, 40 + i * 28, 368, 26);
        text(rx, s, 16, 48 + i * 28, 10, i === 2 ? "#fff" : DIM);
        text(
          rx,
          "0" + ((i * 7) % 6) + ":" + (10 + ((i * 13) % 50)),
          366,
          48 + i * 28,
          10,
          i === 2 ? "#fff" : DIM,
          "right",
        );
      },
    );
  }
  const line = new T.DataTexture(
    new Float32Array(512).fill(0.5),
    512,
    1,
    T.RedFormat,
    T.FloatType,
  );
  line.minFilter = line.magFilter = T.NearestFilter;
  line.needsUpdate = true;
  const FU = {
    t: U.t,
    take: { value: 0 },
    head: { value: 0 },
    win: { value: 0 },
    cams: { value: cams },
    board: { value: bt },
    run: { value: rt },
    labs: { value: lt },
    mainT: { value: mt },
    line: { value: line },
    cH: { value: new T.Color(OR) },
    cA: { value: new T.Color(BL) },
  };
  const fm = (flat) => {
    const m = new T.ShaderMaterial({
      uniforms: FU,
      vertexShader: FV,
      fragmentShader: FEEDS,
      defines: { GAIN: flat ? "1." : "1.25", ...(flat ? { FLAT: 1 } : {}) },
      ...(flat ? { depthTest: false, side: T.DoubleSide } : {}),
    });
    return m;
  };
  const wall = new T.Mesh(geo, fm(false));
  wall.name = "screens";
  group.add(wall);
  const flat = new T.Mesh(geo, fm(true)),
    fs = new T.Scene(),
    fc = new T.Camera();
  flat.frustumCulled = false;
  fs.add(flat);
  const mirrorWall = () => {
    const r = R.getRenderTarget(),
      i = R.info.autoReset;
    R.setRenderTarget(RT);
    R.render(fs, fc);
    R.setRenderTarget(r);
  };

  // ---- lit buttons on the consoles and rack lights
  {
    const PAL = [
        [0xff3a14, 0xffb066, 0x4a9bff],
        [0xff8c2e, 0xffe2c0],
        [0xffe9d2, 0x4a9bff, 0x36c06a],
        [0xff8c2e, 0xff3a14],
        [0x36c06a, 0xff8c2e, 0xff3a14],
        [0x4a9bff, 0xff8c2e, 0xffe9d2, 0x7b5cff],
      ],
      at = [];
    const M = new T.Matrix4(),
      L = new T.Matrix4();
    let r = 5;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const b of room.buttons) {
      M.fromArray(b.m);
      for (let j = 0; j < b.ny; j++)
        for (let i = 0; i < b.nx; i++) {
          if (b.pal === 6 && j === 0 && i > 3 && i < 10) {
            if (i > 4) continue;
            at.push([
              M.clone()
                .multiply(L.makeTranslation(b.x0 + 7 * b.dx, b.y0, 0.002))
                .multiply(L.makeScale(0.146, b.s, 1)),
              0x26262b,
              0,
            ]);
            continue;
          }
          const lit = b.pal < 6 && rnd() < (b.pal === 4 ? 0.8 : 0.62),
            c =
              b.pal === 6
                ? 0x26262b
                : PAL[b.pal][Math.floor(rnd() * PAL[b.pal].length)];
          at.push([
            M.clone()
              .multiply(
                L.makeTranslation(
                  b.x0 + i * b.dx + (b.pal === 6 ? j * 0.003 : 0),
                  b.y0 + j * b.dy,
                  0.002,
                ),
              )
              .multiply(L.makeScale(b.s, b.s, 1)),
            c,
            b.pal === 6 ? 0 : lit ? 0.35 + rnd() * 0.9 : 0.07,
          ]);
        }
    }
    const g = new T.BoxGeometry(1, 1, 0.008);
    g.translate(0, 0, 0.004);
    const ph = new Float32Array(at.length * 2),
      m = new T.InstancedMesh(
        g,
        new T.ShaderMaterial({
          uniforms: { t: U.t },
          vertexShader:
            "attribute vec2 ph; varying vec3 c; varying vec2 p; varying vec3 n; varying vec2 u; void main(){ c=instanceColor; p=ph; n=normal; u=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }",
          fragmentShader: `uniform float t; varying vec3 c; varying vec2 p; varying vec3 n; varying vec2 u; void main(){ float up=.35+.65*step(.5,n.z); vec2 e=min(u,1.-u); float edge=smoothstep(.02,.2,min(e.x,e.y)); float on=p.y; if(p.x>.86) on*=step(.5,fract(t*(.4+p.x)+p.x*37.)); vec3 k=p.y<.001?c*.42*(.45+.75*edge):c*(.05+on*1.9)*(.55+.6*edge)+.012; gl_FragColor=vec4(k*up,1.);${OUT}}`,
        }),
        at.length,
      );
    at.forEach((a, i) => {
      m.setMatrixAt(i, a[0]);
      m.setColorAt(i, new T.Color(a[1]));
      ph[i * 2] = rnd();
      ph[i * 2 + 1] = a[2];
    });
    g.setAttribute("ph", new T.InstancedBufferAttribute(ph, 2));
    m.computeBoundingSphere();
    m.name = "buttons";
    group.add(m);
    const lg = quads(room.leds.map((l, i) => ({ ...l, kind: l.h, seed: l.s })));
    group.add(
      new T.Mesh(
        lg,
        new T.ShaderMaterial({
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          uniforms: { t: U.t },
          vertexShader:
            "attribute vec4 info; varying vec2 u; varying vec4 I; void main(){ u=uv; I=info; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
          fragmentShader: `uniform float t; varying vec2 u; varying vec4 I; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2))+I.y*91.)*43758.5); } void main(){ vec2 g=vec2(24.,max(1.,floor(I.x/.022))),q=u*g,id=floor(q),f=(fract(q)-.5)*vec2(.5/24.,I.x/g.y)/.011; float r=h(id),busy=step(.45,h(floor(id/vec2(8.,1.))+3.)); float bl=step(.35,fract(t*(.6+r*5.)+r*9.)); vec3 c=r<.55?vec3(.15,1.,.4):r<.85?vec3(1.,.45,.08):vec3(.25,.55,1.); float d=length(f); gl_FragColor=vec4(c*(smoothstep(.3,.18,d)*2.+exp(-d*5.)*.4)*bl*busy*step(.3,h(id+5.)),1.);${OUT}}`,
        }),
      ),
    );
  }
  // ---- on-air lamp, balls, corridor glass
  const [ac, ax] = canvas(256, 60);
  ax.fillStyle = "#3a0602";
  ax.fillRect(0, 0, 256, 60);
  text(ax, "ON AIR", 128, 16, 30, "#fff", "center");
  const air = new T.Mesh(
    new T.PlaneGeometry(room.onair.w, room.onair.h),
    new T.MeshBasicMaterial({
      map: ctex(ac),
      color: new T.Color(3, 0.55, 0.4),
    }),
  );
  air.position.fromArray(room.onair.p);
  air.rotation.x = Math.PI / 2;
  group.add(air);
  for (const [x, y, z, r, uv] of room.ball) {
    const g = new T.SphereGeometry(0.119, 32, 20);
    g.setAttribute(
      "luv",
      new T.Float32BufferAttribute(
        Array.from(
          { length: g.attributes.position.count },
          () => uv || [0.5, 0.5],
        ).flat(),
        2,
      ),
    );
    g.setAttribute("tuv", g.attributes.uv);
    const m = new T.Mesh(
      g,
      make("props", {
        map: ctx.ball.material.map,
        bumpMap: ctx.ball.material.bumpMap,
        bumpScale: 1.2,
        roughness: 0.6,
        color: 0xffffff,
      }),
    );
    m.position.set(x, y, z);
    m.rotation.set(r, r * 2, 0);
    group.add(m);
  }
  {
    const g = new T.BufferGeometry(),
      p = [],
      ix = [];
    for (const [a, b, z] of [
      [-5, -3, 0.9],
      [-3, -0.95, 0.9],
      [0.95, 3, 0.9],
      [3, 5, 0.9],
      [-0.95, 0.95, 2.47],
    ]) {
      const o = p.length / 3;
      p.push(a, 27.1, z, b, 27.1, z, b, 27.1, 2.88, a, 27.1, 2.88);
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        vertexShader:
          "varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `varying vec3 w; void main(){ vec3 v=normalize(w-cameraPosition); float F=.04+.96*pow(1.-abs(v.y),5.); vec3 r=vec3(v.x,-v.y,v.z); float s=(cameraPosition.y<27.1?1.:-1.); float tt=3.7/max(.05,abs(v.y)); vec2 h=w.xz+r.xz*tt; float strip=smoothstep(.12,.0,abs(fract(h.x*.25)-.5)*4.-.7)*smoothstep(2.6,3.1,h.y)*(1.-smoothstep(3.2,3.6,h.y)); float haze=.012+.02*smoothstep(1.,3.,w.z); float smear=.01*smoothstep(.6,.0,abs(fract((w.x+w.z*.45)*.31)-.5)); gl_FragColor=vec4((vec3(1.,.72,.45)*(strip*.9+.12)*F*3.+vec3(.7,.8,1.)*(haze+smear))*.8,1.);${OUT}}`,
      }),
    );
    m.renderOrder = 5;
    group.add(m);
  }
  // soft light in the air in front of the wall
  {
    const m = new T.Mesh(
      new T.PlaneGeometry(14, 5.2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { t: U.t, k: { value: gain[0] } },
        vertexShader:
          "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `uniform vec3 k; varying vec2 u; void main(){ vec2 p=(u-.5)*2.; float a=smoothstep(1.,.1,abs(p.x))*smoothstep(1.,.0,abs(p.y)); gl_FragColor=vec4((k*.5+vec3(.1,.13,.17))*a*a*.055,1.);${OUT}}`,
      }),
    );
    m.rotation.x = Math.PI / 2;
    m.position.set(0, 35.3, 2.1);
    m.renderOrder = 6;
    group.add(m);
  }

  // ---- the game: pick a winner, say how sure you are, watch the win chance run across the wall
  const GAMES = [
    { p: 0.66, h: ["2 DAYS", [1, 1, 0, 1, 1]], a: ["0 DAYS", [0, 1, 1, 0, 1]] },
    { p: 0.44, h: ["1 DAY", [0, 1, 0, 0, 1]], a: ["3 DAYS", [1, 1, 1, 0, 1]] },
    { p: 0.55, h: ["1 DAY", [1, 0, 1, 0, 1]], a: ["1 DAY", [1, 0, 0, 1, 1]] },
  ];
  let S = { g: 0, pick: null, conf: 65, phase: "pick", win: null },
    say = () => {},
    dirty = true,
    done = [],
    drawAt = 0;
  const cost = () => {
    const q = S.conf / 100;
    return -Math.log(S.pick === S.win ? q : 1 - q);
  };
  const path = new Float32Array(512);
  function simulate(g) {
    let m = 0;
    const sd = 12 / Math.sqrt(512),
      mu = (g.p - 0.5) * 24,
      ph = (z) => 1 / (1 + Math.exp(-1.7 * z));
    for (let i = 0; i < 512; i++) {
      const left = 1 - i / 511;
      m +=
        mu / 512 +
        sd * (Math.random() + Math.random() + Math.random() - 1.5) * 2;
      path[i] =
        left < 0.002
          ? m > 0
            ? 1
            : 0
          : ph((m + mu * left) / (12 * Math.sqrt(left)));
    }
    line.image.data.set(path);
    line.needsUpdate = true;
    return m > 0 ? "H" : "A";
  }
  const rr = (x, a, b, w, h, r) => {
    x.beginPath();
    x.roundRect(a, b, w, h, r);
  };
  function team(k, x0, col, deep, info) {
    const on = S.pick === k,
      x = mx;
    x.save();
    x.globalAlpha = S.pick && !on ? 0.5 : 1;
    const g = x.createLinearGradient(0, 160, 0, 440);
    g.addColorStop(0, on ? col : deep);
    g.addColorStop(1, on ? deep : "#0d0b12");
    x.fillStyle = g;
    rr(x, x0, 160, 560, 280, 10);
    x.fill();
    x.lineWidth = on ? 10 : 4;
    x.strokeStyle = on ? "#fff0e1" : col;
    x.stroke();
    x.save();
    x.clip();
    x.globalAlpha *= 0.22;
    x.strokeStyle = "#fff";
    x.lineWidth = 7;
    const cx = k === "H" ? x0 + 60 : x0 + 500;
    for (const r of [70, 130, 230]) {
      x.beginPath();
      x.arc(cx, 300, r, 0, 7);
      x.stroke();
    }
    x.restore();
    text(x, k === "H" ? "HOME" : "AWAY", x0 + 280, 196, 76, "#fff", "center");
    text(x, "REST " + info[0], x0 + 40, 316, 22, WH);
    text(x, "FORM", x0 + 40, 372, 22, WH);
    info[1].forEach((w, i) => {
      x.fillStyle = w ? "#fff0e1" : "rgba(255,255,255,.22)";
      x.fillRect(x0 + 160 + i * 38, 368, 28, 28);
    });
    x.restore();
  }
  function draw() {
    dirty = false;
    const x = mx,
      g = GAMES[S.g];
    x.clearRect(0, 0, 1280, 720);
    x.fillStyle = S.phase === "play" ? "#000" : "#0a0910";
    x.fillRect(0, 0, 1280, 720);
    if (S.phase === "play") {
      const p = path[Math.min(511, Math.floor(FU.head.value * 511))],
        up = p >= 0.5;
      text(
        x,
        `Q${Math.min(4, 1 + Math.floor(FU.head.value * 4))}`,
        60,
        60,
        44,
        WH,
      );
      text(x, "SAMPLE GAME", 1220, 66, 24, DIM, "right");
      text(x, up ? "HOME" : "AWAY", 640, 556, 36, up ? OR : BL, "center");
      text(
        x,
        Math.round((up ? p : 1 - p) * 100) + "%",
        640,
        606,
        72,
        "#fff",
        "center",
      );
      mt.needsUpdate = true;
      return;
    }
    x.strokeStyle = "#1d1822";
    x.lineWidth = 6;
    x.strokeRect(20, 20, 1240, 680);
    x.beginPath();
    x.moveTo(640, 20);
    x.lineTo(640, 700);
    x.stroke();
    x.beginPath();
    x.arc(640, 360, 110, 0, 7);
    x.stroke();
    text(
      x,
      S.phase === "done"
        ? S.win === "H"
          ? "HOME WINS"
          : "AWAY WINS"
        : "WHO WINS?",
      40,
      46,
      44,
      S.phase === "done" ? (S.win === "H" ? OR : BL) : OR,
    );
    text(x, "SAMPLE GAMES", 1240, 40, 22, DIM, "right");
    for (let i = 0; i < 3; i++) {
      x.fillStyle = i === S.g ? OR : done[i] ? "#6a3512" : "#2a2430";
      x.fillRect(1240 - (3 - i) * 74, 84, 62, 22);
    }
    if (S.phase === "pick") {
      team("H", 40, OR, "#8a3506", g.h);
      team("A", 680, BL, "#12407c", g.a);
      x.fillStyle = "#0a0910";
      x.beginPath();
      x.arc(640, 300, 54, 0, 7);
      x.fill();
      text(x, "V", 642, 278, 44, WH, "center");
      const k = (S.conf - 50) / 49,
        col = S.pick === "A" ? BL : OR;
      text(x, "HOW SURE?", 40, 478, 26, WH);
      text(x, S.conf + "%", 1240, 468, 44, S.pick ? "#fff" : DIM, "right");
      x.fillStyle = "#2a2430";
      rr(x, 40, 540, 1200, 34, 17);
      x.fill();
      x.fillStyle = S.pick ? col : "#5c5148";
      rr(x, 40, 540, 40 + 1160 * k, 34, 17);
      x.fill();
      x.fillStyle = "#fff0e1";
      x.beginPath();
      x.arc(74 + 1132 * k, 557, 34, 0, 7);
      x.fill();
      x.fillStyle = "#0a0910";
      x.fillRect(66 + 1132 * k, 543, 4, 28);
      x.fillRect(78 + 1132 * k, 543, 4, 28);
      x.fillStyle = S.pick ? OR : "#1d1822";
      rr(x, 340, 614, 600, 76, 8);
      x.fill();
      text(
        x,
        S.pick ? "PLAY IT OUT" : "TAP A TEAM",
        640,
        638,
        32,
        S.pick ? "#120802" : DIM,
        "center",
      );
    } else {
      x.save();
      x.translate(60, 140);
      x.fillStyle = "#121018";
      x.fillRect(0, 0, 1160, 300);
      x.strokeStyle = "#3a3440";
      x.lineWidth = 3;
      x.setLineDash([14, 14]);
      x.beginPath();
      x.moveTo(0, 150);
      x.lineTo(1160, 150);
      x.stroke();
      x.setLineDash([]);
      for (const [c, up] of [
        [OR, 1],
        [BL, 0],
      ]) {
        x.save();
        x.beginPath();
        x.rect(0, up ? 0 : 150, 1160, 150);
        x.clip();
        x.beginPath();
        x.moveTo(0, 150);
        for (let i = 0; i < 512; i += 3)
          x.lineTo((i / 511) * 1160, 292 - path[i] * 284);
        x.lineTo(1160, 292 - path[511] * 284);
        x.lineTo(1160, 150);
        x.closePath();
        x.globalAlpha = 0.3;
        x.fillStyle = c;
        x.fill();
        x.globalAlpha = 1;
        x.strokeStyle = c;
        x.lineWidth = 9;
        x.lineJoin = "round";
        x.stroke();
        x.restore();
      }
      x.restore();
      const ok = S.pick === S.win;
      text(
        x,
        `YOU SAID ${S.pick === "H" ? "HOME" : "AWAY"} ${S.conf}%`,
        60,
        476,
        30,
        WH,
      );
      text(x, ok ? "GOOD CALL" : "NOT THIS TIME", 60, 536, 30, ok ? OR : BL);
      text(x, "PENALTY", 1220, 476, 22, DIM, "right");
      text(x, cost().toFixed(2), 1220, 514, 56, "#fff", "right");
      x.fillStyle = OR;
      rr(x, 340, 614, 600, 76, 8);
      x.fill();
      text(x, "NEXT GAME", 640, 638, 32, "#120802", "center");
    }
    mt.needsUpdate = true;
  }
  const pick = (k) => {
    if (S.phase !== "pick") return;
    S.pick = k;
    dirty = true;
    say(`You picked ${k === "H" ? "HOME" : "AWAY"}. How sure are you?`);
    labels();
  };
  const sure = (v) => {
    if (S.phase !== "pick") return;
    S.conf = Math.max(50, Math.min(99, Math.round(v)));
    dirty = true;
  };
  const play = () => {
    if (S.phase === "done") return next();
    if (S.phase !== "pick") return;
    if (!S.pick) return say("Pick a team first.");
    S.win = simulate(GAMES[S.g]);
    S.phase = "play";
    FU.head.value = 0;
    labels();
    say(
      "Sample game under way. The line is the home side's chance of winning.",
    );
  };
  const next = () => {
    if (S.phase !== "done") return;
    S = { g: (S.g + 1) % 3, pick: null, conf: 65, phase: "pick", win: null };
    if (S.g === 0) done = [];
    dirty = true;
    labels();
    say("New sample matchup.");
  };
  const at = (px, py) =>
    V((px / 1280 - 0.5) * 4.85, 36.2, 2.12 + (0.5 - py / 720) * 2.73);
  const hot = [
    { id: "home", at: at(320, 418), label: "Home wins", run: () => pick("H") },
    { id: "away", at: at(960, 418), label: "Away wins", run: () => pick("A") },
    {
      id: "less",
      at: at(70, 610),
      label: "Less sure",
      run: () => sure(S.conf - 5),
    },
    {
      id: "more",
      at: at(1210, 610),
      label: "More sure",
      run: () => sure(S.conf + 5),
    },
    { id: "go", at: at(640, 652), label: "Play it out", run: play },
  ];
  function labels() {
    const p = S.phase;
    hot.forEach(
      (h) => (h.hidden = p === "play" || (p === "done" && h.id !== "go")),
    );
    hot[4].label = p === "done" ? "Next game" : "Play it out";
  }
  labels();
  const pads = pointer(ctx, () => arrived && group.visible);
  let arrived = false;
  {
    const s = list.find((q) => q.c === "main"),
      m = new T.Mesh(new T.PlaneGeometry(s.w, s.h), new T.MeshBasicMaterial());
    m.matrixAutoUpdate = false;
    m.matrix.fromArray(s.m);
    m.visible = false;
    group.add(m);
    let drag = false;
    const px = (u) => [u.x * 1280, (1 - u.y) * 720],
      zone = ([x, y]) =>
        S.phase === "done"
          ? y > 590
            ? "go"
            : ""
          : y > 150 && y < 450
            ? x < 640
              ? "H"
              : "A"
            : y > 500 && y < 604
              ? "bar"
              : y > 604
                ? "go"
                : "";
    pads.push({
      mesh: m,
      off: () => S.phase === "play",
      hover: (u) => !!zone(px(u)),
      down: (u) => {
        const q = px(u),
          z = zone(q);
        if (z === "H" || z === "A") pick(z);
        else if (z === "go") play();
        else if (z === "bar") {
          drag = true;
          sure(50 + ((q[0] - 74) / 1132) * 49);
        }
      },
      move: (u) => {
        if (drag) sure(50 + ((px(u)[0] - 74) / 1132) * 49);
      },
      up: () => {
        if (drag) {
          drag = false;
          say(`${S.conf}% sure.`);
        }
      },
    });
  }

  let probed = false,
    hold = 0,
    fr = 0;
  const cM = new T.Color(1.5, 1.17, 0.87),
    cP = new T.Color(),
    tierK = { v: 0 };
  ctx.tiers.push((t) => (tierK.v = t));
  function tick(dt, t) {
    if (!group.visible) return;
    fr++;
    if (S.phase === "play") {
      FU.take.value = Math.min(1, FU.take.value + dt * 2.2);
      if (FU.take.value >= 1)
        FU.head.value = Math.min(
          1,
          FU.head.value + dt / (quality.reduced ? 2 : 6.5),
        );
      drawAt -= dt;
      if (drawAt <= 0) {
        drawAt = 0.1;
        dirty = true;
      }
      const p = path[Math.floor(FU.head.value * 511)];
      cP.copy(p > 0.5 ? FU.cH.value : FU.cA.value)
        .multiplyScalar(1.5)
        .lerp(cM, 0.25);
      gain[0].lerp(cP, Math.min(1, dt * 4));
      gain[1].lerp(cP, Math.min(1, dt * 4));
      if (FU.head.value >= 1 && (hold += dt) > 1.3) {
        hold = 0;
        S.phase = "done";
        done[S.g] = 1;
        dirty = true;
        labels();
        say(
          `${S.win === "H" ? "HOME" : "AWAY"} wins the sample game. Your penalty: ${cost().toFixed(2)}. Lower is better.`,
        );
      }
    } else {
      FU.take.value = Math.max(0, FU.take.value - dt * 1.4);
      gain[0].lerp(cM, Math.min(1, dt * 2));
      const f = quality.reduced
        ? 1
        : 0.94 + 0.06 * Math.sin(t * 7.1) * Math.sin(t * 2.3);
      gain[1].lerp(cP.setRGB(0.93 * f, 1.2 * f, 1.5 * f), Math.min(1, dt * 5));
    }
    if (dirty) draw();
    const sec = Math.floor(t);
    if (sec !== tick.s) {
      tick.s = sec;
      bx.fillStyle = "#0a0810";
      bx.fillRect(0, 0, 256, 144);
      const c = 700 - (sec % 700);
      text(bx, "HOME", 14, 14, 16, OR);
      text(bx, "AWAY", 242, 14, 16, BL, "right");
      text(bx, String(40 + (Math.floor(sec / 19) % 60)), 14, 42, 40, WH);
      text(
        bx,
        String(38 + (Math.floor(sec / 23) % 60)),
        242,
        42,
        40,
        WH,
        "right",
      );
      text(
        bx,
        `${Math.floor(c / 60)}:${String(c % 60).padStart(2, "0")}`,
        128,
        100,
        24,
        "#ff4a26",
        "center",
      );
      text(bx, "SAMPLE", 128, 130, 8, DIM, "center");
      bt.needsUpdate = true;
    }
    if (fr % (tierK.v || small ? 4 : 2) === 1) mirrorWall();
    if (!probed) {
      probed = true;
      make.useEnv(probe(R, scene, V(0, 32, 1.9), []));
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
        { p: V(0, 28.3, 1.78), l: V(0, 36, 1.8), fov: 58 },
        { p: V(-0.25, 29.0, 2.0), l: V(0.1, 36.3, 1.72), fov: 57 },
        { p: V(-0.62, 29.35, 2.2), l: V(0.12, 36.3, 1.72), fov: 54 },
      ],
      onEnter() {
        arrived = true;
        say("Preview with sample games. Tap a team on the big screen.");
      },
      hot,
      say(cb) {
        say = cb;
      },
    },
    _state: () => S,
  };
}
