"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  attention,
  bridges,
  constellations,
  plate,
  stars,
  type Star,
} from "@/data/mind";

const W = 1200;
const H = 800;
const PAD = 44;

const byId = new Map(stars.map((s) => [s.id, s]));

function smoothPath(points: { x: number; y: number }[]) {
  if (points.length < 2) return "";
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function daysAgo(iso: string) {
  const observed = new Date("2026-12-12");
  const d = Math.round((observed.getTime() - new Date(iso).getTime()) / 86400000);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  return `${d} days ago`;
}

function fieldStars(count: number) {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, () => ({
    x: PAD + 6 + rand() * (W - 2 * PAD - 12),
    y: PAD + 6 + rand() * (H - 2 * PAD - 12),
    r: rand() < 0.85 ? 0.6 : 1,
    o: 0.12 + rand() * 0.22,
  }));
}

const FIELD = fieldStars(260);

function Graticule() {
  const parallels = [140, 260, 380, 500, 620, 740];
  const meridians = [-2, -1, 0, 1, 2, 3, 4];
  const cx = W / 2;
  return (
    <g stroke="var(--ink)" fill="none" strokeWidth={0.5}>
      {parallels.map((y, i) => (
        <path
          key={y}
          d={`M ${PAD} ${y} Q ${cx} ${y - 46} ${W - PAD} ${y}`}
          opacity={0.09}
          strokeDasharray={i % 2 ? "2 5" : undefined}
        />
      ))}
      {meridians.map((m) => {
        const top = cx + m * 190 - 95;
        const bottom = cx + (m * 190 - 95) * 1.18;
        return (
          <path
            key={m}
            d={`M ${top} ${PAD} Q ${(top + bottom) / 2 + m * 6} ${H / 2} ${bottom} ${H - PAD}`}
            opacity={0.07}
          />
        );
      })}
    </g>
  );
}

function Frame() {
  const ticks = [];
  for (let x = PAD; x <= W - PAD; x += 24) {
    const major = (x - PAD) % 192 === 0;
    ticks.push(
      <line key={`t${x}`} x1={x} y1={PAD} x2={x} y2={PAD - (major ? 9 : 4)} />,
      <line key={`b${x}`} x1={x} y1={H - PAD} x2={x} y2={H - PAD + (major ? 9 : 4)} />,
    );
  }
  for (let y = PAD; y <= H - PAD; y += 24) {
    const major = (y - PAD) % 192 === 0;
    ticks.push(
      <line key={`l${y}`} x1={PAD} y1={y} x2={PAD - (major ? 9 : 4)} y2={y} />,
      <line key={`r${y}`} x1={W - PAD} y1={y} x2={W - PAD + (major ? 9 : 4)} y2={y} />,
    );
  }
  const hourLabels = [0, 1, 2, 3, 4, 5].map((i) => (
    <text key={`h${i}`} x={PAD + i * 192} y={PAD - 15} textAnchor="middle">
      {`${i * 4}h`}
    </text>
  ));
  const decLabels = [0, 1, 2, 3].map((i) => (
    <text key={`d${i}`} x={PAD - 14} y={PAD + i * 192 + 3} textAnchor="end">
      {`${60 - i * 30 >= 0 ? "+" : "−"}${Math.abs(60 - i * 30)}°`}
    </text>
  ));
  return (
    <g>
      <rect
        x={PAD - 22}
        y={PAD - 22}
        width={W - 2 * PAD + 44}
        height={H - 2 * PAD + 44}
        fill="none"
        stroke="var(--ink)"
        strokeWidth={1.4}
      />
      <rect
        x={PAD}
        y={PAD}
        width={W - 2 * PAD}
        height={H - 2 * PAD}
        fill="none"
        stroke="var(--ink)"
        strokeWidth={0.6}
      />
      <g stroke="var(--ink)" strokeWidth={0.6} opacity={0.55}>
        {ticks}
      </g>
      <g
        fontFamily="var(--font-mono)"
        fontSize={9}
        fill="var(--ink-ghost)"
        letterSpacing="0.06em"
      >
        {hourLabels}
        {decLabels}
      </g>
    </g>
  );
}

