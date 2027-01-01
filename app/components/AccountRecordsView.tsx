"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { keepPreviousData, useQuery, useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Search01Icon,
  CircleDashedIcon,
  Cancel01Icon,
  Tick02Icon,
  PencilEdit02Icon,
  CheckListIcon,
} from "@hugeicons/core-free-icons";
import { patchRecords } from "../actions";
import { fetchRecords } from "@/lib/wallet-fetch";
import { accountsQuery, recordsQuery, type Period } from "@/hooks/use-wallet-data";
import { useLastPresent } from "@/hooks/use-last-present";
import { useIdlePreload } from "@/hooks/use-idle-preload";
import type { Account, WalletRecord } from "../actions";
import { ICON_BG_COLORS, cn, getCategoryIcon, getAccountIcon, hashStr } from "@/lib/utils";
import { formatMoney, sumByCurrency } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { RECORD_STATES, localDay } from "@/lib/records";
import { ErrorBox, LabelChip, NoAccounts, unwrap } from "./EditControls";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { IconTile } from "./IconTile";
import { Page } from "./Page";
import { TokenConnectForm } from "./TokenConnectForm";
import { useDashboard, useDashboardSearch } from "./DashboardProvider";

// Modals and the bulk action bar only appear after a click, so their code
// (forms, date picker, calendar) loads separately; useIdlePreload below
// fetches it in the background once the page has settled.
const AddRecordModal = dynamic(() => import("./AddRecordModal").then((m) => m.AddRecordModal));
const RecordDetailModal = dynamic(() => import("./AddRecordModal").then((m) => m.RecordDetailModal));
const EditRecordModal = dynamic(() => import("./AddRecordModal").then((m) => m.EditRecordModal));
const DuplicateRecordModal = dynamic(() => import("./AddRecordModal").then((m) => m.DuplicateRecordModal));
const AccountEditModal = dynamic(() => import("./AccountEditModal").then((m) => m.AccountEditModal));
const BulkActionBar = dynamic(() => import("./RecordBulkActions").then((m) => m.BulkActionBar));

