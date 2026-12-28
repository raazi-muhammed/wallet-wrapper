"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@/components/ui/resizable";
import {
  useDashboard,
  SIDEBAR_PX_MIN,
  SIDEBAR_PX_MAX,
} from "./DashboardProvider";

// Below the md breakpoint there's no room for a side-by-side split — only
// one of sidebar/detail is shown at a time, driven by the route
// (`isDetailActive`, derived from the pathname so it's identical on the
// server and on first client paint: sidebar at "/", detail everywhere else).
// Without a connected token the sidebar is empty, so "/" shows the detail
// pane too: that's where the connect form is.
// Desktop keeps both always visible in the resizable two-column layout;
// visibility is toggled via the `data-hidden` attribute + globals.css rather
// than not rendering a Panel at all, since Panel/Separator must stay true DOM
// children of the Group for its resize-drag logic to work.
export function DashboardShell({
  sidebar,
  detail,
}: {
  sidebar: React.ReactNode;
  detail: React.ReactNode;
}) {
  const { session, tokenReady, sidebarWidthPx, setSidebarWidthPx } = useDashboard();
  const needsConnect = tokenReady && !session;
  const isDetailActive = usePathname() !== "/" || needsConnect;
  // `defaultSize` is a mount-only hint, not a controlled "current size" prop —
  // it must never be re-fed the live `sidebarWidthPx`. `onResize` updates
  // that state on every drag frame; passing the updated value straight back
  // into `defaultSize` fights the drag as it happens (the panel's own live
  // size and the "reset to this size" hint racing each other), which
  // produces a "snaps to a fixed width instead of tracking the drag" symptom.
  const [initialSidebarWidthPx] = useState(() => sidebarWidthPx);

  return (
    <SidebarProvider>
      {/* Group is pinned to the viewport height and clips at its edge; each
          Panel's own inner div (react-resizable-panels applies `overflow:
          auto` there by default) is what actually scrolls, independently of
          its sibling — do not override that back to `visible`, or overflow
          content is just clipped by the Group with nothing to scroll it. */}
      <ResizablePanelGroup
        orientation="horizontal"
        style={{ height: "100dvh", overflow: "hidden" }}
      >
        <ResizablePanel
          id="sidebar-panel"
          data-hidden={isDetailActive ? "true" : "false"}
          // A pixel `defaultSize` is rendered as a fixed flex-basis, so the
          // server sends the same width the client hydrates with.
          defaultSize={`${initialSidebarWidthPx}px`}
          minSize={`${SIDEBAR_PX_MIN}px`}
          maxSize={`${SIDEBAR_PX_MAX}px`}
          groupResizeBehavior="preserve-pixel-size"
          onResize={(size) => setSidebarWidthPx(size.inPixels)}
        >
          {sidebar}
        </ResizablePanel>
        <ResizableHandle className="hidden md:flex after:bg-transparent" />
        <ResizablePanel id="detail-panel" data-hidden={isDetailActive ? "false" : "true"}>
          {/* A size container: the pane can be far narrower than the window, so
              the views in it lay out by its width (`@xl:`), not the screen's. */}
          <main className="@container">{detail}</main>
        </ResizablePanel>
      </ResizablePanelGroup>
    </SidebarProvider>
  );
}