function StarGlyph({ star, current }: { star: Star; current: boolean }) {
  const fill = current ? "var(--blue)" : "var(--ink)";
  if (star.dormant) {
    return <circle r={3.2} fill="var(--paper-warm)" stroke="var(--ink-faint)" strokeWidth={0.9} />;
  }
  switch (star.magnitude) {
    case 1:
      return (
        <g>
          <circle r={9.5} fill="none" stroke={fill} strokeWidth={0.6} />
          <circle r={5.6} fill={fill} />
          <g stroke={fill} strokeWidth={0.7}>
            <line x1={0} y1={-12} x2={0} y2={-16} />
            <line x1={0} y1={12} x2={0} y2={16} />
            <line x1={-12} y1={0} x2={-16} y2={0} />
            <line x1={12} y1={0} x2={16} y2={0} />
          </g>
        </g>
      );
    case 2:
      return <circle r={4.4} fill={fill} />;
    case 3:
      return <circle r={2.8} fill={fill} />;
    default:
      return <circle r={1.8} fill={fill} />;
  }
}

export default function MindChart() {
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [showTrail, setShowTrail] = useState(true);

  const active = hovered ?? selected;
  const activeStar = active ? byId.get(active) : undefined;
  const activeConstellation = activeStar?.constellation ?? null;
  const panelStar = selected ? byId.get(selected) : undefined;
  const panelConstellation = panelStar
    ? constellations.find((c) => c.id === panelStar.constellation)
    : undefined;

  const trailPoints = useMemo(
    () => attention.map((a) => byId.get(a.star)!).filter(Boolean),
    [],
  );
  const trailPath = useMemo(() => smoothPath(trailPoints), [trailPoints]);

  const select = (id: string) => setSelected((cur) => (cur === id ? null : id));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_18rem] gap-8 items-start">
      <figure className="m-0">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="A star chart of themes in Riley's notes, grouped into four constellations."
        >
          <rect x={0} y={0} width={W} height={H} fill="var(--paper-warm)" />
          <Graticule />
          <g fill="var(--ink)">
            {FIELD.map((f, i) => (
              <circle key={i} cx={f.x} cy={f.y} r={f.r} opacity={f.o} />
            ))}
          </g>

          <g>
            {constellations.map((c) => {
              const lit = activeConstellation === c.id;
              const dim = activeConstellation !== null && !lit;
              return (
                <g
                  key={c.id}
                  stroke={lit ? "var(--blue)" : "var(--ink-body)"}
                  strokeWidth={lit ? 1.1 : 0.8}
                  fill="none"
                  opacity={dim ? 0.25 : lit ? 0.9 : 0.5}
                  style={{ transition: "opacity 250ms, stroke 250ms" }}
                >
                  {c.figure.map((chain, i) => (
                    <polyline
                      key={i}
                      points={chain
                        .map((id) => byId.get(id)!)
                        .map((s) => `${s.x},${s.y}`)
                        .join(" ")}
                    />
                  ))}
                </g>
              );
            })}
          </g>

          <g stroke="var(--ink-ghost)" strokeWidth={0.6} strokeDasharray="3 4" fill="none" opacity={0.5}>
            {bridges.map(([a, b]) => {
              const s = byId.get(a)!;
              const t = byId.get(b)!;
              return <line key={`${a}-${b}`} x1={s.x} y1={s.y} x2={t.x} y2={t.y} />;
            })}
          </g>

          {constellations.map((c) => {
            const lit = activeConstellation === c.id;
            return (
              <text
                key={c.id}
                x={c.title.x}
                y={c.title.y}
                transform={c.title.rotate ? `rotate(${c.title.rotate} ${c.title.x} ${c.title.y})` : undefined}
                textAnchor="middle"
                fontFamily="var(--font-serif)"
                fontStyle="italic"
                fontSize={24}
                letterSpacing="0.12em"
                fill={lit ? "var(--blue-deep)" : "var(--ink-faint)"}
                style={{ transition: "fill 250ms" }}
              >
                {c.name}
              </text>
            );
          })}

          {showTrail ? (
            <g>
              <path
                d={trailPath}
                fill="none"
                stroke="var(--blue)"
                strokeWidth={1.8}
                strokeDasharray="0.1 7"
                strokeLinecap="round"
                opacity={0.85}
                className="mind-trail"
              />
              <circle cx={trailPoints[0].x} cy={trailPoints[0].y} r={13} fill="none" stroke="var(--blue)" strokeWidth={0.6} strokeDasharray="1 2" opacity={0.7} />
              <text
                x={trailPoints[0].x + 16}
                y={trailPoints[0].y + 22}
                fontFamily="var(--font-serif)"
                fontStyle="italic"
                fontSize={13}
                fill="var(--blue-deep)"
              >
                {`attention, ${attention.length} weeks ago`}
              </text>
            </g>
          ) : null}

          <g>
            {stars.map((s) => {
              const current = s.id === plate.current;
              const isActive = active === s.id;
              const dim = activeConstellation !== null && s.constellation !== activeConstellation;
              const label = s.label ?? { dx: 12, dy: 4 };
              return (
                <g
                  key={s.id}
                  transform={`translate(${s.x} ${s.y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${s.name}. ${s.note}`}
                  aria-pressed={selected === s.id}
                  className="cursor-pointer outline-none group"
                  opacity={dim ? 0.4 : 1}
                  style={{ transition: "opacity 250ms" }}
                  onMouseEnter={() => setHovered(s.id)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(s.id)}
                  onBlur={() => setHovered(null)}
                  onClick={() => select(s.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      select(s.id);
                    }
                  }}
                >
                  <circle r={18} fill="transparent" />
                  {current ? (
                    <circle r={10} fill="none" stroke="var(--blue)" strokeWidth={0.8} className="mind-pulse" />
                  ) : null}
                  {isActive ? (
                    <circle r={14} fill="none" stroke="var(--blue)" strokeWidth={0.8} strokeDasharray="2 3" />
                  ) : null}
                  <StarGlyph star={s} current={current} />
                  <text
                    x={label.dx}
                    y={label.dy}
                    textAnchor={label.anchor ?? "start"}
                    fontFamily="var(--font-mono)"
                    fontSize={10.5}
                    letterSpacing="0.04em"
                    fill={isActive || current ? "var(--blue-deep)" : s.dormant ? "var(--ink-ghost)" : "var(--ink-muted)"}
                    fontWeight={isActive ? 600 : 400}
                  >
                    {s.name}
                  </text>
                </g>
              );
            })}
          </g>

          <g fontFamily="var(--font-mono)" fontSize={9} fill="var(--ink-faint)" letterSpacing="0.06em">
            <text x={W - PAD - 8} y={H - PAD - 12} textAnchor="end">
              {`Plate ${plate.number} · observed ${plate.observed}`}
            </text>
          </g>

          <Frame />
        </svg>

        <figcaption className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 font-[family-name:var(--font-mono)] text-[11px] tracking-[var(--ls-label)] text-[var(--ink-faint)]">
          <Legend />
          <button
            type="button"
            onClick={() => setShowTrail((v) => !v)}
            className="ml-auto text-[var(--blue-deep)] hover:text-[var(--blue)] underline decoration-[var(--blue-line)] underline-offset-4"
          >
            {showTrail ? "Hide attention trail" : "Show attention trail"}
          </button>
        </figcaption>
      </figure>

      <aside className="lg:sticky lg:top-24 border-t border-[var(--line)] lg:border-t-0 lg:border-l lg:pl-6 pt-6 lg:pt-1 min-h-[16rem]">
        {panelStar && panelConstellation ? (
          <div>
            <p className="m-0 font-[family-name:var(--font-mono)] text-[11px] tracking-[var(--ls-label)] text-[var(--ink-faint)]">
              {panelConstellation.name}
            </p>
            <h2 className="m-0 mt-2 font-[family-name:var(--font-serif)] font-normal text-[28px] leading-tight text-[var(--ink)]">
              {panelStar.name}
            </h2>
            <p className="m-0 mt-3 font-[family-name:var(--font-serif)] text-[17px] leading-[var(--lh-snug)] text-[var(--ink-body)]">
              {panelStar.note}
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-y-2 font-[family-name:var(--font-mono)] text-[11px] tracking-[var(--ls-label)]">
              <dt className="text-[var(--ink-faint)]">Notes, 90 days</dt>
              <dd className="m-0 text-[var(--ink)]">{panelStar.notes90d}</dd>
              <dt className="text-[var(--ink-faint)]">Last noted</dt>
              <dd className="m-0 text-[var(--ink)]">{daysAgo(panelStar.lastNoted)}</dd>
            </dl>
            {panelStar.links?.length ? (
              <ul className="list-none p-0 m-0 mt-5 space-y-1.5">
                {panelStar.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link
                      href={l.href}
                      className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--blue-deep)] hover:text-[var(--blue)]"
                    >
                      {l.label} →
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="m-0 mt-6 font-[family-name:var(--font-serif)] italic text-[15px] text-[var(--ink-muted)]">
              “{panelConstellation.value}”
            </p>
          </div>
        ) : (
          <div>
            <p className="m-0 font-[family-name:var(--font-mono)] text-[11px] tracking-[var(--ls-label)] text-[var(--ink-faint)]">
              How to read this
            </p>
            <p className="m-0 mt-3 font-[family-name:var(--font-serif)] text-[17px] leading-[var(--lh-snug)] text-[var(--ink-body)]">
              Each star is something I keep coming back to. Brighter means I&rsquo;ve
              written about it more lately. The constellations are the values they
              hang off.
            </p>
            <p className="m-0 mt-3 font-[family-name:var(--font-serif)] text-[17px] leading-[var(--lh-snug)] text-[var(--ink-body)]">
              The dotted blue line is where my attention went, week by week. The
              blue star is what I&rsquo;m thinking about right now.
            </p>
            <p className="m-0 mt-5 font-[family-name:var(--font-mono)] text-[11px] tracking-[var(--ls-label)] text-[var(--ink-faint)]">
              Pick a star.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}

function Legend() {
  const items: { label: string; glyph: React.ReactNode }[] = [
    {
      label: "Often",
      glyph: (
        <>
          <circle r={5} fill="none" stroke="var(--ink)" strokeWidth={0.6} />
          <circle r={3} fill="var(--ink)" />
        </>
      ),
    },
    { label: "Regularly", glyph: <circle r={3} fill="var(--ink)" /> },
    { label: "Sometimes", glyph: <circle r={2} fill="var(--ink)" /> },
    { label: "Rarely", glyph: <circle r={1.3} fill="var(--ink)" /> },
    {
      label: "Dormant",
      glyph: <circle r={2.6} fill="none" stroke="var(--ink-faint)" strokeWidth={0.9} />,
    },
  ];
  return (
    <ul className="list-none p-0 m-0 flex flex-wrap items-center gap-x-4 gap-y-2">
      {items.map((it) => (
        <li key={it.label} className="inline-flex items-center gap-1.5">
          <svg width={12} height={12} viewBox="-6 -6 12 12" aria-hidden>
            {it.glyph}
          </svg>
          {it.label}
        </li>
      ))}
    </ul>
  );
}
