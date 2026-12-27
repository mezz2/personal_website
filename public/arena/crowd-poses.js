// Crowd poses: small looping clips written as body directions, solved with forward kinematics for each person
// and packed into one half-float texture (row = clip x frame, column = person x bone x 3) that the vertex shaders read.
import * as T from "three";

export const BONES = [
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "clavL",
  "armL",
  "foreL",
  "handL",
  "clavR",
  "armR",
  "foreR",
  "handR",
  "thighL",
  "shinL",
  "footL",
  "thighR",
  "shinR",
  "footR",
];
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17];
const CHILD = {
  armL: "foreL",
  foreL: "handL",
  handL: "fingL",
  armR: "foreR",
  foreR: "handR",
  handR: "fingR",
  thighL: "shinL",
  shinL: "footL",
  footL: "toeL",
  thighR: "shinR",
  shinR: "footR",
  footR: "toeR",
};
export const CLIP = {
  sitA: 0,
  sitB: 1,
  sitLean: 2,
  sitPhone: 3,
  standA: 4,
  standB: 5,
  clap: 6,
  sitClap: 7,
  cheer: 8,
  pump: 9,
  head: 10,
  slump: 11,
  phone: 12,
  sign: 13,
  foam: 14,
  towel: 15,
  wait: 16,
  sitWait: 17,
  scarf: 18,
};
export const NC = 19,
  NF = 16;
// cycles per second, frames kept in the far-crowd atlas (1 or 2), prop held (0 none, 1 foam finger, 2 phone, 3 sign, 4 towel, 5 scarf)
export const RATE = [
  0.16, 0.13, 0.15, 0.12, 0.17, 0.14, 1.9, 1.7, 1.25, 1.4, 0.3, 0.16, 0.2, 0.8,
  0.9, 1.5, 0.5, 0.4, 0.7,
];
export const FRAMES = [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 2, 2, 1, 1, 2];
export const PROP = [0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 1, 4, 0, 0, 5];

const S = Math.sin,
  TAU = Math.PI * 2;
// arm / leg entries are [upper, lower, hand?] directions as [outward, forward, up]
const SITLEG = (w = 0.22, f = 0) => [
    [w, 1, -0.06],
    [w * 0.2, 0.02 + f, -1],
    [0, 1, -0.12],
  ],
  STAND = (w = 0.05, k = 0) => [
    [w, 0.02 + k, -1],
    [w * 0.6, -0.05 - k, -1],
    [0.12, 1, -0.25],
  ];
