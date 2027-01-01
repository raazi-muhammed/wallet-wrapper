# 007 — Confirm a save after "Add another"

- **Status**: DONE
- **Commit**: ba8300d0
- **Severity**: MEDIUM
- **Category**: Missed opportunity (feedback)
- **Estimated scope**: 1 file, about 25 lines

## Problem

After "Add another" or "Add, keep date", the form empties and stays open. Nothing says the record was saved, and an emptied form can look like lost input.

```tsx
// app/components/AddRecordModal.tsx:665-681 — current
onSuccess: (addAnother) => {
  onSaved();
  if (addAnother === "sameDate") {
    setAmount(undefined); /* …clears the other fields… */
  } else if (addAnother) {
    setAmount(undefined); /* …clears the other fields… */
    setRecordDate(new Date());
  } else {
    onDone();
  }
},
```

```tsx
// app/components/AddRecordModal.tsx:944-949 — current
<Button variant="secondary" className="sm:flex-1" onClick={() => submit(true)} disabled={!canSubmit || submitting}>
  Add another
</Button>
<Button variant="secondary" className="sm:flex-1" onClick={() => submit("sameDate")} disabled={!canSubmit || submitting}>
  Add, keep date
</Button>
```

## Target

The button that was pressed shows a tick and "Added" for 1.5 seconds, then returns to its label. The new content enters once over 200ms with `ease-spring`, from `scale(0.95)` and `opacity: 0`. Saving again sooner clears it first.

The button is disabled at that moment, because the amount was just cleared. It therefore needs `disabled:opacity-100` while confirming, or the message shows at 40% opacity.

## Repo conventions to follow

- Styling is Tailwind CSS v4 utilities, joined with `cn()` from `@/lib/utils` (which uses tailwind-merge).
- Enter and exit keyframes come from `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95`…). They read their duration from `duration-*` and their curve from `ease-*`.
- The one shared curve is `--ease-spring` in `app/globals.css`, used as `ease-spring`: a critically damped spring with no overshoot.
- Tick icon exemplar: `Tick02Icon` in `app/components/Pickers.tsx:70`.
- The global reduced-motion rule in `app/globals.css` already turns `zoom-in-*` into a plain fade.
- `transition-none` goes with `duration-*` on animated elements, so the class doesn't also transition every property.

## Steps

1. Add `Tick02Icon` to the existing `@hugeicons/core-free-icons` import.
2. Above `function RecordForm(`, add:
   ```tsx
   /** Replaces a button's label for a moment after its save went through. */
   function AddedLabel() {
     return (
       <span className="inline-flex items-center gap-1.5 transition-none animate-in duration-200 ease-spring fade-in-0 zoom-in-95">
         <HugeiconsIcon icon={Tick02Icon} />
         Added
       </span>
     );
   }
   ```
3. In `RecordForm`, after the `payerBlurTimer` declaration, add:
   ```tsx
   // The button that just saved a record while keeping the form open; it confirms for a moment.
   const [added, setAdded] = useState<"another" | "sameDate" | null>(null);
   useEffect(() => {
     if (!added) return;
     const t = setTimeout(() => setAdded(null), 1500);
     return () => clearTimeout(t);
   }, [added]);
   ```
4. In `onSuccess`, add `setAdded("sameDate");` at the end of the `"sameDate"` branch and `setAdded("another");` at the end of the `else if (addAnother)` branch.
5. In `submit`, add `setAdded(null);` as the first line.
6. Update the two buttons:
   ```tsx
   <Button variant="secondary" className={cn("sm:flex-1", added === "another" && "disabled:opacity-100")} onClick={() => submit(true)} disabled={!canSubmit || submitting}>
     {added === "another" ? <AddedLabel /> : "Add another"}
   </Button>
   <Button variant="secondary" className={cn("sm:flex-1", added === "sameDate" && "disabled:opacity-100")} onClick={() => submit("sameDate")} disabled={!canSubmit || submitting}>
     {added === "sameDate" ? <AddedLabel /> : "Add, keep date"}
   </Button>
   ```
7. Directly after the closing `)}` of the `mode === "add"` block, add a live region so screen readers hear it too:
   ```tsx
   <span role="status" className="sr-only">{added ? "Record added" : ""}</span>
   ```

## Boundaries

- Do NOT change what is saved, which fields are cleared, or the main "Add record" button.
- Do NOT add a toast.
- Do NOT add dependencies, or new easing or duration tokens.
- Do NOT reformat or refactor nearby code.
- Do NOT open a browser to check the work: `AGENTS.md` forbids it. Leave the feel check to the user.
- If the code doesn't match the excerpts here (it may have changed since the commit above), STOP and report instead of improvising.

## Verification

- **Mechanical**, from the repo root:
  - `npx tsc --noEmit` exits 0.
  - `npm run lint` reports 0 errors. One existing warning about `useVirtualizer` in `AccountRecordsView.tsx` is expected.
- **Feel check** (for the user, in the running app):
  - Use a test account, because this saves real records. Press "Add another": the button shows a tick and "Added" at full opacity, then returns to its label.
  - Do the same with "Add, keep date": only that button changes.
  - The buttons don't change size as the label swaps.
  - A failed save shows the error and no "Added".
- **Done when**: both buttons confirm a successful save for 1.5 seconds and never confirm a failed one.
