// fx-sound: every sound is synthesised. A bank is rendered once with OfflineAudioContext when the visitor turns sound on, then played back cheaply.
// Silent until command('on'); never throws when Web Audio is missing or blocked.
const TAU = Math.PI * 2,
  rnd = (a = 1, b) =>
    b === undefined ? Math.random() * a : a + Math.random() * (b - a);

function noise(ac, sec, tilt = 0) {
  const n = Math.ceil(sec * ac.sampleRate),
    b = ac.createBuffer(1, n, ac.sampleRate),
    d = b.getChannelData(0);
  let l = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    l += (w - l) * 0.06;
    d[i] = w * (1 - tilt) + l * 3.4 * tilt;
  }
  return b;
}
function kit(ac, out) {
  const src = (buf, t = 0, dur) => {
    const s = ac.createBufferSource();
    s.buffer = buf;
    s.start(t);
    dur && s.stop(t + dur);
    return s;
  };
  const gain = (v) => {
      const g = ac.createGain();
      g.gain.value = v;
      return g;
    },
    filt = (type, f, q = 0.7) => {
      const b = ac.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    },
    pan = (v) => {
      if (!ac.createStereoPanner) return gain(1);
      const p = ac.createStereoPanner();
      p.pan.value = v;
      return p;
    };
  const osc = (type, f, t = 0, dur) => {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.start(t);
      dur && o.stop(t + dur);
      return o;
    },
    chain = (...n) => {
      for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]);
      return n[n.length - 1];
    };
  // percussive envelope
  const hit = (v, a, d, t = 0) => {
    const g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setTargetAtTime(0, t + a, d / 3);
    return g;
  };
  const nz = (sec, tilt) => noise(ac, sec, tilt);
  const mode = (f, v, d, t = 0, type = "sine") =>
    chain(osc(type, f, t, d * 2.4), hit(v, 0.0015, d, t), out);
  const puff = (type, f, q, v, a, d, t = 0, tilt = 0) =>
    chain(
      src(nz(a + d * 2.5, tilt), t),
      filt(type, f, q),
      hit(v, a, d, t),
      out,
    );
  return { ac, out, src, gain, filt, pan, osc, chain, hit, nz, mode, puff };
}
// a crowd of voices: sawtooth throats through two vowel formants, each on its own clock
function voices(k, n, dur, set) {
  for (let i = 0; i < n; i++) {
    const v = set(i),
      o = k.osc("sawtooth", v.f, 0, dur),
      g = k.gain(0),
      p = k.pan(rnd(-0.9, 0.9)),
      a = k.filt("bandpass", v.f1, 4),
      b = k.filt("bandpass", v.f2, 6),
      gb = k.gain(0.55);
    v.pitch?.(o.frequency);
    v.amp(g.gain);
    o.connect(a);
    o.connect(b);
    b.connect(gb);
    a.connect(g);
    gb.connect(g);
    g.connect(p);
    p.connect(k.out);
  }
}