function preloadRecordModals() {
  void import("./AddRecordModal");
  void import("./AccountEditModal");
  void import("./RecordBulkActions");
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const longDateFormat = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" });

const PERIOD_LABELS: Record<Period, string> = {
  "3m": "3 months",
  "6m": "6 months",
  "1y": "1 year",
  all: "all time",
};

/** Shorter queries match too much to be useful and would cost a request per keystroke pause. */
const MIN_SEARCH_LENGTH = 2;

// ── Records Table ─────────────────────────────────────────────────────────────

type RecordsPage = { records: WalletRecord[]; nextOffset: number | null };
type SearchResult = { records: WalletRecord[]; truncated: boolean };

/** Applies `patch` to a record wherever it's cached: account lists and search results. */
function updateCachedRecord(queryClient: ReturnType<typeof useQueryClient>, session: string, id: string, patch: Partial<WalletRecord>) {
  const update = (r: WalletRecord) => (r.id === id ? { ...r, ...patch } : r);
  queryClient.setQueriesData<InfiniteData<RecordsPage>>({ queryKey: ["records", session] }, (data) =>
    data && { ...data, pages: data.pages.map((p) => ({ ...p, records: p.records.map(update) })) }
  );
  queryClient.setQueriesData<SearchResult>({ queryKey: ["search", session] }, (data) =>
    data && { ...data, records: data.records.map(update) }
  );
}

// The badge on a record's icon doubles as a quick status picker.
function StatusBadge({ record }: { record: WalletRecord }) {
  const { session, invalidateRecords } = useDashboard();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const { mutate: setState, isPending, error } = useMutation({
    mutationFn: async (state: (typeof RECORD_STATES)[number]["id"]) =>
      unwrap(await patchRecords([{ id: record.id, recordState: state }])),
    // Show the new status straight away; the refetch afterwards corrects it if the patch failed.
    onMutate: (state) => updateCachedRecord(queryClient, session, record.id, { recordState: state }),
    onSuccess: () => setOpen(false),
    onSettled: invalidateRecords,
  });

  const state = record.recordState;
  // Paired transfers share their status with the mirror record, so the API locks it.
  const locked = !!record.transfer?.paired;
  const done = state === "cleared" || state === "reconciled";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={locked}
          title={locked ? "Status of paired transfers can't be changed" : `Status: ${state ?? "unknown"}`}
          aria-label="Change status"
          className={cn(
            "touch-target absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full ring-2 ring-card outline-none transition-[scale] duration-200 focus-visible:ring-ring motion-safe:enabled:hover:scale-120 motion-safe:enabled:active:scale-95 motion-reduce:enabled:active:opacity-70 motion-reduce:transition-none",
            state === "reconciled" ? "bg-primary text-primary-foreground" :
            state === "cleared" ? "bg-success text-card" :
            "border-[1.5px] border-muted-foreground bg-card"
          )}
        >
          {done && <HugeiconsIcon icon={Tick02Icon} strokeWidth={3.5} className="size-2.5" />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-1.5" align="start">
        <div className="flex flex-col">
          {RECORD_STATES.map((s) => (
            <Button
              key={s.id}
              variant="ghost"
              size="sm"
              disabled={isPending}
              aria-pressed={s.id === state}
              onClick={() => { if (s.id !== state) setState(s.id); }}
              className="justify-between"
            >
              {s.label}
              {s.id === state && <HugeiconsIcon icon={Tick02Icon} data-icon="inline-end" className="text-tint" />}
            </Button>
          ))}
        </div>
        {error && <p className="px-3 py-1.5 text-xs text-destructive">{error.message}</p>}
      </PopoverContent>
    </Popover>
  );
}

// The table is one flat list of day headers and record rows, so it can be virtualized.
type ListItem =
  | { kind: "day"; date: string; totals: ReturnType<typeof sumByCurrency>; firstDay: boolean }
  | { kind: "record"; record: WalletRecord; isFirst: boolean; isLast: boolean };

function toListItems(records: WalletRecord[]): ListItem[] {
  const days = new Map<string, WalletRecord[]>();
  for (const r of records) {
    const key = localDay(r.recordDate);
    const day = days.get(key);
    if (day) day.push(r);
    else days.set(key, [r]);
  }
  const items: ListItem[] = [];
  for (const [date, dayRecords] of days) {
    items.push({
      kind: "day",
      date,
      totals: sumByCurrency(dayRecords.map((r) => ({ amount: r.amount.value, currencyCode: r.amount.currencyCode }))),
      firstDay: items.length === 0,
    });
    dayRecords.forEach((record, i) => {
      items.push({ kind: "record", record, isFirst: i === 0, isLast: i === dayRecords.length - 1 });
    });
  }
  return items;
}

/** The nearest ancestor that scrolls: the resizable panel the view sits in (see DashboardShell). */
function findScrollParent(el: HTMLElement | null) {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return null;
}

/** Where `list` starts inside `scrollEl`'s content, tracked as the content above it resizes. */
function useOffsetInScrollParent(list: HTMLElement | null, scrollEl: HTMLElement | null) {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (!list || !scrollEl) return;
    const measure = () =>
      setOffset(list.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top + scrollEl.scrollTop);
    // Fires once on observe, then whenever the content (search summary, header wrap) changes height.
    const observer = new ResizeObserver(measure);
    for (const child of scrollEl.children) observer.observe(child);
    return () => observer.disconnect();
  }, [list, scrollEl]);
  return offset;
}

const ROW_BUTTON = "absolute inset-0 cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset";

