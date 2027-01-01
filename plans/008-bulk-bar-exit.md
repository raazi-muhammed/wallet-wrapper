# 008 — Let the bulk action bar leave the way it came

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: MEDIUM
- **Category**: Missed opportunity (spatial consistency)
- **Estimated scope**: 2 files, about 12 lines

## Problem

Selecting records slides a bar up from the bottom. Pressing Done, or Select again, removes it instantly because it unmounts at once.

```tsx
// app/components/AccountRecordsView.tsx:498 — current
const selectedRecords = selectedIds ? displayedRecords.filter((r) => selectedIds.has(r.id)) : [];
```

```tsx
// app/components/AccountRecordsView.tsx:621-630 — current
{selectedIds && (
  <BulkActionBar
    session={session}
    selected={selectedRecords}
```

```tsx
// app/components/RecordBulkActions.tsx:179 — current
<div className="material-popover sticky bottom-4 z-20 flex animate-in flex-wrap items-center gap-2 rounded-2xl p-2 pl-4 duration-300 ease-spring fade-in-0 slide-in-from-bottom-4">
```

## Target

The bar enters over 300ms and leaves over 200ms, both with `ease-spring`, moving 1rem and fading. It uses a CSS transition with `@starting-style` instead of keyframes, so pressing Select midway reverses it from where it is. With reduced motion it only fades.

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.
- `useLastPresent` (`hooks/use-last-present.ts`) keeps a value for 550ms after it becomes null, so an exit can play. `AccountRecordsView.tsx:428-432` already uses it for the modals.
- `starting:` is Tailwind v4's variant for `@starting-style`.

## Steps

1. In `app/components/AccountRecordsView.tsx`, after the `shownEditingAccount` line, add:
   ```tsx
   const shownSelectedIds = useLastPresent(selectedIds);
   ```
2. Change line 498 so the bar keeps its count while it leaves:
   ```tsx
   const selectedRecords = shownSelectedIds ? displayedRecords.filter((r) => shownSelectedIds.has(r.id)) : [];
   ```
3. Change `{selectedIds && (` above `<BulkActionBar` to `{shownSelectedIds && (`, and add `open={!!selectedIds}` as the first prop of `<BulkActionBar`.
4. In `app/components/RecordBulkActions.tsx`, add `open` to the props `BulkActionBar` destructures, and this to its props type:
   ```tsx
   /** False while the bar animates out. */
   open: boolean;
   ```
5. Add `import { cn } from "@/lib/utils";` to that file.
6. Replace the opening `<div>` at line 179 with:
   ```tsx
   <div
     inert={!open}
     className={cn(
       "material-popover sticky bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-2xl p-2 pl-4 transition-[opacity,translate] ease-spring starting:opacity-0 motion-safe:starting:translate-y-4",
       open ? "duration-300" : "opacity-0 duration-200 motion-safe:translate-y-4"
     )}
   >
   ```

## Boundaries

- Keep passing `selectedIds` (not `shownSelectedIds`) to `RecordsTable`, so the checkboxes go away at once.
- Do NOT animate the record rows or their checkboxes.
- Do NOT change `useLastPresent` or its timeout.
- Do NOT add `animate-in` or `animate-out` to the bar.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - Press Select, pick two records, then Done: the bar slides down and fades, still reading "2 selected".
  - Press Select repeatedly and quickly: the bar reverses smoothly and never jumps.
  - Delete a test record through the bar: the bar stays open, as before.
  - With reduced motion emulated, the bar fades without moving.
  - Scroll to the very bottom and press Done: check that the page doesn't shift noticeably once the bar is gone.
- **Done when**: the bar animates both ways with a transition and can't be clicked or focused while leaving.
