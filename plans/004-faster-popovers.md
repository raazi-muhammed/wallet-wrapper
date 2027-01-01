# 004 — Open pickers and menus in 200ms

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: MEDIUM
- **Category**: Easing & duration
- **Estimated scope**: 2 files, 2 classes

## Problem

Popovers and selects take 300ms to open. Dropdowns should take 150–250ms, and the record form has several of them in a row, so the wait adds up.

```tsx
// components/ui/popover.tsx:28 and components/ui/select.tsx:79 — current (enter and exit part)
data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-90 data-[state=open]:blur-in-[4px] data-[state=open]:duration-300 data-[state=open]:ease-spring data-[state=closed]:animate-out … data-[state=closed]:duration-150
```

## Target

Both open in 200ms: `data-[state=open]:duration-200`. The curve, scale, blur and the 150ms exit stay the same, so the exit is still a little faster than the entrance.

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.
- The blur and scale together are deliberate: `.claude/skills/apple-design/SKILL.md` asks translucent surfaces to "materialize". Keep both.

## Steps

1. `components/ui/popover.tsx:28`: change `data-[state=open]:duration-300` to `data-[state=open]:duration-200`.
2. `components/ui/select.tsx:79`: make the same change.

## Boundaries

- Do NOT change dialogs, drawers or tooltips.
- Do NOT change the closed-state classes.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - Open the account, category and status pickers one after another: each feels quick but still visibly grows from its field.
  - Open a record's status badge menu in the list: same feel.
  - On a real phone, check that the blur doesn't stutter.
- **Done when**: both files use `duration-200` for open and `duration-150` for closed.
