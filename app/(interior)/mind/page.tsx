import type { Metadata } from "next";
import { Kicker } from "@/components/ui";
import MindChart from "@/components/mind-chart";

export const metadata: Metadata = {
  title: "Mind",
  description: "A chart of what I keep thinking about.",
  robots: { index: false, follow: false },
};

export default function MindPage() {
  return (
    <main className="min-h-screen px-6 pt-14 pb-24 max-w-[80rem] mx-auto">
      <Kicker>Prototype</Kicker>
      <h1 className="font-[family-name:var(--font-serif)] font-normal text-[clamp(34px,5vw,52px)] leading-[1.1] m-0 mt-3 text-[var(--ink)]">
        A chart of the mind
      </h1>
      <p className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-muted)] m-0 mt-1 mb-10">
        What I keep coming back to, plotted from my notebooks.
      </p>
      <MindChart />
    </main>
  );
}
