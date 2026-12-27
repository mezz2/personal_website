"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui";
import { TRY_SHOT_KEY } from "@/lib/hoops-lab/results";
import { TYPES, autoType, predict, type Shot } from "@/lib/hoops-lab/xfg";
import { Figure, Slider } from "./figure";

const START: Shot = {
  dist: 18,
  angle: -32,
  def: 4,
  type: "Pull-up jumper",
  clock: 12,
};

type ShotState = { shot: Shot; update: (patch: Partial<Shot>) => void };
const ShotContext = createContext<ShotState | null>(null);

function useShot() {
  const state = useContext(ShotContext);
  if (!state) throw new Error("useShot needs a ShotProvider above it");
  return state;
}

export function ShotProvider({ children }: { children: ReactNode }) {
  const [shot, setShot] = useState(START);
  const value = useMemo(
    () => ({
      shot,
      update: (patch: Partial<Shot>) => setShot((s) => ({ ...s, ...patch })),
    }),
    [shot],
  );
  return <ShotContext.Provider value={value}>{children}</ShotContext.Provider>;
}

// The court is drawn at ten units to the foot with the hoop here.
const HOOP = { x: 250, y: 347 };
const DEG = Math.PI / 180;
const COLD = [47, 111, 176];
const MID = [244, 239, 230];
const HOT = [226, 59, 46];

function heat(p: number) {
  const t = Math.max(-1, Math.min(1, (p - 0.42) / 0.13));
  const end = t < 0 ? COLD : HOT;
  const mix = MID.map((c, i) => Math.round(c + (end[i] - c) * Math.abs(t)));
  return `rgb(${mix.join(",")})`;
}

const HEXES = Array.from({ length: 25 * 27 }, (_, n) => {
  const row = Math.floor(n / 27);
  const x = 10 + (n % 27) * 18.5 + (row % 2) * 9.25;
  const y = 385 - row * 16;
  const dx = (x - HOOP.x) / 10;
  const dy = (HOOP.y - y) / 10;
  const points = [0, 1, 2, 3, 4, 5]
    .map((k) => {
      const a = (k * Math.PI) / 3;
      return `${(x + 9.2 * Math.sin(a)).toFixed(1)},${(y + 9.2 * Math.cos(a)).toFixed(1)}`;
    })
    .join(" ");
  return {
    x,
    y,
    points,
    dist: Math.hypot(dx, dy),
    angle: Math.atan2(dx, dy) / DEG,
  };
}).filter((h) => h.x <= 492 && h.y >= 12 && h.dist <= 31);

function typeAt(type: string, dist: number) {
  const layup = type === "Layup";
  return (layup && dist > 6) || (!layup && dist <= 4) ? autoType(dist) : type;
}

function Court() {
  const { shot, update } = useShot();
  const x = HOOP.x + Math.sin(shot.angle * DEG) * shot.dist * 10;
  const y = HOOP.y - Math.cos(shot.angle * DEG) * shot.dist * 10;
  const { def, type, clock } = shot;

  const cells = useMemo(
    () =>
      HEXES.map((h) => (
        <polygon
          key={h.points}
          points={h.points}
          fill={heat(
            predict({
              dist: h.dist,
              angle: h.angle,
              def,
              clock,
              type: typeAt(type, h.dist),
            }).p,
          )}
        />
      )),
    [def, type, clock],
  );

  function moveTo(px: number, py: number) {
    const dx = (px - HOOP.x) / 10;
    const dy = (HOOP.y - py) / 10;
    const dist = Math.min(31, Math.max(2, Math.hypot(dx, dy)));
    const angle = Math.max(
      -88,
      Math.min(88, Math.atan2(dx, Math.max(dy, 0.2)) / DEG),
    );
    const next = autoType(dist);
    update(
      next === autoType(shot.dist)
        ? { dist, angle }
        : { dist, angle, type: next },
    );
  }

  function onClick(e: MouseEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    moveTo(
      ((e.clientX - box.left) / box.width) * 500,
      ((e.clientY - box.top) / box.height) * 400,
    );
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = {
      ArrowLeft: [-10, 0],
      ArrowRight: [10, 0],
      ArrowUp: [0, -10],
      ArrowDown: [0, 10],
    }[e.key];
    if (!step) return;
    e.preventDefault();
    moveTo(x + step[0], y + step[1]);
  }

  return (
    <svg
      viewBox="0 0 500 400"
      className="block w-full h-auto cursor-crosshair touch-manipulation"
      tabIndex={0}
      role="application"
      aria-label={`Half court. The shot is ${Math.round(shot.dist)} feet out. Use the arrow keys to move it.`}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      {cells}
      <g fill="none" stroke="var(--ink)" strokeOpacity={0.5} strokeWidth={2.5}>
        <path d="M1 399V2M499 2v397M1 398.5h498" />
        <rect x={170} y={209} width={160} height={190} />
        <path d="M190 209a60 60 0 0 1 120 0M30 399V262A237.5 237.5 0 0 1 470 262V399M210 347a40 40 0 0 1 80 0" />
      </g>
      <circle
        cx={HOOP.x}
        cy={HOOP.y}
        r={8}
        fill="none"
        stroke="var(--ink)"
        strokeWidth={3}
      />
      <path
        d={`M${x.toFixed(1)} ${y.toFixed(1)}L${HOOP.x} ${HOOP.y}`}
        stroke="var(--ink)"
        strokeWidth={2.5}
        strokeDasharray="7 6"
      />
      <circle
        cx={x.toFixed(1)}
        cy={y.toFixed(1)}
        r={12}
        fill="var(--ink)"
        stroke="#fff"
        strokeWidth={3.5}
      />
    </svg>
  );
}

