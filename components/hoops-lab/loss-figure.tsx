"use client";

import { useState } from "react";
import { loss } from "@/lib/hoops-lab/xfg";
import { Figure, Slider } from "./figure";

const X = (p: number) => 48 + p * 494;
const Y = (l: number) => 262 - Math.min(l, 4) * 60;
const curve = (made: number) =>
  Array.from({ length: 99 }, (_, i) => {
    const p = (i + 1) / 100;
    return `${i ? "L" : "M"}${X(p).toFixed(1)} ${Y(loss(p, made)).toFixed(1)}`;
  }).join("");
const MADE = curve(1);
const MISSED = curve(0);

export function LossFigure() {
  const [percent, setPercent] = useState(80);
  const p = percent / 100;
  return (
    <Figure
      title="The penalty for one guess"
      caption={`Say ${percent}%: a make costs ${loss(p, 1).toFixed(2)}, a miss costs ${loss(p, 0).toFixed(2)}.`}
    >
      <svg
        viewBox="0 0 560 300"
        className="block w-full h-auto mb-3 overflow-visible text-[23px] sm:text-[15px]"
        role="img"
        aria-label="Log loss penalty against predicted chance, for a made and a missed shot"
        fill="var(--ink-muted)"
      >
        {[0, 1, 2, 3, 4].map((v) => (
          <g key={v}>
            <path d={`M48 ${Y(v)}h494`} stroke="var(--line-warm)" />
            <text x={38} y={Y(v) + 5} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <text key={v} x={X(v)} y={286} textAnchor="middle">
            {v * 100}%
          </text>
        ))}
        <g fill="none" strokeWidth={3.5}>
          <path d={MADE} stroke="var(--viz-hot)" />
          <path d={MISSED} stroke="var(--viz-cold)" />
        </g>
        <text x={X(0.12)} y={Y(2.75)} fill="var(--viz-hot)">
          It went in
        </text>
        <text x={X(0.7)} y={Y(1.75)} textAnchor="end" fill="var(--viz-cold)">
          It missed
        </text>
        <path
          d={`M${X(p).toFixed(1)} 22V262`}
          stroke="var(--ink)"
          strokeDasharray="4 5"
        />
        {[1, 0].map((made) => (
          <circle
            key={made}
            cx={X(p).toFixed(1)}
            cy={Y(loss(p, made)).toFixed(1)}
            r={8}
            fill={made ? "var(--viz-hot)" : "var(--viz-cold)"}
            stroke="#fff"
            strokeWidth={2.5}
          />
        ))}
      </svg>
      <Slider
        label="Your prediction"
        readout={`${percent}%`}
        min={1}
        max={99}
        value={percent}
        onChange={(e) => setPercent(Number(e.target.value))}
      />
    </Figure>
  );
}
