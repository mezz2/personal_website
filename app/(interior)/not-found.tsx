import type { Metadata } from "next";
import { Kicker, TextLink } from "@/components/ui";

export const metadata: Metadata = {
  title: "Page not found",
  description: "There is no page at this address.",
};

export default function NotFound() {
  return (
    <main className="px-6 pb-28 pt-14 max-w-[72rem] mx-auto">
      <Kicker>404</Kicker>
      <h1 className="font-[family-name:var(--font-serif)] font-normal text-[clamp(34px,5vw,52px)] leading-[1.1] m-0 mt-3 text-[var(--ink)]">
        Page not found
      </h1>
      <p className="font-[family-name:var(--font-mono)] text-[13px] leading-[1.6] text-[var(--ink-muted)] m-0 mt-3">
        There is no page at this address.
      </p>
      <div className="flex flex-wrap gap-x-7 gap-y-4 mt-9">
        <TextLink href="/" arrow>
          Go to the home page
        </TextLink>
        <TextLink href="/projects" arrow>
          See projects
        </TextLink>
      </div>
    </main>
  );
}
