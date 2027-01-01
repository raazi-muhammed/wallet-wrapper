"use client";

import { Kbd } from "@/components/ui/kbd";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Opens and closes the sidebar on desktop, like ⌘B / Ctrl+B. Phones show one pane at a time and use BackButton instead. */
export function SidebarToggle() {
  const { open } = useSidebar();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <SidebarTrigger
          // No `aria-expanded`: the ghost variant fills expanded buttons, which would leave this one lit while the sidebar is open.
          className="hidden md:inline-flex size-8 -ml-2 shrink-0 rounded-full text-muted hover:text-foreground hover:bg-default dark:hover:bg-default"
        />
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex items-center gap-2 font-sans text-xs font-normal">
        {open ? "Close sidebar" : "Open sidebar"}
        <Kbd>⌘B</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}