const RecordRow = memo(function RecordRow({ item, account, selecting, isSelected, onEdit, onToggleSelect }: {
  item: Extract<ListItem, { kind: "record" }>;
  account: Account | undefined;
  selecting: boolean;
  isSelected: boolean;
  onEdit?: (r: WalletRecord) => void;
  onToggleSelect?: (r: WalletRecord) => void;
}) {
  const { record: r, isFirst, isLast } = item;
  const { value, currencyCode } = r.amount;
  const positive = value > 0;
  const categoryIcon = getCategoryIcon(r.category?.name ?? "", r.category?.group?.name);
  const iconColor = ICON_BG_COLORS[hashStr(r.category?.name ?? r.accountName) % ICON_BG_COLORS.length];
  const accountIcon = getAccountIcon(account?.accountType ?? "", r.accountName);
  const name = `${r.category?.name ?? "Uncategorized"}, ${formatMoney(value, currencyCode)}`;

  return (
    <div
      data-record-id={r.id}
      className={cn(
        "relative overflow-hidden bg-card",
        isFirst && "rounded-t-xl",
        isLast && "rounded-b-xl",
        // The separator starts under the text, like a grouped list.
        !isFirst && "before:absolute before:top-0 before:right-0 before:left-16 before:h-px before:bg-border"
      )}
    >
      <div className={cn("pressable-row flex items-center gap-3 px-4 py-3", isSelected && "bg-primary/12")}>
        {/* Covers the row, so all of it is one real button. The status badge sits above it. */}
        {selecting ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            aria-label={`Select ${name}`}
            onClick={() => onToggleSelect?.(r)}
            className={ROW_BUTTON}
          />
        ) : (
          <button type="button" aria-label={name} onClick={() => onEdit?.(r)} className={ROW_BUTTON} />
        )}

        {selecting && <Checkbox checked={isSelected} tabIndex={-1} aria-hidden className="pointer-events-none" />}
        <div className="relative shrink-0">
          <IconTile icon={categoryIcon} className={iconColor} />
          {!selecting && <StatusBadge record={r} />}
        </div>

        <div className="pointer-events-none flex min-w-0 flex-1 flex-col @3xl:w-40 @3xl:flex-none">
          <span className="truncate text-sm font-medium">{r.category?.name ?? "—"}</span>
          <span className="truncate text-xs text-muted-foreground @xl:hidden">
            {r.accountName}{r.counterParty ? ` · ${r.counterParty}` : ""}
          </span>
          {r.counterParty && <span className="hidden truncate text-xs text-muted-foreground @xl:block">{r.counterParty}</span>}
        </div>

        <div className="pointer-events-none hidden w-36 min-w-0 shrink-0 items-center gap-1.5 text-muted-foreground @xl:flex">
          <HugeiconsIcon icon={accountIcon} className="size-4 shrink-0" />
          <span className="truncate text-sm">{r.accountName}</span>
        </div>

        <div className="pointer-events-none hidden min-w-0 flex-1 items-center gap-2 @3xl:flex">
          <span className="truncate text-sm text-muted-foreground">{r.note ?? ""}</span>
          {r.labels.slice(0, 2).map((l) => <LabelChip key={l.id} label={l} />)}
          {r.labels.length > 2 && <span className="shrink-0 text-xs text-muted-foreground">+{r.labels.length - 2}</span>}
        </div>

        <div className="pointer-events-none flex shrink-0 flex-col text-right">
          <span className={cn("text-sm font-semibold tabular-nums", positive && "text-success")}>
            {positive ? "+" : ""}{formatMoney(value, currencyCode)}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">{timeFormat.format(new Date(r.recordDate))}</span>
        </div>
      </div>
    </div>
  );
});

function DayHeader({ item }: { item: Extract<ListItem, { kind: "day" }> }) {
  return (
    // The top padding stands in for the gap between days.
    <div className={cn("flex items-baseline justify-between gap-3 px-1 pb-2", !item.firstDay && "pt-5")}>
      <span className="shrink-0 text-sm font-semibold">{longDateFormat.format(new Date(item.date + "T00:00:00"))}</span>
      <span className="min-w-0 text-right text-xs text-muted-foreground tabular-nums">
        {item.totals.map((t) => `${t.amount >= 0 ? "+" : ""}${formatMoney(t.amount, t.currencyCode)}`).join(" · ")}
      </span>
    </div>
  );
}

// Memoized: the records view re-renders on every search keystroke. Only the
// rows in (and just beyond) the viewport are rendered, so long periods and
// "Load more" don't grow the DOM without bound.
const RecordsTable = memo(function RecordsTable({ records, accounts, onEdit, selectedIds, onToggleSelect, searchTerm }: {
  records: WalletRecord[];
  accounts: Account[];
  onEdit?: (r: WalletRecord) => void;
  /** Set while selecting records for a bulk action; rows then toggle selection instead of opening. */
  selectedIds?: Set<string>;
  onToggleSelect?: (r: WalletRecord) => void;
  /** Set while showing search results, so the empty state can tell "no matches" from "no records". */
  searchTerm?: string;
}) {
  const [list, setList] = useState<HTMLDivElement | null>(null);
  const scrollEl = useMemo(() => findScrollParent(list), [list]);
  const scrollMargin = useOffsetInScrollParent(list, scrollEl);
  const items = useMemo(() => toListItems(records), [records]);
  const accountsById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollEl,
    estimateSize: (i) => (items[i].kind === "day" ? (i === 0 ? 29 : 49) : 62),
    getItemKey: (i) => {
      const item = items[i];
      return item.kind === "day" ? `day-${item.date}` : item.record.id;
    },
    overscan: 8,
    scrollMargin,
  });

  if (records.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><HugeiconsIcon icon={searchTerm ? Search01Icon : CircleDashedIcon} /></EmptyMedia>
          <EmptyTitle>{searchTerm ? "No matches found" : "No records yet"}</EmptyTitle>
          <EmptyDescription>
            {searchTerm ? `Nothing matches “${searchTerm}”. Try a different note or payee.` : "Records you add will show up here."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const selecting = !!selectedIds;
  return (
    <div ref={setList} className="relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((v) => {
        const item = items[v.index];
        return (
          <div
            key={v.key}
            data-index={v.index}
            ref={virtualizer.measureElement}
            className="absolute top-0 left-0 w-full"
            style={{ transform: `translateY(${v.start - scrollMargin}px)` }}
          >
            {item.kind === "day" ? (
              <DayHeader item={item} />
            ) : (
              <RecordRow
                item={item}
                account={accountsById.get(item.record.accountId)}
                selecting={selecting}
                isSelected={selectedIds?.has(item.record.id) ?? false}
                onEdit={onEdit}
                onToggleSelect={onToggleSelect}
              />
            )}
          </div>
        );
      })}
    </div>
  );
});

