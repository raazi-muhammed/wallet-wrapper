# 009 — Ease into the dashboard after connecting

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: LOW
- **Category**: Missed opportunity (delight)
- **Estimated scope**: 2 files, about 35 lines

## Problem

Connecting a wallet happens once, and it's the app's first impression. When it succeeds, the connect form is replaced by the whole dashboard in a single frame.

`connect()` in `app/actions.ts:74` sets the cookie and refreshes. The layout then re-renders with a `session`, while `DashboardShell` stays mounted. It already knows when the form is showing:

```tsx
// app/components/DashboardShell.tsx:57-63 — current
const needsConnect = tokenReady && !session;
const pathname = usePathname();
const isDetailActive = pathname !== "/" || needsConnect;
// Turns on the phone push animation (globals.css) from the first navigation on.
const [initialPathname] = useState(pathname);
const [navigated, setNavigated] = useState(false);
if (!navigated && pathname !== initialPathname) setNavigated(true);
```

```tsx
// app/components/DashboardShell.tsx:103-107 — current
<ResizablePanelGroup
  orientation="horizontal"
  data-navigated={navigated}
  style={{ height: "100dvh", overflow: "hidden" }}
>
```

## Target

Right after connecting, both panes fade in and rise 0.5rem over 400ms with `--ease-spring`, the detail pane 60ms after the sidebar. Ordinary page loads don't animate. With reduced motion the panes only fade.

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.
- Exemplar: `data-navigated` in `DashboardShell.tsx` and the `push-from-right` keyframes in `app/globals.css` work the same way: an attribute on the group, and CSS targeting the panel ids.
- State is set during render, as `navigated` is, not in an effect.
- Before editing, read the relevant guide in `node_modules/next/dist/docs/`, as `AGENTS.md` requires.

## Steps

1. In `app/components/DashboardShell.tsx`, directly after the `if (!navigated && …)` line, add:
   ```tsx
   // Eases the dashboard in (globals.css) when it replaces the connect form. Holds
   // the page the form was on and clears once you leave it, so phones don't replay
   // the entrance as panes are shown.
   const [connectPathname, setConnectPathname] = useState<string | null>(null);
   if (needsConnect && connectPathname !== pathname) setConnectPathname(pathname);
   if (!needsConnect && connectPathname !== null && connectPathname !== pathname) setConnectPathname(null);
   const justConnected = !needsConnect && connectPathname === pathname;
   ```
2. On `ResizablePanelGroup`, add `data-connected={justConnected}` under `data-navigated={navigated}`.
3. In `app/globals.css`, directly after the `@keyframes push-from-left` block, add:
   ```css
   /* Connecting a wallet: the dashboard eases in where the form was. */
   [data-connected="true"] :is(#sidebar-panel, #detail-panel) {
     animation: connected-in 400ms var(--ease-spring) backwards;
   }
   [data-connected="true"] #detail-panel {
     animation-delay: 60ms;
   }

   @keyframes connected-in {
     from {
       opacity: 0;
       transform: translateY(0.5rem);
     }
   }

   @media (prefers-reduced-motion: reduce) {
     [data-connected="true"] :is(#sidebar-panel, #detail-panel) {
       animation-name: sheet-fade-in;
     }
   }
   ```
   `sheet-fade-in` already exists lower in the file and is a plain opacity fade.

## Boundaries

- Do NOT change the connect form, `connect()`, or the `data-navigated` rules.
- Do NOT wrap the panels in new elements: `react-resizable-panels` needs them as direct children of the group.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - Visit a few pages, disconnect in Settings, then connect again: the sidebar and then the page ease in once.
  - Reload while connected: nothing animates.
  - On a phone-sized screen, connect, open an account and go back: you see only the usual push, not this entrance.
  - If the page shows skeletons as it eases in, check that the change to real records doesn't look like a second entrance.
  - With reduced motion emulated, the panes fade without moving.
- **Done when**: the entrance plays only when the dashboard replaces the connect form.
