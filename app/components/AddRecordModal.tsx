"use client";

import { useState, useEffect, useId, useRef, type ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, ArrowLeft01Icon, ArrowLeftRightIcon, ArrowRight01Icon, MinusSignIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Textarea } from "@/components/ui/textarea";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { ModalTemplate } from "@/templates/modal-template";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { createRecords, patchRecords, deleteRecords } from "../actions";
import { fetchRecords } from "@/lib/wallet-fetch";
import type { Account, WalletRecord } from "../actions";
import type { CreateRecordRequest, PatchRecordItem } from "@/lib/wallet-client";
import { ICON_BG_COLORS, cn, getCategoryIcon, getAccountIcon, hashStr } from "@/lib/utils";
import { evaluateExpression } from "@/lib/calc";
import { accountsQuery, useCategories, useLabels, useCreateLabel } from "@/hooks/use-wallet-data";
import { ConfirmDialog } from "./ConfirmDialog";
import { ErrorBox, LabelChip, ToggleRow, unwrap } from "./EditControls";
import { IconTile } from "./IconTile";
import { AccountSelect, CategorySelect, LabelSelect } from "./Pickers";
import { formatMoney } from "@/lib/format";
import { RECORD_STATES, categoryFitsType, recordDeleteGroup, transferLegs, type EditableState } from "@/lib/records";

type RecordType = "expense" | "income" | "transfer";
type ClearableField = NonNullable<PatchRecordItem["$clear"]>[number];

/** Single characters match nearly everything, so suggestions wait for a second one. */
const MIN_SUGGESTION_QUERY_LENGTH = 2;

/** The records API accepts at most this many account IDs per request. */
const MAX_ACCOUNT_IDS_PER_REQUEST = 10;

/** Splits account IDs into comma-separated groups the records API accepts. */
function accountIdGroups(ids: string[]) {
  const groups: string[] = [];
  for (let i = 0; i < ids.length; i += MAX_ACCOUNT_IDS_PER_REQUEST) {
    groups.push(ids.slice(i, i + MAX_ACCOUNT_IDS_PER_REQUEST).join(","));
  }
  return groups;
}

/** Searches records on the given account groups (one request each) and returns the newest `limit` matches. */
async function searchRecords(groups: string[], limit: number, filter: { note?: string; counterParty?: string }) {
  const results = await Promise.all(
    groups.map((accountId) => fetchRecords({ from: "2000-01-01", limit, accountId, ...filter }))
  );
  return results
    .flatMap((r) => r.records)
    .sort((a, b) => b.recordDate.localeCompare(a.recordDate))
    .slice(0, limit);
}

// ── Add Record Modal ──────────────────────────────────────────────────────────

/** Starting values for a new record, e.g. taken from a planned payment. */
export type RecordPrefill = {
  recordType: "expense" | "income";
  amount: number;
  accountId?: string;
  categoryId?: string;
  note?: string;
  counterParty?: string;
  labelIds?: string[];
  recordDate?: Date;
};

export function AddRecordModal({ session, accounts, defaultAccountId, prefill, isOpen, onClose, onSuccess, onOpenRecord }: {
  session: string;
  accounts: Account[];
  defaultAccountId?: string;
  prefill?: RecordPrefill;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onOpenRecord: (record: WalletRecord) => void;
}) {
  return (
    <ModalTemplate
      open={isOpen}
      onOpenChange={(o) => { if (!o) onClose(); }}
      title="Add record"
      className="max-w-3xl"
      flush
    >
      <RecordForm
        mode="add"
        session={session}
        accounts={accounts}
        defaultAccountId={defaultAccountId}
        prefill={prefill}
        onSaved={onSuccess}
        onDone={onClose}
        onOpenRecord={onOpenRecord}
      />
    </ModalTemplate>
  );
}

// ── Record Detail Modal ───────────────────────────────────────────────────────