function pose(c, u) {
  const a = S(u * TAU),
    b = S(u * TAU + 1.3),
    p = {
      hip: [0, 0],
      lean: 0,
      twist: 0,
      tilt: 0,
      nod: 0,
      look: 0,
      cock: 0,
      L: STAND(),
      R: STAND(),
      aL: [
        [0.16, 0.06, -1],
        [0.02, 0.3, -1],
      ],
      aR: [
        [0.16, 0.06, -1],
        [0.02, 0.3, -1],
      ],
    };
  const sit = (l = 0.04) => {
    p.sit = 1;
    p.L = SITLEG(0.2 + l);
    p.R = SITLEG(0.24, 0.1);
  };
  const same = (up, fo, ha) => {
    p.aL = [up, fo, ha];
    p.aR = [up, fo, ha];
  };
  switch (c) {
    case 0:
      sit();
      p.lean = 0.02 + 0.015 * a;
      p.look = 0.14 * b;
      p.aL = [
        [0.2, 0.28, -1],
        [-0.12, 1, -0.32],
        [-0.1, 1, -0.5],
      ];
      p.aR = [
        [0.22, 0.22, -1],
        [-0.2, 1, -0.28],
        [-0.1, 1, -0.5],
      ];
      break;
    case 1:
      sit(0.12);
      p.lean = -0.12 + 0.012 * a;
      p.look = -0.12 * b;
      p.cock = 0.05;
      p.aL = [
        [0.24, 0.42, -1],
        [-1, 0.5, 0.12],
        [-1, 0.3, 0],
      ];
      p.aR = [
        [0.22, 0.46, -1],
        [-1, 0.55, 0.2],
        [-1, 0.2, 0.1],
      ];
      break;
    case 2:
      sit(0.14);
      p.lean = 0.52 + 0.02 * a;
      p.nod = -0.32;
      p.look = 0.1 * b;
      same([0.16, 0.75, -0.8], [-0.42, 0.9, 0.25], [-0.5, 0.8, 0.1]);
      break;
    case 3:
      sit();
      p.lean = 0.12;
      p.nod = 0.36 + 0.03 * a;
      p.aL = [
        [0.14, 0.3, -1],
        [-0.3, 1, 0.3],
        [-0.2, 1, 0.5],
      ];
      p.aR = [
        [0.12, 0.3, -1],
        [-0.28, 1, 0.32],
        [-0.2, 1, 0.5],
      ];
      break;
    case 4:
      p.lean = 0.02 + 0.012 * a;
      p.tilt = 0.03 * b;
      p.look = 0.12 * a;
      p.aL = [
        [0.17, 0.05 + 0.03 * a, -1],
        [0.0, 0.32, -1],
      ];
      p.aR = [
        [0.18, 0.03 - 0.03 * a, -1],
        [-0.02, 0.4, -1],
      ];
      break;
    case 5:
      p.lean = -0.02 + 0.01 * a;
      p.tilt = 0.04;
      p.look = -0.14 * b;
      p.aL = [
        [0.2, 0.4, -1],
        [-1, 0.45, 0.1],
        [-1, 0.2, 0],
      ];
      p.aR = [
        [0.2, 0.44, -1],
        [-1, 0.5, 0.22],
        [-1, 0.1, 0.1],
      ];
      break;
    case 6:
    case 7: {
      const o = 0.5 + 0.5 * Math.cos(u * TAU),
        up = c === 6 ? 0.28 : 0.05;
      if (c === 7) {
        sit();
        p.lean = 0.1;
      } else p.lean = 0.05;
      p.nod = -0.05 + 0.03 * a;
      same(
        [0.1 + 0.16 * o, 0.62, -0.78 + up * 0.7],
        [-0.98 + 0.56 * o, 0.62, 0.42 + up],
        [-0.16 + 0.2 * o, 0.55, 1],
      );
      break;
    }
    case 8: {
      const o = 0.5 + 0.5 * a;
      p.lean = -0.08 + 0.05 * a;
      p.nod = -0.18;
      p.aL = [
        [0.42 + 0.2 * o, 0.12, 1],
        [0.04 - 0.5 * (1 - o), 0.2, 1],
      ];
      p.aR = [
        [0.36 + 0.24 * (1 - o), 0.16, 1],
        [0.06 - 0.5 * o, 0.16, 1],
      ];
      p.L = STAND(0.09, 0.05);
      p.R = STAND(0.09, 0.02);
      break;
    }
    case 9: {
      const o = 0.5 + 0.5 * a;
      p.lean = -0.03 + 0.06 * a;
      p.twist = 0.22;
      p.nod = -0.12;
      p.aR = [
        [0.36, 0.3, 0.55 + 0.6 * o],
        [-0.1, 0.28 * (1 - o), 1],
      ];
      p.aL = [
        [0.4, 0.2, -0.8],
        [-0.3, 0.9, 0.5],
      ];
      break;
    }
    case 10:
      p.lean = -0.05 + 0.02 * a;
      p.nod = -0.1 + 0.04 * b;
      p.look = 0.1 * a;
      same([0.95, 0.25, 0.42], [-0.95, -0.18, 0.72], [-1, -0.1, 0.15]);
      break;
    case 11:
      sit(0.16);
      p.lean = 0.46 + 0.03 * a;
      p.nod = 0.5;
      same([0.18, 0.7, -0.8], [-0.3, 0.45, 0.95], [-0.4, -0.1, 1]);
      break;
    case 12:
      p.lean = -0.03;
      p.look = 0.05 * b;
      same([0.22, 0.85, -0.12], [-0.42, 0.55, 0.92], [-0.12, 0.2, 1]);
      p.nod = -0.06;
      break;
    case 13: {
      const o = 0.06 * a;
      p.lean = -0.04 + 0.03 * a;
      p.nod = -0.08;
      same([0.42, 0.22, 1 + o], [-0.1, 0.12, 1], [0, 0.02, 1]);
      break;
    }
    case 14: {
      p.lean = 0.02;
      p.tilt = 0.1 * a;
      p.nod = -0.12;
      p.aR = [
        [0.34 + 0.3 * a, 0.16, 1],
        [0.1 + 0.42 * a, 0.1, 1],
        [0.1 + 0.5 * a, 0.05, 1],
      ];
      p.aL = [
        [0.34, 0.3, -0.85],
        [-0.6, 0.8, 0.35],
      ];
      break;
    }
    case 15: {
      p.lean = 0.02;
      p.nod = -0.1;
      p.aR = [
        [0.42, 0.2, 0.95],
        [0.3 * Math.cos(u * TAU), 0.3 * a, 1],
        [0.6 * Math.cos(u * TAU), 0.6 * a, 0.8],
      ];
      p.aL = [
        [0.28, 0.15, -0.95],
        [-0.2, 0.7, -0.5],
      ];
      break;
    }
    case 16:
      p.lean = 0.2 + 0.02 * a;
      p.nod = -0.2;
      same([0.3, 0.62, -0.62], [-0.32, 0.5, 1], [-0.35, 0.3, 1]);
      p.L = STAND(0.07, 0.12);
      p.R = STAND(0.07, 0.06);
      p.hip = [0, -0.03];
      break;
    case 17:
      sit(0.08);
      p.lean = 0.4 + 0.02 * a;
      p.nod = -0.28;
      same([0.14, 0.8, -0.55], [-0.42, 0.1, 1], [-0.3, -0.1, 1]);
      break;
    case 18: {
      const o = 0.1 * a;
      p.lean = -0.05;
      p.tilt = 0.1 * a;
      p.nod = -0.1;
      same([0.62, 0.12, 0.9], [0.12 + o, 0.06, 1], [0.1, 0, 1]);
      break;
    }
  }
  return p;
}

