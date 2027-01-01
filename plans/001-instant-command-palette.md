# 001 — Open the account search instantly

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: HIGH
- **Category**: Purpose & frequency
- **Estimated scope**: 2 files, about 10 lines

## Problem

`⌘K` / `Ctrl+K` opens the account search (`app/components/AccountSearch.tsx:82`), which renders `CommandDialog`. That reuses the standard dialog, so it scales and fades in over 400ms and out over 200ms. Keyboard-opened palettes are used many times a day, and animating them makes them feel slow.

```tsx
// components/ui/command.tsx:52 — current
<DialogContent
  className={cn("bg-popover top-[14dvh] max-w-xl translate-y-0", className)}
  showCloseButton={showCloseButton}
>
```

`DialogContent` renders its own backdrop, with no way to style it from outside:

```tsx
// components/ui/dialog.tsx:34-39 — current
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { showCloseButton?: boolean }
>(({ className, children, showCloseButton = true, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
```

## Target

The palette and its backdrop appear and disappear with no animation. Every other dialog is unchanged.

```tsx
// components/ui/command.tsx
<DialogContent
  // Opened from the keyboard many times a day, so it never animates.
  className={cn("bg-popover top-[14dvh] max-w-xl translate-y-0 data-[state=open]:animate-none! data-[state=closed]:animate-none!", className)}
  overlayClassName="data-[state=open]:animate-none! data-[state=closed]:animate-none!"
  showCloseButton={showCloseButton}
>
```

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.
- The trailing `!` is required. tailwind-merge doesn't treat `animate-in` and `animate-none` as conflicting, so both classes stay and `!important` has to decide.
- Radix unmounts closed content immediately when its computed animation is `none`, so nothing else is needed for closing.

## Steps

1. In `components/ui/dialog.tsx`, change the props type of `DialogContent` to `& { showCloseButton?: boolean; overlayClassName?: string }`.
2. In the same component, destructure `overlayClassName`: `({ className, overlayClassName, children, showCloseButton = true, ...props }, ref)`.
3. Change `<DialogOverlay />` inside `DialogContent` to `<DialogOverlay className={overlayClassName} />`.
4. In `components/ui/command.tsx`, update `<DialogContent>` inside `CommandDialog` to match the target above, comment included.

## Boundaries

- Do NOT change the enter or exit classes in `dialog.tsx`; other dialogs depend on them.
- Do NOT touch `AccountSearch.tsx`.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - Press `⌘K` repeatedly and quickly: the palette and backdrop switch on and off with no fade or scale.
  - Press Escape, and choose an account: both close it instantly.
  - Open Manage data: it still fades and scales in as before.
- **Done when**: `CommandDialog` has no enter or exit animation and every other dialog still does.