// name: [seconds, sample rate, channels, loop fade, peak level, recipe]
const RECIPES = {
  ui: [
    0.09,
    44100,
    1,
    0,
    0.5,
    (k) => {
      k.mode(1850, 0.5, 0.018);
      k.mode(3700, 0.12, 0.01);
      k.puff("highpass", 5000, 0.7, 0.12, 0.0005, 0.006);
    },
  ],
  step: [
    0.3,
    44100,
    1,
    0,
    0.6,
    (k) => {
      const o = k.osc("sine", 125, 0, 0.2);
      o.frequency.exponentialRampToValueAtTime(58, 0.07);
      k.chain(o, k.hit(0.8, 0.003, 0.07), k.out);
      k.puff("lowpass", 750, 0.6, 0.7, 0.002, 0.05);
      k.puff("bandpass", 2300, 0.8, 0.1, 0.01, 0.07, 0.025);
    },
  ],
  bounce: [
    0.45,
    44100,
    1,
    0,
    0.8,
    (k) => {
      const o = k.osc("sine", 210, 0, 0.4);
      o.frequency.exponentialRampToValueAtTime(72, 0.06);
      k.chain(o, k.hit(1, 0.0015, 0.13), k.out);
      k.mode(415, 0.22, 0.05);
      k.mode(790, 0.13, 0.035);
      k.puff("lowpass", 1600, 0.6, 0.55, 0.0008, 0.022);
    },
  ],
  dribble: [
    0.35,
    44100,
    1,
    0,
    0.7,
    (k) => {
      const o = k.osc("sine", 185, 0, 0.3);
      o.frequency.exponentialRampToValueAtTime(78, 0.05);
      k.chain(o, k.hit(1, 0.0015, 0.1), k.out);
      k.mode(460, 0.2, 0.04);
      k.puff("bandpass", 1100, 0.7, 0.4, 0.0008, 0.016);
    },
  ],
  swish: [
    0.6,
    44100,
    1,
    0,
    0.75,
    (k) => {
      const f = k.filt("bandpass", 2200, 0.9),
        e = k.gain(0),
        am = k.gain(0.75),
        l = k.osc("triangle", 34, 0, 0.6),
        lg = k.gain(0.25);
      f.frequency.setValueAtTime(1800, 0);
      f.frequency.exponentialRampToValueAtTime(5600, 0.1);
      f.frequency.exponentialRampToValueAtTime(2300, 0.42);
      e.gain.setValueAtTime(0, 0);
      e.gain.linearRampToValueAtTime(1, 0.045);
      e.gain.setTargetAtTime(0, 0.07, 0.085);
      l.connect(lg);
      lg.connect(am.gain);
      k.chain(k.src(k.nz(0.6)), f, am, e, k.out);
      k.puff("highpass", 6500, 0.7, 0.18, 0.03, 0.1);
      k.puff("lowpass", 420, 0.7, 0.35, 0.02, 0.09, 0.05);
    },
  ],
  rim: [
    1.3,
    44100,
    1,
    0,
    0.8,
    (k) => {
      for (const [f, v, d] of [
        [196, 0.5, 0.16],
        [407, 0.55, 0.42],
        [571, 0.4, 0.55],
        [968, 0.34, 0.38],
        [1423, 0.26, 0.3],
        [2087, 0.18, 0.2],
        [2960, 0.12, 0.13],
        [4130, 0.07, 0.08],
      ]) {
        k.mode(f, v, d);
        k.mode(f * 1.0065, v * 0.5, d * 0.9);
      }
      k.puff("bandpass", 1500, 0.6, 0.7, 0.0006, 0.02);
      for (let i = 1; i < 6; i++)
        k.puff("bandpass", 2600, 2, 0.12 / i, 0.001, 0.02, 0.05 + i * 0.043);
    },
  ],
  board: [
    0.8,
    44100,
    1,
    0,
    0.85,
    (k) => {
      for (const [f, v, d] of [
        [88, 1, 0.22],
        [161, 0.7, 0.17],
        [243, 0.45, 0.13],
        [392, 0.25, 0.09],
        [655, 0.12, 0.06],
      ])
        k.mode(f, v, d);
      k.puff("lowpass", 900, 0.7, 0.7, 0.001, 0.03);
      for (let i = 0; i < 5; i++)
        k.puff(
          "bandpass",
          1900 + i * 160,
          3,
          0.09 / (1 + i * 0.5),
          0.001,
          0.02,
          0.02 + i * 0.031,
        );
    },
  ],
  flick: [
    0.25,
    44100,
    1,
    0,
    0.4,
    (k) => {
      k.puff("bandpass", 1300, 0.8, 0.7, 0.02, 0.06);
      k.puff("bandpass", 420, 0.8, 0.4, 0.004, 0.03);
    },
  ],
  squeak: [
    0.3,
    44100,
    1,
    0,
    0.35,
    (k) => {
      const o = k.osc("triangle", 1650, 0, 0.2),
        l = k.osc("sine", 87, 0, 0.2),
        lg = k.gain(150);
      o.frequency.exponentialRampToValueAtTime(2550, 0.06);
      o.frequency.exponentialRampToValueAtTime(2050, 0.13);
      l.connect(lg);
      lg.connect(o.frequency);
      k.chain(o, k.hit(0.5, 0.012, 0.085), k.out);
      k.puff("bandpass", 2700, 1.5, 0.28, 0.01, 0.06);
    },
  ],
  strike: [
    1.1,
    44100,
    1,
    0,
    0.6,
    (k) => {
      for (const [t, v] of [
        [0, 0.6],
        [0.17, 0.35],
        [0.31, 1],
      ]) {
        k.mode(142, 0.8 * v, 0.07, t);
        k.mode(318, 0.4 * v, 0.04, t);
        k.puff("bandpass", 1900, 0.8, 0.45 * v, 0.0008, 0.014, t);
      }
      k.mode(120, 0.1, 0.5, 0.31, "sawtooth");
    },
  ],
  buzzer: [
    1.5,
    44100,
    1,
    0,
    0.8,
    (k) => {
      const g = k.gain(0),
        sh = k.ac.createWaveShaper(),
        c = new Float32Array(257);
      for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.6);
      sh.curve = c;
      g.gain.setValueAtTime(0, 0);
      g.gain.linearRampToValueAtTime(0.3, 0.02);
      g.gain.setValueAtTime(0.3, 1.12);
      g.gain.linearRampToValueAtTime(0, 1.24);
      for (const f of [233, 236.5, 293.5, 349, 466])
        k.osc("sawtooth", f, 0, 1.4).connect(g);
      k.chain(
        g,
        sh,
        k.filt("bandpass", 900, 0.35),
        k.filt("lowpass", 3400, 0.6),
        k.out,
      );
    },
  ],
  roar: [
    7.5,
    32000,
    2,
    0,
    0.95,
    (k) => {
      const D = 7.5,
        env = (g, a, h, r, v) => {
          g.setValueAtTime(0.0001, 0);
          g.linearRampToValueAtTime(v, a);
          g.setValueAtTime(v, h);
          g.setTargetAtTime(0, h, r);
        };
      for (const s of [-0.75, 0.75]) {
        const e = k.gain(0),
          p = k.pan(s),
          n = k.src(k.nz(D, 0.25));
        env(e.gain, 0.22, 1.5, 1.5, 1);
        for (const [f, q, v] of [
          [520, 0.9, 0.62],
          [980, 1.1, 0.75],
          [1750, 1.2, 0.4],
          [3100, 0.9, 0.2],
        ])
          k.chain(n, k.filt("bandpass", f, q), k.gain(v), e);
        k.chain(e, k.filt("lowpass", 4800, 0.5), p, k.out);
      }
      voices(k, 46, D, (i) => {
        const f = i % 3 ? rnd(150, 270) : rnd(270, 470),
          t = rnd(0, 0.3),
          h = rnd(0.7, 2.8);
        return {
          f,
          f1: rnd(620, 860),
          f2: rnd(1080, 1500),
          pitch: (q) => {
            q.setValueAtTime(f * 0.84, 0);
            q.linearRampToValueAtTime(f * rnd(1.1, 1.3), t + 0.3);
            for (let x = t + 0.5; x < D; x += 0.16)
              q.linearRampToValueAtTime(
                f * rnd(1.0, 1.24) * (1 - x * 0.025),
                x,
              );
          },
          amp: (g) => {
            g.setValueAtTime(0, 0);
            g.setTargetAtTime(rnd(0.05, 0.13), t, 0.06);
            g.setTargetAtTime(0, t + h, rnd(0.3, 0.9));
          },
        };
      });
      for (let i = 0; i < 6; i++) {
        const t = rnd(0.4, 3.6),
          f = rnd(2100, 3000),
          o = k.osc("sine", f, t, 0.7),
          g = k.hit(0.035, 0.05, 0.5, t);
        o.frequency.setValueAtTime(f, t);
        o.frequency.linearRampToValueAtTime(f * 1.32, t + 0.18);
        o.frequency.linearRampToValueAtTime(f * 0.9, t + 0.5);
        k.chain(o, g, k.pan(rnd(-0.9, 0.9)), k.out);
      }
      const cb = k.ac.createBuffer(2, D * k.ac.sampleRate, k.ac.sampleRate);
      for (let i = 0; i < 1500; i++) {
        const t = 0.35 + Math.pow(Math.random(), 1.5) * 6.4,
          at = Math.floor(t * k.ac.sampleRate),
          l = Math.random(),
          v = rnd(0.15, 0.7) * Math.exp(-t * 0.28);
        for (let c = 0; c < 2; c++) {
          const d = cb.getChannelData(c),
            w = v * (c ? l : 1 - l);
          for (let j = 0; j < 260 && at + j < d.length; j++)
            d[at + j] += (Math.random() * 2 - 1) * w * Math.exp(-j / 45);
        }
      }
      k.chain(k.src(cb), k.filt("bandpass", 1500, 0.7), k.gain(1.1), k.out);
    },
  ],
  groan: [
    3.4,
    32000,
    2,
    0,
    0.8,
    (k) => {
      const D = 3.4;
      voices(k, 40, D, (i) => {
        const f = i % 3 ? rnd(125, 215) : rnd(215, 330),
          t = rnd(0, 0.22),
          h = rnd(0.5, 1.1);
        return {
          f,
          f1: rnd(380, 520),
          f2: rnd(700, 900),
          pitch: (q) => {
            q.setValueAtTime(f * 1.08, 0);
            q.linearRampToValueAtTime(f * 1.2, t + 0.16);
            q.linearRampToValueAtTime(f * 0.8, t + 1.4);
            q.linearRampToValueAtTime(f * 0.7, D);
          },
          amp: (g) => {
            g.setValueAtTime(0, 0);
            g.setTargetAtTime(rnd(0.06, 0.13), t, 0.09);
            g.setTargetAtTime(0, t + h, rnd(0.3, 0.55));
          },
        };
      });
      for (const s of [-0.7, 0.7]) {
        const e = k.gain(0);
        e.gain.linearRampToValueAtTime(0.6, 0.28);
        e.gain.setTargetAtTime(0, 0.7, 0.6);
        k.chain(
          k.src(k.nz(D, 0.5)),
          k.filt("bandpass", 560, 0.7),
          e,
          k.pan(s),
          k.out,
        );
      }
    },
  ],
  murmur: [
    11.5,
    32000,
    2,
    1.5,
    0.6,
    (k) => {
      const D = 11.5;
      voices(k, 44, D, (i) => {
        const f = i % 5 < 3 ? rnd(95, 170) : rnd(175, 290),
          rate = rnd(2.8, 5.4);
        return {
          f,
          f1: rnd(330, 760),
          f2: rnd(900, 1900),
          pitch: (q) => {
            for (let t = 0; t < D; t += 1 / rate)
              q.setTargetAtTime(f * rnd(0.88, 1.18), t, 0.05);
          },
          amp: (g) => {
            let talk = Math.random() < 0.6;
            for (let t = 0; t < D; t += 1 / rate) {
              if (Math.random() < 0.09) talk = !talk;
              g.setTargetAtTime(talk ? rnd(0.015, 0.11) : 0, t, 0.035);
            }
          },
        };
      });
      for (const s of [-0.8, 0, 0.8]) {
        const e = k.gain(0.42);
        for (let t = 0; t < D; t += 0.5)
          e.gain.setTargetAtTime(rnd(0.32, 0.52), t, 0.35);
        k.chain(
          k.src(k.nz(D, 0.55)),
          k.filt("lowpass", 1500, 0.4),
          k.filt("highpass", 130, 0.5),
          e,
          k.pan(s),
          k.out,
        );
      }
    },
  ],
  hall: [
    7,
    32000,
    2,
    1,
    0.4,
    (k) => {
      for (const [f, v] of [
        [60, 0.2],
        [120, 0.13],
        [180, 0.05],
        [300, 0.02],
      ])
        k.chain(k.osc("sine", f, 0, 7), k.gain(v), k.out);
      for (const s of [-0.6, 0.6])
        k.chain(
          k.src(k.nz(7, 0.9)),
          k.filt("lowpass", 380, 0.5),
          k.gain(0.5),
          k.pan(s),
          k.out,
        );
    },
  ],
  office: [
    7,
    32000,
    2,
    1,
    0.3,
    (k) => {
      for (const s of [-0.5, 0.5])
        k.chain(
          k.src(k.nz(7, 0.95)),
          k.filt("lowpass", 520, 0.4),
          k.gain(0.4),
          k.pan(s),
          k.out,
        );
      for (let t = 0.25; t < 7; t += 1) {
        k.puff("bandpass", t % 2 < 1 ? 3300 : 2800, 6, 0.22, 0.0006, 0.01, t);
      }
    },
  ],
  control: [
    8,
    32000,
    2,
    1,
    0.32,
    (k) => {
      for (const s of [-0.6, 0.6])
        k.chain(
          k.src(k.nz(8, 0.6)),
          k.filt("bandpass", 640, 0.5),
          k.gain(0.3),
          k.pan(s),
          k.out,
        );
      for (const [f, v] of [
        [100, 0.07],
        [200, 0.045],
        [417, 0.02],
        [1240, 0.005],
      ])
        k.chain(k.osc("sine", f, 0, 8), k.gain(v), k.out);
      [
        [1.6, 988],
        [1.72, 1319],
        [4.9, 784],
        [6.3, 1175],
      ].forEach(([t, f]) => k.mode(f, 0.035, 0.09, t));
    },
  ],
  film: [
    6,
    32000,
    2,
    1,
    0.3,
    (k) => {
      const am = k.gain(0.5),
        l = k.osc("sawtooth", 24, 0, 6),
        lg = k.gain(0.38);
      l.connect(lg);
      lg.connect(am.gain);
      k.chain(
        k.src(k.nz(6, 0.3)),
        k.filt("bandpass", 1300, 0.8),
        am,
        k.gain(0.16),
        k.pan(-0.35),
        k.out,
      );
      k.chain(
        k.src(k.nz(6, 0.95)),
        k.filt("lowpass", 300, 0.5),
        k.gain(0.5),
        k.out,
      );
      k.chain(k.osc("triangle", 96, 0, 6), k.gain(0.03), k.out);
    },
  ],
  theatre: [
    8,
    32000,
    2,
    1,
    0.3,
    (k) => {
      for (const s of [-0.8, 0.8])
        k.chain(
          k.src(k.nz(8, 0.9)),
          k.filt("lowpass", 260, 0.4),
          k.gain(0.8),
          k.pan(s),
          k.out,
        );
      for (const [f, v] of [
        [55, 0.05],
        [82.4, 0.035],
        [110, 0.02],
      ])
        k.chain(k.osc("sine", f, 0, 8), k.gain(v), k.out);
    },
  ],
};
const ROOMTONE = {
  "trade-value": "office",
  "game-prediction": "control",
  "play-clustering": "film",
  "draft-projection": "theatre",
};

