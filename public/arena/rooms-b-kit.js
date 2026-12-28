// Shared kit for the control room and the draft theatre: compressed meshes, light-mapped materials,
// a reflection probe per room, live screens and tappable planes.
import { asset } from "./assets.js";
import * as T from "three";
export { T };
import { unzlibSync } from "three/addons/libs/fflate.module.js";

export const V = (x, y, z) => new T.Vector3(x, y, z);
export const PX = '"Press Start 2P",monospace';
export const OR = "#ff8c2e",
  BL = "#4a9bff",
  WH = "#fff0e1",
  DIM = "#a79c90";
export const canvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
};
export const text = (x, s, px, py, size, col = WH, al = "left") => {
  x.font = `${size}px ${PX}`;
  x.textAlign = al;
  x.textBaseline = "top";
  x.fillStyle = col;
  x.fillText(s, px, py);
};
export const ctex = (c) => {
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
export const OUT =
  "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";

// meshes: 9 delta-coded u16 columns per vertex, then indices (src/rooms-b/lib.py writes them)
export async function loadRoom(url) {
  const j = await fetch(asset(url)).then((r) => {
      if (!r.ok) throw Error(url + " " + r.status);
      return r.json();
    }),
    s = atob(j.bin),
    z = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  const raw = unzlibSync(z),
    out = [];
  for (const m of j.meshes) {
    const n = m.n,
      tot = n * 9 + m.c * (m.b ? 2 : 1),
      lo = m.a,
      hi = m.a + tot;
    let q = 0;
    const col = (len) => {
      const a = new Uint16Array(len);
      let v = 0;
      for (let i = 0; i < len; i++, q++) {
        v = (v + raw[lo + q] + raw[hi + q] * 256) & 65535;
        a[i] = v;
      }
      return a;
    };
    const C = Array.from({ length: 9 }, () => col(n)),
      I = col(m.c),
      I2 = m.b ? col(m.c) : null,
      p = new Float32Array(n * 3),
      nr = new Int8Array(n * 4),
      tu = new Uint16Array(n * 2),
      lu = new Uint16Array(n * 2);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++)
        p[i * 3 + k] = m.o[k] + (C[k][i] / 65535) * m.s[k];
      nr[i * 4] = (C[3][i] << 24) >> 24;
      nr[i * 4 + 1] = (C[3][i] << 16) >> 24;
      nr[i * 4 + 2] = (C[4][i] << 24) >> 24;
      tu[i * 2] = C[5][i];
      tu[i * 2 + 1] = C[6][i];
      lu[i * 2] = C[7][i];
      lu[i * 2 + 1] = C[8][i];
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(p, 3));
    g.setAttribute(
      "normal",
      new T.InterleavedBufferAttribute(
        new T.InterleavedBuffer(nr, 4),
        3,
        0,
        true,
      ),
    );
    g.setAttribute("tuv", new T.BufferAttribute(tu, 2, true));
    g.setAttribute("luv", new T.BufferAttribute(lu, 2, true));
    let ix = I;
    if (I2) {
      ix = new Uint32Array(m.c);
      for (let i = 0; i < m.c; i++) ix[i] = I[i] + I2[i] * 65536;
    }
    g.setIndex(new T.BufferAttribute(ix, 1));
    g.computeBoundingSphere();
    out.push({ group: m.g, mat: m.m, geo: g, u: m.u });
  }
  return { ...j, meshes: out, bin: null };
}
export function place(e, material) {
  const m = new T.Mesh(e.geo, material);
  m.matrixAutoUpdate = false;
  m.name = e.group + ":" + e.mat;
  return m;
}

