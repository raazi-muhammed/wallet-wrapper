"use client";

import { Kbd } from "@/components/ui/kbd";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Opens and closes the sidebar on desktop, like ⌘B / Ctrl+B. Phones show one pane at a time and use BackButton instead.
 * It belongs to the sidebar, so it sits in the sidebar's header; once that's closed, the page's toolbar
 * shows it at the same spot on screen, so a second press undoes the first.
 */
export function SidebarToggle({ place, className }: { place: "sidebar" | "page"; className?: string }) {
  const { open } = useSidebar();
  if (place === "page" && open) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <SidebarTrigger
          data-sidebar-toggle=""
          onClick={(e) => {
            // A keyboard press (no click count) hands focus to the other toggle, since this one is going away.
            if (e.detail !== 0) return;
            const next = place === "page" ? "#sidebar-panel" : "#detail-panel";
            requestAnimationFrame(() => document.querySelector<HTMLElement>(`${next} [data-sidebar-toggle]`)?.focus());
          }}
          // No `aria-expanded`: the ghost variant fills expanded buttons, which would leave this one lit while the sidebar is open.
          className={cn("hidden size-9 shrink-0 text-muted-foreground hover:text-foreground md:inline-flex", className)}
        />
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex items-center gap-2">
        {open ? "Close sidebar" : "Open sidebar"}
        <Kbd>⌘B</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}
