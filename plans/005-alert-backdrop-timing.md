# 005 — Match the delete confirmation backdrop to its box

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 1 file, 1 line

## Problem

The delete confirmation's backdrop sets no duration, so it uses the library default of 150ms while the box it belongs to takes 300ms to open. The two parts arrive separately.

```tsx
// components/ui/alert-dialog.tsx:21 — current
"fixed inset-0 z-50 bg-black/35 dark:bg-black/55 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
```

## Target

The backdrop takes 300ms in and 150ms out, the same as the box at `alert-dialog.tsx:39`:

```tsx
"fixed inset-0 z-50 bg-black/35 transition-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-300 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-150 dark:bg-black/55",
```

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.
- Exemplar: `DialogOverlay` at `components/ui/dialog.tsx:26` sets its durations the same way.
- `transition-none` is there because `duration-*` also sets `transition-duration`, and the default `transition-property` is `all`.

## Steps

1. In `components/ui/alert-dialog.tsx`, replace the class string in `AlertDialogOverlay` with the target.

## Boundaries

- Do NOT change `AlertDialogContent`.
- Do NOT change `components/ui/dialog.tsx`.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - Open a record and choose Delete record: the backdrop and box arrive together.
  - Cancel: they leave together.
- **Done when**: the overlay uses 300ms for open and 150ms for closed.