// A standard material lit only by baked light, the room's own probe, live spots and mirrored screens.
// The arena's sun-like lights are switched off for it, so nothing leaks through the walls.
export function litFactory(room) {
  // room: { a, b (light textures by group), ka, kb, gain: [Color x3], base: Color, box: [min, max], probeAt, env, wall: {tex, y, x0, x1, z0, z1} | null, spots: [] , screens: [] }
  const chunk = T.ShaderChunk.lights_fragment_begin
    .replaceAll("NUM_DIR_LIGHTS", "0")
    .replaceAll("NUM_POINT_LIGHTS", "0")
    .replaceAll("NUM_SPOT_LIGHTS", "0")
    .replaceAll("NUM_RECT_AREA_LIGHTS", "0")
    .replaceAll("NUM_HEMI_LIGHTS", "0");
  const NS = room.spots?.length || 0,
    NM = room.mirrors?.length || 0;
  const shared = {
    uBase: { value: room.base },
    uGain: { value: room.gain },
    uB0: { value: room.box[0] },
    uB1: { value: room.box[1] },
    uPr: { value: room.probeAt },
    uEnvOn: { value: 0 },
  };
  if (NS)
    Object.assign(shared, {
      uSP: { value: room.spots.map((s) => s.p) },
      uSD: { value: room.spots.map((s) => s.d) },
      uSC: { value: room.spots.map((s) => s.c) },
      uSK: { value: room.spots.map((s) => s.k) },
    });
  if (NM)
    Object.assign(shared, {
      uMT: { value: room.mirrors[0].tex },
      uMM: { value: room.mirrors.map((m) => m.inv) },
      uMG: { value: room.mirrors.map((m) => m.g) },
      uMR: { value: room.mirrors.map((m) => m.r) },
    });
  const list = [];
  const make = (group, o = {}) => {
    const {
        det,
        scale = 1,
        bump = 1,
        tint = 1,
        mirror = 0,
        spec = 1,
        uv = 1,
        inst = false,
        ...std
      } = o,
      L = room.light[group];
    const m = new T.MeshStandardMaterial({ roughness: 0.6, ...std }),
      un = {
        ...shared,
        uLA: { value: L.a },
        uLB: { value: L.b },
        uKA: { value: L.k.a * Math.PI },
        uKB: { value: V(...L.k.b).multiplyScalar(Math.PI) },
        uDet: { value: det || null },
        uDK: { value: V(scale * uv, bump, tint) },
        uMir: { value: mirror },
        uSpec: { value: spec },
      };
    m.userData.un = un;
    list.push(m);
    m.defines = {
      ...m.defines,
      ...(det ? { DET: 1 } : {}),
      ...(mirror && NM ? { MIR: NM } : {}),
      ...(NS ? { SPOTS: NS } : {}),
      ...(inst ? { INST: 1 } : {}),
    };
    m.customProgramCacheKey = () => "rb" + JSON.stringify(m.defines) + NS + NM;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, un);
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\nattribute vec2 tuv; attribute vec2 luv; varying vec2 vT; varying vec2 vL; varying vec3 vWp;\n#ifdef INST\nattribute vec4 lofs;\n#endif`,
        )
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>\nvT=tuv; vL=luv; vec4 wq=vec4(transformed,1.);\n#ifdef INST\nvL=luv*lofs.zw+lofs.xy; vT+=lofs.xy*7.;\n#endif\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(modelMatrix*wq).xyz;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
        varying vec2 vT; varying vec2 vL; varying vec3 vWp; uniform sampler2D uLA,uLB; uniform float uKA,uMir,uSpec,uEnvOn; uniform vec3 uKB,uBase,uB0,uB1,uPr,uDK; uniform vec3 uGain[3];
        #ifdef DET
        uniform sampler2D uDet; vec3 dt;
        #endif
        #ifdef SPOTS
        uniform vec3 uSP[SPOTS],uSD[SPOTS],uSC[SPOTS]; uniform vec2 uSK[SPOTS];
        #endif
        #ifdef MIR
        uniform sampler2D uMT; uniform mat4 uMM[MIR]; uniform vec4 uMR[MIR]; uniform vec3 uMG[MIR];
        #endif`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
        #ifdef DET
        dt=texture2D(uDet,vT*uDK.x).rgb; diffuseColor.rgb*=mix(1.,dt.b*2.,uDK.z);
        #endif`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
        #ifdef DET
        roughnessFactor=clamp(roughnessFactor*mix(1.,1.7-dt.b*1.4,uDK.z),.05,1.);
        #endif`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
        #ifdef DET
        { vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vT),s1=dFdy(vT); vec3 a1=cross(q1,normal),a0=cross(normal,q0); vec3 tt=a1*s0.x+a0*s1.x,bb=a1*s0.y+a0*s1.y; float dd=max(dot(tt,tt),dot(bb,bb)); float k=dd==0.?0.:inversesqrt(dd); vec2 dn=(dt.rg*2.-1.)*uDK.y; normal=normalize(normal+(tt*dn.x+bb*dn.y)*k); }
        #endif`,
        )
        .replace("#include <lights_fragment_begin>", chunk)
        .replace(
          "#include <lights_fragment_maps>",
          `
        { vec3 lb=texture2D(uLB,vL).rgb*uKB; vec3 lit=texture2D(uLA,vL).rgb*uBase*uKA+lb.r*uGain[0]+lb.g*uGain[1]+lb.b*uGain[2]; irradiance+=lit;
          vec3 wn=inverseTransformDirection(geometryNormal,viewMatrix);
          #ifdef SPOTS
          for(int i=0;i<SPOTS;i++){ vec3 d=uSP[i]-vWp; float l=length(d); d/=l; float c=smoothstep(uSK[i].x,uSK[i].y,dot(-d,uSD[i])); irradiance+=uSC[i]*c*max(0.,dot(wn,d)); }
          #endif
          vec3 rv=reflect(-geometryViewDir,geometryNormal); rv=normalize(mix(rv,geometryNormal,material.roughness*material.roughness)); rv=inverseTransformDirection(rv,viewMatrix);
          vec3 e1=(uB1-vWp)/rv,e0=(uB0-vWp)/rv,em=max(e0,e1); vec3 pr=vWp+rv*max(0.,min(min(em.x,em.y),em.z))-uPr; float occ=mix(.22,1.,smoothstep(0.,.9,dot(lit,vec3(.33))));
          vec3 rad=vec3(0.); float mk=0.;
          #ifdef ENVMAP_TYPE_CUBE_UV
          rad=textureCubeUV(envMap,pr,material.roughness).rgb*uEnvOn;
          #endif
          #ifdef MIR
          for(int i=0;i<MIR;i++){ vec3 o=(uMM[i]*vec4(vWp,1.)).xyz,dr=(uMM[i]*vec4(rv,0.)).xyz; if(o.z>0.&&dr.z<0.){ float t=-o.z/dr.z; vec2 h=o.xy+dr.xy*t; float sp=.012+material.roughness*t*.34; vec2 ed=smoothstep(vec2(-sp),vec2(sp),.5*vec2(1.)-abs(h-.5)); vec2 uvm=uMR[i].xy+clamp(h,0.,1.)*uMR[i].zw; rad=mix(rad,textureLod(uMT,uvm,clamp(log2(sp*700.*uMR[i].z),0.,8.)).rgb*uMG[i],ed.x*ed.y*uMir); mk=max(mk,ed.x*ed.y*uMir); } }
          #endif
          radiance+=rad*mix(occ,1.,mk)*uSpec; }`,
        );
    };
    return m;
  };
  make.useEnv = (env) => {
    shared.uEnvOn.value = 1;
    for (const m of list) {
      m.envMap = env;
      m.needsUpdate = true;
    }
  };
  return make;
}

