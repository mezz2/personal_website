import type { InputHTMLAttributes, ReactNode } from "react";
import { Card } from "@/components/ui";

type FigureProps = {
  title?: string;
  caption: ReactNode;
  children: ReactNode;
};

export function Figure({ title, caption, children }: FigureProps) {
  return (
    <figure className="m-0">
      <Card hover={false}>
        <div className="p-[clamp(16px,2.4vw,26px)] font-[family-name:var(--font-mono)] text-[13px] leading-[1.5] text-[var(--ink-muted)]">
          {title ? (
            <h3 className="font-[family-name:var(--font-serif)] font-normal text-[22px] leading-[1.2] text-[var(--ink-deep)] m-0 mb-3.5">
              {title}
            </h3>
          ) : null}
          {children}
          <figcaption className="mt-3.5 text-[12px]">{caption}</figcaption>
        </div>
      </Card>
    </figure>
  );
}

type SliderProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  readout: string;
};

export function Slider({ label, readout, ...rest }: SliderProps) {
  return (
    <label className="block">
      {label}:{" "}
      <span className="font-semibold text-[var(--ink-deep)]">{readout}</span>
      <input
        type="range"
        className="block w-full h-11 m-0 cursor-pointer accent-[var(--blue)]"
        aria-valuetext={readout}
        {...rest}
      />
    </label>
  );
}
