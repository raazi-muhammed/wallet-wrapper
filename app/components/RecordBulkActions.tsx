"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ModalTemplate } from "@/templates/modal-template";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { patchRecords, deleteRecords } from "../actions";
import type { Account, WalletRecord } from "../actions";
import type { PatchRecordItem } from "@/lib/wallet-client";
import { useCategories, useLabels, useCreateLabel } from "@/hooks/use-wallet-data";
import { useLastPresent } from "@/hooks/use-last-present";
import { ConfirmDialog } from "./ConfirmDialog";
import { AccountSelect, CategorySelect, LabelSelect } from "./Pickers";
import { RECORD_STATES, recordDeleteGroup } from "@/lib/records";
import { formatMoney } from "@/lib/format";
import { ErrorBox, FormActions, unwrap } from "./EditControls";
import { cn } from "@/lib/utils";
import { useDashboard } from "./DashboardProvider";

type EditableState = (typeof RECORD_STATES)[number]["id"];

// ── Bulk edit modal ───────────────────────────────────────────────────────────

function BulkEditModal({ session, records, accounts, isOpen, onClose, onSuccess }: {
  session: string;
  records: WalletRecord[];
  accounts: Account[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { invalidateRecords } = useDashboard();
  const { data: categories = [] } = useCategories(session);
  const { data: labels = [] } = useLabels(session);
  const [categoryId, setCategoryId] = useState("");
  const [addLabelIds, setAddLabelIds] = useState<string[]>([]);
  const [removeLabelIds, setRemoveLabelIds] = useState<string[]>([]);
  const [recordState, setRecordState] = useState<EditableState | "">("");
  const [accountId, setAccountId] = useState("");
  const createLabel = useCreateLabel(session, (id) => setAddLabelIds((ids) => [...ids, id]));

  // Moves are only allowed off non-bank-synced accounts, into one with the same currency.
  const target = accounts.find((a) => a.id === accountId);
  const currencyOf = (id: string) => accounts.find((a) => a.id === id)?.balance.currencyCode;
  const movable = (r: WalletRecord) =>
    !r.accountIsBankSync && r.accountId !== accountId && currencyOf(r.accountId) === target?.balance.currencyCode;
  const moveTargets = accounts.filter((a) => !a.isBankSync && !a.archived);
  // Paired transfers keep their status in sync with the mirror, so the API rejects state edits on them.
  const stateEditable = (r: WalletRecord) => !r.transfer?.paired;

  const skippedMoves = accountId ? records.filter((r) => !movable(r) && r.accountId !== accountId).length : 0;
  const skippedStates = recordState ? records.filter((r) => !stateEditable(r)).length : 0;

  const { mutate: apply, isPending, error, reset } = useMutation({
    mutationFn: async () => {
      const patches: PatchRecordItem[] = [];
      for (const r of records) {
        const patch: PatchRecordItem = { id: r.id };
        if (categoryId) patch.categoryId = categoryId;
        if (addLabelIds.length > 0 || removeLabelIds.length > 0) {
          patch.labelIds = {
            ...(addLabelIds.length > 0 ? { add: addLabelIds } : {}),
            ...(removeLabelIds.length > 0 ? { remove: removeLabelIds } : {}),
          };
        }
        if (recordState && stateEditable(r) && r.recordState !== recordState) patch.recordState = recordState;
        if (accountId && movable(r)) patch.accountId = accountId;
        if (Object.keys(patch).length > 1) patches.push(patch);
      }
      if (patches.length > 0) unwrap(await patchRecords(patches));
    },
    onSuccess: () => { onClose(); onSuccess(); },
    // Large edits go out in batches, so some records may have changed before the failure.
    onError: invalidateRecords,
  });

  const nothingChosen = !categoryId && addLabelIds.length === 0 && removeLabelIds.length === 0 && !recordState && !accountId;

  return (
    <ModalTemplate
      open={isOpen}
      onOpenChange={(o) => { if (!o) { reset(); onClose(); } }}
      title={`Edit ${records.length} record${records.length === 1 ? "" : "s"}`}
    >
      <FieldGroup>
        <FieldDescription>Only the fields you set are changed. Everything else stays as it is.</FieldDescription>

        <Field>
          <FieldLabel htmlFor="bulk-category">Set category</FieldLabel>
          <CategorySelect id="bulk-category" categories={categories} value={categoryId} onChange={setCategoryId} />
        </Field>

        <Field>
          <FieldLabel htmlFor="bulk-add-labels">Add labels</FieldLabel>
          <LabelSelect id="bulk-add-labels" labels={labels} value={addLabelIds} onChange={setAddLabelIds} onCreate={createLabel} />
        </Field>

        <Field>
          <FieldLabel htmlFor="bulk-remove-labels">Remove labels</FieldLabel>
          <LabelSelect id="bulk-remove-labels" labels={labels} value={removeLabelIds} onChange={setRemoveLabelIds} placeholder="Remove labels" />
        </Field>

        <Field>
          <FieldLabel htmlFor="bulk-status">Set status</FieldLabel>
          <Select value={recordState || "keep"} onValueChange={(v) => setRecordState(v === "keep" ? "" : v as EditableState)}>
            <SelectTrigger id="bulk-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="keep">No change</SelectItem>
                {RECORD_STATES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
              </SelectGroup>
            </SelectContent>
          </Select>
          {skippedStates > 0 && <FieldDescription>{skippedStates} paired transfer{skippedStates === 1 ? "" : "s"} will keep their status.</FieldDescription>}
        </Field>

        <Field>
          <FieldLabel htmlFor="bulk-account">Move to account</FieldLabel>
          <AccountSelect id="bulk-account" accounts={moveTargets} value={accountId} onChange={setAccountId} placeholder="Keep current account" />
          {skippedMoves > 0 && (
            <FieldDescription>
              {skippedMoves} record{skippedMoves === 1 ? "" : "s"} can&apos;t move (bank-synced account or different currency) and will stay put.
            </FieldDescription>
          )}
        </Field>

        <ErrorBox error={error} />
        <FormActions onCancel={onClose} onSave={() => apply()} pending={isPending} disabled={nothingChosen} label="Apply" />
      </FieldGroup>
    </ModalTemplate>
  );
}

// ── Selection bar ─────────────────────────────────────────────────────────────

export function BulkActionBar({ open, session, selected, accounts, onSelectAll, onClear, onDone }: {
  /** False while the bar animates out. */
  open: boolean;
  session: string;
  selected: WalletRecord[];
  accounts: Account[];
  onSelectAll: () => void;
  onClear: () => void;
  onDone: () => void;
}) {
  const { invalidateRecords } = useDashboard();
  const [editing, setEditing] = useState(false);
  const shownEditing = useLastPresent(editing || null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const { mutate: runDelete, isPending: deleting, error: deleteError, reset } = useMutation({
    mutationFn: async () => {
      // A selected transfer leg pulls in its mirror; dedupe in case both legs were picked.
      const seen = new Set<string>();
      const groups = selected.map(recordDeleteGroup).filter((g) => {
        if (g.some((id) => seen.has(id))) return false;
        g.forEach((id) => seen.add(id));
        return true;
      });
      unwrap(await deleteRecords(groups));
    },
    onSuccess: () => { setConfirmingDelete(false); onDone(); },
    // As with edits, earlier batches may already be deleted.
    onError: invalidateRecords,
  });

  const count = selected.length;
  // Selections can span accounts, so amounts are only summed within a currency.
  const totals = new Map<string, number>();
  for (const r of selected) {
    totals.set(r.amount.currencyCode, (totals.get(r.amount.currencyCode) ?? 0) + r.amount.value);
  }

  const hasPaired = selected.some((r) => r.transfer?.paired);

  return (
    <>
      <div
        inert={!open}
        className={cn(
          "material-popover sticky bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-2xl p-2 pl-4 transition-[opacity,translate] ease-spring starting:opacity-0 motion-safe:starting:translate-y-4",
          open ? "duration-300" : "opacity-0 duration-200 motion-safe:translate-y-4"
        )}
      >
        <div className="mr-auto flex min-w-0 flex-col">
          <span className="text-sm font-semibold tabular-nums">{count} selected</span>
          {totals.size > 0 && (
            <span className="text-xs tabular-nums">
              {[...totals].map(([currency, total]) => `${total > 0 ? "+" : ""}${formatMoney(total, currency)}`).join(" · ")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="ghost" onClick={onSelectAll}>Select all</Button>
          <Button size="sm" variant="ghost" onClick={onClear}>Done</Button>
          <Button size="sm" variant="destructive" onClick={() => { reset(); setConfirmingDelete(true); }} disabled={count === 0}>Delete</Button>
          <Button size="sm" onClick={() => setEditing(true)} disabled={count === 0}>Edit</Button>
        </div>
      </div>
      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title={`Delete ${count} record${count === 1 ? "" : "s"}?`}
        description={`This can't be undone.${hasPaired ? " Paired transfers are deleted together with their linked record." : ""}`}
        confirmLabel="Delete"
        pending={deleting}
        error={deleteError}
        onConfirm={() => runDelete()}
      />
      {shownEditing && (
        <BulkEditModal
          session={session}
          records={selected}
          accounts={accounts}
          isOpen={editing}
          onClose={() => setEditing(false)}
          onSuccess={onDone}
        />
      )}
    </>
  );
}
