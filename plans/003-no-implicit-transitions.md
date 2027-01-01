# 003 — Stop overlays transitioning every property

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: MEDIUM
- **Category**: Physicality & origin
- **Estimated scope**: 6 files, 8 class strings

## Problem

Overlays set `duration-*` for their `animate-in` / `animate-out` keyframes. In Tailwind v4 that class also sets `transition-duration`. None of these elements set `transition-property`, whose CSS default is `all`, so each one transitions every property that changes.

The likely visible effect is on popovers, selects and tooltips. Radix sets `--radix-popper-transform-origin` only after it has positioned the element, so `transform-origin` changes from the centre to the trigger just as the element opens. With an implicit `transition: all`, the origin slides there over the same 300ms, and the popover doesn't grow cleanly from its trigger. This was worked out from the code, not seen in a browser.

Affected at the commit above:

- `components/ui/popover.tsx:28` (content)
- `components/ui/select.tsx:79` (content)
- `components/ui/tooltip.tsx:22` (content)
- `components/ui/dialog.tsx:26` (overlay) and `:43` (content)
- `components/ui/alert-dialog.tsx:39` (content)
- `app/components/ManageDataModal.tsx:500` and `:532` (sliding panes)

For example:

```tsx
// components/ui/tooltip.tsx:22 — current
"material-popover z-50 origin-(--radix-tooltip-content-transform-origin) overflow-hidden rounded-lg px-2.5 py-1.5 text-xs text-popover-foreground animate-in fade-in-0 zoom-in-95 duration-200 ease-spring data-[state=closed]:animate-out …"
```

## Target

Each listed element also has `transition-none`, which compiles to `transition-property: none`. Keyframe animations are unaffected, so entrances and exits keep their look and timing.

```tsx
// components/ui/tooltip.tsx
"material-popover z-50 origin-(--radix-tooltip-content-transform-origin) overflow-hidden rounded-lg px-2.5 py-1.5 text-xs text-popover-foreground transition-none animate-in fade-in-0 zoom-in-95 duration-200 ease-spring data-[state=closed]:animate-out …"
```

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.
- tailwind-merge keeps `transition-none` alongside `duration-*`; they don't conflict.

## Steps

1. `components/ui/popover.tsx:28`: insert `transition-none` just before `data-[state=open]:animate-in`.
2. `components/ui/select.tsx:79`: same insertion.
3. `components/ui/tooltip.tsx:22`: insert `transition-none` just before the first `animate-in`.
4. `components/ui/dialog.tsx:26` and `:43`: insert `transition-none` just before `data-[state=open]:animate-in` in both strings.
5. `components/ui/alert-dialog.tsx:39`: same insertion.
6. `app/components/ManageDataModal.tsx:500`: insert `transition-none` just before `animate-in`.
7. `app/components/ManageDataModal.tsx:532`: change the string to `"transition-none animate-in duration-300 ease-spring fade-in-0 slide-in-from-left-8"`.

## Boundaries

- Do NOT remove or change any `duration-*`, `ease-*`, `animate-*`, `zoom-*`, `fade-*` or `blur-*` class.
- Do NOT edit `components/ui/sheet.tsx` or `components/ui/sidebar.tsx`.
- Do NOT edit the bar in `app/components/RecordBulkActions.tsx` (plan 008 replaces its motion) or `Suggestions` in `AddRecordModal.tsx` (plan 002 removes its motion).
- Do NOT add `transition-none` to elements that set a transition on purpose, such as `transition-colors`.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - In the DevTools Animations panel, set playback to 10% and open a category picker: it grows from the corner nearest its field, and no `transform-origin` transition is listed.
  - Do the same for a Select and for the sidebar button's tooltip.
  - Open and close a dialog at normal speed: it looks the same as before.
- **Done when**: all eight class strings include `transition-none` and no other class in them changed.
