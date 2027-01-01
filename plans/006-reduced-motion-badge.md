# 006 — Stop the status badge jumping with reduced motion

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: LOW
- **Category**: Accessibility
- **Estimated scope**: 1 file, 1 line

## Problem

The status badge on each record's icon grows to 120% on hover and shrinks to 95% on press. With reduced motion on, only the transition is removed, so the badge still changes size, now as an abrupt jump.

```tsx
// app/components/AccountRecordsView.tsx:115 — current
"touch-target absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full ring-2 ring-card outline-none transition-[scale] duration-200 focus-visible:ring-ring enabled:hover:scale-120 enabled:active:scale-95 motion-reduce:transition-none",
```

## Target

With reduced motion the size never changes, and a press dims the badge instead:

```tsx
"touch-target absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full ring-2 ring-card outline-none transition-[scale] duration-200 focus-visible:ring-ring motion-safe:enabled:hover:scale-120 motion-safe:enabled:active:scale-95 motion-reduce:enabled:active:opacity-70 motion-reduce:transition-none",
```

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.
- Exemplar: the `pressable` utility in `app/globals.css` also swaps its press scale for `opacity: 0.7` with reduced motion.

## Steps

1. In `app/components/AccountRecordsView.tsx`, in `StatusBadge`, replace that one class string with the target.

## Boundaries

- Do NOT change the state colours on the lines below it, or anything else in the record row.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - Normally, the badge still grows on hover and shrinks on press.
  - With `prefers-reduced-motion: reduce` emulated in the DevTools Rendering panel, its size never changes and pressing dims it.
- **Done when**: every scale class on the badge is prefixed with `motion-safe:`.