export function RecordDetailModal({ record, accounts, isOpen, onClose, onDuplicate, onEdit, onDeleted }: {
  record: WalletRecord;
  accounts: Account[];
  isOpen: boolean;
  onClose: () => void;
  onDuplicate?: () => void;
  onEdit?: () => void;
  onDeleted?: () => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { mutate: runDelete, isPending: deleting, error: deleteError, reset } = useMutation({
    // Paired transfers can only be deleted together with their mirror record.
    mutationFn: async () => unwrap(await deleteRecords([recordDeleteGroup(record)])),
    onSuccess: () => { setConfirmingDelete(false); onClose(); onDeleted?.(); },
  });

  const account = accounts.find((a) => a.id === record.accountId);
  const categoryIcon = getCategoryIcon(record.category?.name ?? "", record.category?.group?.name);
  const categoryColor = ICON_BG_COLORS[hashStr(record.category?.name ?? record.accountName) % ICON_BG_COLORS.length];
  const paired = !!record.transfer?.paired;

  const positive = record.amount.value > 0;
  // The API types transfers by sign, as income or expense; `transfer` is what marks them.
  const typeLabel = record.transfer ? "Transfer" : record.recordType === "income" ? "Income" : "Expense";

  const stateLabel = RECORD_STATES.find((s) => s.id === record.recordState)?.label ?? record.recordState ?? "—";

  const date = record.recordDate ? new Date(record.recordDate) : null;
  const dateStr = date
    ? date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })
    : "—";
  const timeStr = date
    ? date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <>
      <ModalTemplate
        open={isOpen}
        onOpenChange={(o) => { if (!o) onClose(); }}
        className="max-w-sm"
        title="Record"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <IconTile size="lg" icon={categoryIcon} className={categoryColor} />
          <div className="flex min-w-0 max-w-full flex-col gap-0.5">
            <p className={cn("text-3xl font-bold break-words tabular-nums", positive && "text-success")}>
              {positive ? "+" : ""}{formatMoney(record.amount.value, record.amount.currencyCode)}
            </p>
            <p className="text-sm text-muted-foreground">
              {[record.category?.name, record.category?.group?.name].filter(Boolean).join(" · ") || "Uncategorized"}
            </p>
          </div>
        </div>

        <dl className="flex flex-col divide-y rounded-xl bg-card px-4">
          <DetailRow label="Type">{typeLabel}</DetailRow>
          <DetailRow label="Account">
            <span className="flex items-center justify-end gap-2">
              <IconTile size="sm" icon={getAccountIcon(account?.accountType ?? "", record.accountName)} color={account?.color} />
              {record.accountName}
            </span>
          </DetailRow>
          <DetailRow label="Date">{dateStr}{timeStr ? `, ${timeStr}` : ""}</DetailRow>
          <DetailRow label="Status">{stateLabel}</DetailRow>
          {record.counterParty && <DetailRow label="Payer">{record.counterParty}</DetailRow>}
          {record.note && <DetailRow label="Note">{record.note}</DetailRow>}
          {record.labels.length > 0 && (
            <DetailRow label="Labels">
              <span className="flex flex-wrap justify-end gap-1">
                {record.labels.map((l) => <LabelChip key={l.id} label={l} />)}
              </span>
            </DetailRow>
          )}
          {(record.place?.name || record.place?.address) && (
            <DetailRow label="Place">
              {record.place.name}
              {record.place.address && <span className="block text-xs text-muted-foreground">{record.place.address}</span>}
            </DetailRow>
          )}
        </dl>

        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            {onDuplicate && (
              <Button variant="secondary" className="flex-1" onClick={() => { onClose(); onDuplicate(); }}>Duplicate</Button>
            )}
            {onEdit && (
              <Button className="flex-1" onClick={() => { onClose(); onEdit(); }}>Edit</Button>
            )}
          </div>
          <Button variant="destructive" onClick={() => { reset(); setConfirmingDelete(true); }}>Delete record</Button>
        </div>
      </ModalTemplate>

      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title={paired ? "Delete both sides of this transfer?" : "Delete this record?"}
        description={paired
          ? "The linked record on the other account is deleted too. This can't be undone."
          : "This can't be undone."}
        confirmLabel={paired ? "Delete both" : "Delete"}
        pending={deleting}
        error={deleteError}
        onConfirm={() => runDelete()}
      />
    </>
  );
}

