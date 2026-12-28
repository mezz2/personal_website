// Crowd layout: the shape of the bowl (rounded rectangle, rows, aisles, seats) and the light every part of it shares.
import * as T from "three";
export const HX = 13.9,
  HY = 7.4,
  R0 = 3,
  SIDE = 16.9,
  FRONT = 10.4;
export const LOW = 22,
  UP = 17,
  UPO = 19.5,
  UPZ = 14.3;
export const lowO = (k) => 0.86 * k,
  lowZ = (k) => 0.18 + 0.34 * k + 0.0065 * k * k,
  upO = (k) => UPO + 0.84 * k,
  upZ = (k) => UPZ + 0.58 * k;
// eight pieces of loop, anticlockwise from the +X straight: straight { base point, tangent, normal, a..b } or corner { centre, angle a..b }
export const PIECES = [];
for (let q = 0; q < 4; q++) {
  const s =
    q % 2 ? { nx: 0, ny: q === 1 ? 1 : -1 } : { nx: q === 0 ? 1 : -1, ny: 0 };
  s.tx = -s.ny;
  s.ty = s.nx;
  const half = q % 2 ? HX : HY,
    d = q % 2 ? FRONT : SIDE,
    in_ = q % 2 ? 2.95 : 2.6,
    mid = q % 2 ? [-8.4] : [];
  PIECES.push({
    straight: 1,
    q,
    ...s,
    cx: s.nx * d,
    cy: s.ny * d,
    a: -half,
    b: half,
    cuts: q % 2 ? [-HX, -8.4, -in_, in_, 8.4, HX] : [-HY, -in_, in_, HY],
  });
  const a0 = (q * Math.PI) / 2;
  PIECES.push({
    q,
    cx: q === 0 || q === 3 ? HX : -HX,
    cy: q < 2 ? HY : -HY,
    a: a0,
    b: a0 + Math.PI / 2,
    cuts: [a0, a0 + Math.PI / 4, a0 + Math.PI / 2],
    fine: [a0 + Math.PI / 8, a0 + (Math.PI * 3) / 8],
  });
}
export const at = (P, s, o) =>
  P.straight
    ? {
        x: P.cx + P.tx * s + P.nx * o,
        y: P.cy + P.ty * s + P.ny * o,
        nx: P.nx,
        ny: P.ny,
      }
    : {
        x: P.cx + Math.cos(s) * (R0 + o),
        y: P.cy + Math.sin(s) * (R0 + o),
        nx: Math.cos(s),
        ny: Math.sin(s),
      };
export const metres = (P, o) => (P.straight ? 1 : R0 + o); // metres along the row per unit of s
export const slot = (P, k, s = 0, pad = 0) =>
  P.straight && P.q === 1 && lowZ(k) < 3.6 && Math.abs(s) < 2.4 + pad;
export const cutsFor = (P, o) =>
  P.straight || o < 7 ? P.cuts : [...P.cuts, ...P.fine].sort((x, y) => x - y);

let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// The arena light as seen from the stands: warm bounce off the court, cooler spill from the rig, a little LED glow. All of it fades with distance and follows the house lights.
export const LIGHT = /* glsl */ `
uniform float uHouse, uTime, uExcite; uniform vec3 uFocus;
float hash1(float n){ return fract(sin(n*12.9898)*43758.5453); }
vec3 arenaLight(vec3 p, vec3 n, float ao){
  vec3 c=vec3(clamp(p.x,-11.,11.)*.72,clamp(p.y,-6.,6.)*.72,.8), L=c-p; float d=length(L); L/=d;
  float fall=1./(1.+pow(d/14.,2.)), wrap=max(0.,dot(n,L)*.88+.12);
  vec3 key=vec3(1.,.77,.55)*wrap*fall*1.42;
  vec3 up=normalize(vec3(-p.xy*.018,1.)); float top=max(0.,dot(n,up)); vec3 rig=vec3(.62,.72,1.)*top*top*(.09+.30*fall);
  vec3 led=vec3(1.,.42,.10)*(.035+.03*max(0.,-dot(n,normalize(vec3(p.xy,0.)))))*(1.+uExcite*.5);
  float h=mix(.26,1.,uHouse);
  return (key*ao*h + rig*h*mix(.5,1.,ao) + led*ao + vec3(.012,.010,.013)*ao);
}
vec3 haze(vec3 c, vec3 p){ float d=length(cameraPosition-p); return mix(vec3(.020,.0145,.0135)*(.5+.5*uHouse),c,exp(-d*.0105)); }
`;
export const TAIL =
  "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