const v = (a) => new T.Vector3(...a),
  arc = (from, to) => new T.Quaternion().setFromUnitVectors(from, to),
  eul = (x, y, z) =>
    new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "ZXY"));
// world matrices (already multiplied by the inverse rest translation) for one person and one pose
function solve(J, p) {
  const at = (k) => v(J[k]),
    rest = (k) => at(CHILD[k]).sub(at(k)).normalize(),
    Q = {},
    X = {};
  const half = p.lean * 0.5,
    seat = p.sit ? at("hips").z - 0.53 : 0,
    hipJ = at("hips");
  X.hips = hipJ
    .clone()
    .add(v([0, p.hip[0] - (p.sit ? 0.28 : 0), p.hip[1] - seat]));
  Q.hips = eul(p.sit ? -half * 0.5 : -half * 0.25, 0, 0);
  const child = (k, par, q) => {
    X[k] = at(k).sub(at(par)).applyQuaternion(Q[par]).add(X[par]);
    Q[k] = q;
  };
  child("spine", "hips", eul(-half, p.tilt * 0.5, p.twist * 0.4));
  child("chest", "spine", eul(-p.lean, p.tilt, p.twist));
  child(
    "neck",
    "chest",
    eul(
      -p.lean * 0.7 - p.nod * 0.4,
      p.tilt * 0.5,
      p.twist * 0.5 + p.look * 0.5,
    ),
  );
  child("head", "neck", eul(-p.lean * 0.35 - p.nod, p.cock, p.look));
  for (const s of ["L", "R"]) {
    const m = s === "L" ? -1 : 1,
      dir = (d) => v([d[0] * m, d[1], d[2]]).normalize(),
      A = p["a" + s],
      up = dir(A[0]).applyQuaternion(Q.chest),
      lift = Math.max(0, dir(A[0]).z);
    child(
      "clav" + s,
      "chest",
      Q.chest.clone().multiply(eul(0, -m * (0.12 * lift + 0.42 * lift), 0)),
    );
    const chain = (k, par, d, base) => {
      const pq = Q[par],
        cur = rest(k).applyQuaternion(pq);
      child(
        k,
        par,
        arc(
          cur,
          d
            .clone()
            .applyQuaternion(base || new T.Quaternion())
            .normalize(),
        ).multiply(pq),
      );
    };
    chain("arm" + s, "clav" + s, dir(A[0]), Q.chest);
    chain("fore" + s, "arm" + s, dir(A[1]), Q.chest);
    chain("hand" + s, "fore" + s, dir(A[2] || A[1]), Q.chest);
    // roll the hand (and half the forearm) so the palm faces the right way
    {
      const across = at("idx" + s).sub(at("lit" + s)),
        fing = rest("hand" + s),
        pn = across.cross(fing).normalize().multiplyScalar(m),
        ax = fing
          .clone()
          .applyQuaternion(Q["hand" + s])
          .normalize(),
        now = pn.applyQuaternion(Q["hand" + s]);
      const want = dir(p.palm).applyQuaternion(Q.chest);
      want.addScaledVector(ax, -want.dot(ax));
      if (want.lengthSq() > 0.02) {
        want.normalize();
        let g = Math.atan2(
          new T.Vector3().crossVectors(now, want).dot(ax),
          now.dot(want),
        );
        g = Math.max(-2.2, Math.min(2.2, g));
        Q["hand" + s].premultiply(new T.Quaternion().setFromAxisAngle(ax, g));
        const fa = rest("fore" + s)
          .applyQuaternion(Q["fore" + s])
          .normalize();
        Q["fore" + s].premultiply(
          new T.Quaternion().setFromAxisAngle(fa, g * 0.45),
        );
      }
    }
    const Lg = p[s];
    chain("thigh" + s, "hips", dir(Lg[0]));
    chain("shin" + s, "thigh" + s, dir(Lg[1]));
    chain("foot" + s, "shin" + s, dir(Lg[2]));
  }
  return { X, Q, at };
}

