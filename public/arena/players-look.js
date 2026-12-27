// Materials for the players: skin with soft light wrap and sweat, jersey cloth with baked folds and numbers, shell hair. Used by players.js.
export async function makeMaterials(ctx, decal) {
  const f3 = (a) => a.map((v) => v.toFixed(5)).join(),
    NUM = { front: decal.front.map(f3), back: decal.back.map(f3) },
    WY = decal.wy;
  const { T, quality, load } = ctx,
    small = quality.small;
  const half = (t) => {
    if (!small) return t;
    const im = t.image,
      c = document.createElement("canvas");
    c.width = im.width / 2;
    c.height = im.height / 2;
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const o = new T.CanvasTexture(c);
    o.colorSpace = t.colorSpace;
    o.anisotropy = 4;
    t.dispose();
    return o;
  };
  const [ka, kb, kn, sa, sb, sc] = (
    await Promise.all([
      load.tex("players-kit-a.webp"),
      load.tex("players-kit-b.webp"),
      load.tex("players-kit-n.webp", false),
      load.tex("players-skin-a.webp"),
      load.tex("players-skin-b.webp"),
      load.tex("players-skin-c.webp"),
    ])
  ).map(half);
  const skins = { a: sa, b: sb, c: sc },
    kits = { a: ka, b: kb };
  // digits 0-9 in the pixel font
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 64;
  const x = c.getContext("2d");
  x.fillStyle = "#000";
  x.fillRect(0, 0, 640, 64);
  x.fillStyle = "#fff";
  x.font = '64px "Press Start 2P",monospace';
  x.textBaseline = "top";
  for (let i = 0; i < 10; i++) x.fillText(String(i), i * 64 + 4, 4);
  const digits = new T.CanvasTexture(c);
  digits.generateMipmaps = true;
  digits.minFilter = T.LinearMipmapLinearFilter;
  digits.anisotropy = 4;
  const rim = { value: new T.Vector3(1.25, 1.22, 1.3) },
    bounce = { value: new T.Vector3(0.27, 0.172, 0.1) }; // rim from the rafters, warm bounce off the maple
  const RIMGLSL = `{ vec3 vN=normalize(normal), vV=normalize(vViewPosition); float fr=pow(1.-saturate(dot(vN,vV)),3.2); vec3 wN=inverseTransformDirection(vN,viewMatrix); outgoingLight+=diffuseColor.rgb*uRim*fr*saturate(wN.z*.8+.35)*RIMK+uRim*fr*.022*saturate(wN.z+.3)*RIMK; outgoingLight+=diffuseColor.rgb*uBounce*(.62-.38*wN.z); }`;
  const wrapLight = (s) =>
    s.replace(
      "#include <lights_physical_pars_fragment>",
      T.ShaderChunk.lights_physical_pars_fragment.replace(
        "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );",
        "vec3 wrapD=saturate((vec3(dot(geometryNormal,directLight.direction))+vec3(.42,.16,.09))/(1.+vec3(.42,.16,.09))); reflectedLight.directDiffuse += wrapD*directLight.color * BRDF_Lambert( material.diffuseColor );",
      ),
    );
  function skin(build, tint) {
    const m = new T.MeshStandardMaterial({
      map: skins[build],
      color: tint,
      roughness: 0.52,
      metalness: 0,
      envMapIntensity: 0.85,
    });
    m.onBeforeCompile = (s) => {
      s.uniforms.uRim = rim;
      s.uniforms.uBounce = bounce;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvRest=position;",
        );
      s.fragmentShader = wrapLight(s.fragmentShader)
        .replace(
          "#include <common>",
          `#include <common>
        varying vec3 vRest; uniform vec3 uRim,uBounce; float h3(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453); }
        float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `float eyeM=step(vMapUv.x,.08)*step(.56,vMapUv.y)*step(vMapUv.y,.64); float sweat=n3(vRest*9.)*.6+n3(vRest*34.)*.4; float roughnessFactor=mix(mix(.64,.37,smoothstep(.35,.72,sweat)),.12,eyeM); roughnessFactor=mix(.92,roughnessFactor,max(eyeM,smoothstep(.012,.05,dot(diffuseColor.rgb,vec3(.33)))));`,
        )
        .replace(
          "#include <opaque_fragment>",
          RIMGLSL.replaceAll("RIMK", "1.15") + "\n#include <opaque_fragment>",
        );
    };
    m.customProgramCacheKey = () => "pl-skin";
    return m;
  }
  function kit(team, num) {
    const m = new T.MeshStandardMaterial({
        map: kits[team],
        normalMap: kn,
        normalScale: new T.Vector2(1.15, 1.15),
        roughness: 0.74,
        metalness: 0,
        side: T.DoubleSide,
        envMapIntensity: 0.8,
      }),
      d = String(num),
      u = {
        dg: { value: digits },
        dn: { value: new T.Vector3(+d[0], d[1] ? +d[1] : 0, d.length) },
        dc: { value: new T.Color(team === "a" ? 0xfff0de : 0xecf6ff) },
        ds: { value: new T.Color(team === "a" ? 0x0c0a0b : 0x3f7fd6) },
      };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uRim: rim, uBounce: bounce });
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
        uniform vec3 uRim,uBounce; uniform sampler2D dg; uniform vec3 dn,dc,ds;
        float dl; float dig(vec2 p,float h){ float w=h*dn.z*.98; vec2 q=vec2(p.x/h+dn.z*.49,p.y/h+.5); if(q.x<0.||q.x>=dn.z*.98||q.y<0.||q.y>=1.) return 0.; float i=floor(q.x/.98), f=(q.x-i*.98)/.98; float n=i<.5?dn.x:dn.y; return textureLod(dg,vec2((n+clamp(f,.03,.97))/10.,q.y),dl).r; } float dl0(vec2 u,float h){ return clamp(log2(max(length(dFdx(u)),length(dFdy(u)))*1.5/h*64.),0.,5.); }`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
        dl=dl0(vMapUv,.15); if(vMapUv.y>.56&&vMapUv.x<.715){ vec3 q=vec3(vMapUv,1.); float a,b; vec2 p;
          if(vMapUv.x<.36){ p=vec2(dot(q,vec3(${NUM.front[0]})),dot(q,vec3(${NUM.front[1]}))-${(WY - 0.125).toFixed(4)}); float h=dn.z>1.5?.118:.135; a=dig(p,h); b=dig(p-vec2(.005,-.005),h); }
          else { p=vec2(-dot(q,vec3(${NUM.back[0]})),dot(q,vec3(${NUM.back[1]}))-${(WY - 0.065).toFixed(4)}); float h=dn.z>1.5?.148:.20; a=dig(p,h); b=dig(p-vec2(.0065,-.0065),h); }
          float sh=.62+.38*dot(diffuseColor.rgb,vec3(.6,.5,.2)); diffuseColor.rgb=mix(diffuseColor.rgb,ds,smoothstep(.35,.65,b)); diffuseColor.rgb=mix(diffuseColor.rgb,dc*min(1.,sh+.2),smoothstep(.35,.65,a)); }
        if(!gl_FrontFacing) diffuseColor.rgb*=.35;`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=roughness; if(vMapUv.x>.722&&vMapUv.y>.45) roughnessFactor=.46;",
        )
        .replace(
          "#include <opaque_fragment>",
          RIMGLSL.replaceAll("RIMK", ".9") + "\n#include <opaque_fragment>",
        );
    };
    m.customProgramCacheKey = () => "pl-kit";
    return m;
  }
  function hair({ len }, color) {
    // a clean cropped mesh that rises out of the painted hairline, with curls in the normals
    const m = new T.MeshStandardMaterial({
        color,
        roughness: 0.95,
        metalness: 0,
        envMapIntensity: 0.35,
      }),
      u = { hl: { value: len } };
    const N =
      "float h3(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }";
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uRim: rim, uBounce: bounce });
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float grow; uniform float hl; varying vec3 vH;\n" +
            N,
        )
        .replace(
          "#include <begin_vertex>",
          "float g=smoothstep(.12,1.,grow); vec3 transformed=position+normal*(-.0035*(1.-g)+hl*g*(.8+.45*n3(position*95.))); vH=transformed;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 uRim,uBounce; varying vec3 vH;\n" +
            N,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `vec3 q=vH*230.; float n0=n3(q),px=length(fwidth(q)),k=smoothstep(1.6,.4,px); vec3 gr=vec3(n3(q+vec3(.35,0,0))-n0,n3(q+vec3(0,.35,0))-n0,n3(q+vec3(0,0,.35))-n0); normal=normalize(normal-(viewMatrix*vec4(gr,0.)).xyz*1.0*k); diffuseColor.rgb*=mix(1.,.62+.76*n0,k);`,
        )
        .replace(
          "#include <lights_physical_fragment>",
          "#include <lights_physical_fragment>",
        )
        .replace(
          "#include <opaque_fragment>",
          RIMGLSL.replaceAll("RIMK", ".7") + "\n#include <opaque_fragment>",
        );
    };
    m.customProgramCacheKey = () => "pl-hair";
    return m;
  }
  return {
    player: ({ team, num, tint, build }) => ({
      skin: skin(build, tint),
      kit: kit(team, num),
    }),
    hair,
  };
}
