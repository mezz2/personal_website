"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { PLAY } from "@/lib/hoops-lab/mode";

const door =
  "group flex flex-col justify-center gap-2.5 px-[var(--pad-gutter)] py-6 md:py-7 no-underline transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4";
const action =
  "font-[family-name:var(--font-mono)] text-[13px] font-semibold tracking-[var(--ls-label)]";
const arrow =
  "inline-block transition-transform duration-200 motion-reduce:transition-none";

// The still is the frame at this second. After it the video fades to black.
const TITLE_AT = 12;

const CONTROL = {
  idle: "Watch the shot",
  playing: "Pause",
  paused: "Resume",
  ended: "Replay",
};

export function HoopsHero() {
  const video = useRef<HTMLVideoElement | null>(null);
  const [state, setState] = useState<keyof typeof CONTROL>("idle");

  // Started here rather than with autoPlay so reduced motion keeps the still and skips the download.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    video.current?.play().catch(() => {});
  }, []);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (!el.paused) return el.pause();
    if (el.currentTime >= TITLE_AT) el.currentTime = 0;
    el.play().catch(() => {});
  };

  const showStill = state === "idle" || state === "ended";

  return (
    <section className="flex flex-col bg-[var(--hoops-court-night)] md:h-[calc(100svh-var(--nav-h))] md:min-h-[560px]">
      <h1 className="sr-only">Hoops Lab</h1>

      <div className="relative aspect-[5/4] sm:aspect-video md:aspect-auto md:flex-1 md:min-h-0">
        <video
          ref={video}
          className="absolute inset-0 h-full w-full object-cover object-[50%_72%]"
          src="/hoops-lab/hero.mp4"
          width={1120}
          height={630}
          muted
          playsInline
          preload="none"
          aria-label="A basketball banks in at the buzzer in a packed arena, then the words Hoops Lab build themselves on the court."
          onPlaying={() => setState("playing")}
          onTimeUpdate={(e) => {
            if (e.currentTarget.currentTime >= TITLE_AT) e.currentTarget.pause();
          }}
          onPause={(e) =>
            setState(
              e.currentTarget.currentTime >= TITLE_AT ? "ended" : "paused",
            )
          }
        />
        <Image
          src="/hoops-lab/hero.jpg"
          alt=""
          fill
          sizes="100vw"
          loading="eager"
          fetchPriority="high"
          className={`object-cover object-[50%_72%] transition-opacity duration-500 motion-reduce:transition-none ${showStill ? "opacity-100" : "opacity-0"}`}
        />
        <button
          type="button"
          onClick={toggle}
          className="absolute right-4 bottom-4 min-h-11 cursor-pointer rounded-[var(--radius-pill)] border border-white/25 bg-[rgba(10,10,16,0.72)] px-4 font-[family-name:var(--font-mono)] text-[12px] tracking-[var(--ls-label)] text-white transition-colors hover:border-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {CONTROL[state]}
        </button>
      </div>

      <nav aria-label="Read or play" className="grid shrink-0 md:grid-cols-2">
        <a
          href={PLAY}
          className={`${door} bg-[var(--hoops-orange-lit)] text-[var(--hoops-court-night)] hover:bg-[#ffa14d] focus-visible:outline-[var(--hoops-court-night)]`}
        >
          <span className="font-[family-name:var(--font-pixel)] text-[clamp(22px,2.6vw,32px)] leading-[1.2]">
            Play
          </span>
          <span className="font-[family-name:var(--font-serif)] text-[18px] leading-[1.4] text-pretty">
            Walk into the 3D arena and guess shots against the model.
          </span>
          <span className={action}>
            Enter the arena{" "}
            <span aria-hidden className={`${arrow} group-hover:translate-x-1`}>
              →
            </span>
          </span>
        </a>
        <a
          href="#projects"
          className={`${door} bg-[var(--paper)] text-[var(--ink)] hover:bg-white focus-visible:outline-[var(--blue)]`}
        >
          <span className="font-[family-name:var(--font-serif)] text-[clamp(30px,3.4vw,42px)] leading-none">
            Read
          </span>
          <span className="font-[family-name:var(--font-serif)] text-[18px] leading-[1.4] text-[var(--ink-body)] text-pretty">
            The five projects: what each one asks and how far along it is.
          </span>
          <span className={`${action} text-[var(--blue-deep)]`}>
            See the projects{" "}
            <span aria-hidden className={`${arrow} group-hover:translate-y-1`}>
              ↓
            </span>
          </span>
        </a>
      </nav>
    </section>
  );
}
