import type { ModeLinks } from "@/lib/hoops-lab/mode";

const item =
  "px-3.5 py-2 rounded-[var(--radius-pill)] no-underline transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]";

export function ModeSwitch({ read, play }: ModeLinks) {
  return (
    <div
      role="group"
      aria-label="Read or play"
      className="flex shrink-0 gap-0.5 p-[3px] rounded-[var(--radius-pill)] bg-[var(--surface-sunken)] border border-[var(--line)] font-[family-name:var(--font-mono)] text-[12px] leading-none tracking-[var(--ls-label)]"
    >
      <a
        href={read}
        aria-current="page"
        className={`${item} bg-[var(--ink)] text-white`}
      >
        Read
      </a>
      <a
        href={play}
        className={`${item} text-[var(--ink-muted)] hover:text-[var(--blue)]`}
      >
        Play
      </a>
    </div>
  );
}
