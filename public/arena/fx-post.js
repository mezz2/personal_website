// fx-post: the image pipeline. HDR scene (MSAA) -> half-res colour + focus -> ambient occlusion -> bloom, streak -> lens blur -> one final pass
// (edge clean-up, motion blur, haze, bloom, exposure, AgX, grade, grain, dither). 12 full-screen draws at most, all but one at half size or less.
import * as T from "three";

const VS =
  "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }";
const COMMON = `varying vec2 v; uniform vec4 pj; uniform vec2 pz;
float dist(float d){ return pz.y/(d*2.-1.+pz.x); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
bool bad(vec3 c){ return any(isnan(c))||any(isinf(c)); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
`;
const FAR = 90;

export function createPost({ R, scene, cam, U, quality }) {
  const gl = R.getContext();
  if (
    !R.capabilities.isWebGL2 ||
    !(
      gl.getExtension("EXT_color_buffer_float") ||
      gl.getExtension("EXT_color_buffer_half_float")
    )
  )
    return null;
  const { small, reduced } = quality;
  let ao = !small,
    dof = !small,
    w = 0,
    h = 0;
  const rt = (o = {}) =>
    new T.WebGLRenderTarget(4, 4, {
      type: T.HalfFloatType,
      format: T.RGBAFormat,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      depthBuffer: false,
      generateMipmaps: false,
      ...o,
    });
  // R11G11B10 holds the same range in half the memory traffic; nothing downstream reads the alpha of these
  const light = !!gl.getExtension("EXT_color_buffer_float"),
    slim = (t) => {
      if (light) {
        t.texture.format = T.RGBFormat;
        t.texture.internalFormat = "R11F_G11F_B10F";
      }
      return t;
    };
  const hdr = slim(rt({ depthBuffer: true, samples: 2 }));
  hdr.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  hdr.depthTexture.minFilter = hdr.depthTexture.magFilter = T.NearestFilter;
  const half = rt(),
    blur = rt(),
    ao0 = rt({
      format: T.RGFormat,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    }),
    ao1 = rt({
      format: T.RGFormat,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
  const LV = 4,
    dn = [],
    up = [];
  for (let i = 0; i < LV; i++) {
    dn.push(slim(rt()));
    up.push(slim(rt()));
  }
  const streak = slim(rt());

  // look: everything a colourist would touch
  const P = {
    exposure: 1,
    bloom: 0.062,
    streak: 0.05,
    haze: 1,
    focus: 8,
    aperture: 0,
    maxBlur: 0.0105,
    ao: 1,
    shutter: 0.45,
    room: 0,
    stage: 0,
    vignette: 0.34,
    grain: 0.021,
    desat: 0,
  };
  const S = { pj: { value: new T.Vector4() }, pz: { value: new T.Vector2() } };
  const mat = (fs, uniforms, defines = {}) =>
    new T.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: COMMON + fs,
      uniforms: { ...S, ...uniforms },
      defines,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  const tex = (t) => ({ value: t }),
    v2 = () => ({ value: new T.Vector2() });

  // half-size colour with signed circle of confusion in alpha (+ behind the focus plane, - in front)
  const mHalf = mat(
    `uniform sampler2D src,dep; uniform vec2 px; uniform vec3 lens;
  void main(){ vec3 s=vec3(0.); float n=0.; for(int i=0;i<4;i++){ vec2 o=(vec2(i&1,i>>1)-.5)*px; vec3 c=texture2D(src,v+o).rgb; float k=0.; if(bad(c)) c=vec3(0.); else { c=clamp(c,0.,48.); k=1./(1.+lum(c)*.25); } s+=c*k; n+=k; }
    float d=dist(texture2D(dep,v).r); gl_FragColor=vec4(s/max(n,1e-4),clamp(lens.y*(1./lens.x-1./d),-lens.z,lens.z)); }`,
    {
      src: tex(hdr.texture),
      dep: tex(hdr.depthTexture),
      px: v2(),
      lens: { value: new T.Vector3(8, 0, 0.01) },
    },
  );

  // horizon-based ambient occlusion, cosine weighted; radius grows with distance so a big bowl and a close player both read
  const mAO = mat(
    `uniform sampler2D dep; uniform vec2 px,fpx;
  vec3 P(vec2 u){ u=(floor(u/fpx)+.5)*fpx; float d=dist(texture2D(dep,u).r); return vec3(((u*2.-1.)*pj.xy+pj.zw)*d,d); }
  void main(){ vec3 p=P(v); p*=.9985; if(p.z>70.){ gl_FragColor=vec4(1.,p.z,0.,1.); return; }
    vec3 a=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(px.x,0.)),c=P(v+vec2(0.,px.y))-p,e=p-P(v-vec2(0.,px.y));
    vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)); vec3 V=normalize(-p); if(dot(n,V)<0.) n=-n;
    float R=clamp(.22+p.z*.034,.25,1.7); vec2 ru=min(R/(p.z*2.*pj.xy),vec2(.11*pj.y/pj.x,.11)); if(ru.y<px.y*2.){ gl_FragColor=vec4(1.,p.z,0.,1.); return; }
    vec2 fc=floor(gl_FragCoord.xy); float n1=fract((fc.x+fc.y*3.)*.3125+.1),n2=fract((fc.x*2.+fc.y)*.4375+.35),vis=0.;
    for(int s=0;s<2;s++){ float phi=(float(s)+n1)*1.5707963; vec3 dir=vec3(cos(phi),sin(phi),0.); vec3 od=dir-dot(dir,V)*V,ax=normalize(cross(dir,V)),pn=n-ax*dot(n,ax); float ln=length(pn)+1e-5,cn=clamp(dot(pn,V)/ln,-1.,1.),g=sign(dot(od,pn))*acos(cn);
      for(int k=0;k<2;k++){ float sg=k==0?-1.:1.,lo=cos(g+sg*1.5707963),hc=lo;
        for(int i=0;i<5;i++){ float t=(float(i)+n2)/5.; t*=t; vec3 q=P(v+sg*dir.xy*(ru*t+px*1.6))-p; float l=length(q)+1e-5; hc=max(hc,mix(lo,dot(q/l,V)-.035-p.z*.0012,clamp((1.-l/R)*2.2,0.,1.))); }
        float H=sg*acos(clamp(hc,-1.,1.)); H=g+(sg<0.?max(H-g,-1.5707963):min(H-g,1.5707963)); vis+=ln*(cn+2.*H*sin(g)-cos(2.*H-g))*.25; } }
    gl_FragColor=vec4(clamp(vis*.5,0.,1.),p.z,0.,1.); }`,
    { dep: tex(hdr.depthTexture), px: v2(), fpx: v2() },
  );
  const mAOb = mat(
    `uniform sampler2D src; uniform vec2 px; void main(){ float z=texture2D(src,v).g,s=0.,n=0.; for(int i=-2;i<2;i++) for(int k=-2;k<2;k++){ vec2 q=texture2D(src,v+vec2(float(i),float(k))*px).rg; float w=exp(-abs(q.g-z)/(z*.018+.01)); s+=q.r*w; n+=w; } gl_FragColor=vec4(s/max(n,1e-4),z,0.,1.); }`,
    { src: tex(ao0.texture), px: v2() },
  );

  // bloom: no threshold. 13-tap reduction (first one weighted against fireflies), tent enlargement
  const mDn = mat(
    `uniform sampler2D src; uniform vec2 px; uniform float first;
  vec4 f(vec2 o,float w){ vec3 c=min(texture2D(src,v+o*px).rgb,vec3(48.)); w*=mix(1.,1./(1.+lum(c)*.35),first); return vec4(c*w,w); }
  void main(){ vec4 s=f(vec2(0.),.125)+f(vec2(-1.),.125)+f(vec2(1.,-1.),.125)+f(vec2(-1.,1.),.125)+f(vec2(1.),.125)+f(vec2(-2.),.03125)+f(vec2(2.,-2.),.03125)+f(vec2(-2.,2.),.03125)+f(vec2(2.),.03125)+f(vec2(0.,-2.),.0625)+f(vec2(0.,2.),.0625)+f(vec2(-2.,0.),.0625)+f(vec2(2.,0.),.0625); gl_FragColor=vec4(s.rgb/s.a,1.); }`,
    { src: tex(null), px: v2(), first: { value: 0 } },
  );
  const mUp = mat(
    `uniform sampler2D src,add; uniform vec2 px; uniform float k; void main(){ vec3 s=texture2D(src,v).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)*2.-1.; s+=texture2D(src,v+o*px*1.3).rgb+2.*texture2D(src,v+(i<2?vec2(o.x,0.):vec2(0.,o.x))*px*1.3).rgb; } gl_FragColor=vec4(mix(texture2D(add,v).rgb,s/16.,k),1.); }`,
    { src: tex(null), add: tex(null), px: v2(), k: { value: 0.6 } },
  );
  // anamorphic streak: one wide horizontal gather that only bright things can feed
  const mSt = mat(
    `uniform sampler2D src; uniform vec2 px; void main(){ vec3 s=vec3(0.); float n=0.; for(int i=-14;i<=14;i++){ float w=exp(-abs(float(i))*.17); vec3 c=texture2D(src,v+vec2(float(i)*1.9*px.x,0.)).rgb; float l=lum(c); s+=c*w*smoothstep(.7,3.2,l); n+=w; } gl_FragColor=vec4(s/n,1.); }`,
    { src: tex(null), px: v2() },
  );
  // lens blur: golden-angle gather, near things may bleed over the focus plane, far things may not
  const mDof = mat(
    `uniform sampler2D src; uniform vec2 asp; uniform float maxr;
  void main(){ vec4 c0=texture2D(src,v); float r0=abs(c0.a),n=1.,nr=0.; vec3 s=c0.rgb; float a=ign(gl_FragCoord.xy)*6.2832;
    for(int i=1;i<=34;i++){ float r=sqrt(float(i)/34.)*maxr; a+=2.39996323; vec4 q=texture2D(src,v+vec2(cos(a),sin(a))*r*asp); float cs=abs(q.a); if(q.a>c0.a) cs=min(cs,r0*2.); float m=smoothstep(r-maxr*.09,r+maxr*.09,cs); s+=mix(s/n,q.rgb,m); n+=1.; if(q.a<0.) nr+=m; }
    gl_FragColor=vec4(s/n,clamp(nr/14.,0.,1.)); }`,
    { src: tex(half.texture), asp: v2(), maxr: { value: 0.01 } },
  );

  const F = {
    src: tex(hdr.texture),
    dep: tex(hdr.depthTexture),
    aoT: tex(ao1.texture),
    b0: tex(dn[0].texture),
    b1: tex(up[1].texture),
    st: tex(streak.texture),
    dofT: tex(blur.texture),
    px: v2(),
    hpx: v2(),
    lens: { value: new T.Vector3() },
    reproj: { value: new T.Matrix4() },
    mb: { value: 0 },
    eye: { value: new T.Vector3() },
    rot: { value: new T.Matrix3() },
    haze: { value: new T.Vector4() },
    k: { value: new T.Vector4() },
    expo: { value: 1 },
    seed: { value: 0 },
    grain: { value: 0.03 },
    vig: { value: 0.3 },
    desat: { value: 0 },
    room: { value: 0 },
    stage: { value: 0 },
  };
  const mOut = mat(
    `uniform sampler2D src,dep,aoT,b0,b1,st,dofT; uniform vec2 px,hpx; uniform vec3 lens,eye; uniform vec4 haze,k; uniform mat4 reproj; uniform mat3 rot; uniform float mb,expo,seed,grain,vig,desat,room,stage;
  // other modules' shaders may leave a NaN (a float target keeps it, the canvas would not): borrow from the neighbours
  vec3 S(vec2 u){ vec3 c=texture2D(src,u).rgb; if(bad(c)){ vec3 s=vec3(0.); float n=0.; for(int i=0;i<12;i++){ float a=float(i)*2.4; vec3 q=texture2D(src,u+vec2(cos(a),sin(a))*(1.5+float(i)*.3)*px).rgb; if(!bad(q)){ s+=clamp(q,0.,64.); n+=1.; } } return s/max(n,1.); } return clamp(c,0.,64.); }
  float pl(vec3 c){ float l=lum(c); return sqrt(l/(1.+l)); }
  float erf_(float x){ return sign(x)*sqrt(1.-exp(-1.2732*x*x)); }
  float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  // resolved HDR edges alias once tone mapped, so smooth them again along the edge
  vec3 aa(vec2 u){ vec3 m=S(u),A=S(u+vec2(-.5,-.5)*px),B=S(u+vec2(.5,-.5)*px),C=S(u+vec2(-.5,.5)*px),D=S(u+vec2(.5,.5)*px); float a=pl(A),b=pl(B),c=pl(C),d=pl(D),e=pl(m),lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));
    if(hi-lo<max(.04,hi*.11)) return m; vec2 g=vec2((c+d)-(a+b),(a+c)-(b+d)); float q=max((a+b+c+d)*.03,.008); g=clamp(g/(min(abs(g.x),abs(g.y))+q),-6.,6.)*px;
    vec3 r1=.5*(S(u-g*.1667)+S(u+g*.1667)),r2=r1*.5+.25*(S(u-g*.5)+S(u+g*.5)); float l2=pl(r2); return l2<lo||l2>hi?r1:r2; }
  void main(){
    float dz=texture2D(dep,v).r,z=dist(dz); vec2 nd=v*2.-1.; vec3 vr=vec3(nd*pj.xy+pj.zw,-1.),wd=rot*vr; float rl=length(wd); vec2 c0=(nd+pj.zw/pj.xy)*vec2(px.y/px.x,1.); float r2=dot(c0,c0);
    vec2 vel=vec2(0.); if(mb>0.){ vec4 q=reproj*vec4(nd,dz*2.-1.,1.); vel=(nd-q.xy/q.w)*.5*mb; float l=length(vel); vel*=smoothstep(.0025,.009,l)*min(1.,.028/max(l,1e-6)); }
    vec3 c; if(dot(vel,vel)>1e-7){ c=vec3(0.); float j=h12(gl_FragCoord.xy+seed)-.5; for(int i=0;i<8;i++) c+=S(v-vel*((float(i)+j+.5)/8.-.5)); c/=8.; }
    else { c=aa(v); vec2 o=(v-.5+pj.zw/pj.xy*.5)*min(r2,1.6)*.0008; if(r2>.25){ c.r=mix(c.r,S(v+o).r,.75); c.b=mix(c.b,S(v-o).b,.75); } }
    #ifdef AO
    { vec2 g=(floor(v/hpx-.5)+.5)*hpx,f=fract(v/hpx-.5); float s=0.,n=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1); vec2 q=texture2D(aoT,g+o*hpx).rg; float w=(mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y)+.02)*exp(-abs(q.g-z)/(z*.02+.01)); s+=q.r*w; n+=w; }
      float a=n>1e-4?min(s/n*1.12,1.):1.; a=mix(1.,a*a*.55+a*.45,k.w); a=mix(a,1.,smoothstep(.55,1.6,lum(c))); c*=mix(vec3(a),vec3(1.),(1.-a)*c/(c+.35)*vec3(.55,.45,.35)); }
    #endif
    #ifdef DOF
    if(lens.y>0.){ float cc=abs(lens.y*(1./lens.x-1./z)); vec4 q=texture2D(dofT,v); c=mix(c,q.rgb,max(smoothstep(px.y*.8,px.y*2.6,cc),q.a)); }
    #endif
    // light caught in the air above the court: a soft ellipsoid, integrated exactly along the ray up to whatever the pixel hit
    if(haze.a>0.){ vec3 s=vec3(1./21.,1./14.,1./8.5),o=(eye-vec3(0.,0.,5.))*s,d=wd/rl*s; float a=dot(d,d),b=dot(o,d),q=sqrt(a),L=min(z,${FAR}.)*rl; float I=exp(b*b/a-dot(o,o))*.8862/q*(erf_(q*L+b/q)-erf_(b/q)); c+=haze.rgb*haze.a*max(I,0.); }
    vec3 bl=mix(texture2D(b0,v).rgb,texture2D(b1,v).rgb,.8); c=mix(c,bl*vec3(1.05,1.,.95),k.x)+texture2D(st,v).rgb*vec3(1.,.8,.66)*k.y;
    c*=mix(1.,.50,stage*smoothstep(lens.x+4.,lens.x+22.,z)); c*=expo*(1.-vig*smoothstep(.12,2.6,r2)); c*=mix(vec3(1.),vec3(1.06,1.,.93),smoothstep(.2,2.,lum(c)));
    c=toneMapping(c);
    // grade, in display space: AgX is flat on purpose, so set the contrast and colour here
    vec3 g=pow(max(c,0.),vec3(1./2.2)); float bk=mix(.020,.004,room); g=max(g-bk,0.)/(1.-bk); float l=dot(g,vec3(.3,.59,.11)); g*=mix(mix(.84,.97,room),mix(1.075,1.06,room),smoothstep(0.,.62,l));
    g+=(vec3(-.010,.0005,.017)*(1.-smoothstep(0.,.42,l))+vec3(.014,.004,-.016)*smoothstep(.45,1.,l))*smoothstep(0.,.06,l);
    float mx=max(g.r,max(g.g,g.b)),mn=min(g.r,min(g.g,g.b)),warm=smoothstep(0.,.35,g.r-g.b)*smoothstep(-.02,.1,g.g-g.b); g=mix(vec3(l),g,mix(1.24+.16*warm,1.13,room)*mix(1.,.86,smoothstep(.55,1.,mx-mn))*(1.-desat));
    float over=max(max(g.r,max(g.g,g.b))-.965,0.); g=mix(g,vec3(dot(g,vec3(.3,.59,.11))),over*.55)-over*.35;
    float n=h12(gl_FragCoord.xy+seed*vec2(37.,17.)),n2=h12(gl_FragCoord.yx+seed*vec2(11.,71.)+9.); g+=(n+n2-1.)*(grain*(.35+.65*(1.-smoothstep(.1,.8,l)))*smoothstep(-.02,.12,l)+1./255.);
    c=pow(clamp(g,0.,1.),vec3(2.2)); gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
    F,
  );
  mOut.toneMapped = true;
  if (ao) mOut.defines.AO = 1;
  if (dof) mOut.defines.DOF = 1;

  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );
  geo.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const tri = new T.Mesh(geo, mHalf);
  tri.frustumCulled = false;
  const qs = new T.Scene();
  qs.add(tri);
  const qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (m, to) => {
    tri.material = m;
    R.setRenderTarget(to);
    R.render(qs, qc);
  };

  let floor,
    noop = () => {};
  const vp = new T.Matrix4(),
    prev = new T.Matrix4(),
    inv = new T.Matrix4(),
    fr = new T.Frustum(),
    sph = new T.Sphere(),
    lastPos = new T.Vector3();
  let seen = false,
    frame = 0;
  function size() {
    const d = R.getDrawingBufferSize(new T.Vector2());
    w = Math.max(2, d.x);
    h = Math.max(2, d.y);
    const hw = Math.ceil(w / 2),
      hh = Math.ceil(h / 2),
      a = w / h;
    hdr.setSize(w, h);
    half.setSize(hw, hh);
    blur.setSize(dof ? hw : 2, dof ? hh : 2);
    ao0.setSize(ao ? hw : 2, ao ? hh : 2);
    ao1.setSize(ao ? hw : 2, ao ? hh : 2);
    let y = Math.min(hh, small ? 180 : 250);
    for (let i = 0; i < LV; i++) {
      const x = Math.max(2, Math.round(y * a));
      y = Math.max(2, Math.round(y));
      dn[i].setSize(x, y);
      if (i > 0 && i < LV - 1) up[i].setSize(x, y);
      y /= i === 0 ? 2 : 2.4;
    }
    streak.setSize(Math.max(8, dn[1].width >> 1), dn[1].height);
    F.px.value.set(1 / w, 1 / h);
    F.hpx.value.set(1 / hw, 1 / hh);
    mHalf.uniforms.px.value.set(1 / w, 1 / h);
    mAO.uniforms.px.value.set(1 / hw, 1 / hh);
    mAO.uniforms.fpx.value.set(1 / w, 1 / h);
    mAOb.uniforms.px.value.set(1 / hw, 1 / hh);
    mDof.uniforms.asp.value.set(h / w, 1);
    seen = false;
  }
  function render(dt) {
    if (!w) size();
    const auto = R.autoClear,
      e = cam.projectionMatrix.elements,
      info = R.info;
    // draw the floor's mirror image first: switching targets in the middle of a multisampled pass is slow on tiled GPUs
    floor ||= scene.children.find((o) => o.isReflector || o.getRenderTarget);
    let keep = null;
    scene.updateMatrixWorld();
    cam.updateMatrixWorld();
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (floor) {
      keep = floor.onBeforeRender;
      if (floor.visible) {
        floor.geometry.boundingSphere || floor.geometry.computeBoundingSphere();
        fr.setFromProjectionMatrix(vp);
        if (
          fr.intersectsSphere(
            sph
              .copy(floor.geometry.boundingSphere)
              .applyMatrix4(floor.matrixWorld),
          )
        )
          keep.call(floor, R, scene, cam);
      }
      floor.onBeforeRender = noop;
    }
    R.setRenderTarget(hdr);
    try {
      R.render(scene, cam);
    } finally {
      if (floor) floor.onBeforeRender = keep;
    }

    S.pj.value.set(1 / e[0], 1 / e[5], e[8] / e[0], e[9] / e[5]);
    S.pz.value.set(e[10], e[14]);
    R.autoClear = false;
    let n = 0;
    const lens = F.lens.value.set(
      P.focus,
      dof && P.aperture > 0.0015 ? P.aperture : 0,
      P.maxBlur,
    );
    mHalf.uniforms.lens.value.copy(lens);
    pass(mHalf, half);
    if (ao) {
      pass(mAO, ao0);
      pass(mAOb, ao1);
    }
    for (let i = 0; i < LV; i++) {
      const s = i ? dn[i - 1] : half;
      mDn.uniforms.src.value = s.texture;
      mDn.uniforms.px.value.set(1 / s.width, 1 / s.height);
      mDn.uniforms.first.value = i ? 0 : 1;
      pass(mDn, dn[i]);
    }
    for (let i = LV - 2; i > 0; i--) {
      const s = i === LV - 2 ? dn[LV - 1] : up[i + 1];
      mUp.uniforms.src.value = s.texture;
      mUp.uniforms.add.value = dn[i].texture;
      mUp.uniforms.px.value.set(1 / s.width, 1 / s.height);
      mUp.uniforms.k.value = 0.62;
      pass(mUp, up[i]);
    }
    mSt.uniforms.src.value = dn[1].texture;
    mSt.uniforms.px.value.set(1 / dn[1].width, 1 / dn[1].height);
    pass(mSt, streak);
    if (lens.y) {
      mDof.uniforms.maxr.value = P.maxBlur;
      pass(mDof, blur);
    }

    F.eye.value.copy(cam.position);
    F.rot.value.setFromMatrix4(cam.matrixWorld);
    inv.copy(vp).invert();
    F.reproj.value.multiplyMatrices(seen ? prev : vp, inv);
    F.mb.value =
      seen && !reduced && lastPos.distanceTo(cam.position) < 1.2
        ? P.shutter * Math.min(2, 0.0167 / Math.max(dt, 0.004))
        : 0;
    prev.copy(vp);
    lastPos.copy(cam.position);
    seen = true;
    F.haze.value.set(
      0.00125,
      0.00108,
      0.00094,
      P.haze * 0.42 * (0.35 + 0.65 * U.house.value),
    );
    F.k.value.set(P.bloom, P.streak, 0, P.ao * (1 - 0.5 * P.room));
    F.expo.value = P.exposure * (1 + 0.1 * P.room);
    F.seed.value = reduced ? 1 : frame++ % 61;
    F.grain.value = P.grain;
    F.vig.value = P.vignette * (1 - 0.35 * P.room);
    F.desat.value = P.desat;
    F.room.value = P.room;
    F.stage.value = P.stage;
    pass(mOut, null);
    R.autoClear = auto;
  }
  return {
    render,
    size,
    P,
    hdr,
    tier(t) {
      ao = !small && t === 0;
      dof = !small && t === 0;
      for (const [k, v] of [
        ["AO", ao],
        ["DOF", dof],
      ])
        if (v) mOut.defines[k] = 1;
        else delete mOut.defines[k];
      mOut.needsUpdate = true;
    },
  };
}