export function CourtFigure() {
  const { shot, update } = useShot();

  function sendShot() {
    try {
      sessionStorage.setItem(TRY_SHOT_KEY, JSON.stringify(shot));
    } catch {}
  }

  return (
    <Figure caption="Placeholder model. Blue is below 42%, red is above.">
      <div
        className="flex items-baseline gap-3.5 flex-wrap mb-3"
        aria-live="polite"
      >
        <strong className="font-[family-name:var(--font-serif)] font-normal text-[52px] leading-none text-[var(--ink-deep)]">
          {Math.round(predict(shot).p * 100)}%
        </strong>
        <span>chance from {Math.round(shot.dist)} feet</span>
      </div>
      <Court />
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 mt-4 mb-4">
        <Slider
          label="Defender"
          readout={`${shot.def} ft away`}
          min={1}
          max={10}
          step={0.5}
          value={shot.def}
          onChange={(e) => update({ def: Number(e.target.value) })}
        />
        <label className="block">
          Shot type
          <select
            className="block w-full h-11 mt-1 px-2 text-[16px] text-[var(--ink-deep)] bg-[var(--paper-warm)] border border-[var(--line)] rounded-[var(--radius-sm)]"
            value={shot.type}
            onChange={(e) => update({ type: e.target.value })}
          >
            {TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
      </div>
      <Button size="lg" href="/hoops-lab/play#shot-quality" onClick={sendShot}>
        Take this shot in the arena
      </Button>
    </Figure>
  );
}

export function InputsFigure() {
  const { shot } = useShot();
  return (
    <Figure
      title="What moves this shot"
      caption="Log-odds compared with a nine-foot shot with a defender about four feet away. Right helps, left hurts."
    >
      <dl className="grid gap-2.5 m-0">
        {Object.entries(predict(shot).parts).map(([name, value]) => {
          const width = Math.min(50, (Math.abs(value) / 1.1) * 50);
          return (
            <div
              key={name}
              className="grid grid-cols-[6.6em_minmax(0,1fr)_3.4em] gap-2.5 items-center"
            >
              <dt>{name}</dt>
              <dd aria-hidden className="relative m-0 h-4">
                <span className="absolute left-1/2 -inset-y-1 w-px bg-[var(--line-strong)]" />
                <span
                  className="absolute inset-y-0 rounded-[2px]"
                  style={{
                    left: `${(value < 0 ? 50 - width : 50).toFixed(2)}%`,
                    width: `${width.toFixed(2)}%`,
                    background:
                      value < 0 ? "var(--viz-cold)" : "var(--viz-hot)",
                  }}
                />
              </dd>
              <dd className="m-0 text-right font-semibold text-[var(--ink-deep)]">
                {value > 0 ? "+" : value < 0 ? "−" : ""}
                {Math.abs(value).toFixed(2)}
              </dd>
            </div>
          );
        })}
      </dl>
    </Figure>
  );
}
