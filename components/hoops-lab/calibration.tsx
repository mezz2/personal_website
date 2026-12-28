"use client";

import { useMemo, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";
import {
  RESULTS_KEY,
  averageLoss,
  clearedResults,
  parseResults,
} from "@/lib/hoops-lab/results";
import { SHOTS, bins, predict, type Bin } from "@/lib/hoops-lab/xfg";
import { Figure } from "./figure";

const CHANGED = "hoopslab-results";

function subscribe(notify: () => void) {
  // pageshow covers coming back from the arena with the browser's back button.
  const events = ["storage", "pageshow", CHANGED];
  events.forEach((name) => window.addEventListener(name, notify));
  return () =>
    events.forEach((name) => window.removeEventListener(name, notify));
}

function readRaw() {
  try {
    return localStorage.getItem(RESULTS_KEY);
  } catch {
    return null;
  }
}

function useCalls() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => parseResults(raw), [raw]);
}

function clearResults() {
  try {
    localStorage.setItem(RESULTS_KEY, clearedResults(readRaw()));
  } catch {}
  window.dispatchEvent(new Event(CHANGED));
}

const MODEL_BINS = bins(
  SHOTS.map((shot) => ({ model: predict(shot).p, y: shot.made })),
  "model",
);
const X = (p: number) => 56 + p * 480;
const Y = (p: number) => 380 - p * 356;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

function Dots({ data, color }: { data: Bin[]; color: string }) {
  const line = data
    .map((b) => `${X(b.x).toFixed(1)} ${Y(b.y).toFixed(1)}`)
    .join("L");
  return (
    <>
      <path
        d={`M${line}`}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeOpacity={0.55}
      />
      {data.map((b) => (
        <circle
          key={b.x}
          cx={X(b.x).toFixed(1)}
          cy={Y(b.y).toFixed(1)}
          r={(5 + Math.min(11, Math.sqrt(b.n) * 2)).toFixed(1)}
          fill={color}
          stroke="#fff"
          strokeWidth={2}
        />
      ))}
    </>
  );
}

export function CalibrationFigure() {
  const calls = useCalls();
  return (
    <Figure
      title="You and the model on one chart"
      caption="Model line: all 80 simulated shots. Bigger dots hold more shots."
    >
      <svg
        viewBox="0 0 560 430"
        className="block w-full h-auto overflow-visible text-[23px] sm:text-[15px]"
        role="img"
        aria-label="Calibration chart comparing predicted chance with how often shots went in"
        fill="var(--ink-muted)"
      >
        {TICKS.map((v) => (
          <g key={v}>
            <path d={`M56 ${Y(v)}h480`} stroke="var(--line-warm)" />
            <text x={46} y={Y(v) + 5} textAnchor="end">
              {v * 100}
            </text>
            <text x={X(v)} y={402} textAnchor="middle">
              {v * 100}
            </text>
          </g>
        ))}
        <path
          d="M56 380L536 24"
          stroke="var(--ink-faint)"
          strokeDasharray="6 6"
        />
        <text x={296} y={425} textAnchor="middle">
          Predicted chance, %
        </text>
        <text x={66} y={18}>
          Went in, %
        </text>
        <Dots data={MODEL_BINS} color="var(--blue)" />
        {calls.length ? (
          <Dots data={bins(calls, "guess")} color="var(--ink)" />
        ) : null}
        <g fontWeight={600}>
          <circle cx={396} cy={330} r={7} fill="var(--blue)" />
          <text x={412} y={335}>
            Model
          </text>
          {calls.length ? (
            <>
              <circle cx={396} cy={356} r={7} fill="var(--ink)" />
              <text x={412} y={361}>
                You
              </text>
            </>
          ) : null}
        </g>
      </svg>
    </Figure>
  );
}

export function CalibrationSummary({ className }: { className?: string }) {
  const calls = useCalls();
  return (
    <>
      <p className={className}>
        {calls.length
          ? `You have called ${calls.length} shots, with an average log loss of ${averageLoss(calls, "guess").toFixed(3)}. The model scored ${averageLoss(calls, "model").toFixed(3)} on the same shots.${calls.length < 60 ? " That is a small sample, so expect your dots to jump around." : ""}`
          : "Play ten shots in the arena and your own dots appear here, next to the model."}
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Button size="lg" href="/hoops-lab/play/shot-quality">
          {calls.length ? "Add ten more shots" : "Play ten shots"}
        </Button>
        {calls.length ? (
          <Button size="lg" variant="ghost" onClick={clearResults}>
            Clear my results
          </Button>
        ) : null}
      </div>
    </>
  );
}