export async function renderSound(name) {
  const [sec, sr, ch, loop, peak, make] = RECIPES[name],
    OC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext,
    oc = new OC(ch, Math.ceil(sec * sr), sr);
  make(kit(oc, oc.destination));
  const buf = await new Promise((ok, no) => {
    const p = oc.startRendering();
    oc.oncomplete = (e) => ok(e.renderedBuffer);
    p?.then?.(ok, no);
  });
  // loops: fold the tail over the head so the seam is inaudible, then set the level
  const nf = Math.floor(loop * sr),
    n = buf.length - nf;
  let out = buf,
    top = 0;
  if (nf) {
    out = oc.createBuffer(ch, n, sr);
    for (let c = 0; c < ch; c++) {
      const a = buf.getChannelData(c),
        b = out.getChannelData(c);
      b.set(a.subarray(0, n));
      for (let i = 0; i < nf; i++) {
        const u = i / nf;
        b[i] = a[i] * Math.sqrt(u) + a[n + i] * Math.sqrt(1 - u);
      }
    }
  }
  for (let c = 0; c < ch; c++) {
    const a = out.getChannelData(c);
    for (let i = 0; i < a.length; i++) top = Math.max(top, Math.abs(a[i]));
  }
  const s = peak / (top || 1);
  for (let c = 0; c < ch; c++) {
    const a = out.getChannelData(c),
      m = a.length;
    for (let i = 0; i < m; i++) a[i] *= s;
    if (!nf)
      for (let i = 0, f = Math.min(400, m); i < f; i++) a[m - 1 - i] *= i / f;
  }
  return out;
}
export const SOUND_NAMES = Object.keys(RECIPES);

