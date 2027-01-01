# Animation plans

From a motion audit of the whole app at commit `ba8300d0`. Each plan stands on its own. 001 to 006 correct existing motion; 007 to 009 add motion that is missing.

| Plan | Title | Severity | Status |
| --- | --- | --- | --- |
| [001](001-instant-command-palette.md) | Open the account search instantly | HIGH | DONE, then changed |
| [002](002-still-suggestions.md) | Stop suggestions re-animating while typing | HIGH | DONE |
| [003](003-no-implicit-transitions.md) | Stop overlays transitioning every property | MEDIUM | DONE |
| [004](004-faster-popovers.md) | Open pickers and menus in 200ms | MEDIUM | DONE |
| [005](005-alert-backdrop-timing.md) | Match the delete confirmation backdrop to its box | LOW | DONE |
| [006](006-reduced-motion-badge.md) | Stop the status badge jumping with reduced motion | LOW | DONE |
| [007](007-added-confirmation.md) | Confirm a save after "Add another" | MEDIUM | DONE |
| [008](008-bulk-bar-exit.md) | Let the bulk action bar leave the way it came | MEDIUM | DONE |
| [009](009-connect-entrance.md) | Ease into the dashboard after connecting | LOW | DONE |

## Order

Run them in number order, one at a time. Line numbers are from the commit above and may shift as plans land, so match on the quoted code.

## Shared files

No plan needs another to work, but some touch the same file, so don't run these at the same time:

- `components/ui/dialog.tsx`: 001, 003
- `components/ui/popover.tsx` and `select.tsx`: 003, 004
- `components/ui/alert-dialog.tsx`: 003, 005
- `app/components/AddRecordModal.tsx`: 002, 007
- `app/components/AccountRecordsView.tsx`: 006, 008

## Changed since

- 001 removed the account search animation. It now has a short one on request: 150ms in, 100ms out, scaling from 98%.
- The sidebar toggle, instant at the time of the audit, now animates over 200ms.

## Check by eye

The audit was done from code. Each plan ends with a feel check for a person to do in the running app.