// one 256 px picture of the room from its middle, blurred for every roughness
export function probe(R, scene, at, hide = []) {
  const rt = new T.WebGLCubeRenderTarget(256, {
      type: T.HalfFloatType,
      generateMipmaps: false,
    }),
    c = new T.CubeCamera(0.1, 60, rt),
    pm = new T.PMREMGenerator(R),
    was = hide.map((o) => o.visible);
  hide.forEach((o) => (o.visible = false));
  c.position.copy(at);
  scene.add(c);
  c.updateMatrixWorld(true);
  const sh = R.shadowMap.autoUpdate;
  R.shadowMap.autoUpdate = false;
  c.update(R, scene);
  R.shadowMap.autoUpdate = sh;
  hide.forEach((o, i) => (o.visible = was[i]));
  scene.remove(c);
  const env = pm.fromCubemap(rt.texture);
  rt.dispose();
  pm.dispose();
  return env.texture;
}

// many small screens as one mesh. every quad carries: cell (what it shows) and its place on the wall
export function quads(list, wallRect) {
  const p = [],
    uv = [],
    a = [],
    w = [],
    ix = [],
    M = new T.Matrix4(),
    v = V(0, 0, 0);
  list.forEach((s, k) => {
    M.fromArray(s.m);
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      v.set((x - 0.5) * s.w, (y - 0.5) * s.h, 0).applyMatrix4(M);
      p.push(v.x, v.y, v.z);
      uv.push(x, y);
      a.push(s.kind ?? 0, s.seed ?? k, s.w / s.h, s.wall ? 1 : 0);
      w.push(
        wallRect ? (v.x - wallRect.x0) / (wallRect.x1 - wallRect.x0) : 0,
        wallRect ? (v.z - wallRect.z0) / (wallRect.z1 - wallRect.z0) : 0,
      );
    }
    const o = k * 4;
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("info", new T.Float32BufferAttribute(a, 4));
  g.setAttribute("wuv", new T.Float32BufferAttribute(w, 2));
  g.setIndex(ix);
  return g;
}

// taps and drags on flat things in the room, independent of the page's own buttons
export function pointer(ctx, isOn) {
  const el = ctx.R.domElement,
    ray = new T.Raycaster(),
    q = new T.Vector2(),
    pads = [];
  let held = null,
    over = false;
  const hit = (e) => {
    const b = el.getBoundingClientRect();
    q.set(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      1 - ((e.clientY - b.top) / b.height) * 2,
    );
    ray.setFromCamera(q, ctx.cam);
    let best = null;
    for (const p of pads) {
      if (p.off?.()) continue;
      const h = ray.intersectObject(p.mesh, false)[0];
      if (h && (!best || h.distance < best.h.distance)) best = { p, h };
    }
    return best;
  };
  el.addEventListener("pointerdown", (e) => {
    if (!isOn()) return;
    const b = hit(e);
    if (!b) return;
    held = b.p;
    b.p.down?.(b.h.uv, b.h.point);
    if (b.p.move) el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (!isOn()) {
      if (over) {
        el.style.cursor = "";
        over = false;
      }
      return;
    }
    const b = hit(e);
    if (held?.move && b?.p === held) held.move(b.h.uv, b.h.point);
    const c = !!b && (b.p.hover ? b.p.hover(b.h.uv) !== false : true);
    if (c !== over) {
      over = c;
      el.style.cursor = c ? "pointer" : "";
    }
  });
  addEventListener("pointerup", () => {
    held?.up?.();
    held = null;
  });
  return pads;
}
