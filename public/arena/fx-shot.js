// fx-shot: the shot, drawn as data. Glowing flight ribbon with a bead every tenth of a second, a ghosted fan of flights that could have been,
// floor graphics (distance rings, contest cone, pulses, court-wide light sweep), rim flash, sparks and confetti. Six draw calls, all animated on the GPU.
import * as T from "three";

const TM =
  "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}";
const HASH = "float h(float n){ return fract(sin(n*127.1)*43758.5453); }\n";
const FT = 0.3048,
  G = 9.81;

export function createShot(ctx) {
  const {
      scene,
      cam,
      RIM,
      U,
      V,
      quality: { small, reduced },
    } = ctx,
    calm = reduced ? 0.35 : 1;
  const over = {
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: T.NormalBlending,
    },
    add = {
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    },
    group = new T.Group();
  group.name = "fx-shot";
  scene.add(group);
  const put = (m, order) => {
    m.frustumCulled = false;
    m.renderOrder = order;
    m.visible = false;
    group.add(m);
    return m;
  };
  const inst = (n, base = new T.PlaneGeometry(1, 1)) => {
    const g = new T.InstancedBufferGeometry();
    g.index = base.index;
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    g.instanceCount = n;
    const r = new Float32Array(n * 4);
    let s = 7;
    for (let i = 0; i < r.length; i++)
      r[i] = (s = (s * 16807) % 2147483647) / 2147483647;
    g.setAttribute("rnd", new T.InstancedBufferAttribute(r, 4));
    return g;
  };

  // ---- flight ribbon
  const N = 230,
    rg = new T.BufferGeometry(),
    rp = new Float32Array(N * 6),
    rd = new Float32Array(N * 6),
    ra = new Float32Array(N * 4),
    ix = [];
  for (let i = 0; i < N; i++) {
    ra[i * 4 + 1] = -1;
    ra[i * 4 + 3] = 1;
    if (i < N - 1) {
      const a = i * 2;
      ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  rg.setAttribute("position", new T.BufferAttribute(rp, 3));
  rg.setAttribute("dir", new T.BufferAttribute(rd, 3));
  rg.setAttribute("ts", new T.BufferAttribute(ra, 2));
  rg.setIndex(ix);
  const RU = {
    head: { value: 0 },
    fade: { value: 0 },
    hot: { value: 0 },
    col: { value: new T.Color(1, 0.36, 0.06) },
    rim: { value: 9 },
  };
  const RV = `attribute vec3 dir; attribute vec2 ts; varying float s,t,W; varying float px; void main(){ s=ts.y; t=ts.x; vec4 p=modelViewMatrix*vec4(position,1.); vec3 d=normalize((modelViewMatrix*vec4(dir,0.)).xyz),n=normalize(cross(d,normalize(p.xyz))); float w=clamp(.115,-p.z*.0085,-p.z*.0165); px=min(1.,.115/w); W=w; p.xyz+=n*s*w; gl_Position=projectionMatrix*p; }`;
  const ribbon = put(
    new T.Mesh(
      rg,
      new T.ShaderMaterial({
        ...over,
        depthWrite: true,
        side: T.DoubleSide,
        uniforms: RU,
        vertexShader: RV,
        fragmentShader:
          `uniform float head,fade,hot,rim; uniform vec3 col; varying float s,t,px,W; void main(){ float age=head-t; if(age<0.||fade<.002) discard;
    float x=abs(s); float cx=x*x*px*130.; if(cx>5.) discard; float core=exp(-cx),halo=0.; float tail=mix(.30,1.,exp(-age*2.6)),b=abs(fract(t*10.)-.5)*.8; float bead=(1.-smoothstep(.7,1.,length(vec2(b,x*W))/(.034*W/.115)))*smoothstep(.0,.05,age)*step(t,rim);
    float tip=exp(-age*26.)*1.6; vec3 c=col*(core*(1.5+hot*2.2)*tail+halo*(tail+hot*.8))+mix(col,vec3(1.,.82,.6),.55)*bead*(1.5+hot*2.)*mix(.55,1.,tail)+vec3(1.,.8,.55)*(core+halo)*tip; gl_FragColor=vec4(c*fade,min(1.,core*1.1)*fade*.85);` +
          TM,
      }),
    ),
    21,
  );

  // ---- fan of alternatives: same release, launch speed and angle nudged at random
  const FN = small ? 14 : 30,
    FS = 36,
    strip = new T.PlaneGeometry(1, 2, FS, 1),
    fg = inst(FN, strip),
    fv = new Float32Array(FN * 4),
    fc = new Float32Array(FN);
  fg.setAttribute("vel", new T.InstancedBufferAttribute(fv, 4));
  fg.setAttribute("good", new T.InstancedBufferAttribute(fc, 1));
  const FU = {
    p0: { value: V(0, 0, 0) },
    grow: { value: 0 },
    fade: { value: 0 },
  };
  const fan = put(
    new T.Mesh(
      fg,
      new T.ShaderMaterial({
        ...over,
        side: T.DoubleSide,
        uniforms: FU,
        vertexShader: `attribute vec4 vel,rnd; attribute float good; uniform vec3 p0; varying float s,u,g,r; void main(){ s=position.y; u=uv.x; g=good; r=rnd.x; float t=u*vel.w; vec3 q=p0+vel.xyz*t-vec3(0.,0.,${G / 2}*t*t),d=vel.xyz-vec3(0.,0.,${G}*t); vec4 p=viewMatrix*vec4(q,1.); vec3 n=normalize(cross(normalize((viewMatrix*vec4(d,0.)).xyz),normalize(p.xyz))); p.xyz+=n*s*max(.009,-p.z*.0013); gl_Position=projectionMatrix*p; }`,
        fragmentShader:
          `uniform float grow,fade; varying float s,u,g,r; void main(){ float a=(1.-s*s)*smoothstep(.04,.42,u)*(1.-smoothstep(grow-.12,grow,u))*(1.-smoothstep(.86,1.,u)*.7)*fade*(.55+.45*r); gl_FragColor=vec4(mix(vec3(.20,.44,1.),vec3(1.,.40,.09),g)*a*mix(.15,.26,g),a*.30);` +
          TM,
      }),
    ),
    20,
  );

  // ---- everything on the floor, in one quad
  const lab = (() => {
    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.font = '26px "Press Start 2P",monospace';
    x.textAlign = "center";
    x.textBaseline = "middle";
    [5, 10, 15, 20, 25, 30].forEach((n, i) => x.fillText(n, i * 64 + 32, 34));
    const t = new T.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  })();
  let courtT = null;
  scene.traverse((o) => (courtT ||= o.material?.uniforms?.court?.value));
  const white = new T.DataTexture(new Uint8Array([190, 150, 110, 255]), 1, 1);
  white.needsUpdate = true;
  const LU = {
    court: { value: courtT || white },
    lab: { value: lab },
    rim: { value: new T.Vector2(RIM.x, 0) },
    S: { value: new T.Vector2() },
    D: { value: new T.Vector2() },
    aim: { value: new T.Vector3(0, 0, 4) },
    right: { value: new T.Vector2(1, 0) },
    rel: { value: 9 },
    make: { value: 9 },
    miss: { value: 9 },
    t: U.t,
    calm: { value: calm },
    big: { value: 1 },
  };
  const floor = put(
    new T.Mesh(
      new T.PlaneGeometry(33.6, 20.2),
      new T.ShaderMaterial({
        ...add,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: LU,
        vertexShader:
          "varying vec2 w,u; void main(){ u=uv; w=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader:
          `uniform sampler2D court,lab; uniform vec2 rim,S,D,right; uniform vec3 aim; uniform float rel,make,miss,t,calm,big; varying vec2 w,u;
    float line(float d,float hw){ float a=min(fwidth(d),.2); return 1.-smoothstep(hw,hw+a*1.5,abs(d)); }
    void main(){ vec3 c=vec3(0.); vec2 r=w-rim; float d=length(r),f=d/${FT}; vec2 sd=S-rim; float sl=length(sd)+1e-4; vec2 sn=sd/sl; float onc=smoothstep(14.4,14.3,abs(w.x))*smoothstep(7.7,7.6,abs(w.y));
      if(aim.y>.002){ float fr=(1.-exp(-aim.x*2.4))*33.,k=clamp(floor(f/5.+.5),1.,6.),cosA=dot(r/max(d,1e-3),sn),arc=smoothstep(.15,.98,cosA),in_=smoothstep(fr,fr-.8,f);
        float aw=fwidth(d),ring=1.-smoothstep(.007,.007+aw*1.4,abs(d-k*5.*${FT})),own=line(d-sl,.012); float edge=exp(-abs(f-fr)*1.4)*smoothstep(33.,26.,fr);
        vec2 bk=sn*k*5.*${FT}; float side=.55/max(k*5.*${FT},1.); vec2 ln=mat2(cos(side),sin(side),-sin(side),cos(side))*bk; vec2 q=vec2(dot(r-ln,right),dot(r-ln,vec2(-right.y,right.x)))/vec2(.62,.62)+.5; float tx=0.; vec2 dx=dFdx(q)*vec2(1./6.,1.),dy=dFdy(q)*vec2(1./6.,1.); if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))) tx=textureGrad(lab,vec2((q.x+k-1.)/6.,q.y),dx,dy).a;
        ring*=(1.-smoothstep(.75,.15,length(r-ln)))*smoothstep(.30,.36,abs(fract(atan(r.y,r.x)*k*7.)-.5)); float past=step(f-1.,sl/${FT}+3.);
        c+=(vec3(1.,.78,.52)*(ring*.55*past+tx*.6*past)*arc+vec3(1.,.40,.08)*own*1.15*smoothstep(.55,.99,cosA)+vec3(1.,.45,.12)*edge*.55*arc)*in_*onc;
        // contest: a soft cone from the defender to the shooter, denser the closer the defender is
        vec2 e=w-D,ax=S-D; float el=length(e)+1e-4,al=length(ax)+1e-4; float close=exp(-aim.z*.22),half_=mix(.30,.52,close),an=acos(clamp(dot(e/el,ax/al),-1.,1.)); float reach=al+.35,m=smoothstep(half_,half_*.55,an)*smoothstep(reach,reach*.72,el)*smoothstep(.12,.45,el);
        float rim2=line((an-half_*.86)*el,.008)*smoothstep(reach,reach*.8,el)*smoothstep(.2,.5,el),band=.72+.28*smoothstep(.35,.5,abs(fract(el*2.4-t*.55)-.5)); c+=vec3(.10,.36,1.)*(m*band*(.26+.95*close)+rim2*(.35+close))*smoothstep(.35,1.1,aim.x); c*=aim.y; }
      if(rel<1.6){ float q=length(w-S); for(int i=0;i<2;i++){ float a=rel-float(i)*.16; if(a>0.){ float R=.32+2.3*(1.-exp(-a*3.2)); c+=vec3(1.,.42,.10)*(line(q-R,.02)*1.9+exp(-pow((q-R)*5.,2.))*.22)*exp(-a*3.1)*(i==0?1.:.55); } } c+=vec3(1.,.5,.2)*exp(-q*q*2.2)*exp(-rel*7.)*.7*calm; }
      if(make<2.6||miss<1.4){ vec3 wood=texture2D(court,vec2(w.x/34.+.5,w.y/20.602+.5)).rgb+.02;
        if(make<2.6){ float R=make*17.,x=d-R,b=exp(-x*x*(x>0.?.9:.05)); c+=wood*vec3(1.,.38,.06)*b*1.55*calm*big*exp(-make*1.5); c+=vec3(1.,.6,.25)*line(d-(.4+R*.55),.02)*exp(-make*3.4)*1.6; }
        if(miss<1.4){ for(int i=0;i<2;i++){ float a=miss-float(i)*.2; if(a>0.){ float R=.3+4.2*(1.-exp(-a*2.)); c+=vec3(.16,.45,1.)*(line(d-R,.014)*.9+exp(-pow((d-R)*3.,2.))*.12)*exp(-a*3.2); } } c+=wood*vec3(.10,.30,1.)*exp(-d*.35)*exp(-miss*3.)*.5*calm; } }
      gl_FragColor=vec4(c,1.);` + TM,
      }),
    ),
    5,
  );
  floor.position.z = 0.0145;

  // ---- rim: pulse ring, flash, shock ring
  const BU = {
    rel: LU.rel,
    make: LU.make,
    miss: LU.miss,
    hit: { value: 9 },
    calm: LU.calm,
  };
  const kinds = inst(3);
  kinds.setAttribute(
    "kind",
    new T.InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1),
  );
  const rimfx = put(
    new T.Mesh(
      kinds,
      new T.ShaderMaterial({
        ...add,
        side: T.DoubleSide,
        uniforms: BU,
        vertexShader: `attribute float kind; varying float k; varying vec2 q; void main(){ k=kind; q=position.xy*2.; vec3 c=vec3(${RIM.x},0.,${RIM.z}); vec4 p; if(k<.5) p=viewMatrix*vec4(c+vec3(q*1.5,.012),1.); else { c.z-=k<1.5?.18:.1; p=viewMatrix*vec4(c,1.); p.xy+=q*(k<1.5?1.5:1.5); p.z+=.3; } gl_Position=projectionMatrix*p; }`,
        fragmentShader:
          `uniform float rel,make,miss,hit,calm; varying float k; varying vec2 q; float ring(float d,float r,float w){ float x=(d-r)/w; return exp(-x*x); }
    void main(){ float d=length(q); vec3 c=vec3(0.); vec3 O=vec3(1.,.42,.08);
      if(k<.5){ float m=d*1.5; if(rel<1.5) c+=O*(ring(m,.26+.3*(1.-exp(-rel*3.)),.008)*1.6+ring(m,.26,.012)*1.2)*exp(-rel*2.4); if(hit<.8) c+=vec3(1.,.72,.42)*ring(m,.25+hit*1.1,.022)*exp(-hit*7.)*1.6; if(make<1.4) c+=O*(ring(m,.25+.7*(1.-exp(-make*4.)),.014)*2.2+ring(m,.246,.02)*3.)*exp(-make*3.2); if(miss<1.) c+=vec3(.2,.5,1.)*ring(m,.25+.9*(1.-exp(-miss*2.6)),.018)*exp(-miss*3.6)*1.3; }
      else if(k<1.5){ if(make<1.2){ float e=exp(-make*4.2)*calm; c+=(O*exp(-d*d*8.)*.62+vec3(1.,.8,.55)*exp(-d*d*60.)*1.6+O*exp(-abs(q.y)*26.)*exp(-abs(q.x)*2.6)*1.1)*e*smoothstep(1.,.6,d); } }
      else if(make<.9){ float R=.1+.86*(1.-exp(-make*4.4)); c+=(vec3(1.,.62,.3)*ring(d,R,.007+.01*make)*.8+O*ring(d,R*.9,.07)*.07)*exp(-make*5.5)*2.*calm; }
      c*=smoothstep(1.,.93,d); if(max(c.r,c.b)<.002) discard; gl_FragColor=vec4(c,1.);` +
          TM,
      }),
    ),
    22,
  );

  // ---- sparks: ballistic streaks from the iron
  const SU = {
      t: { value: 9 },
      n: { value: 1 },
      col: { value: new T.Color(1, 0.5, 0.14) },
    },
    sparks = put(
      new T.Mesh(
        inst(small ? 70 : 220),
        new T.ShaderMaterial({
          ...add,
          depthWrite: true,
          side: T.DoubleSide,
          uniforms: SU,
          vertexShader: `attribute vec4 rnd; uniform float t,n; varying float a; varying vec2 q; void main(){ q=position.xy*2.; float life=.35+rnd.z*.75,on=step(fract(rnd.w*13.7),n); float A=rnd.x*6.2832,sp=1.2+rnd.y*4.2; vec3 v=vec3(cos(A)*sp*.62,sin(A)*sp*.62,.3+4.6*fract(rnd.z*7.3)),p=vec3(${RIM.x},0.,${RIM.z})+vec3(cos(A),sin(A),0.)*.237; float dr=1.-exp(-t*1.6); p+=v*dr/1.6-vec3(0.,0.,4.6*t*t); vec3 d=v*exp(-t*1.6)-vec3(0.,0.,9.2*t); a=on*(1.-smoothstep(life*.35,life,t)); vec4 e=viewMatrix*vec4(p,1.); vec3 dv=(viewMatrix*vec4(d,0.)).xyz; float l=length(dv.xy)+1e-4; vec2 x=dv.xy/l,y=vec2(-x.y,x.x); e.xy+=x*q.x*(.006+l*.0085)+y*q.y*max(.0034,-e.z*.00075); gl_Position=a>0.&&p.z>.02?projectionMatrix*e:vec4(2.,2.,2.,1.); }`,
          fragmentShader:
            `uniform vec3 col; varying float a; varying vec2 q; void main(){ float g=exp(-q.y*q.y*3.)*(1.-q.x*q.x); gl_FragColor=vec4(mix(col,vec3(1.,.85,.6),smoothstep(0.,1.,q.x)*.6)*g*a*8.,1.);` +
            TM,
        }),
      ),
      23,
    );

  // ---- confetti: two cannons behind the baseline, closed-form flight with drag, flutter and a floor to lie on
  const CU = { t: { value: 99 }, n: { value: 1 }, house: U.house },
    CN = small ? 260 : 1100;
  const confetti = put(
    new T.Mesh(
      inst(CN),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: CU,
        vertexShader:
          HASH +
          `attribute vec4 rnd; uniform float t,n; varying vec3 c; varying float l; mat3 rot(vec3 a,float g){ float s=sin(g),k=cos(g),o=1.-k; return mat3(o*a.x*a.x+k,o*a.x*a.y-a.z*s,o*a.z*a.x+a.y*s,o*a.x*a.y+a.z*s,o*a.y*a.y+k,o*a.y*a.z-a.x*s,o*a.z*a.x-a.y*s,o*a.y*a.z+a.x*s,o*a.z*a.z+k); }
    void main(){ float id=rnd.x*917.+rnd.y*13.,sd=rnd.x<.5?-1.:1.,T=t-rnd.w*.22; float on=step(h(id+5.),n)*step(0.,T); T=max(T,0.); vec3 p=vec3(14.3,sd*3.1,1.1); float el=1.12+(rnd.y-.5)*.42,az=2.75+(rnd.z-.5)*1.15,sp=11.5+13.*h(id+1.); vec3 v=vec3(cos(az)*cos(el),-sd*sin(az)*cos(el)*1.25,sin(el))*sp; float k=1.5+h(id+2.)*.9,e=(1.-exp(-k*T))/k,fall=.85+h(id+3.)*.75; p+=v*e; p.z-=fall*(T-e); float fl=min(T*.8,1.); p.x+=sin(T*(1.6+rnd.y*2.)+id)*.24*fl; p.y+=cos(T*(1.3+rnd.z*2.)+id*2.)*.24*fl; float down=smoothstep(.16,.02,p.z); p.z=max(p.z,.02+rnd.w*.012);
      vec3 ax=normalize(vec3(h(id+7.)-.5,h(id+8.)-.5,h(id+9.)-.5)+1e-3); float g=id+T*(5.+9.*rnd.z)*(1.-down); mat3 R=rot(ax,g); vec2 s=rnd.y>.8?vec2(.018,.10):vec2(.040,.062); vec3 o=mix(R*vec3(position.xy*s*1.25,0.),vec3(position.xy*s*1.25,0.),down),nn=normalize(mix(R[2],vec3(0.,0.,1.),down)); vec3 vd=normalize(cameraPosition-p); float lam=.32+.68*abs(nn.z); float spc=pow(max(abs(dot(normalize(vd+vec3(0.,0.,1.)),nn)),0.),46.)*1.5; float q=h(id+4.); c=q<.42?vec3(1.,.27,.022):q<.62?vec3(.70,.11,.006):q<.86?vec3(.92,.86,.76):vec3(.045,.045,.05); c=c*lam*.95+spc*vec3(1.,.86,.66)*.7; l=1.; float gone=smoothstep(6.4,5.2,t+rnd.x*.8); gl_Position=on*gone>.01?projectionMatrix*viewMatrix*vec4(p+o*gone,1.):vec4(2.,2.,2.,1.); }`,
        fragmentShader:
          "uniform float house; varying vec3 c; varying float l; void main(){ gl_FragColor=vec4(c*(.45+.7*house),1.);" +
          TM,
      }),
    ),
    4,
  );

  // ---- the net itself lights up
  let rope = null;
  scene.traverse((o) => {
    if (o.isInstancedMesh && o.userData.draw && o.material.emissive) rope ||= o;
  });
  const all = [ribbon, fan, floor, rimfx, sparks, confetti];
  let warm = 2;
  all.forEach((m) => (m.visible = true)); // first frames compile every program

  // ---- timeline
  const st = {
    path: null,
    head: 0,
    rim: 0,
    hits: [],
    aimOn: 0,
    aimF: 0,
    over: 9,
    fan: 0,
    made: false,
  };
  const listeners = [];
  const v0 = V(0, 0, 0),
    a = V(0, 0, 0),
    b = V(0, 0, 0);
  // kinks in the path are contacts: iron, glass, floor. Used to time sparks and sound to the ball
  function contacts(p, tRim) {
    const out = [];
    for (let i = 2; i < p.length - 2; i++) {
      a.subVectors(p[i], p[i - 1]).multiplyScalar(240);
      b.subVectors(p[i + 1], p[i]).multiplyScalar(240);
      b.z += G / 240;
      const j = b.distanceTo(a);
      if (j < 0.9 || (out.length && i - out[out.length - 1].i < 5)) continue;
      const q = p[i];
      if (q.z < 0.3) out.push({ i, k: "floor", v: j });
      else if (q.distanceTo(RIM) < 0.75)
        out.push({
          i,
          k:
            q.x > 12.96 && Math.abs(b.x - a.x) > 2 * Math.abs(b.z - a.z)
              ? "glass"
              : "rim",
          v: j,
        });
    }
    for (let i = 1; i < p.length; i++)
      if (
        p[i].z < RIM.z - 0.12 &&
        p[i - 1].z >= RIM.z - 0.12 &&
        Math.hypot(p[i].x - RIM.x, p[i].y) < 0.2
      ) {
        out.push({ i, k: "net", v: 5 });
        break;
      }
    return out.sort((x, y) => x.i - y.i);
  }

  function release({ s, path, tRim, made }) {
    st.path = path;
    st.head = 0;
    st.rim = tRim;
    st.made = made;
    st.hits = contacts(path, tRim);
    st.over = -1;
    st.aimOn = 0;
    const end = Math.min(path.length - 2, tRim + (made ? 62 : 150)),
      n = Math.min(N, end),
      f = end / (n - 1);
    for (let i = 0; i < n; i++) {
      const x = i * f,
        j = Math.min(path.length - 2, Math.floor(x)),
        p = a.lerpVectors(path[j], path[j + 1], x - j),
        d = b
          .subVectors(
            path[Math.min(path.length - 1, j + 2)],
            path[Math.max(0, j - 1)],
          )
          .normalize();
      for (let k = 0; k < 2; k++) {
        p.toArray(rp, (i * 2 + k) * 3);
        d.toArray(rd, (i * 2 + k) * 3);
        ra[(i * 2 + k) * 2] = x / 240;
      }
    }
    for (const k of ["position", "dir", "ts"])
      rg.attributes[k].needsUpdate = true;
    rg.setDrawRange(0, (n - 1) * 6);
    RU.head.value = 0;
    RU.fade.value = 1;
    RU.hot.value = 0;
    RU.rim.value = tRim / 240 + 0.02;
    RU.col.value.setRGB(1, 0.36, 0.06);
    v0.subVectors(path[1], path[0]).multiplyScalar(240);
    FU.p0.value.copy(path[0]);
    const spread = 0.75 + Math.min(1.1, (s?.dist || 15) / 26),
      sp = v0.length();
    const gs = () => {
      let x = 0;
      for (let i = 0; i < 4; i++) x += Math.random() - 0.5;
      return x * 1.4;
    };
    for (let i = 0; i < FN; i++) {
      const az = gs() * 0.03 * spread,
        k = 1 + gs() * 0.011 * spread,
        el = gs() * 0.028,
        c = Math.cos(az),
        q = Math.sin(az),
        hx = v0.x * c - v0.y * q,
        hy = v0.x * q + v0.y * c,
        vz = v0.z + el * sp;
      const X = hx * k,
        Y = hy * k,
        Z = vz * k,
        D = Z * Z - 2 * G * (RIM.z - path[0].z),
        Tt = D > 0 ? (Z + Math.sqrt(D)) / G : 0.6;
      const ex = path[0].x + X * Tt - RIM.x,
        ey = path[0].y + Y * Tt;
      fv.set([X, Y, Z, Tt], i * 4);
      fc[i] = Math.hypot(ex, ey) < 0.17 ? 1 : 0;
    }
    fg.attributes.vel.needsUpdate = fg.attributes.good.needsUpdate = true;
    st.fan = 0;
    LU.rel.value = 0;
    LU.make.value = LU.miss.value = 9;
  }
  return {
    group,
    state: st,
    onContact: (f) => listeners.push(f),
    aim(shooter, defender, ft) {
      LU.S.value.set(shooter.x, shooter.y);
      LU.D.value.set(defender.x, defender.y);
      LU.aim.value.set(0, 0, ft);
      st.aimOn = 1;
      st.path = null;
      RU.fade.value = FU.fade.value = 0;
      LU.rel.value = LU.make.value = LU.miss.value = 9;
    },
    release,
    clear() {
      st.aimOn = 0;
      st.path = null;
      st.over = 5;
    },
    make(s) {
      LU.make.value = 0;
      SU.t.value = 0;
      SU.n.value = 1;
      SU.col.value.setRGB(1, 0.5, 0.14);
      LU.big.value = 0.75 + 0.25 * Math.min(1, (s?.dist || 0) / 24);
      CU.t.value = 0;
      CU.n.value = reduced
        ? 0.25
        : 0.5 + 0.5 * Math.min(1, (s?.dist || 0) / 24);
      st.over = 0;
    },
    miss() {
      LU.miss.value = 0;
      st.over = 0;
    },
    tick(dt) {
      if (warm > 0) {
        warm--;
        return;
      }
      for (const u of [LU.rel, LU.make, LU.miss, BU.hit, SU.t, CU.t])
        u.value = Math.min(99, u.value + dt);
      LU.aim.value.x += dt;
      st.aimF +=
        ((st.aimOn ? 1 : 0) - st.aimF) *
        (1 - Math.exp(-dt * (st.aimOn ? 5 : 7)));
      LU.aim.value.y = st.aimF;
      LU.right.value
        .set(cam.matrixWorld.elements[0], cam.matrixWorld.elements[1])
        .normalize();
      if (st.path) {
        const p = st.path,
          q = ctx.ball.position;
        let i = Math.floor(st.head),
          best = 1e9,
          at = i;
        for (let k = i; k < Math.min(p.length, i + 60); k++) {
          const d = p[k].distanceToSquared(q);
          if (d < best) {
            best = d;
            at = k;
          }
        }
        if (best < 0.05) st.head = at;
        RU.head.value = st.head / 240;
        while (st.hits.length && st.hits[0].i <= st.head) {
          const c = st.hits.shift();
          if (c.k === "rim") {
            BU.hit.value = 0;
            if (!reduced && c.v > 2.2) {
              SU.t.value = 0;
              SU.n.value = 0.22;
              SU.col.value.setRGB(1, 0.72, 0.42);
            }
          }
          listeners.forEach((f) => f(c));
        }
        st.fan += dt;
        FU.grow.value = Math.min(1.2, st.fan / 0.5);
        FU.fade.value =
          Math.min(1, st.fan * 5) *
          (1 - T.MathUtils.smoothstep(st.head, st.rim - 40, st.rim + 30)) *
          (st.over >= 0 ? 0 : 1) *
          0.9;
      }
      if (st.over >= 0) {
        st.over += dt;
        const f =
          1 -
          T.MathUtils.smoothstep(
            st.over,
            st.made ? 0.9 : 0.25,
            st.made ? 2.4 : 1.4,
          );
        RU.fade.value = Math.min(RU.fade.value, f);
        RU.hot.value = st.made ? Math.exp(-st.over * 2.2) * calm : 0;
        if (!st.made)
          RU.col.value.lerp(new T.Color(0.12, 0.38, 1), 1 - Math.exp(-dt * 5));
      }
      if (rope) {
        const m = LU.make.value;
        if (m < 2)
          rope.material.emissive
            .setRGB(1, 0.42, 0.1)
            .multiplyScalar(2.6 * Math.exp(-m * 2.6) * calm);
        else if (m < 3) rope.material.emissive.setRGB(0, 0, 0);
      }
      ribbon.visible = !!st.path && RU.fade.value > 0.003;
      fan.visible = FU.fade.value > 0.003 && !!st.path;
      floor.visible =
        st.aimF > 0.003 ||
        LU.rel.value < 1.6 ||
        LU.make.value < 2.6 ||
        LU.miss.value < 1.4;
      rimfx.visible =
        LU.rel.value < 1.5 ||
        LU.make.value < 1.4 ||
        LU.miss.value < 1 ||
        BU.hit.value < 0.8;
      sparks.visible = SU.t.value < 1.2;
      confetti.visible = CU.t.value < 6.6;
    },
  };
}