export function DuplicateRecordModal({ record, session, accounts, isOpen, onClose, onSuccess, onOpenRecord }: {
  record: WalletRecord;
  session: string;
  accounts: Account[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onOpenRecord: (record: WalletRecord) => void;
}) {
  return (
    <ModalTemplate
      open={isOpen}
      onOpenChange={(o) => { if (!o) onClose(); }}
      title="Add record"
      className="max-w-3xl"
      flush
    >
      <RecordForm
        mode="add"
        initialRecord={record}
        session={session}
        accounts={accounts}
        defaultAccountId={record.accountId}
        onSaved={onSuccess}
        onDone={onClose}
        onOpenRecord={(rec) => { onClose(); onOpenRecord(rec); }}
      />
    </ModalTemplate>
  );
}

export function EditRecordModal({ record, session, accounts, isOpen, onClose, onSuccess, onOpenRecord }: {
  record: WalletRecord;
  session: string;
  accounts: Account[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onOpenRecord: (record: WalletRecord) => void;
}) {
  return (
    <ModalTemplate
      open={isOpen}
      onOpenChange={(o) => { if (!o) onClose(); }}
      title="Edit record"
      className="max-w-3xl"
      flush
    >
      <RecordForm
        mode="edit"
        initialRecord={record}
        session={session}
        accounts={accounts}
        onSaved={onSuccess}
        onDone={onClose}
        onOpenRecord={(rec) => { onClose(); onOpenRecord(rec); }}
      />
    </ModalTemplate>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

// ── Edit patch ────────────────────────────────────────────────────────────────

/**
 * Builds a PATCH item holding only the fields that changed, so an untouched
 * amount doesn't reset the record's currency and locked fields are never sent.
 * Emptied fields go through `$clear`, since omitting a field means "no change".
 * Returns null when nothing changed.
 */
function buildRecordPatch(original: WalletRecord, next: {
  signedAmount: number;
  accountId: string;
  categoryId: string;
  note: string;
  payer: string;
  recordDate: Date;
  recordState: EditableState;
  labelIds: string[];
  place: PatchRecordItem["place"];
  lockAmountDateState: boolean;
  unlinkTransfer: boolean;
}): PatchRecordItem | null {
  const patch: PatchRecordItem = { id: original.id };
  const clear: ClearableField[] = [];

  if (!next.lockAmountDateState) {
    if (next.signedAmount !== original.amount.value) patch.amount = { value: next.signedAmount };
    if (next.recordDate.getTime() !== new Date(original.recordDate).getTime()) patch.recordDate = next.recordDate.toISOString();
    // States outside the editable three (e.g. "void") show as "cleared" in the form; only send a real change.
    const shownState = RECORD_STATES.some((s) => s.id === original.recordState) ? original.recordState : "cleared";
    if (next.recordState !== shownState) patch.recordState = next.recordState;
  }
  if (next.accountId !== original.accountId) patch.accountId = next.accountId;

  if (next.categoryId !== (original.category?.id ?? "")) {
    if (next.categoryId) patch.categoryId = next.categoryId; else clear.push("categoryId");
  }
  if (next.note !== (original.note ?? "")) {
    if (next.note) patch.note = next.note; else clear.push("note");
  }
  if (next.payer !== (original.counterParty ?? "")) {
    if (next.payer) patch.counterParty = next.payer; else clear.push("counterParty");
  }

  const before = original.labels.map((l) => l.id);
  const add = next.labelIds.filter((id) => !before.includes(id));
  const remove = before.filter((id) => !next.labelIds.includes(id));
  if (next.labelIds.length === 0 && before.length > 0) clear.push("labelIds");
  else if (add.length > 0 || remove.length > 0) {
    patch.labelIds = { ...(add.length > 0 ? { add } : {}), ...(remove.length > 0 ? { remove } : {}) };
  }

  const hadPlace = !!(original.place?.name || original.place?.address);
  if (!next.place && hadPlace) clear.push("place");
  else if (next.place && (next.place.name !== original.place?.name || next.place.address !== original.place?.address)) {
    patch.place = next.place;
  }

  if (next.unlinkTransfer) clear.push("transfer");
  if (clear.length > 0) patch.$clear = clear;

  return Object.keys(patch).length > 1 ? patch : null;
}

// ── Shared Form ───────────────────────────────────────────────────────────────

/** Matches from earlier records, shown under the field being typed in. */
function Suggestions({ loading, onMouseDown, children }: {
  loading: boolean;
  onMouseDown: () => void;
  children: ReactNode;
}) {
  return (
    <div
      onMouseDown={onMouseDown}
      data-vaul-no-drag=""
      className="material-popover absolute inset-x-0 top-full z-50 mt-1.5 flex max-h-72 flex-col overflow-y-auto rounded-xl p-1.5"
    >
      {loading && (
        <div role="status" className="flex items-center gap-2 px-2.5 py-2 text-sm text-muted-foreground">
          <Spinner aria-hidden />
          Searching…
        </div>
      )}
      {children}
    </div>
  );
}

const SUGGESTION_BUTTON = "min-w-0 flex-1 rounded-md px-2.5 py-2 text-left text-sm outline-none transition-colors hover:bg-accent focus-visible:bg-accent active:bg-accent active:duration-0";

/** Replaces a button's label for a moment after its save went through. */
function AddedLabel() {
  return (
    <span className="inline-flex items-center gap-1.5 transition-none animate-in duration-200 ease-spring fade-in-0 zoom-in-95">
      <HugeiconsIcon icon={Tick02Icon} />
      Added
    </span>
  );
}

function RecordForm({
  mode,
  initialRecord,
  session,
  accounts,
  defaultAccountId,
  prefill,
  onSaved,
  onDone,
  onOpenRecord,
}: {
  mode: "add" | "edit";
  initialRecord?: WalletRecord;
  session: string;
  accounts: Account[];
  defaultAccountId?: string;
  prefill?: RecordPrefill;
  /** Called after every save, including "Add another", which keeps the form open. */
  onSaved: () => void;
  /** Called when a save should also close the form. */
  onDone: () => void;
  onOpenRecord: (record: WalletRecord) => void;
}) {
  const isEdit = mode === "edit" && !!initialRecord;
  const uid = useId();
  // A copy of a paired transfer starts as the same transfer, from the sending side.
  const initialLegs = !isEdit && initialRecord ? transferLegs(initialRecord) : null;
  const signedType = (r?: WalletRecord): RecordType => (r?.recordType === "income" ? "income" : "expense");
  // Paired transfers have a mirror on another account; the API locks their amount, date and state.
  const pairedTransfer = isEdit && !!initialRecord.transfer?.paired;
  const isTransferRecord = isEdit && !!initialRecord.transfer;
  const initialState: EditableState = (RECORD_STATES.some((s) => s.id === initialRecord?.recordState) ? initialRecord?.recordState : "cleared") as EditableState;

  const [recordType, setRecordType] = useState<RecordType>(() => prefill?.recordType ?? (initialLegs ? "transfer" : signedType(initialRecord)));
  const [amount, setAmount] = useState<number | undefined>(() => initialLegs ? initialLegs.amount : initialRecord ? Math.abs(initialRecord.amount.value) : prefill?.amount);
  // What's typed in the amount field while editing (null shows `amount`). It
  // can be a calculation such as "10 * 23"; the amount follows it whenever it
  // evaluates, and leaving the field replaces it with the result.
  const [amountExpr, setAmountExpr] = useState<string | null>(null);
  const amountExprResult = amountExpr === null ? undefined : evaluateExpression(amountExpr);
  const isCalculation = amountExpr !== null && /\d\s*[-+*/×÷(]|^\s*[-(]/.test(amountExpr);
  const [accountId, setAccountId] = useState(() => initialLegs ? initialLegs.fromAccountId ?? "" : initialRecord?.accountId ?? prefill?.accountId ?? defaultAccountId ?? "");
  const [toAccountId, setToAccountId] = useState(() => initialLegs?.toAccountId ?? "");
  const [categoryId, setCategoryId] = useState(() => initialRecord?.category?.id ?? prefill?.categoryId ?? "");
  const [note, setNote] = useState(() => initialRecord?.note ?? prefill?.note ?? "");
  const [payer, setPayer] = useState(() => initialRecord?.counterParty ?? prefill?.counterParty ?? "");
  const [recordState, setRecordState] = useState<EditableState>(initialState);
  const [recordDate, setRecordDate] = useState<Date>(() => isEdit ? new Date(initialRecord.recordDate) : prefill?.recordDate ?? new Date());
  const [labelIds, setLabelIds] = useState<string[]>(() => initialRecord?.labels.map((l) => l.id) ?? prefill?.labelIds ?? []);
  const [placeName, setPlaceName] = useState(() => initialRecord?.place?.name ?? "");
  const [placeAddress, setPlaceAddress] = useState(() => initialRecord?.place?.address ?? "");
  const [unlinkTransfer, setUnlinkTransfer] = useState(false);

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [debouncedNote, setDebouncedNote] = useState(note);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showPayerSuggestions, setShowPayerSuggestions] = useState(false);
  const [debouncedPayer, setDebouncedPayer] = useState(payer);
  const payerBlurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The button that just saved a record while keeping the form open; it confirms for a moment.
  const [added, setAdded] = useState<"another" | "sameDate" | null>(null);
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(null), 1500);
    return () => clearTimeout(t);
  }, [added]);

  const selectedAccount = accounts.find((a) => a.id === accountId);
  const currencyCode = selectedAccount?.balance.currencyCode ?? initialRecord?.amount.currencyCode ?? "INR";

  // A record can only move between non-bank-synced accounts that share its account's currency.
  const originalAccount = isEdit ? accounts.find((a) => a.id === initialRecord.accountId) : undefined;
  const accountLocked = isEdit && initialRecord.accountIsBankSync;
  const accountOptions = isEdit
    ? accounts.filter((a) => a.id === initialRecord.accountId || (!a.isBankSync && a.balance.currencyCode === originalAccount?.balance.currencyCode))
    : accounts;

  // Debounce note for suggestions query
  useEffect(() => {
    const t = setTimeout(() => setDebouncedNote(note), 300);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedPayer(payer), 300);
    return () => clearTimeout(t);
  }, [payer]);

  const { data: categories = [] } = useCategories(session);
  const { data: labels = [] } = useLabels(session);
  const createLabel = useCreateLabel(session, (id) => setLabelIds((ids) => [...ids, id]));
  // Suggestions only search active accounts, so records on archived (hidden)
  // ones never come back from the API. The form's own `accounts` prop can
  // include an archived one when editing, so this reads the full list.
  const { data: allAccounts = [] } = useQuery(accountsQuery(session));
  const activeAccountGroups = accountIdGroups(allAccounts.filter((a) => !a.archived).map((a) => a.id));

  const { data: apiSuggestions = [], isFetching: noteSuggestionsFetching } = useQuery({
    queryKey: ["noteSuggestions", session, debouncedNote, activeAccountGroups],
    queryFn: async () => {
      const q = debouncedNote.trim();
      const [noteRecords, cpRecords] = await Promise.all([
        searchRecords(activeAccountGroups, 10, { note: q }),
        searchRecords(activeAccountGroups, 10, { counterParty: q }),
      ]);
      const seen = new Set<string>();
      const merged: WalletRecord[] = [];
      for (const r of [...noteRecords, ...cpRecords]) {
        if (!seen.has(r.id)) { seen.add(r.id); merged.push(r); }
      }
      return merged.slice(0, 10);
    },
    // Only while the list can show: opening a filled-in form or picking a suggestion shouldn't cost requests.
    enabled: showSuggestions && !!session && activeAccountGroups.length > 0 && debouncedNote.trim().length >= MIN_SUGGESTION_QUERY_LENGTH,
    staleTime: 30_000,
    placeholderData: [] as WalletRecord[],
  });

  const { data: apiPayerRecords = [], isFetching: payerSuggestionsFetching } = useQuery({
    queryKey: ["payerSuggestions", session, debouncedPayer, activeAccountGroups],
    queryFn: () => searchRecords(activeAccountGroups, 20, { counterParty: debouncedPayer.trim() }),
    enabled: showPayerSuggestions && !!session && activeAccountGroups.length > 0 && debouncedPayer.trim().length >= MIN_SUGGESTION_QUERY_LENGTH,
    staleTime: 30_000,
    placeholderData: [] as WalletRecord[],
  });

  // Searching covers the debounce wait too, so the spinner shows as soon as typing stops matching the results.
  const noteSuggestionsLoading = note.trim().length >= MIN_SUGGESTION_QUERY_LENGTH && (note !== debouncedNote || noteSuggestionsFetching);
  const payerSuggestionsLoading = payer.trim().length >= MIN_SUGGESTION_QUERY_LENGTH && (payer !== debouncedPayer || payerSuggestionsFetching);

  const apiPayerSuggestions = (() => {
    const seen = new Set<string>();
    const names: string[] = [];
    for (const r of apiPayerRecords) {
      const cp = r.counterParty?.trim();
      if (cp && !seen.has(cp)) { seen.add(cp); names.push(cp); }
    }
    return names.slice(0, 8);
  })();

  // The chosen category is always listed, even when it doesn't fit the type (a
  // refund is income in an expense category), so what's saved is what's shown.
  const filteredCategories = categories.filter(
    (c) => recordType === "transfer" || c.id === categoryId || categoryFitsType(c, recordType)
  );

  function changeType(next: RecordType) {
    setRecordType(next);
    if (next === "transfer") return; // Transfers have no category field and don't send one.
    const originalId = initialRecord?.category?.id;
    if (isEdit && next === signedType(initialRecord) && (!categoryId || categoryId === originalId)) {
      // Back to the record's own type: undo the clearing below.
      setCategoryId(originalId ?? "");
      return;
    }
    const current = categories.find((c) => c.id === categoryId);
    if (current && !categoryFitsType(current, next)) setCategoryId("");
  }

  // Ids are checked against the pickers' options, so an account that isn't
  // shown (such as an archived one on a copied record) can't be submitted.
  const accountValid = accounts.some((a) => a.id === accountId);
  const toAccountValid = toAccountId !== accountId && accounts.some((a) => a.id === toAccountId);
  const isNewTransfer = !isEdit && recordType === "transfer";
  const canSubmit = amount !== undefined && accountValid && (!isNewTransfer || toAccountValid);

  const suggestions = (() => {
    if (!note.trim()) return [];
    const seen = new Set<string>();
    const results: WalletRecord[] = [];
    for (const r of apiSuggestions) {
      if (mode === "edit" && r.id === initialRecord?.id) continue;
      const key = `${r.note ?? ""}|${r.counterParty ?? ""}|${r.accountId}|${r.category?.id ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(r);
    }
    return results;
  })();

  function applySuggestion(r: WalletRecord) {
    setNote(r.note ?? "");
    setPayer(r.counterParty ?? "");
    const legs = transferLegs(r);
    if (legs && !isEdit) {
      if (amount === undefined) setAmount(legs.amount);
      // Keep a chosen account as the source, unless it's one side of this transfer.
      if (!accountId || accountId === legs.toAccountId) setAccountId(legs.fromAccountId ?? "");
      setToAccountId(legs.toAccountId ?? "");
      changeType("transfer");
    } else {
      if (amount === undefined) setAmount(Math.abs(r.amount.value));
      if (!accountId) setAccountId(r.accountId);
      if (!legs) changeType(signedType(r));
      if (r.category?.id) setCategoryId(r.category.id);
    }
    const state = RECORD_STATES.find((s) => s.id === r.recordState);
    if (state) setRecordState(state.id);
    if (r.labels.length > 0) setLabelIds(r.labels.map((l) => l.id));
    setShowSuggestions(false);
  }

  function handleNoteBlur() {
    blurTimer.current = setTimeout(() => setShowSuggestions(false), 150);
  }

  function handleSuggestionMouseDown() {
    if (blurTimer.current) clearTimeout(blurTimer.current);
  }

  function handlePayerBlur() {
    payerBlurTimer.current = setTimeout(() => setShowPayerSuggestions(false), 150);
  }

  function handlePayerSuggestionMouseDown() {
    if (payerBlurTimer.current) clearTimeout(payerBlurTimer.current);
  }

  function setDateToday() {
    const d = new Date();
    d.setHours(recordDate.getHours(), recordDate.getMinutes());
    setRecordDate(d);
  }

  function setDateYesterday() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    d.setHours(recordDate.getHours(), recordDate.getMinutes());
    setRecordDate(d);
  }

  function shiftDate(days: number) {
    const d = new Date(recordDate);
    d.setDate(d.getDate() + days);
    setRecordDate(d);
  }

  const { mutate: runSubmit, isPending: submitting, error: submitError, reset: resetSubmitError } = useMutation({
    mutationFn: async (addAnother: boolean | "sameDate") => {
      if (amount === undefined || !accountValid) throw new Error("Missing required fields");
      if (isNewTransfer && !toAccountValid) throw new Error("Choose a different account to transfer to");
      if (amount === 0) throw new Error("Amount must not be zero");

      const place = placeName.trim() || placeAddress.trim()
        ? { ...initialRecord?.place, name: placeName.trim() || undefined, address: placeAddress.trim() || undefined }
        : undefined;

      if (isEdit) {
        const patch = buildRecordPatch(initialRecord, {
          signedAmount: isTransferRecord
            ? Math.sign(initialRecord.amount.value) * Math.abs(amount)
            : recordType === "expense" ? -Math.abs(amount) : Math.abs(amount),
          accountId, categoryId, note, payer, recordDate, recordState, labelIds, place,
          lockAmountDateState: pairedTransfer,
          unlinkTransfer,
        });
        if (patch) unwrap(await patchRecords([patch]));
        return addAnother;
      }

      const base = {
        note: note || undefined,
        counterParty: payer || undefined,
        recordDate: recordDate.toISOString(),
        recordState,
        ...(categoryId && !isNewTransfer ? { categoryId } : {}),
        ...(labelIds.length > 0 ? { labelIds } : {}),
        ...(place ? { place } : {}),
      } satisfies Partial<CreateRecordRequest>;

      if (isNewTransfer) {
        // One record plus `pairingMode: "new"` makes the API create the linked mirror on the target account.
        unwrap(await createRecords([
          { ...base, accountId, amount: { value: -Math.abs(amount), currencyCode }, transfer: { pairingMode: "new", accountId: toAccountId } },
        ]));
      } else {
        const signedAmount = recordType === "expense" ? -Math.abs(amount) : Math.abs(amount);
        unwrap(await createRecords([
          { ...base, accountId, amount: { value: signedAmount, currencyCode } },
        ]));
      }

      return addAnother;
    },
    onSuccess: (addAnother) => {
      onSaved();
      if (addAnother === "sameDate") {
        setAmount(undefined); setAmountExpr(null); setNote(""); setPayer(""); setCategoryId(""); setLabelIds([]); setPlaceName(""); setPlaceAddress("");
        setAdded("sameDate");
      } else if (addAnother) {
        setAmount(undefined); setAmountExpr(null); setNote(""); setPayer(""); setCategoryId(""); setLabelIds([]); setPlaceName(""); setPlaceAddress("");
        setRecordDate(new Date());
        setAdded("another");
      } else {
        onDone();
      }
    },
  });

  function submit(addAnother: boolean | "sameDate") {
    setAdded(null);
    resetSubmitError();
    runSubmit(addAnother);
  }

  const noteOpen = showSuggestions && (suggestions.length > 0 || noteSuggestionsLoading);
  const payerOpen = showPayerSuggestions && (apiPayerSuggestions.length > 0 || payerSuggestionsLoading);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">
        <div className="flex flex-col gap-5 md:flex-row md:gap-6">
          <FieldGroup className="min-w-0 md:flex-1">
            {isTransferRecord ? (
              <>
                <Alert>
                  <HugeiconsIcon icon={ArrowLeftRightIcon} className="size-5" />
                  <AlertDescription>
                    {pairedTransfer
                      ? "Paired transfer: the amount, date and status are locked because a linked record exists on another account."
                      : "Unpaired transfer"}
                  </AlertDescription>
                </Alert>
                <ToggleRow
                  label="Remove transfer link"
                  description="Turns this into a regular record and sets its category to Unknown"
                  checked={unlinkTransfer}
                  onChange={setUnlinkTransfer}
                />
              </>
            ) : (
              <ToggleGroup
                type="single"
                variant="segmented"
                aria-label="Record type"
                value={recordType}
                // Radix sends "" when the selected item is pressed again; a record always has a type.
                onValueChange={(v) => { if (v) changeType(v as RecordType); }}
              >
                <ToggleGroupItem value="expense">Expense</ToggleGroupItem>
                <ToggleGroupItem value="income">Income</ToggleGroupItem>
                {!isEdit && <ToggleGroupItem value="transfer">Transfer</ToggleGroupItem>}
              </ToggleGroup>
            )}

            <FieldSet disabled={pairedTransfer} className="min-w-0">
              <Field>
                <FieldLabel htmlFor={`${uid}-amount`}>Amount ({currencyCode})</FieldLabel>
                <InputGroup className="h-14 pointer-coarse:h-14">
                  <InputGroupAddon>
                    <InputGroupButton
                      size="icon-sm"
                      aria-label="Decrease amount by 1"
                      onClick={() => { setAmountExpr(null); setAmount((v) => Math.max(0, (v ?? 0) - 1)); }}
                    >
                      <HugeiconsIcon icon={MinusSignIcon} />
                    </InputGroupButton>
                  </InputGroupAddon>
                  <InputGroupInput
                    id={`${uid}-amount`}
                    type="text"
                    autoComplete="off"
                    required
                    value={amountExpr ?? (amount ?? "")}
                    onChange={(e) => {
                      const text = e.target.value;
                      setAmountExpr(text);
                      if (text.trim() === "") { setAmount(undefined); return; }
                      const result = evaluateExpression(text);
                      if (result !== undefined) setAmount(Math.abs(result));
                    }}
                    onKeyDown={(e) => {
                      // Enter applies a calculation instead of submitting the form.
                      if (e.key === "Enter" && isCalculation) { e.preventDefault(); setAmountExpr(null); }
                    }}
                    onBlur={() => setAmountExpr(null)}
                    placeholder="0.00"
                    className="text-center text-2xl font-semibold tabular-nums md:text-2xl"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-sm"
                      aria-label="Increase amount by 1"
                      onClick={() => { setAmountExpr(null); setAmount((v) => (v ?? 0) + 1); }}
                    >
                      <HugeiconsIcon icon={Add01Icon} />
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                {isCalculation && (
                  <FieldDescription className="text-center tabular-nums">
                    {amountExprResult === undefined ? "Keep typing…" : `= ${amountExprResult}`}
                    {amountExprResult !== undefined && amountExprResult < 0 && ` (saved as ${Math.abs(amountExprResult)})`}
                  </FieldDescription>
                )}
              </Field>
            </FieldSet>

            <Field data-disabled={accountLocked}>
              <FieldLabel htmlFor={`${uid}-account`}>{isNewTransfer ? "From account" : "Account"}</FieldLabel>
              <AccountSelect id={`${uid}-account`} accounts={accountOptions} value={accountId} onChange={setAccountId} disabled={accountLocked} />
              {accountLocked && <FieldDescription>Records on bank-synced accounts can&apos;t be moved.</FieldDescription>}
            </Field>

            {isNewTransfer && (
              <Field>
                <FieldLabel htmlFor={`${uid}-to-account`}>To account</FieldLabel>
                <AccountSelect
                  id={`${uid}-to-account`}
                  accounts={accounts.filter((a) => a.id !== accountId)}
                  value={toAccountId}
                  onChange={setToAccountId}
                />
              </Field>
            )}

            {recordType !== "transfer" && (
              <Field>
                <FieldLabel htmlFor={`${uid}-category`}>Category</FieldLabel>
                <CategorySelect id={`${uid}-category`} categories={filteredCategories} value={categoryId} onChange={setCategoryId} />
              </Field>
            )}

            <FieldSet disabled={pairedTransfer} className="min-w-0">
              <Field>
                <FieldLabel htmlFor={`${uid}-date`}>Date and time</FieldLabel>
                <DateTimePicker id={`${uid}-date`} value={recordDate} onChange={setRecordDate} />
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={setDateToday}>Today</Button>
                  <Button variant="secondary" size="sm" onClick={setDateYesterday}>Yesterday</Button>
                  <div className="ml-auto flex gap-2">
                    <Button variant="secondary" size="icon-sm" aria-label="Previous day" onClick={() => shiftDate(-1)}>
                      <HugeiconsIcon icon={ArrowLeft01Icon} />
                    </Button>
                    <Button variant="secondary" size="icon-sm" aria-label="Next day" onClick={() => shiftDate(1)}>
                      <HugeiconsIcon icon={ArrowRight01Icon} />
                    </Button>
                  </div>
                </div>
              </Field>
            </FieldSet>
          </FieldGroup>

          <FieldGroup className="min-w-0 md:w-72 md:shrink-0">
            <Field>
              <FieldLabel htmlFor={`${uid}-note`}>Note</FieldLabel>
              <div className="relative">
                <Textarea
                  id={`${uid}-note`}
                  placeholder="Describe your record"
                  value={note}
                  maxLength={255}
                  onChange={(e) => { setNote(e.target.value); setShowSuggestions(true); }}
                  onFocus={() => note.trim() && setShowSuggestions(true)}
                  onBlur={handleNoteBlur}
                  aria-autocomplete="list"
                  aria-expanded={noteOpen}
                  aria-busy={noteSuggestionsLoading}
                  rows={3}
                />
                {noteOpen && (
                  <Suggestions loading={noteSuggestionsLoading} onMouseDown={handleSuggestionMouseDown}>
                    {suggestions.map((r) => {
                      const positive = r.amount.value > 0;
                      return (
                        <div key={r.id} className="flex items-center gap-1">
                          <button type="button" onClick={() => applySuggestion(r)} className={SUGGESTION_BUTTON}>
                            <span className="flex items-baseline justify-between gap-2">
                              <span className="truncate font-medium">{r.note || "—"}</span>
                              <span className={cn("shrink-0 text-xs tabular-nums", positive && "text-success")}>
                                {positive ? "+" : ""}{formatMoney(r.amount.value, r.amount.currencyCode)}
                              </span>
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {[r.counterParty, r.category?.name, r.accountName].filter(Boolean).join(" · ")}
                            </span>
                          </button>
                          <Button variant="ghost" size="icon-sm" aria-label="Go to this record" title="Go to this record" onClick={() => onOpenRecord(r)}>
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                          </Button>
                        </div>
                      );
                    })}
                  </Suggestions>
                )}
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor={`${uid}-payer`}>Payer</FieldLabel>
              <div className="relative">
                <Input
                  id={`${uid}-payer`}
                  value={payer}
                  maxLength={255}
                  autoComplete="off"
                  onChange={(e) => { setPayer(e.target.value); setShowPayerSuggestions(true); }}
                  onFocus={() => payer.trim() && setShowPayerSuggestions(true)}
                  onBlur={handlePayerBlur}
                  aria-autocomplete="list"
                  aria-expanded={payerOpen}
                  aria-busy={payerSuggestionsLoading}
                />
                {payerOpen && (
                  <Suggestions loading={payerSuggestionsLoading} onMouseDown={handlePayerSuggestionMouseDown}>
                    {apiPayerSuggestions.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => { setPayer(name); setShowPayerSuggestions(false); }}
                        className={cn(SUGGESTION_BUTTON, "flex-none truncate")}
                      >
                        {name}
                      </button>
                    ))}
                  </Suggestions>
                )}
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor={`${uid}-labels`}>Labels</FieldLabel>
              <LabelSelect id={`${uid}-labels`} labels={labels} value={labelIds} onChange={setLabelIds} onCreate={createLabel} />
            </Field>

            <FieldSet className="gap-2">
              <FieldLegend variant="label">Place</FieldLegend>
              <Input
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                maxLength={255}
                placeholder="Name"
                aria-label="Place name"
              />
              <Input
                value={placeAddress}
                onChange={(e) => setPlaceAddress(e.target.value)}
                maxLength={255}
                placeholder="Address"
                aria-label="Place address"
              />
            </FieldSet>

            <Field data-disabled={pairedTransfer}>
              <FieldLabel htmlFor={`${uid}-status`}>Payment status</FieldLabel>
              <Select value={recordState} onValueChange={(v) => setRecordState(v as EditableState)} disabled={pairedTransfer}>
                <SelectTrigger id={`${uid}-status`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {RECORD_STATES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
        </div>
      </div>

      {/* Outside the scrolling part, so a failed save is always in view. */}
      <div className="flex shrink-0 flex-col gap-2 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <ErrorBox error={submitError} />
        <div className="flex flex-col gap-2 sm:flex-row">
          {mode === "add" && (
            <div className="grid grid-cols-2 gap-2 sm:contents">
              <Button variant="secondary" className={cn("sm:flex-1", added === "another" && "disabled:opacity-100")} onClick={() => submit(true)} disabled={!canSubmit || submitting}>
                {added === "another" ? <AddedLabel /> : "Add another"}
              </Button>
              <Button variant="secondary" className={cn("sm:flex-1", added === "sameDate" && "disabled:opacity-100")} onClick={() => submit("sameDate")} disabled={!canSubmit || submitting}>
                {added === "sameDate" ? <AddedLabel /> : "Add, keep date"}
              </Button>
            </div>
          )}
          <span role="status" className="sr-only">{added ? "Record added" : ""}</span>
          <Button className="sm:flex-1" onClick={() => submit(false)} disabled={!canSubmit || submitting}>
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting ? "Saving…" : mode === "edit" ? "Save changes" : "Add record"}
          </Button>
        </div>
      </div>
    </div>
  );
}
