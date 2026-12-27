// Players: ten skinned athletes in team kit. All motion is authored here as key tracks on hips, spine, feet, hands and ball,
// then solved with inverse kinematics, so shoes stay planted and hands stay on the ball. Meshes and textures are built by src/players.
import { RIG, CLIPS, sample, KEYS, K } from "./players-moves.js";
import { makeMaterials } from "./players-look.js";

const S = { hidden: 0, ready: 1, shooting: 2, released: 3, react: 4 };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  mix = (a, b, k) => a + (b - a) * k;

export async function createPlayers(ctx) {
  const { T, scene, RIM, RB, FT, shotPos, quality } = ctx,
    small = quality.small,
    V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const data = await ctx.load.json("players.json"),
    meta = data.meta,
    look = await makeMaterials(ctx, meta.decal);
  const raw = Uint8Array.from(atob(data.b64), (c) => c.charCodeAt(0)).buffer;
  const TY = { i2: Int16Array, u2: Uint16Array, u1: Uint8Array, i1: Int8Array },
    get = ([o, n, t]) => new TY[t](raw, o, n);

  // ---- geometry
  const names = meta.names,
    ID = Object.fromEntries(names.map((n, i) => [n, i])),
    NB = names.length;
  const geoCache = {};
  function bodyGeo(build, lod, part, wear) {
    const key = [build, lod, part, wear].join();
    if (geoCache[key]) return geoCache[key];
    const L = meta.lods[lod],
      q = L[part],
      b = L["b_" + build],
      g = new T.BufferGeometry(),
      src = get(b[part === "skin" ? "sp" : "kp"]),
      pos = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++)
      pos[i] =
        (src[i] / 32767) * 2.5 + (i % 3 === 1 ? meta.builds[build].lift : 0);
    if (part === "skin" && wear) {
      // tuck the arm or legs in under a sleeve or tights
      const n = get(b.sn),
        j = get(q.j),
        w = get(q.w),
        J = meta.builds[build].J,
        y = (k) => J[ID[k] * 3 + 1] + meta.builds[build].lift,
        bones = [
          ...(wear.includes("sleeve") ? ["armTR", "foreR", "foreTR"] : []),
          ...(wear.includes("tights")
            ? ["thighL", "thighR", "shinL", "shinR"]
            : []),
        ].map((k) => ID[k]);
      for (let i = 0; i < pos.length / 3; i++) {
        let a = 0;
        for (let k = 0; k < 4; k++)
          if (bones.includes(j[i * 4 + k])) a += w[i * 4 + k] / 255;
        if (a > 0.5)
          for (let k = 0; k < 3; k++)
            pos[i * 3 + k] -=
              (n[i * 3 + k] / 127) * 0.009 * Math.min(1, (a - 0.5) * 4);
      }
    }
    {
      // keep the thigh clear of the loose shorts when the knee comes up
      const n = get(b[part === "skin" ? "sn" : "kn"]),
        slim = (i) => {
          const y = pos[i * 3 + 1] - meta.builds[build].lift,
            k =
              Math.min(1, Math.max(0, (y - 0.6) / 0.07)) *
              (Math.abs(pos[i * 3]) < 0.33 && y < 0.9 ? 0.014 : 0);
          pos[i * 3] -= (n[i * 3] / 127) * k;
          pos[i * 3 + 2] -= (n[i * 3 + 2] / 127) * k;
        };
      if (part === "skin") for (let i = 0; i < pos.length / 3; i++) slim(i);
      else {
        const [o, c] = q.groups.tights;
        new Set(get(q.i).subarray(o, o + c)).forEach(slim);
      }
    }
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute(
      "normal",
      new T.BufferAttribute(get(b[part === "skin" ? "sn" : "kn"]), 3, true),
    );
    g.setAttribute("uv", new T.BufferAttribute(get(q.uv), 2, true));
    g.setAttribute("skinIndex", new T.Uint8BufferAttribute(get(q.j), 4));
    g.setAttribute("skinWeight", new T.BufferAttribute(get(q.w), 4, true));
    let ix = get(q.i);
    if (part === "kit") {
      const out = [];
      for (const k of wear.split(" ")) {
        const [o, n] = q.groups[k];
        for (let i = o; i < o + n; i++) out.push(ix[i]);
      }
      ix = new Uint16Array(out);
    }
    g.setIndex(new T.BufferAttribute(ix, 1));
    return (geoCache[key] = g);
  }
  function hairGeo(build) {
    const key = "hair" + build;
    if (geoCache[key]) return geoCache[key];
    const b = meta.builds[build],
      p = get(b.hp),
      g = new T.BufferGeometry(),
      P = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++)
      P[i] = (p[i] / 32767) * 2.5 + (i % 3 === 1 ? b.lift : 0);
    g.setAttribute("position", new T.BufferAttribute(P, 3));
    g.setAttribute("normal", new T.BufferAttribute(get(b.hn), 3, true));
    g.setAttribute("grow", new T.BufferAttribute(get(meta.hair.len), 1, true));
    g.setIndex(new T.BufferAttribute(get(meta.hair.i), 1));
    return (geoCache[key] = g);
  }

  // ---- one player
  const root = new T.Group();
  scene.add(root);
  const X = V(1, 0, 0),
    Y = V(0, 1, 0),
    Z = V(0, 0, 1);
  const _a = V(),
    _b = V(),
    _c = V(),
    _d = V(),
    _e = V(),
    _f = V(),
    _n = V(),
    q0 = new T.Quaternion(),
    q1 = new T.Quaternion(),
    q2 = new T.Quaternion(),
    m0 = new T.Matrix4(),
    m1 = new T.Matrix4(),
    ONE = V(1, 1, 1);
  const frame = (out, d, n) => {
    _a.copy(d).normalize();
    _b.copy(n).addScaledVector(_a, -n.dot(_a)).normalize();
    _c.crossVectors(_a, _b);
    return out.setFromRotationMatrix(m0.makeBasis(_a, _b, _c));
  };
  class Player {
    constructor({
      build,
      team,
      num,
      hair,
      tint,
      wear,
      lod,
      scale = 1,
      hairColor = 0x0b0807,
    }) {
      const b = meta.builds[build];
      this.J = [];
      for (let i = 0; i < NB; i++)
        this.J.push(V(b.J[i * 3], b.J[i * 3 + 1] + b.lift, b.J[i * 3 + 2]));
      this.gp = this.J.map((p) => p.clone());
      this.gq = this.J.map(() => new T.Quaternion());
      this.scale = scale;
      const g = (this.g = new T.Group());
      root.add(g);
      this.yaw = 0;
      this.pos = V();
      const bones = this.J.map(() => {
          const o = new T.Bone();
          o.matrixAutoUpdate = false;
          return o;
        }),
        sk = (this.sk = new T.Skeleton(
          bones,
          bones.map(() => new T.Matrix4()),
        ));
      sk.update = () => {};
      sk.computeBoneTexture();
      const mats = look.player({ team, num, tint, build });
      this.meshes = [];
      for (const [part, mat] of [
        ["skin", mats.skin],
        ["kit", mats.kit],
      ]) {
        const m = new T.SkinnedMesh(
          bodyGeo(
            build,
            lod,
            part,
            part === "kit"
              ? wear
              : wear.replace(/tank|shorts|sock|shoe|band/g, "").trim(),
          ),
          mat,
        );
        m.bindMode = "detached";
        m.bind(sk, new T.Matrix4());
        m.boundingSphere = new T.Sphere(V(0, 1.1, 0), 2.6);
        m.castShadow = !small;
        m.receiveShadow = !small;
        g.add(m);
        this.meshes.push(m);
      }
      if (hair) {
        const m = (this.hair = new T.Mesh(
          hairGeo(build),
          look.hair({ len: hair }, hairColor),
        ));
        m.matrixAutoUpdate = false;
        m.boundingSphere = new T.Sphere(V(0, 1.8, 0), 0.4);
        m.frustumCulled = false;
        m.receiveShadow = !small;
        g.add(m);
      }
      this.P = new Float32Array(KEYS.length);
      this.off = new Float32Array(KEYS.length);
      this.offT = 1;
      this.offD = 1;
      this.tmp = new Float32Array(KEYS.length);
      this.clip = "ready";
      this.t = Math.random() * 3;
      this.ballP = V();
      this.look = V();
      this.lookAt = V(12, 0, 3);
      this.phase = Math.random() * 6;
      this.rate = 0.9 + Math.random() * 0.2;
      // rest measurements used by the solver
      const J = this.J,
        R = (this.R = {});
      for (const s of "LR") {
        const j = (n) => J[ID[n + s]],
          arm = [j("arm"), j("fore"), j("hand")],
          leg = [j("thigh"), j("shin"), j("foot")],
          sg = s === "L" ? 1 : -1;
        const r = (R[s] = { sg });
        r.a1 = arm[1].clone().sub(arm[0]);
        r.a2 = arm[2].clone().sub(arm[1]);
        r.la1 = r.a1.length();
        r.la2 = r.a2.length();
        r.an = V().crossVectors(r.a1, r.a2).normalize();
        r.qa1 = frame(new T.Quaternion(), r.a1, r.an).invert();
        r.qa2 = frame(new T.Quaternion(), r.a2, r.an).invert();
        r.l1 = leg[1].clone().sub(leg[0]);
        r.l2 = leg[2].clone().sub(leg[1]);
        r.ll1 = r.l1.length();
        r.ll2 = r.l2.length();
        r.ql1 = frame(new T.Quaternion(), r.l1, X).invert();
        r.ql2 = frame(new T.Quaternion(), r.l2, X).invert();
        const hand = j("hand"),
          fd = j("mi1").clone().sub(hand).normalize(),
          ac = j("in1").clone().sub(j("pi1"));
        r.palm = V().crossVectors(ac, fd).multiplyScalar(-sg).normalize();
        r.fd = fd;
        r.qh = frame(new T.Quaternion(), fd, r.palm).invert();
        r.curl = V().crossVectors(fd, r.palm).normalize();
        r.toe = j("toe").clone().sub(j("foot"));
        r.foot = j("foot").clone();
        r.reach = j("mi1").distanceTo(hand);
      }
      g.visible = false;
    }
    place(x, y, yaw) {
      this.pos.set(x, y, 0);
      this.yaw = yaw;
      this.apply();
    }
    apply() {
      const g = this.g;
      g.position.copy(this.pos);
      g.rotation.set(0, 0, 0);
      g.quaternion
        .setFromAxisAngle(Z, this.yaw)
        .multiply(q0.setFromAxisAngle(X, Math.PI / 2));
      g.scale.setScalar(this.scale);
      g.updateMatrixWorld(true);
    }
    toLocal(w, o) {
      return o.copy(w).applyMatrix4(m1.copy(this.g.matrixWorld).invert());
    }
    toWorld(l, o) {
      return o.copy(l).applyMatrix4(this.g.matrixWorld);
    }
    play(clip, blend = 0.25, opt = {}) {
      sample(CLIPS[clip], 0, this.tmp, opt);
      for (let i = 0; i < KEYS.length; i++)
        this.off[i] = this.P[i] - this.tmp[i];
      this.offT = 0;
      this.offD = blend;
      this.clip = clip;
      this.t = opt.at || 0;
      this.opt = opt;
    }
    update(dt) {
      this.t += dt * (CLIPS[this.clip].loop ? this.rate : 1);
      const P = this.P;
      sample(CLIPS[this.clip], this.t, P, this.opt || {});
      if (this.offT < this.offD) {
        this.offT += dt;
        const u = clamp(this.offT / this.offD),
          k = 1 - u * u * u * (u * (u * 6 - 15) + 10);
        for (let i = 0; i < KEYS.length; i++) P[i] += this.off[i] * k;
        for (const s of "LR") {
          const d = Math.hypot(this.off[K[s + "x"]], this.off[K[s + "z"]]);
          if (d > 0.02 && !this.feet)
            P[K[s + "y"]] += Math.sin(Math.PI * u) * Math.min(0.09, d * 0.35);
        }
      }
      // breathing and weight shift on top of every pose
      const a = CLIPS[this.clip].calm ?? 1,
        w = this.phase + this.t;
      if (a) {
        P[K.sp] += Math.sin(w * 2.3) * 0.012 * a;
        P[K.hy] += Math.sin(w * 2.3 + 0.6) * 0.006 * a;
        P[K.hx] += Math.sin(w * 0.9) * 0.018 * a;
        P[K.pr] += Math.sin(w * 0.9) * 0.018 * a;
        P[K.hdy] += Math.sin(w * 0.53) * 0.05 * a;
      }
      this.extra?.(dt, P);
      this.solve(P, dt);
    }
    solve(P, dt) {
      const { gp, gq, J, R } = this,
        p = (k) => P[K[k]],
        hip = _d.set(p("hx"), p("hy") + p("jy"), p("hz"));
      // pelvis and spine
      const pel = ID.pelvis,
        s1 = ID.spine1,
        s2 = ID.spine2,
        ch = ID.chest,
        eu = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, "YXZ")),
        bend = q1;
      gq[pel].copy(eu(q0, p("pp"), p("py"), p("pr")));
      gp[pel].copy(hip);
      const child = (c, par) =>
        gp[c].copy(J[c]).sub(J[par]).applyQuaternion(gq[par]).add(gp[par]);
      const link = (c, par, k) => {
        child(c, par);
        gq[c]
          .copy(gq[par])
          .multiply(eu(bend, p("sp") * k, p("sy") * k, p("sr") * k));
      };
      link(s1, pel, 0.32);
      link(s2, s1, 0.34);
      link(ch, s2, 0.34);
      // head looks where the player looks, within what a neck can do
      const nk = ID.neck,
        hd = ID.head;
      child(nk, ch);
      gq[nk].copy(gq[ch]);
      child(hd, nk);
      this.toLocal(this.lookAt, _e);
      if (this.look.lengthSq() < 1e-6) this.look.copy(_e);
      this.look.lerp(_e, 1 - Math.exp(-(dt || 0.016) * 7));
      _e.copy(this.look).sub(gp[hd]);
      q0.copy(gq[ch]).invert();
      _e.applyQuaternion(q0);
      let ya = Math.atan2(_e.x, _e.z),
        pi = -Math.atan2(_e.y, Math.hypot(_e.x, _e.z));
      ya = clamp(ya, -1.15, 1.15) * p("lk") + p("hdy");
      pi = clamp(pi, -0.85, 0.6) * p("lk") + p("hdp");
      gq[nk].copy(gq[ch]).multiply(eu(q0, pi * 0.4, ya * 0.4, 0));
      child(hd, nk);
      gq[hd].copy(gq[ch]).multiply(eu(q0, pi, ya, 0));
      // legs: feet are placed, knees follow
      for (const s of "LR") {
        const r = R[s],
          th = ID["thigh" + s],
          sh = ID["shin" + s],
          ft = ID["foot" + s],
          to = ID["toe" + s];
        child(th, pel);
        const yw = p(s + "w") * r.sg,
          h = p(s + "h");
        q0.setFromAxisAngle(Y, yw);
        q2.copy(q0).multiply(q1.setFromAxisAngle(X, h));
        const tj = _e.copy(r.toe).applyQuaternion(q0);
        tj.y = 0;
        tj.x += p(s + "x");
        tj.z += p(s + "z");
        tj.y = J[to].y + p(s + "y");
        const an = gp[ft].copy(r.toe).applyQuaternion(q2).negate().add(tj);
        _f.set(
          Math.sin(yw * 0.8 + r.sg * p("k" + s)),
          0,
          Math.cos(yw * 0.8 + r.sg * p("k" + s)),
        );
        ik(gp[th], an, r.ll1, r.ll2, _f, gp[sh]);
        _n.subVectors(gp[sh], gp[th]);
        _d.subVectors(gp[ft], gp[sh]);
        const nn = _g.crossVectors(_n, _d);
        if (nn.lengthSq() < 1e-7) nn.crossVectors(_n, _f).negate();
        frame(gq[th], _n, nn).multiply(r.ql1);
        frame(gq[sh], _d, nn).multiply(r.ql2);
        gq[ft].copy(q2);
        gp[to].copy(r.toe).applyQuaternion(q2).add(gp[ft]);
        gq[to]
          .copy(q0)
          .multiply(
            q1.setFromAxisAngle(X, h > 0 && p(s + "y") < 0.02 ? 0 : h * 0.6),
          );
        const he = ID["hem" + s];
        gp[he].copy(gp[th]);
        this.cloth(s, he, th, pel, dt);
      }
      // arms: the ball leads, hands wrap it, elbows follow their pole
      const yaw = p("py") + p("sy") * 0.7,
        base = _h.set(p("hx"), p("hy") + p("jy"), p("hz"));
      QY.setFromAxisAngle(Y, yaw);
      const bl = this.ballP
        .set(p("bx"), p("by"), p("bz"))
        .applyQuaternion(QY)
        .add(base);
      if (this.dribble) bl.lerp(this.dribble.ball, this.dribble.w);
      for (const s of "RL") {
        const r = R[s],
          cl = ID["clav" + s],
          ar = ID["arm" + s],
          at = ID["armT" + s],
          fo = ID["fore" + s],
          fT = ID["foreT" + s],
          ha = ID["hand" + s];
        const n = _n.set(p(s + "nx"), p(s + "ny"), p(s + "nz")).normalize(),
          f = _f.set(p(s + "fx"), p(s + "fy"), p(s + "fz"));
        f.addScaledVector(n, -f.dot(n)).normalize();
        n.applyQuaternion(QY);
        f.applyQuaternion(QY);
        const w = p(s + "on"),
          tgt = _e
            .set(p(s + "X"), p(s + "Y"), p(s + "Z"))
            .applyQuaternion(QY)
            .add(base);
        _g.copy(bl)
          .addScaledVector(n, -(RB / this.scale + RIG.palm))
          .addScaledVector(f, -r.reach * RIG.grip);
        tgt.lerp(_g, clamp(w));
        child(cl, ch);
        gq[cl].copy(gq[ch]);
        child(ar, cl);
        _g.subVectors(tgt, gp[ar]);
        q0.copy(gq[ch]).invert();
        _g.applyQuaternion(q0).normalize();
        const up = clamp((_g.y + 0.35) / 1.35),
          fw = clamp(_g.z) * (1 - up);
        gq[cl]
          .copy(gq[ch])
          .multiply(eu(q0, 0, -r.sg * fw * 0.22, r.sg * up * 0.42));
        child(ar, cl);
        const pole = _i
          .set(p(s + "ex"), p(s + "ey"), p(s + "ez"))
          .applyQuaternion(QY);
        ik(gp[ar], tgt, r.la1, r.la2, pole, gp[fo]);
        const u1 = _j.subVectors(gp[fo], gp[ar]),
          u2 = _k.subVectors(tgt, gp[fo]).setLength(r.la2);
        gp[ha].copy(gp[fo]).add(u2);
        const nn = _g.crossVectors(u1, u2);
        if (nn.lengthSq() < 1e-6) nn.crossVectors(u1, pole).negate();
        frame(gq[at], u1, nn).multiply(r.qa1);
        frame(gq[fo], u2, nn).multiply(r.qa2);
        // spread the upper arm twist from the shoulder down, and the forearm twist towards the wrist
        _a.copy(r.a1).applyQuaternion(gq[cl]).normalize();
        q0.setFromUnitVectors(_a, _b.copy(u1).normalize());
        gq[ar].copy(q0).multiply(gq[cl]).slerp(gq[at], 0.5);
        gp[at].copy(J[at]).sub(J[ar]).applyQuaternion(gq[at]).add(gp[ar]);
        frame(gq[ha], f, n).multiply(r.qh);
        _a.copy(r.a2).applyQuaternion(gq[ha]).normalize();
        q0.setFromUnitVectors(_a, _b.copy(u2).normalize()).multiply(gq[ha]);
        gq[fT].copy(gq[fo]).slerp(q0, 0.6);
        gp[fT].copy(J[fT]).sub(J[fo]).applyQuaternion(gq[fo]).add(gp[fo]);
        // fingers
        const c = p(s + "c"),
          spread = p(s + "s");
        ["in", "mi", "ri", "pi"].forEach((fn, i) => {
          let par = ha;
          for (let k = 1; k < 4; k++) {
            const b = ID[fn + k + s];
            child(b, par);
            gq[b].copy(gq[par]);
            q0.setFromAxisAngle(
              r.curl,
              c * [0.85, 1.1, 0.8][k - 1] * (1 + i * 0.05),
            );
            if (k === 1)
              q0.multiply(
                q1.setFromAxisAngle(r.palm, r.sg * spread * (1.4 - i)),
              );
            gq[b].multiply(q0);
            par = b;
          }
        });
        let par = ha;
        for (let k = 1; k < 4; k++) {
          const b = ID["th" + k + s];
          child(b, par);
          gq[b].copy(gq[par]);
          q0.setFromAxisAngle(
            r.palm,
            r.sg * (k === 1 ? RIG.thumb[0] + spread * RIG.thumb[1] : -c * 0.25),
          );
          q1.setFromAxisAngle(
            r.curl,
            k === 1 ? RIG.thumb[2] + c * RIG.thumb[3] : c * 0.3,
          );
          gq[b].multiply(q0).multiply(q1);
          par = b;
        }
        if (s === "R" && w > 0.98)
          this.ballP
            .copy(gp[ha])
            .addScaledVector(n, RB / this.scale + RIG.palm)
            .addScaledVector(f, r.reach * RIG.grip);
      }
      // loose shirt belly
      const tl = ID.tail;
      gp[tl].copy(gp[s1]);
      gq[tl].copy(gq[s1]);
      this.sway(tl, dt);
      const M = this.sk.boneMatrices;
      for (let i = 0; i < NB; i++) {
        m0.compose(gp[i], gq[i], ONE);
        const j = J[i],
          e = m0.elements;
        e[12] -= e[0] * j.x + e[4] * j.y + e[8] * j.z;
        e[13] -= e[1] * j.x + e[5] * j.y + e[9] * j.z;
        e[14] -= e[2] * j.x + e[6] * j.y + e[10] * j.z;
        m0.toArray(M, i * 16);
      }
      this.sk.boneTexture.needsUpdate = true;
      if (this.hair) {
        this.hair.matrix.fromArray(M, hd * 16);
        this.hair.matrixWorldNeedsUpdate = true;
      }
    }
    // shorts: each leg opening is a small pendulum that lags the thigh and hangs towards gravity
    cloth(s, he, th, pel, dt) {
      const r = this.R[s],
        c = (this["cl" + s] ||= { p: null, v: V() }),
        d = _i.copy(r.l1).normalize().applyQuaternion(this.gq[th]);
      const want = _j
        .copy(d)
        .multiplyScalar(0.95)
        .add(_k.set(0, -0.05, 0))
        .normalize()
        .multiplyScalar(0.42)
        .add(this.gp[th]);
      this.toWorld(want, want);
      if (!c.p || !dt || c.p.distanceTo(want) > 0.6) {
        c.p = (c.p || V()).copy(want);
        c.v.set(0, 0, 0);
      } else {
        const h = Math.min(dt, 0.033);
        for (let i = 0; i < 2; i++) {
          c.v
            .addScaledVector(_k.subVectors(want, c.p), (190 * h) / 2)
            .multiplyScalar(Math.exp((-13 * h) / 2));
          c.p.addScaledVector(c.v, h / 2);
        }
        _k.subVectors(c.p, want);
        if (_k.length() > 0.05) c.p.copy(want).add(_k.setLength(0.05));
      }
      this.toLocal(c.p, _k).sub(this.gp[th]).normalize();
      q0.setFromUnitVectors(d, _k);
      this.gq[he].copy(q0).multiply(this.gq[th]);
    }
    sway(tl, dt) {
      const c = (this.sw ||= { p: null, v: V() }),
        w = this.toWorld(this.gp[tl], _i);
      if (!c.p || !dt) {
        c.p = w.clone();
        return;
      }
      const h = Math.min(dt, 0.033);
      c.v
        .addScaledVector(_k.subVectors(w, c.p), 240 * h)
        .multiplyScalar(Math.exp(-15 * h));
      c.p.addScaledVector(c.v, h);
      _k.subVectors(c.p, w);
      if (_k.length() > 0.03) c.p.copy(w).add(_k.setLength(0.03));
      this.toLocal(c.p, this.gp[tl]);
    }
    show(v) {
      this.g.visible = v;
    }
  }
  const E = new T.Euler(),
    _g = V(),
    _h = V(),
    _i = V(),
    _j = V(),
    _k = V(),
    QY = new T.Quaternion();
  // two-bone solver: moves the target in when it is out of reach, writes the middle joint
  function ik(a, t, l1, l2, pole, mid) {
    const d = IA.subVectors(t, a);
    let l = d.length();
    const max = (l1 + l2) * 0.9985,
      min = Math.abs(l1 - l2) + 0.02;
    if (l > max) {
      d.multiplyScalar(max / l);
      l = max;
      t.copy(a).add(d);
    } else if (l < min) {
      d.multiplyScalar(min / l);
      l = min;
      t.copy(a).add(d);
    }
    d.divideScalar(l);
    const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l),
      y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    IB.copy(pole).addScaledVector(d, -pole.dot(d));
    if (IB.lengthSq() < 1e-6) IB.set(0, 0, 1).addScaledVector(d, -d.z);
    IB.normalize();
    mid.copy(a).addScaledVector(d, x).addScaledVector(IB, y);
  }
  const IA = V(),
    IB = V();

  // ---- the cast
  const std = "tank shorts sock shoe",
    C = (o, lod) => new Player({ wear: std, lod, ...o });
  const tone = (r, g, b) => new T.Color().setRGB(r, g, b);
  // hair: 0 is the cropped fade painted on the scalp, otherwise curl length in metres
  const shooter = C(
      {
        build: "a",
        team: "a",
        num: 7,
        hair: 0.013,
        tint: tone(1.12, 1.08, 1.05),
        wear: std + " sleeve",
      },
      0,
    ),
    defender = C(
      {
        build: "b",
        team: "b",
        num: 24,
        hair: 0,
        tint: tone(1.0, 0.98, 0.97),
        wear: std + " tights",
      },
      small ? 1 : 0,
    );
  const others = [];
  if (!small)
    [
      ["c", "a", 11, 0.016, tone(1, 0.97, 0.94), "", 0x2c1a10],
      ["b", "a", 32, 0, tone(0.82, 0.8, 0.8), " band"],
      ["c", "a", 3, 0, tone(0.7, 0.6, 0.52), " tights"],
      ["a", "a", 45, 0.03, tone(0.86, 0.84, 0.84), " sleeve"],
      ["a", "b", 5, 0.026, tone(1.3, 1.26, 1.22), ""],
      ["c", "b", 14, 0.012, tone(0.92, 0.86, 0.8), " tights", 0x1c100a],
      ["b", "b", 41, 0.01, tone(1.35, 1.3, 1.25), " band"],
      ["c", "b", 9, 0, tone(0.6, 0.5, 0.43), " sleeve"],
    ].forEach(([build, team, num, hair, tint, w, hairColor]) =>
      others.push(
        C({ build, team, num, tint, hair, wear: std + w, hairColor }, 1),
      ),
    );
  const all = [shooter, defender, ...others];
  let mode = S.hidden,
    shot = null,
    frm = null,
    tRel = 1,
    resolve = null,
    clock = 0,
    tier = 0,
    ballOut = V(),
    est = V(),
    held = false,
    spin = 0,
    dirW = V();
  ctx.tiers.push((t) => {
    tier = t;
    others.forEach((p, i) => (p.cut = t === 2 || (t === 1 && i % 4 > 1)));
    if (mode) others.forEach((p) => p.show(!p.cut && p.ok));
  });

  // ---- feet that step rather than slide, for everyone who is not following a shot clip
  function stepper(p) {
    const st = (p.feet = { L: null, R: null, busy: "" });
    p.extra = (dt, P) => {
      if (p.move) p.move(dt);
      for (const s of "LR") {
        const want = p.toWorld(_g.set(P[K[s + "x"]], 0, P[K[s + "z"]]), V());
        want.z = 0;
        let f = st[s];
        const yw = p.yaw;
        if (!f)
          f = st[s] = {
            p: want.clone(),
            a: want.clone(),
            b: want.clone(),
            u: 1,
            yaw: yw,
            y0: yw,
          };
        const o = st[s === "L" ? "R" : "L"],
          err = f.p.distanceTo(want),
          ey = Math.abs(yw - f.yaw);
        if (
          f.u >= 1 &&
          (!o || o.u >= 0.75) &&
          (err > 0.11 || ey > 0.35) &&
          P[K.jy] < 0.01
        ) {
          f.u = 0;
          f.a.copy(f.p);
          f.y0 = f.yaw;
          f.d = clamp(0.24 - err * 0.1, 0.13, 0.24);
        }
        if (f.u < 1) {
          f.u = Math.min(1, f.u + dt / f.d);
          f.b
            .copy(want)
            .addScaledVector(_h.subVectors(want, p.lastWant?.[s] || want), 0.5);
          const k = smooth(f.u);
          f.p.lerpVectors(f.a, f.b, k);
          f.yaw = mix(f.y0, yw, k);
          P[K[s + "y"]] +=
            Math.sin(Math.PI * f.u) *
            clamp(f.a.distanceTo(f.b) * 0.22, 0.03, 0.09);
          P[K[s + "h"]] += Math.sin(Math.PI * clamp(f.u * 1.3)) * 0.25;
        }
        if (P[K.jy] >= 0.01) {
          f.p.copy(want);
          f.yaw = yw;
          f.u = 1;
        }
        const l = p.toLocal(f.p, _g);
        P[K[s + "x"]] = l.x;
        P[K[s + "z"]] = l.z;
        P[K[s + "w"]] += (f.yaw - yw) * p.R[s].sg;
        (p.lastWant ||= {})[s] = want;
      }
      const mx = (P[K.Lx] + P[K.Rx]) / 2,
        mz = (P[K.Lz] + P[K.Rz]) / 2;
      P[K.hx] += clamp(mx, -0.2, 0.2) * 0.5;
      P[K.hz] += clamp(mz, -0.2, 0.2) * 0.35;
    };
  }
  const settle = (p) => {
    p.feet && (p.feet.L = p.feet.R = null);
    p.lastWant = null;
    p.clL = p.clR = p.sw = null;
    p.look.set(0, 0, 0);
    p.offT = p.offD = 1;
  };
  const face = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
  // local +Z is forward: after the upright turn it points along -Y of the group, hence the quarter turn above

  // ---- dribble: contact on the way up and down, free flight to the floor between
  const DR = { T: 0.64, H: 0.9, top: 0.35 };
  function dribble(p, on, x = -0.4, z = 0.24) {
    if (!on) {
      p.dribble = null;
      return;
    }
    p.dribble = { w: 1, ball: V(x, 0.8, z), ph: 0, x, z, rate: 1 };
  }
  function dribbleStep(p, dt, P) {
    const d = p.dribble;
    if (!d) return;
    const T0 = DR.T;
    if (!d.stop) d.ph = (d.ph + (dt * d.rate) / T0) % 1;
    const c = DR.top,
      r = RB / p.scale;
    let y, hand, near;
    if (d.ph < c) {
      const u = d.ph / c;
      y = DR.H - 0.13 + 0.17 * Math.sin(Math.PI * clamp(0.12 + u * 0.88));
      hand = y;
      near = 1;
    } else {
      const u = (d.ph - c) / (1 - c),
        y0 = DR.H - 0.13,
        y1 = DR.H - 0.13 + 0.17 * Math.sin(Math.PI * 0.12),
        a = u < 0.46;
      y = a
        ? mix(y0, r, Math.pow(u / 0.46, 1.15))
        : mix(r, y1, 1 - Math.pow(1 - (u - 0.46) / 0.54, 1.6));
      hand = Math.max(y, mix(y0 - 0.05, y1, smooth(u)));
      near = 0;
    }
    d.y = y;
    d.ball.set(
      d.x + 0.03 * Math.sin(d.ph * 6.28),
      y,
      d.z + 0.02 * Math.cos(d.ph * 6.28),
    );
    spin = near ? 0 : 7;
    // the hand rides the ball, then waits above it
    const w = d.w,
      wrist = _g.set(
        d.ball.x - 0.02,
        hand + r + RIG.palm + 0.012,
        d.ball.z - 0.085,
      );
    const hx = P[K.hx],
      hy = P[K.hy] + P[K.jy],
      hz = P[K.hz];
    const yaw = P[K.py] + P[K.sy] * 0.7;
    wrist.set(wrist.x - hx, wrist.y - hy, wrist.z - hz).applyAxisAngle(Y, -yaw);
    const set = (k, v) => (P[K[k]] = mix(P[K[k]], v, w));
    set("Ron", 0);
    set("RX", wrist.x);
    set("RY", wrist.y);
    set("RZ", wrist.z);
    set("Rnx", 0.12);
    set("Rny", -1);
    set(
      "Rnz",
      near
        ? 0.12
        : 0.02 - 0.3 * Math.sin(Math.PI * clamp(((d.ph - c) / (1 - c)) * 1.4)),
    );
    set("Rfx", 0.15);
    set("Rfy", near ? 0.1 : -0.25);
    set("Rfz", 1);
    set("Rc", near ? 0.3 : 0.18);
    set("Rs", 0.12);
    set("Rex", -0.8);
    set("Rey", -0.35);
    set("Rez", -0.8);
    set("Lon", 0);
    const dip = Math.sin(d.ph * 6.283 - 0.6);
    P[K.hy] += dip * 0.012 * w;
    P[K.sr] += dip * 0.012 * w;
    P[K.sy] += dip * 0.02 * w;
  }

  // ---- five-on-five positions for the other eight
  const SPOTS = [
    [12.6, 6.7],
    [12.6, -6.7],
    [7.3, 5.6],
    [7.3, -5.6],
    [4.7, 0],
    [11.4, 2.4],
    [11.4, -2.4],
    [6.6, 2.6],
    [6.6, -2.6],
  ];
  function line(p, a, b) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      u = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy));
    return Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y);
  }
  function fillCourt(sp, f) {
    const cp = f.cp,
      clear = (p, m) =>
        line(p, cp, sp) > m &&
        line(p, cp, RIM) > m &&
        line(p, sp, RIM) > m + 0.25 &&
        Math.hypot(p.x - cp.x, p.y - cp.y) > 1.9 &&
        Math.hypot(p.x - sp.x, p.y - sp.y) > 2.3 &&
        line(p, cp, defender.pos) > 0.7;
    const c = SPOTS.map(([x, y]) => V(x, y))
        .filter((p) => clear(p, 1.05))
        .sort(
          (a, b) =>
            b.distanceTo(sp) * 0.4 +
            b.distanceTo(cp) * 0.2 -
            a.distanceTo(sp) * 0.4 -
            a.distanceTo(cp) * 0.2,
        ),
      pick = [];
    for (const p of c)
      if (pick.length < 4 && pick.every((q) => q.distanceTo(p) > 2.4))
        pick.push(p);
    for (let i = 0; i < 4 && others.length; i++) {
      const o = others[i],
        d = others[i + 4],
        p = pick[i];
      o.ok = !!p;
      d.ok = false;
      if (p) {
        o.home = p;
        o.place(p.x, p.y, face(p, sp));
        settle(o);
        o.play(i % 2 ? "spot" : "post", 0);
        o.t = i * 1.7;
        for (const [k, s] of [
          [1.35, 0.5],
          [1.35, -0.5],
          [1.9, 0.9],
          [1.9, -0.9],
          [1.1, 0],
        ]) {
          const h = _e.set(RIM.x - 1 - p.x, -p.y, 0).normalize(),
            q = V(p.x + h.x * k - h.y * s, p.y + h.y * k + h.x * s);
          if (
            clear(q, 0.8) &&
            Math.hypot(q.x - RIM.x, q.y) > 1.2 &&
            q.x < 13.4 &&
            pick.every((z) => z.distanceTo(q) > 0.8)
          ) {
            d.ok = true;
            d.home = q;
            const mid = V((sp.x * 1.3 + p.x) / 2.3, (sp.y * 1.3 + p.y) / 2.3);
            d.place(q.x, q.y, face(q, mid));
            settle(d);
            d.play("guard", 0);
            d.t = i * 2.3 + 1;
            break;
          }
        }
      }
      o.show(o.ok && !o.cut);
      d.show(d.ok && !d.cut);
    }
  }
  others.forEach((p, i) => {
    stepper(p);
    p.move = (dt) => {
      const h = p.home;
      if (!h) return;
      const t = clock * 0.55 + i * 1.9,
        r = p.clip === "guard" ? 0.2 : 0.1;
      const g = p.goal || h,
        sp = p.goal ? 2.6 : 0.7;
      const tx = g.x + Math.sin(t) * r,
        ty = g.y + Math.cos(t * 0.8 + i) * r;
      const dx = tx - p.pos.x,
        dy = ty - p.pos.y,
        l = Math.hypot(dx, dy);
      if (l > 0.01) {
        const v = Math.min(l * 3, sp) * dt;
        p.pos.x += (dx / l) * v;
        p.pos.y += (dy / l) * v;
      }
      p.apply();
    };
  });
  stepper(defender);
  const dfn = { home: V(), goal: V(), v: V(), face: 0 },
    hipOf = (p, o) => p.toWorld(o.set(p.P[K.hx], 0, p.P[K.hz]), o),
    hS = V(),
    hD = V();
  const apart = () => {
    // hip centres stay this far apart whatever the two clips do
    hipOf(shooter, hS);
    hipOf(defender, hD);
    hD.sub(hS).setZ(0);
    let d = hD.length();
    if (d < 0.01) {
      hD.copy(dfn.side);
      d = 1;
    }
    if (d < dfn.min) {
      hD.multiplyScalar((dfn.min - d) / d);
      defender.pos.add(hD);
      const v = dfn.v.dot(hD.normalize());
      if (v < 0) dfn.v.addScaledVector(hD, -v);
    }
  };
  defender.move = (dt) => {
    const t = clock,
      g = dfn.goal;
    g.copy(dfn.home);
    if (mode === S.ready) {
      g.addScaledVector(dirW, Math.sin(t * 1.1) * 0.05);
      g.x += -dirW.y * Math.sin(t * 0.85) * 0.17;
      g.y += dirW.x * Math.sin(t * 0.85) * 0.17;
    } else if (dfn.to) g.copy(dfn.to);
    const air = defender.P[K.jy] > 0.01,
      k = air ? 2 : dfn.to ? 8 : 5;
    dfn.v.x += ((g.x - defender.pos.x) * k * k * 0.5 - dfn.v.x * k * 1.5) * dt;
    dfn.v.y += ((g.y - defender.pos.y) * k * k * 0.5 - dfn.v.y * k * 1.5) * dt;
    const sp = Math.hypot(dfn.v.x, dfn.v.y),
      mx = mode >= S.released && !air ? 1.5 : 3.0;
    if (sp > mx) dfn.v.multiplyScalar(mx / sp);
    defender.pos.addScaledVector(dfn.v, dt);
    apart();
    const want = dfn.watch
      ? face(defender.pos, dfn.watch)
      : face(defender.pos, shooterAt());
    let dy = want - defender.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    if (!air) defender.yaw += clamp(dy * 6, -4, 4) * dt;
    defender.apply();
  };
  const sAt = V();
  function shooterAt() {
    return shooter.toWorld(sAt.set(shooter.P[K.hx], 0, shooter.P[K.hz]), sAt);
  }

  // ---- the shot
  const KIND = {
    "Catch and shoot": "catch",
    "Pull-up jumper": "pullup",
    Fadeaway: "fade",
    Floater: "floater",
    Layup: "layup",
  };
  const api = {
    setup(s, frame) {
      shot = s;
      frm = frame;
      mode = S.ready;
      clock = 0;
      held = true;
      resolve = null;
      const kind = KIND[s.type] || "catch",
        p = shotPos(s),
        d = V(RIM.x - p.x, -p.y).normalize(),
        D = Math.max(0.2, s.dist * FT);
      dirW.copy(d);
      // where he starts and how far he runs, so the ball leaves close to the spot (or close to the rim for a layup)
      const travel = kind === "layup" ? clamp(D - 1.2, 1.25, 2) : 0,
        back = {
          layup: travel + 1.2 - D,
          floater: Math.max(0.45, 1.75 - D),
          fade: -0.2,
          pullup: 0.22,
          catch: 0,
        }[kind];
      const start = V(p.x - d.x * back, p.y - d.y * back);
      shooter.kind = kind;
      shooter.travel = travel;
      const aimAt = V(RIM.x, RIM.y);
      let yaw = face(start, aimAt);
      shooter.place(start.x, start.y, yaw);
      settle(shooter);
      shooter.opt = { travel };
      const idle = kind === "catch" || kind === "fade" ? "triple" : "handle";
      shooter.play(idle, 0);
      shooter.offT = 1;
      shooter.offD = 0.01;
      dribble(shooter, idle === "handle");
      shooter.lookAt.copy(RIM);
      shooter.show(true);
      // the defender: at the right distance, turned out to the camera's side so neither hides the other
      dfn.watch = null;
      dfn.min = clamp(s.def * FT, 0.72, 0.95);
      const dd = Math.max(0.76, s.def * FT + 0.06),
        side = frame?.side
          ? frame.side.clone().setZ(0).normalize()
          : V(-d.y, d.x),
        ang =
          kind === "layup" || kind === "floater"
            ? 0.85
            : 0.36 + 0.22 * clamp((5 - s.def) / 3);
      dfn.home
        .copy(p)
        .addScaledVector(d, Math.cos(ang) * dd)
        .addScaledVector(side, Math.sin(ang) * dd);
      if (dfn.home.x > 13.2) dfn.home.x = 13.2;
      dfn.to = null;
      dfn.v.set(0, 0, 0);
      dfn.near = clamp(1 - (s.def - 2.5) / 6);
      dfn.side = side;
      defender.place(dfn.home.x, dfn.home.y, face(dfn.home, start));
      settle(defender);
      defender.play("guard", 0);
      defender.lookAt.copy(start).setZ(1.2);
      defender.show(true);
      defender.job = null;
      others.forEach((o) => {
        o.goal = null;
      });
      if (others.length) fillCourt(start, frame || { cp: V(-40, 0) });
      all.forEach((q) => q.g.visible && q.update(1e-4));
      est.copy(estimate(kind));
      placeBall();
      return { release: est.clone(), defender: dfn.home.clone() };
    },
    shoot(s) {
      if (mode !== S.ready) return Promise.resolve();
      mode = S.shooting;
      const k = shooter.kind;
      shooter.job = { k, t: 0, wait: 0 };
      tRel = CLIPS[k].release;
      if (shooter.dribble) {
        const d = shooter.dribble,
          left = d.ph < DR.top * 0.45 ? 0 : 1 - d.ph;
        d.rate = 1.35;
        shooter.job.wait = (left * DR.T) / d.rate;
      }
      if (!shooter.job.wait) begin();
      others.forEach((o, i) => {
        if (o.ok && o.clip !== "guard")
          setTimeout(() => mode && o.play("spot", 0.4), i * 90);
      });
      return new Promise((r) => (resolve = r));
    },
    hold(ball) {
      if (mode === S.hidden || !held) return mode !== S.hidden;
      ball.position.copy(ballOut);
      held = "tick";
      return true;
    },
    release() {
      return ballOut.clone();
    },
    react(made) {
      if (mode === S.hidden) return;
      mode = S.react;
      const v = Math.random(),
        mine = made ? (v < 0.5 ? "fist" : "hold3") : v < 0.5 ? "hips" : "shrug";
      setTimeout(() => {
        if (mode !== S.react) return;
        shooter.keep();
        shooter.play(mine, 0.45);
      }, 60);
      setTimeout(
        () =>
          mode === S.react &&
          (defender.job && !defender.job.left && leave(),
          (defender.job = null),
          defender.play(made ? "hips" : "clap", 0.5)),
        420,
      );
      others.forEach((o, i) =>
        setTimeout(
          () => {
            if (mode !== S.react || !o.ok) return;
            const us = i < 4;
            o.play(
              made === us
                ? i % 3 === 0
                  ? "clap"
                  : i % 3 === 1
                    ? "fist"
                    : "raise"
                : i % 2
                  ? "hips"
                  : "stand",
              0.5,
            );
          },
          200 + i * 110,
        ),
      );
    },
    hide() {
      mode = S.hidden;
      held = false;
      const r = resolve;
      resolve = null;
      r?.();
      all.forEach((p) => p.show(false));
    },
  };
  // when a clip has carried him away from where he started, move the origin under him so the next pose starts there
  shooter.keep = function () {
    const P = this.P,
      dx = P[K.hx],
      dz = P[K.hz],
      w = this.toWorld(_g.set(dx, 0, dz), V());
    this.pos.set(w.x, w.y, 0);
    for (const k of ["hx", "Lx", "Rx"]) P[K[k]] -= dx;
    for (const k of ["hz", "Lz", "Rz"]) P[K[k]] -= dz;
    this.apply();
    this.look.x -= dx;
    this.look.z -= dz;
  };
  function begin() {
    const j = shooter.job;
    j.on = true;
    j.t = 0;
    shooter.play(j.k, 0.16, { travel: shooter.travel });
    if (shooter.dribble) shooter.dribble.out = 0.14;
    contest();
  }
  function contest() {
    // he closes to an arm's length on the open side of the shooter's landing space, never through it
    const near = dfn.near,
      a = shooterAt(),
      k = shooter.kind,
      run =
        k === "layup"
          ? shooter.travel + 0.3
          : k === "floater"
            ? 0.75
            : k === "fade"
              ? -0.15
              : k === "pullup"
                ? 0.22
                : 0;
    const to = V(a.x + dirW.x * run, a.y + dirW.y * run),
      v = V(defender.pos.x - to.x, defender.pos.y - to.y),
      d = Math.max(0.01, v.length());
    if (k === "layup" || k === "floater")
      v.copy(dfn.side)
        .multiplyScalar(1)
        .addScaledVector(dirW, k === "layup" ? -0.15 : 0.55);
    else v.addScaledVector(dfn.side, d * 0.35);
    const gap =
      k === "layup"
        ? 1.02
        : Math.max(1.12, Math.min(d, shot.def * FT * 0.8), d - 1.5);
    dfn.to = to.addScaledVector(v.normalize(), gap);
    dfn.min = k === "layup" || k === "floater" ? 0.82 : 1.02;
    defender.job = {
      t: 0,
      jump: near > 0.12,
      h: 0.1 + 0.24 * near,
      at: Math.max(0.15, tRel - 0.4),
    };
    defender.play("close", 0.24);
  }
  // his hand goes to the ball while he is up, and he steps away once it has gone
  const steer = (P) => {
    if (defender.clip !== "contest" && defender.clip !== "close") return;
    const w =
      smooth(defender.t / 0.15) *
      (1 - smooth((defender.t - 0.55) / 0.2)) *
      (defender.clip === "contest" ? 0.75 : 0.35);
    if (w <= 0) return;
    const l = defender.toLocal(mode >= S.released ? relAt : ballOut, _g);
    l.x -= P[K.hx];
    l.y -= P[K.hy] + P[K.jy];
    l.z -= P[K.hz];
    l.applyAxisAngle(Y, -(P[K.py] + P[K.sy] * 0.7));
    if (l.z < 0.1) return;
    l.set(
      clamp(l.x, -0.55, 0.25),
      clamp(l.y, 0.8, 1.25),
      clamp(l.z, 0.15, 0.55),
    );
    P[K.RX] = mix(P[K.RX], l.x, w);
    P[K.RY] = mix(P[K.RY], l.y, w);
    P[K.RZ] = mix(P[K.RZ], l.z, w);
  };
  const relAt = V(),
    stepD = defender.extra;
  defender.extra = (dt, P) => {
    stepD(dt, P);
    steer(P);
  };
  function leave() {
    const a = shooterAt(),
      v = V(defender.pos.x - a.x, defender.pos.y - a.y)
        .normalize()
        .multiplyScalar(0.8)
        .addScaledVector(dirW, 0.35)
        .addScaledVector(dfn.side, 0.35)
        .normalize();
    dfn.to = defender.pos.clone().addScaledVector(v, 0.65);
    dfn.watch = RIM;
    defender.play("watch", 0.5);
  }
  const estimate = (k) => {
    const c = CLIPS[k],
      P = new Float32Array(KEYS.length);
    sample(c, c.release, P, { travel: shooter.travel });
    const b = V(P[K.bx], P[K.by], P[K.bz])
      .applyAxisAngle(Y, P[K.py] + P[K.sy] * 0.7)
      .add(V(P[K.hx], P[K.hy] + P[K.jy], P[K.hz]));
    return shooter.toWorld(b, b);
  };
  const placeBall = () => shooter.toWorld(shooter.ballP, ballOut);

  shooter.extra = (dt, P) => {
    const d = shooter.dribble;
    if (d) {
      if (d.out) {
        d.w -= dt / d.out;
        d.stop = true;
      }
      if (d.w <= 0) shooter.dribble = null;
      else dribbleStep(shooter, dt, P);
    }
  };
  ctx.ticks.push((dt) => {
    if (mode === S.hidden) return;
    clock += dt;
    const j = shooter.job;
    if (mode === S.shooting && j) {
      if (!j.on) {
        j.wait -= dt;
        if (j.wait <= 0) begin();
      }
    }
    const flying = mode >= S.released,
      eye = flying ? ctx.ball.position : null;
    shooter.lookAt.copy(flying && shooter.t > tRel + 0.15 ? eye : RIM);
    shooter.update(dt);
    if (held) {
      placeBall();
      if (mode === S.shooting && j?.on && shooter.t >= tRel) {
        mode = S.released;
        held = false;
        relAt.copy(ballOut);
        ctx.ball.position.copy(ballOut);
        const r = resolve;
        resolve = null;
        r?.();
      } else if (held === "tick") {
        ctx.ball.position.copy(ballOut);
        if (shooter.dribble)
          ctx.ball.rotateOnWorldAxis(_g.set(-dirW.y, dirW.x, 0), dt * spin);
      }
    }
    const dj = defender.job;
    if (dj) {
      dj.t += dt;
      if (!dj.left && dj.t > Math.max(tRel + 0.55, dj.up ? dj.at + 0.95 : 0)) {
        dj.left = true;
        leave();
      }
      if (dj.jump && !dj.up && dj.t > dj.at) {
        dj.up = true;
        defender.play("contest", 0.14, { h: dj.h });
      }
    }
    defender.lookAt.copy(flying ? eye : ballOut);
    defender.update(dt);
    for (const o of others)
      if (o.g.visible) {
        o.lookAt.copy(flying ? eye : o.clip === "guard" ? ballOut : ballOut);
        o.update(dt);
      }
  });
  api.cast = all;
  api.debug = {
    shooter,
    defender,
    others,
    K,
    S,
    get mode() {
      return mode;
    },
  };
  return api;
}
