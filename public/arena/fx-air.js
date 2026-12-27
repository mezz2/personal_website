// fx-air: beams from the roof rig and dust drifting through them. Two draw calls on layer 1, so the floor's mirror skips them.
import * as T from "three";
const TM =
  "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}";

export function createAir({ scene, cam, R, U, quality: { small, reduced } }) {
  cam.layers.enable(1);
  const add = {
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  };
  const beams = [];
  for (const y of [-1, 1])
    for (const x of [-1.5, -0.5, 0.5, 1.5])
      beams.push([
        x * 8.2,
        y * 10.5,
        25.5,
        x * 6 + (x > 0 ? 1.4 : -1.4),
        -y * 0.6,
      ]);
  const g = new T.InstancedBufferGeometry(),
    q = new T.PlaneGeometry(2, 1);
  g.index = q.index;
  g.attributes = { ...q.attributes };
  g.instanceCount = beams.length;
  g.setAttribute(
    "a",
    new T.InstancedBufferAttribute(
      new Float32Array(beams.flatMap((b) => [b[0], b[1], b[2]])),
      3,
    ),
  );
  g.setAttribute(
    "b",
    new T.InstancedBufferAttribute(
      new Float32Array(beams.flatMap((b, i) => [b[3], b[4], 0.4, i * 1.7])),
      4,
    ),
  );
  const BU = { t: U.t, k: { value: 1 }, hot: { value: 0 } };
  const shafts = new T.Mesh(
    g,
    new T.ShaderMaterial({
      ...add,
      side: T.DoubleSide,
      uniforms: BU,
      vertexShader: `attribute vec3 a; attribute vec4 b; uniform float t; varying vec2 q; varying float id,f; void main(){ q=vec2(position.x,1.-uv.y); id=b.w; vec3 e=b.xyz; vec3 d=normalize(e-a),p=mix(a,e,q.y),v=normalize(p-cameraPosition),n=normalize(cross(d,v)); float w=mix(.35,3.3,q.y); f=smoothstep(.02,.35,length(cross(d,v)))*smoothstep(2.,7.,length(p-cameraPosition)); gl_Position=projectionMatrix*viewMatrix*vec4(p+n*q.x*w,1.); }`,
      fragmentShader:
        `uniform float t,k,hot; varying vec2 q; varying float id,f; void main(){ float x=q.x*q.x,a=exp(-x*3.6)*(1.-x); float y=q.y; float fall=smoothstep(0.,.03,y)*(.10+.90*exp(-y*3.4))*smoothstep(1.,.62,y); float drift=.84+.16*sin(y*7.-t*.21+id)*sin(q.x*3.+t*.13+id*2.); vec3 c=mix(vec3(1.,.90,.76),vec3(1.,.46,.13),hot*.7); gl_FragColor=vec4(c*a*fall*drift*f*k,1.);` +
        TM,
    }),
  );
  shafts.frustumCulled = false;
  shafts.renderOrder = 30;
  shafts.layers.set(1);
  scene.add(shafts);

  const n = small ? 90 : 420,
    pg = new T.BufferGeometry(),
    r = new Float32Array(n * 3),
    s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    r.set([Math.random(), Math.random(), Math.random()], i * 3);
    s.set([Math.random(), Math.random()], i * 2);
  }
  pg.setAttribute("position", new T.BufferAttribute(r, 3));
  pg.setAttribute("s", new T.BufferAttribute(s, 2));
  const DU = { t: U.t, px: { value: 900 }, k: { value: 1 }, house: U.house };
  const dust = new T.Points(
    pg,
    new T.ShaderMaterial({
      ...add,
      uniforms: DU,
      vertexShader: `attribute vec2 s; uniform float t,px; varying float a,soft; void main(){ vec3 box=vec3(9.,9.,5.),d=vec3(sin(t*.11+s.x*40.)*.35+t*.035,cos(t*.09+s.y*50.)*.35,t*(.018+.03*s.x)); vec3 p=(fract(position+(d-cameraPosition)/box)-.5)*box+cameraPosition; vec4 e=viewMatrix*vec4(p,1.); float z=-e.z; vec3 h=(p-vec3(0.,0.,5.))/vec3(17.,11.,9.); float lit=exp(-dot(h,h)*.9); float tw=.55+.45*sin(t*(.6+s.y)+s.x*60.); float blur=clamp(abs(z-3.2)*.0022,0.,.007); float size=.0035+.004*s.y+blur; a=smoothstep(.35,.9,z)*smoothstep(4.6,3.2,z)*lit*tw*min(1.,.000028/(size*size)); soft=blur/size; gl_Position=projectionMatrix*e; gl_PointSize=clamp(size*px/z,1.,26.); }`,
      fragmentShader:
        `uniform float k,house; varying float a,soft; void main(){ float d=length(gl_PointCoord-.5)*2.; float m=mix(exp(-d*d*4.),smoothstep(1.,.75,d)*(.6+.4*d),soft); if(m*a<.004) discard; gl_FragColor=vec4(vec3(1.,.84,.64)*m*a*k*house,1.);` +
        TM,
    }),
  );
  dust.frustumCulled = false;
  dust.renderOrder = 31;
  dust.layers.set(1);
  scene.add(dust);
  let hot = 0;
  return {
    make() {
      hot = reduced ? 0.3 : 1;
    },
    size(h) {
      DU.px.value = h;
    },
    own: true,
    tick(dt) {
      hot *= Math.exp(-dt * 1.3);
      BU.hot.value = hot;
      const y = cam.position.y,
        inside = T.MathUtils.smoothstep(y, 14, 21);
      BU.k.value =
        0.052 *
        (1 - inside) *
        (0.4 + 0.6 * U.house.value) *
        (this.own ? 1 + hot * 1.8 : hot * 1.6);
      shafts.visible = inside < 1 && BU.k.value > 0.001;
      DU.px.value =
        R.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
      DU.k.value = 0.75;
      dust.visible = inside < 1;
    },
    tier(t) {
      g.instanceCount = t ? 4 : beams.length;
      pg.setDrawRange(0, t ? n >> 1 : n);
    },
  };
}
