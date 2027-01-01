"use client";

import { useScrolledPast } from "@/hooks/use-scrolled-past";
import { cn } from "@/lib/utils";
import { BackButton } from "./BackButton";
import { SidebarToggle } from "./SidebarToggle";

const TOOLBAR_HEIGHT_PX = 56;

/**
 * A detail page: a large title that scrolls away under a translucent toolbar,
 * which then shows the title itself, so it's always clear where you are.
 */
export function Page({ title, titleAction, subtitle, actions, children }: {
  title: string;
  /** Sits next to the large title, e.g. an edit button. */
  titleAction?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [topRef, scrolled] = useScrolledPast();
  const [titleRef, titleHidden] = useScrolledPast(TOOLBAR_HEIGHT_PX);

  return (
    <div className="relative">
      <div ref={topRef} aria-hidden className="absolute top-0 h-px w-full" />
      <header data-scrolled={scrolled} className="material-bar sticky top-0 z-20 flex h-14 items-center gap-1 px-3 sm:px-5">
        <BackButton />
        {/* Lines up with the one in the sidebar's header. */}
        <SidebarToggle place="page" className="-ml-1.5" />
        <span
          aria-hidden
          className={cn(
            "min-w-0 flex-1 truncate px-1 text-base font-semibold transition-[opacity,translate] duration-300 ease-spring motion-reduce:translate-y-0",
            titleHidden ? "opacity-100" : "translate-y-1.5 opacity-0"
          )}
        >
          {title}
        </span>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 pb-10 sm:px-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 ref={titleRef} className="min-w-0 truncate text-3xl font-bold">{title}</h1>
            {titleAction}
          </div>
          {subtitle && <div className="text-sm text-muted-foreground">{subtitle}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}

/** A titled group of content, like a section in a settings list. */
export function Section({ title, detail, children }: {
  title: string;
  detail?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-base font-semibold">{title}</h2>
        {detail && <span className="text-sm text-muted-foreground tabular-nums">{detail}</span>}
      </div>
      {children}
    </section>
  );
}

/** A label with a figure under it. Several sit side by side under a usage bar. */
export function Stat({ label, value, className }: {
  label: string;
  value: string;
  /** Alignment, or a tone for the figure such as `text-destructive`. */
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col", className)}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="truncate text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
}

/** Short text in place of a list with nothing in it. */
export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-muted-foreground">{children}</p>;
}
