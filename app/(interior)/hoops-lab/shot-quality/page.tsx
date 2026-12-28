import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  CalibrationFigure,
  CalibrationSummary,
} from "@/components/hoops-lab/calibration";
import { LossFigure } from "@/components/hoops-lab/loss-figure";
import {
  CourtFigure,
  InputsFigure,
  ShotProvider,
} from "@/components/hoops-lab/shot-lab";
import { isPostVisible, type PostMeta } from "@/lib/post-meta";

const post: PostMeta = {
  title: "Shot Quality Model",
  date: "2026-12-27",
  draft: true,
  summary:
    "How much better or worse is a player shooting than expected, given shot difficulty? A draft write-up of an expected field goal model.",
};

const isVisible = isPostVisible(post, process.env.NODE_ENV === "production");

export function generateMetadata(): Metadata {
  if (!isVisible) notFound();
  return { title: post.title, description: post.summary };
}

const prose =
  "text-[18px] leading-[1.7] text-[var(--ink-body)] m-0 mb-4 max-w-[62ch] text-pretty";
const label =
  "font-[family-name:var(--font-mono)] text-[12px] tracking-[var(--ls-label)]";

const STEPS = [
  { name: "League average", adds: "The score to beat" },
  { name: "Distance only", adds: "How far one input gets you" },
  { name: "Logistic regression", adds: "Every input, added together" },
  { name: "Gradient boosting", adds: "Inputs that change each other" },
];

function Section({
  id,
  title,
  figure,
  children,
}: {
  id: string;
  title: string;
  figure?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`grid gap-x-16 gap-y-7 items-start py-[clamp(36px,5vw,56px)] border-t border-[var(--line-warm-soft)] scroll-mt-[var(--nav-h)] ${figure ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]" : ""}`}
    >
      <div>
        <h2 className="font-[family-name:var(--font-serif)] font-normal text-[clamp(28px,3.4vw,36px)] leading-[1.12] text-[var(--ink-deep)] m-0 mb-4 text-balance">
          {title}
        </h2>
        {children}
      </div>
      {figure}
    </section>
  );
}