// which way the palms face, per clip: [outward, forward, up]
const PALM = {
  0: [0, -0.2, -1],
  1: [0, -1, 0],
  2: [-1, 0, 0],
  3: [-0.3, -0.8, 0.6],
  4: [-1, 0, 0],
  5: [0, -1, 0],
  6: [-1, -0.1, 0],
  7: [-1, -0.1, 0],
  8: [-0.4, 1, 0],
  9: [-1, 0.2, 0],
  10: [-0.6, -0.8, 0],
  11: [-0.3, -1, 0],
  12: [-0.4, -1, 0],
  13: [-0.3, 1, 0],
  14: [-0.2, 1, 0],
  15: [-0.5, 1, 0],
  16: [-0.8, -0.5, 0],
  17: [-0.9, -0.4, 0],
  18: [-0.2, 1, 0],
};
export function poseTexture(people) {
  const W = people.length * 19 * 3,
    H = NC * (NF + 1),
    out = new Uint16Array(W * H * 4),
    h = T.DataUtils.toHalfFloat,
    M = new T.Matrix4(),
    R = new T.Matrix4(),
    one = v([1, 1, 1]);
  people.forEach((q, pi) => {
    for (let c = 0; c < NC; c++)
      for (let f = 0; f <= NF; f++) {
        const { X, Q, at } = solve(q.joints, {
          ...pose(c, f / NF),
          palm: PALM[c],
        });
        BONES.forEach((b, bi) => {
          const r = at(b);
          M.compose(X[b], Q[b], one).multiply(
            R.makeTranslation(-r.x, -r.y, -r.z),
          );
          const e = M.elements;
          for (let k = 0; k < 3; k++) {
            const o = ((c * (NF + 1) + f) * W + (pi * 19 + bi) * 3 + k) * 4;
            for (let j = 0; j < 4; j++) out[o + j] = h(e[j * 4 + k]);
          }
        });
      }
  });
  const t = new T.DataTexture(out, W, H, T.RGBAFormat, T.HalfFloatType);
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