// ── Skeleton rows ─────────────────────────────────────────────────────────────

function RecordsSkeleton({ counts = [4, 3] }: { counts?: number[] }) {
  return (
    <div className="flex flex-col gap-5">
      {counts.map((count, gi) => (
        <div key={gi} className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-14" />
          </div>
          <div className="flex flex-col divide-y rounded-xl bg-card">
            {[...Array(count)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-2/5" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Skeleton className="h-3.5 w-16" />
                  <Skeleton className="h-3 w-10" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Main view ──────────────────────────────────────────────────────────────────

// Stable fallbacks, so memoized derivations don't recompute on every render while data loads.
const NO_ACCOUNTS: Account[] = [];
const NO_RECORDS: WalletRecord[] = [];

/** Newest first. Each date is parsed once rather than on every comparison. */
function sortByDateDesc(records: WalletRecord[]) {
  return records
    .map((r) => ({ r, t: Date.parse(r.recordDate) }))
    .sort((a, b) => b.t - a.t)
    .map(({ r }) => r);
}

export function AccountRecordsView({ accountId }: { accountId?: string }) {
  const { session, tokenReady, period, handleSave, invalidateRecords } = useDashboard();
  const { searchInput, setSearchInput, debouncedSearch } = useDashboardSearch();
  // `viewingRecord` drives the read-only detail modal; `editingRecord` the edit form opened from it.
  const [viewingRecord, setViewingRecord] = useState<WalletRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<WalletRecord | null>(null);
  const [duplicatingRecord, setDuplicatingRecord] = useState<WalletRecord | null>(null);
  // Counts up with each new form, so one opened while the last is still closing starts empty.
  const [adding, setAdding] = useState<number | null>(null);
  const [addCount, setAddCount] = useState(0);
  const [editingAccount, setEditingAccount] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string> | null>(null);

  // What the modals show while they animate out.
  const shownAdding = useLastPresent(adding);
  const shownViewing = useLastPresent(viewingRecord);
  const shownEditing = useLastPresent(editingRecord);
  const shownDuplicating = useLastPresent(duplicatingRecord);
  const shownEditingAccount = useLastPresent(editingAccount || null);
  const shownSelectedIds = useLastPresent(selectedIds);

  useIdlePreload(preloadRecordModals);

  const toggleSelected = useCallback((r: WalletRecord) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(r.id)) next.delete(r.id); else next.add(r.id);
      return next;
    });
  }, []);

  const { data: accounts = NO_ACCOUNTS, isLoading: accountsLoading, error: accountsError } = useQuery(accountsQuery(session));

  const {
    data: recordsData,
    isLoading: recordsInitialLoading,
    error: recordsError,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    hasNextPage,
    refetch: refetchRecords,
  } = useInfiniteQuery(recordsQuery(session, accountId, period));

  const searchQuery = debouncedSearch.trim();
  const isSearching = searchQuery.length >= MIN_SEARCH_LENGTH;

  const { data: searchData, isLoading: searchInitialLoading, isFetching: searchFetching, error: searchError, refetch: refetchSearch } = useQuery({
    queryKey: queryKeys.search(session, searchQuery, accountId),
    queryFn: async () => {
      // The API filters one field at a time, so notes and payees are searched separately and merged.
      const [noteRes, cpRes] = await Promise.all([
        fetchRecords({ from: "2000-01-01", limit: 200, accountId, note: searchQuery }),
        fetchRecords({ from: "2000-01-01", limit: 200, accountId, counterParty: searchQuery }),
      ]);
      const seen = new Set<string>();
      const merged: WalletRecord[] = [];
      for (const r of [...noteRes.records, ...cpRes.records]) {
        if (!seen.has(r.id)) { seen.add(r.id); merged.push(r); }
      }
      // Each field is capped at 200 matches; a next page on either means the count isn't exhaustive.
      const result: SearchResult = { records: merged, truncated: !!noteRes.nextOffset || !!cpRes.nextOffset };
      return result;
    },
    enabled: !!session && isSearching,
    staleTime: 30_000,
    // Keep the previous query's results on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
  const searchResults = searchData?.records ?? NO_RECORDS;
  const searchTruncated = searchData?.truncated ?? false;

  // ── Derived state ────────────────────────────────────────────────────────────

  const records = useMemo(() => recordsData?.pages.flatMap((p) => p.records) ?? NO_RECORDS, [recordsData]);
  const displayedRecords = useMemo(
    () => sortByDateDesc(isSearching ? searchResults : records),
    [isSearching, searchResults, records]
  );
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.archived), [accounts]);
  const currentAccount = accountId === undefined ? undefined : accounts.find((a) => a.id === accountId);
  const selectedAccountName =
    accountId === undefined
      ? "All Accounts"
      : currentAccount?.name ?? "Records";
  const selectedRecords = shownSelectedIds ? displayedRecords.filter((r) => shownSelectedIds.has(r.id)) : [];

  const initialLoading = !tokenReady || (!!session && (accountsLoading || recordsInitialLoading) && activeAccounts.length === 0);
  // Only while there's nothing to show for the current account or query —
  // background refetches (after an edit, on window focus) keep the list up.
  const showRecordsSkeleton = isSearching ? searchInitialLoading : recordsInitialLoading;

  const listError = isSearching ? searchError : recordsError;
  const retryList = () => {
    // A failed "Load more" keeps the pages already loaded, so only that page is retried.
    if (isSearching) void refetchSearch();
    else if (isFetchNextPageError) void fetchNextPage();
    else void refetchRecords();
  };

  function openAdd() {
    setAddCount(addCount + 1);
    setAdding(addCount + 1);
  }

  if (tokenReady && !session) {
    return <TokenConnectForm onSave={handleSave} />;
  }

  if (initialLoading) {
    return (
      <Page title={accountId === undefined ? "All Accounts" : currentAccount?.name ?? "Account"}>
        <div className="flex gap-2">
          <Skeleton className="h-10 flex-1 rounded-lg pointer-coarse:h-11" />
          <Skeleton className="h-10 w-10 rounded-lg @xl:w-26 pointer-coarse:h-11" />
        </div>
        <RecordsSkeleton counts={[3, 2, 4]} />
      </Page>
    );
  }

  if (!(activeAccounts.length > 0 || records.length > 0)) {
    // A failed load would otherwise leave the page blank.
    const error = accountsError ?? recordsError;
    return (
      <Page title="Records">
        {error ? <ErrorBox error={error} /> : <NoAccounts allArchived={accounts.length > 0} />}
      </Page>
    );
  }

  const searchSummary = searchFetching
    ? "Searching…"
    : searchError ? "Search failed" : `${displayedRecords.length}${searchTruncated ? "+" : ""} result${displayedRecords.length !== 1 ? "s" : ""} for “${searchQuery}”${searchTruncated ? ". Narrow your search to see more" : ""}`;

  return (
    <Page
      title={selectedAccountName}
      titleAction={currentAccount && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setEditingAccount(true)}
          aria-label="Edit account"
          title="Edit account"
          className="text-muted-foreground"
        >
          <HugeiconsIcon icon={PencilEdit02Icon} />
        </Button>
      )}
      subtitle={isSearching ? searchSummary : currentAccount && (
        <span className="tabular-nums">{formatMoney(currentAccount.balance.currentBalance, currentAccount.balance.currencyCode)} balance</span>
      )}
      actions={
        // Just the icon where the pane is narrow, so the title keeps its room.
        <Button onClick={openAdd} disabled={!session} aria-label="Add record" className="@max-xl:w-10 @max-xl:p-0!">
          <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
          <span className="hidden @xl:inline">Add record</span>
        </Button>
      }
    >
      <div className="flex items-center gap-2">
        <InputGroup>
          <InputGroupAddon>
            <HugeiconsIcon icon={Search01Icon} />
          </InputGroupAddon>
          <InputGroupInput
            type="text"
            aria-label="Search records"
            placeholder={currentAccount ? `Search ${currentAccount.name}` : "Search by note or payee"}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {searchInput && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => setSearchInput("")}>
                <HugeiconsIcon icon={Cancel01Icon} />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        {/* Beside the search, since both act on the list below. Just the icon where the pane is narrow. */}
        <Button
          variant="secondary"
          onClick={() => setSelectedIds(selectedIds ? null : new Set())}
          aria-label={selectedIds ? "Stop selecting" : "Select records"}
          className={cn("rounded-lg bg-input hover:bg-accent @max-xl:w-10 @max-xl:p-0! @xl:w-26", selectedIds && "text-tint")}
        >
          <HugeiconsIcon icon={CheckListIcon} data-icon="inline-start" />
          <span className="hidden @xl:inline">{selectedIds ? "Done" : "Select"}</span>
        </Button>
      </div>

      {showRecordsSkeleton ? (
        <RecordsSkeleton />
      ) : listError && displayedRecords.length === 0 ? (
        <ErrorBox error={listError} onRetry={retryList} />
      ) : (
        <RecordsTable
          records={displayedRecords}
          accounts={accounts}
          onEdit={setViewingRecord}
          selectedIds={selectedIds ?? undefined}
          onToggleSelect={toggleSelected}
          searchTerm={isSearching ? searchQuery : undefined}
        />
      )}

      {/* The list on screen is still useful, but it's incomplete or out of date. */}
      {!showRecordsSkeleton && listError && displayedRecords.length > 0 && <ErrorBox error={listError} onRetry={retryList} />}

      {shownSelectedIds && (
        <BulkActionBar
          open={!!selectedIds}
          session={session}
          selected={selectedRecords}
          accounts={accounts}
          onSelectAll={() => setSelectedIds(new Set(displayedRecords.map((r) => r.id)))}
          onClear={() => setSelectedIds(null)}
          onDone={() => { setSelectedIds(new Set()); invalidateRecords(); }}
        />
      )}

      {!showRecordsSkeleton && !isSearching && hasNextPage && (
        <Button variant="secondary" className="self-center" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
          {isFetchingNextPage && <Spinner data-icon="inline-start" />}
          {isFetchingNextPage ? "Loading…" : "Load more"}
        </Button>
      )}

      {!showRecordsSkeleton && !isSearching && period !== "all" && (
        <p className="text-center text-xs text-muted-foreground">
          Only showing data for the last {PERIOD_LABELS[period]}. Open Settings to change the range.
        </p>
      )}

      {shownAdding !== null && (
        <AddRecordModal
          key={shownAdding}
          session={session}
          accounts={activeAccounts}
          defaultAccountId={accountId}
          isOpen={adding !== null}
          onClose={() => setAdding(null)}
          onSuccess={invalidateRecords}
          onOpenRecord={(rec) => { setAdding(null); setViewingRecord(rec); }}
        />
      )}
      {shownViewing && (
        <RecordDetailModal
          key={shownViewing.id}
          record={shownViewing}
          accounts={activeAccounts}
          isOpen={!!viewingRecord}
          onClose={() => setViewingRecord(null)}
          onDuplicate={() => { setDuplicatingRecord(shownViewing); setViewingRecord(null); }}
          onEdit={() => { setEditingRecord(shownViewing); setViewingRecord(null); }}
          onDeleted={invalidateRecords}
        />
      )}
      {shownEditing && (
        <EditRecordModal
          key={shownEditing.id}
          record={shownEditing}
          session={session}
          accounts={accounts.filter((a) => !a.archived || a.id === shownEditing.accountId)}
          isOpen={!!editingRecord}
          onClose={() => setEditingRecord(null)}
          onSuccess={invalidateRecords}
          onOpenRecord={setViewingRecord}
        />
      )}
      {currentAccount && shownEditingAccount && (
        <AccountEditModal
          key={currentAccount.id}
          account={currentAccount}
          isOpen={editingAccount}
          onClose={() => setEditingAccount(false)}
        />
      )}
      {shownDuplicating && (
        <DuplicateRecordModal
          key={shownDuplicating.id}
          record={shownDuplicating}
          session={session}
          accounts={activeAccounts}
          isOpen={!!duplicatingRecord}
          onClose={() => setDuplicatingRecord(null)}
          onSuccess={invalidateRecords}
          onOpenRecord={(rec) => { setDuplicatingRecord(null); setViewingRecord(rec); }}
        />
      )}
    </Page>
  );
}