export default function ShotQuality() {
  if (!isVisible) notFound();

  return (
    <main className="max-w-[var(--content-max)] mx-auto px-[var(--pad-gutter)] pt-12 pb-[clamp(80px,10vw,140px)]">
      <div className="flex items-center justify-between gap-4 mb-10">
        <Link
          href="/hoops-lab"
          className={`${label} text-[var(--ink-muted)] hover:text-[var(--blue)] transition-colors`}
        >
          ← Hoops Lab
        </Link>
        <div
          role="group"
          aria-label="View"
          className={`${label} flex gap-0.5 p-[3px] rounded-[var(--radius-pill)] bg-[var(--surface-sunken)] border border-[var(--line)]`}
        >
          <span
            aria-current="true"
            className="px-4 py-2.5 rounded-[var(--radius-pill)] bg-[var(--ink)] text-white"
          >
            Read
          </span>
          <a
            href="/hoops-lab/play/shot-quality"
            className="px-4 py-2.5 rounded-[var(--radius-pill)] text-[var(--ink-muted)] no-underline hover:text-[var(--blue)] transition-colors"
          >
            Play
          </a>
        </div>
      </div>

      <article>
        <header className="mb-[clamp(36px,5vw,56px)]">
          <h1 className="font-[family-name:var(--font-serif)] font-normal text-[clamp(38px,6vw,64px)] leading-[1.05] tracking-[-0.01em] text-[var(--ink)] m-0 text-balance">
            Shot Quality Model
          </h1>
          <p className="text-[clamp(20px,2.4vw,26px)] leading-[1.4] text-[var(--ink-muted)] m-0 mt-5 max-w-[36ch] text-pretty">
            How much better or worse is a player shooting than expected, given
            shot difficulty?
          </p>
          <p className="text-[16px] leading-[1.6] text-[var(--ink-body)] m-0 mt-7 border-l-[3px] border-[var(--blue)] pl-4 max-w-[68ch]">
            Draft. Every number and chart here comes from a hand-written
            placeholder formula and simulated shots, not NBA data. The trained
            model will replace them.
          </p>
        </header>

        <ShotProvider>
          <Section
            id="why"
            title="A make is not always a good shot"
            figure={<CourtFigure />}
          >
            <p className={prose}>
              Two players both shoot 45%. One takes open layups. The other takes
              contested pull-ups late in the shot clock. Field goal percentage
              says they are equal, and it is wrong.
            </p>
            <p className={prose}>
              Expected field goal percentage, or xFG, asks a better question:
              how often would an average shooter make this exact shot? Compare
              that with what the player really made and you can separate shot
              making from shot selection.
            </p>
            <p className={prose}>
              Tap the court to move the shot, then bring the defender in and
              watch the number fall.
            </p>
          </Section>

          <Section
            id="inputs"
            title="What the model can see"
            figure={<InputsFigure />}
          >
            <p className={prose}>
              The model never sees the player. It sees a handful of facts about
              the shot, and each one pushes the probability up or down.
            </p>
            <p className={prose}>
              A logistic regression adds those pushes together on the log-odds
              scale, which is why each one can be drawn as a bar. The bars here
              follow the shot you placed on the court above.
            </p>
          </Section>
        </ShotProvider>

        <Section
          id="scoring"
          title="Confident and wrong costs the most"
          figure={<LossFigure />}
        >
          <p className={prose}>
            Shots only go in or stay out, so a 40% prediction is never exactly
            right. Log loss scores it anyway: the penalty is small when you
            leaned the right way and climbs steeply when you were sure and
            wrong.
          </p>
          <p className={prose}>
            Always saying 50% scores 0.693. A useful model has to beat that, and
            then beat simply quoting the league average every time.
          </p>
        </Section>

        <Section
          id="calibration"
          title="When it says 40%, do 40% go in?"
          figure={<CalibrationFigure />}
        >
          <p className={prose}>
            That is calibration, and it is the promise this model has to keep.
            Group shots by predicted chance, count how many went in, and the
            points should sit on the diagonal. Above the line means too
            cautious. Below means too confident.
          </p>
          <CalibrationSummary className={prose} />
        </Section>

        <Section
          id="models"
          title="From logistic regression to boosted trees"
          figure={
            <table className="w-full border-collapse text-[16px] text-left">
              <thead className={`${label} text-[var(--ink-muted)]`}>
                <tr>
                  {["Step", "What it adds", "Log loss"].map((heading) => (
                    <th
                      key={heading}
                      className="font-normal pb-3 pr-3 border-b border-[var(--line-strong)]"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {STEPS.map((step) => (
                  <tr
                    key={step.name}
                    className="border-b border-[var(--line-warm-soft)] align-top"
                  >
                    <th
                      scope="row"
                      className="font-medium py-3 pr-3 text-[var(--ink-deep)]"
                    >
                      {step.name}
                    </th>
                    <td className="py-3 pr-3 text-[var(--ink-body)]">
                      {step.adds}
                    </td>
                    <td className="py-3 italic text-[var(--ink-muted)] whitespace-nowrap">
                      After v1
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <p className={prose}>
            Start with the model that is easy to explain. Then see whether a
            more flexible one earns its complexity.
          </p>
        </Section>

        <Section id="leaders" title="Who beats their shots?">
          <p className={prose}>
            The payoff: actual makes minus expected makes for each player. Small
            samples swing wildly, so the leaderboard needs a minimum number of
            attempts and an error range beside every name.
          </p>
          <p className={prose}>
            Next in the stack, team shot quality becomes an input to the{" "}
            <Link
              href="/hoops-lab#game-prediction"
              className="text-[var(--blue-deep)] underline decoration-[var(--blue-line)] underline-offset-[3px] transition-colors hover:decoration-[var(--blue)]"
            >
              Game Prediction Engine
            </Link>
            .
          </p>
        </Section>
      </article>
    </main>
  );
}
