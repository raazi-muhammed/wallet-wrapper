"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { usePanelRef, type PanelSize } from "react-resizable-panels";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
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

/** A little longer than the sidebar's 200ms transition in globals.css. */
const SIDEBAR_TOGGLE_MS = 250;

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
//
// On desktop the sidebar also collapses: SidebarProvider owns the open state
// (⌘B / Ctrl+B, SidebarTrigger, the `sidebar_state` cookie) and the panel
// follows it. Dragging the handle past the minimum width collapses it too.
export function DashboardShell({
  defaultSidebarOpen,
  ...panes
}: {
  sidebar: React.ReactNode;
  detail: React.ReactNode;
  /** From the `sidebar_state` cookie, read by the (server) dashboard layout. */
  defaultSidebarOpen: boolean;
}) {
  return (
    <SidebarProvider defaultOpen={defaultSidebarOpen}>
      <DashboardPanels {...panes} />
    </SidebarProvider>
  );
}

function DashboardPanels({
  sidebar,
  detail,
}: {
  sidebar: React.ReactNode;
  detail: React.ReactNode;
}) {
  const { open, setOpen, isMobile } = useSidebar();
  const { session, tokenReady, sidebarWidthPx, setSidebarWidthPx } = useDashboard();
  const needsConnect = tokenReady && !session;
  const pathname = usePathname();
  const isDetailActive = pathname !== "/" || needsConnect;
  // Turns on the phone push animation (globals.css) from the first navigation on.
  const [initialPathname] = useState(pathname);
  const [navigated, setNavigated] = useState(false);
  if (!navigated && pathname !== initialPathname) setNavigated(true);
  // Eases the dashboard in (globals.css) when it replaces the connect form. Holds
  // the page the form was on and clears once you leave it, so phones don't replay
  // the entrance as panes are shown.
  const [connectPathname, setConnectPathname] = useState<string | null>(null);
  if (needsConnect && connectPathname !== pathname) setConnectPathname(pathname);
  if (!needsConnect && connectPathname !== null && connectPathname !== pathname) setConnectPathname(null);
  const justConnected = !needsConnect && connectPathname === pathname;
  // `defaultSize` is a mount-only hint, not a controlled "current size" prop —
  // it must never be re-fed the live `sidebarWidthPx`. `onResize` updates
  // that state on every drag frame; passing the updated value straight back
  // into `defaultSize` fights the drag as it happens (the panel's own live
  // size and the "reset to this size" hint racing each other), which
  // produces a "snaps to a fixed width instead of tracking the drag" symptom.
  const [initialSidebarWidthPx] = useState(() => sidebarWidthPx);
  const [initialOpen] = useState(open);

  const sidebarPanelRef = usePanelRef();
  // The width to reopen at. Not the panel's own `expand()`: it only knows a
  // width if the panel was collapsed since the page loaded.
  const openWidthPx = useRef(sidebarWidthPx);

  const groupRef = useRef<HTMLDivElement>(null);
  const toggleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (toggleTimer.current) clearTimeout(toggleTimer.current); }, []);

  useEffect(() => {
    const panel = sidebarPanelRef.current;
    if (!panel || panel.isCollapsed() === !open) return;
    // Turns on the width transition (globals.css) for this toggle only, so
    // dragging the handle still tracks the pointer.
    const group = groupRef.current;
    if (group) {
      group.style.setProperty("--sidebar-open-width", `${openWidthPx.current}px`);
      group.dataset.sidebarToggling = "true";
      if (toggleTimer.current) clearTimeout(toggleTimer.current);
      toggleTimer.current = setTimeout(() => {
        toggleTimer.current = null;
        delete group.dataset.sidebarToggling;
      }, SIDEBAR_TOGGLE_MS);
    }
    if (open) panel.resize(`${openWidthPx.current}px`);
    else panel.collapse();
  }, [open, sidebarPanelRef]);

  const handleSidebarResize = (size: PanelSize) => {
    // On phones the width comes from globals.css, not from the user.
    if (isMobile) return;
    // Widths passed through while a toggle animates aren't ones to remember.
    if (toggleTimer.current) return;
    const collapsed = sidebarPanelRef.current?.isCollapsed() ?? false;
    // Collapsed or reopened by the handle rather than a toggle.
    if (collapsed === open) setOpen(!collapsed);
    if (collapsed) return;
    openWidthPx.current = size.inPixels;
    setSidebarWidthPx(size.inPixels);
  };

  return (
    <>
      {/* Group is pinned to the viewport height and clips at its edge; each
          Panel's own inner div (react-resizable-panels applies `overflow:
          auto` there by default) is what actually scrolls, independently of
          its sibling — do not override that back to `visible`, or overflow
          content is just clipped by the Group with nothing to scroll it. */}
      <ResizablePanelGroup
        elementRef={groupRef}
        orientation="horizontal"
        data-navigated={navigated}
        data-connected={justConnected}
        style={{ height: "100dvh", overflow: "hidden" }}
      >
        <ResizablePanel
          id="sidebar-panel"
          data-hidden={isDetailActive ? "true" : "false"}
          // A pixel `defaultSize` is rendered as a fixed flex-basis, so the
          // server sends the same width the client hydrates with.
          defaultSize={initialOpen ? `${initialSidebarWidthPx}px` : "0px"}
          minSize={`${SIDEBAR_PX_MIN}px`}
          maxSize={`${SIDEBAR_PX_MAX}px`}
          collapsible
          panelRef={sidebarPanelRef}
          // Still mounted while collapsed, for the ⌘K search, but out of reach of Tab.
          inert={!open && !isMobile}
          groupResizeBehavior="preserve-pixel-size"
          onResize={handleSidebarResize}
        >
          {sidebar}
        </ResizablePanel>
        <ResizableHandle
          className="hidden md:flex -mx-1.25 z-30 after:bg-border"
          // Double-click resets to `defaultSize`, which is 0 if the page loaded collapsed.
          disableDoubleClick={!initialOpen}
        />
        <ResizablePanel id="detail-panel" data-hidden={isDetailActive ? "false" : "true"}>
          {/* A size container: the pane can be far narrower than the window, so
              the views in it lay out by its width (`@xl:`), not the screen's. */}
          <main className="@container">{detail}</main>
        </ResizablePanel>
      </ResizablePanelGroup>
    </>
  );
}
