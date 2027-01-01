# 002 — Stop suggestions re-animating while typing

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: HIGH
- **Category**: Purpose & frequency
- **Estimated scope**: 1 file, 1 line

## Problem

The note and payer fields in the record form show suggestions from earlier records. The list animates in each time it mounts:

```tsx
// app/components/AddRecordModal.tsx:369-373 — current
<div
  onMouseDown={onMouseDown}
  data-vaul-no-drag=""
  className="material-popover absolute inset-x-0 top-full z-50 mt-1.5 flex max-h-72 origin-top animate-in flex-col overflow-y-auto rounded-xl p-1.5 duration-200 ease-spring fade-in-0 zoom-in-95"
>
```

It is open while results are loading or present (`AddRecordModal.tsx:683-684`). When a search finds nothing it unmounts, and the next keystroke starts a new search and mounts it again. So typing text with no matches replays the zoom and fade over and over, right below the cursor.

## Target

The list appears in place with no entrance animation:

```tsx
className="material-popover absolute inset-x-0 top-full z-50 mt-1.5 flex max-h-72 flex-col overflow-y-auto rounded-xl p-1.5"
```

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.


## Steps

1. In `app/components/AddRecordModal.tsx`, in the `Suggestions` component, replace the `className` with the target. This removes only `origin-top animate-in duration-200 ease-spring fade-in-0 zoom-in-95`.

## Boundaries

- Do NOT change when the list opens or closes, the debounce, or the queries.
- Do NOT change `SUGGESTION_BUTTON`.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - In Add record, type a note that matches nothing, pausing between letters: the list may appear and go, but nothing zooms or fades.
  - Type a note with matches: the list appears in place and stays usable.
  - Repeat both in the Payer field.
- **Done when**: the `Suggestions` element has no animation classes.