export function createSound({ quality }) {
  let ac = null,
    on = false,
    paused = false,
    building = null,
    bus,
    bank = {},
    place = "court",
    room = null,
    mood = "idle",
    swell = 0.3,
    hold = 0;
  const loops = {};
  const safe =
    (f) =>
    (...a) => {
      try {
        return f(...a);
      } catch (e) {
        return undefined;
      }
    };
  function graph() {
    const g = (v) => {
      const x = ac.createGain();
      x.gain.value = v;
      return x;
    };
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.ratio.value = 8;
    lim.attack.value = 0.004;
    lim.release.value = 0.22;
    const master = g(0),
      fx = g(1),
      crowd = g(1),
      wall = ac.createBiquadFilter(),
      rooms = g(1),
      rev = ac.createConvolver(),
      wet = g(0.3);
    wall.type = "lowpass";
    wall.frequency.value = 9000;
    wall.Q.value = 0.4;
    // the hall: sparse early echoes, then a dark tail
    const n = Math.floor(2.3 * ac.sampleRate),
      ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let l = 0;
      for (let i = 0; i < n; i++) {
        const t = i / ac.sampleRate,
          k = 0.55 * Math.exp(-t * 1.6) + 0.04;
        l += (Math.random() * 2 - 1 - l) * k;
        d[i] = l * Math.exp(-t * 2.9) * Math.min(1, t * 26);
      }
      for (const t of [0.021, 0.034, 0.052, 0.071, 0.097])
        d[Math.floor((t + c * 0.004) * ac.sampleRate)] +=
          0.9 * Math.exp(-t * 9);
    }
    rev.buffer = ir;
    fx.connect(master);
    fx.connect(rev);
    crowd.connect(wall);
    wall.connect(master);
    wall.connect(rev);
    rev.connect(wet);
    wet.connect(master);
    rooms.connect(master);
    master.connect(lim);
    lim.connect(ac.destination);
    bus = { master, fx, crowd, wall, rooms, wet };
  }
  async function build() {
    for (const n of SOUND_NAMES) {
      if (quality.small && n === "groan")
        await new Promise((r) => setTimeout(r, 30));
      try {
        bank[n] = await renderSound(n);
      } catch {}
    }
  }
  function loop(n, to) {
    if (loops[n] || !bank[n]) return loops[n];
    const s = ac.createBufferSource(),
      g = ac.createGain();
    s.buffer = bank[n];
    s.loop = true;
    g.gain.value = 0;
    s.connect(g);
    g.connect(to);
    s.start(0, Math.random() * bank[n].duration);
    return (loops[n] = g);
  }
  function play(n, { gain = 1, rate = 1, pan = 0, to } = {}) {
    if (!on || paused || !bank[n] || ac.state !== "running") return;
    const s = ac.createBufferSource(),
      g = ac.createGain();
    s.buffer = bank[n];
    s.playbackRate.value = rate;
    g.gain.value = gain;
    s.connect(g);
    let o = g;
    if (pan && ac.createStereoPanner) {
      o = ac.createStereoPanner();
      o.pan.value = pan;
      g.connect(o);
    }
    o.connect(to || bus.fx);
    s.start();
  }
  const level = (v) => {
    const t = ac.currentTime;
    bus.master.gain.cancelScheduledValues(t);
    bus.master.gain.setTargetAtTime(v, t, 0.09);
  };
  return {
    play: safe(play),
    get bank() {
      return bank;
    },
    get context() {
      return ac;
    },
    get ready() {
      return building;
    },
    crowd: safe((k) => {
      mood = k;
      hold = k === "make" ? 3.2 : k === "miss" ? 1.2 : 0;
      if (k === "make")
        play("roar", { gain: 0.85, rate: rnd(0.97, 1.03), to: bus?.crowd });
      if (k === "miss")
        play("groan", { gain: 0.6, rate: rnd(0.96, 1.04), to: bus?.crowd });
    }),
    scene: safe((p, id) => {
      place = p;
      room = id || null;
    }),
    strike: safe(() => play("strike", { gain: 0.5 })),
    command(cmd) {
      try {
        if (cmd === "on") {
          const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (
            !AC ||
            !(
              globalThis.OfflineAudioContext ||
              globalThis.webkitOfflineAudioContext
            )
          )
            return false;
          if (!ac) {
            ac = new AC({ latencyHint: "interactive" });
            graph();
          }
          on = true;
          paused = false;
          ac.resume?.()?.catch?.(() => {});
          building ||= build();
          level(0.8);
        } else if (cmd === "off") {
          on = false;
          if (ac) {
            level(0);
            setTimeout(() => {
              if (!on) ac.suspend?.()?.catch?.(() => {});
            }, 450);
          }
        } else if (cmd === "pause" && on && !paused) {
          paused = true;
          level(0);
          setTimeout(() => {
            if (paused) ac.suspend?.()?.catch?.(() => {});
          }, 350);
        }
      } catch {
        on = false;
      }
      return on;
    },
    tick: safe((dt, cam) => {
      if (!on || !ac) return;
      if (paused) {
        paused = false;
        ac.resume?.()?.catch?.(() => {});
        level(0.8);
      }
      if (ac.state !== "running") return;
      const now = ac.currentTime,
        set = (p, v, k) => p.setTargetAtTime(v, now, k),
        y = cam.position.y,
        away = Math.min(1, Math.max(0, (y - 10.5) / 13)),
        deep = Math.min(1, Math.max(0, (y - 26.6) / 1.6));
      hold -= dt;
      if (hold < 0 && (mood === "make" || mood === "miss")) mood = "idle";
      const want =
        { idle: 0.34, anticipate: 0.52, hush: 0.2, make: 0.85, miss: 0.3 }[
          mood
        ] ?? 0.34;
      swell +=
        (want - swell) *
        (1 -
          Math.exp(-dt * (mood === "make" ? 6 : mood === "hush" ? 2.4 : 0.9)));
      const m = loop("murmur", bus.crowd);
      if (m) set(m.gain, swell, 0.08);
      set(
        bus.wall.frequency,
        9000 * Math.pow(0.034, away) * (1 - 0.45 * deep),
        0.12,
      );
      set(bus.crowd.gain, (1 - 0.5 * away) * (1 - 0.72 * deep), 0.12);
      set(bus.wet.gain, 0.3 - 0.16 * away - 0.08 * deep, 0.2);
      const hum = away > 0.02 ? loop("hall", bus.rooms) : loops.hall;
      if (hum)
        set(hum.gain, Math.min(1, away * 1.4) * (1 - 0.8 * deep) * 0.6, 0.2);
      for (const [id, n] of Object.entries(ROOMTONE)) {
        const want = room === id && deep > 0 ? deep * 0.8 : 0,
          g = want ? loop(n, bus.rooms) : loops[n];
        if (g) set(g.gain, want, 0.3);
      }
    }),
  };
}
