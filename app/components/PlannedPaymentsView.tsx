"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { addDays, differenceInCalendarDays, endOfDay, format, parseISO, startOfDay, subDays } from "date-fns";
import type { Account, Category, StandingOrder, StandingOrderItem } from "../actions";
import { ICON_BG_COLORS, cn, hashStr, getCategoryIcon } from "@/lib/utils";
import { accountsQuery, standingOrderItemsQuery, standingOrdersQuery, useCategories } from "@/hooks/use-wallet-data";
import { useLastPresent } from "@/hooks/use-last-present";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { IconTile } from "./IconTile";
import { Page, Section } from "./Page";
import { TokenConnectForm } from "./TokenConnectForm";
import { useDashboard } from "./DashboardProvider";
import { ErrorBox, LabelChip } from "./EditControls";
import { formatMoney, sumByCurrency } from "@/lib/format";
import { localDay } from "@/lib/records";
import { describeRule, occurrencesPerMonth, upcomingDates } from "@/lib/recurrence";
import type { RecordPrefill } from "./AddRecordModal";

// Only opened after a click, so the form code loads separately.
const AddRecordModal = dynamic(() => import("./AddRecordModal").then((m) => m.AddRecordModal));

// Unpaid occurrences older than this are treated as stale rather than overdue.
const OVERDUE_LOOKBACK_DAYS = 90;

function dueLabel(days: number) {
  if (days < -1) return `${-days} days overdue`;
  if (days === -1) return "Yesterday";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/** Sums amounts per currency and renders them joined, e.g. "₹1,200.00 · $40.00". */
function fmtTotals(entries: { amount: number; currencyCode: string }[]) {
  return sumByCurrency(entries).map((t) => formatMoney(t.amount, t.currencyCode)).join(" · ") || "—";
}

// ── Rows ──────────────────────────────────────────────────────────────────────

type Lookups = { accounts: Map<string, Account>; categories: Map<string, Category> };

function PaymentRow({ order, date, lookups, today, onSelect }: {
  order: StandingOrder;
  date?: string;
  lookups: Lookups;
  today: Date;
  onSelect: (order: StandingOrder, date?: string) => void;
}) {
  const category = order.categoryId ? lookups.categories.get(order.categoryId) : undefined;
  const account = order.accountId ? lookups.accounts.get(order.accountId) : undefined;
  const categoryIcon = getCategoryIcon(category?.name ?? order.name, category?.group?.name);
  const iconColor = ICON_BG_COLORS[hashStr(category?.name ?? order.name) % ICON_BG_COLORS.length];
  const income = order.type === "income";
  const days = date ? differenceInCalendarDays(parseISO(date), today) : null;
  const subtitle = [account?.name, describeRule(order.recurrenceRule), order.counterParty].filter(Boolean).join(" · ");

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(order, date)}
        title="Add a record for this payment"
        className="pressable-row flex w-full items-center gap-3 px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <IconTile icon={categoryIcon} className={iconColor} />

        <span className="flex min-w-0 flex-1 flex-col @3xl:w-48 @3xl:flex-none">
          <span className="truncate text-sm font-medium">{order.name || category?.name || "—"}</span>
          <span className="truncate text-xs text-muted-foreground @xl:hidden">{subtitle}</span>
          <span className="hidden truncate text-xs text-muted-foreground @xl:block">
            {category?.name ?? "Uncategorized"}
            {order.manualPayment ? " · Manual" : ""}
          </span>
        </span>

        <span className="hidden w-40 min-w-0 shrink-0 flex-col @xl:flex">
          <span className="truncate text-sm text-muted-foreground">{account?.name ?? "—"}</span>
          <span className="truncate text-xs text-muted-foreground">{describeRule(order.recurrenceRule)}</span>
        </span>

        <span className="hidden min-w-0 flex-1 items-center gap-2 @3xl:flex">
          <span className="truncate text-sm text-muted-foreground">{order.note ?? order.counterParty ?? ""}</span>
          {order.labels.slice(0, 2).map((l) => <LabelChip key={l.id} label={l} />)}
          {order.labels.length > 2 && <span className="shrink-0 text-xs text-muted-foreground">+{order.labels.length - 2}</span>}
        </span>

        <span className="flex shrink-0 flex-col text-right">
          <span className={cn("text-sm font-semibold tabular-nums", income && "text-success")}>
            {income ? "+" : "-"}{formatMoney(order.amount, order.currencyCode)}
          </span>
          <span className={cn("text-xs", days != null && days < 0 ? "text-destructive" : "text-muted-foreground")}>
            {date ? `${format(parseISO(date), "d MMM")} · ${dueLabel(days!)}` : "No upcoming date"}
          </span>
        </span>
      </button>
    </li>
  );
}

function PaymentSection({ title, total, rows, lookups, today, onSelect }: {
  title: string;
  total?: string;
  rows: { key: string; order: StandingOrder; date?: string }[];
  lookups: Lookups;
  today: Date;
  onSelect: (order: StandingOrder, date?: string) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <Section title={title} detail={total}>
      <ul className="flex flex-col divide-y overflow-hidden rounded-xl bg-card">
        {rows.map((r) => (
          <PaymentRow key={r.key} order={r.order} date={r.date} lookups={lookups} today={today} onSelect={onSelect} />
        ))}
      </ul>
    </Section>
  );
}

function SummaryCard({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-card px-4 py-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn("truncate text-lg font-semibold tabular-nums", className)} title={value}>{value}</span>
    </div>
  );
}

// ── View ──────────────────────────────────────────────────────────────────────

function PlannedPayments({
  orders,
  items,
  lookups,
  session,
  error,
  onRetry,
}: {
  orders: StandingOrder[];
  items: StandingOrderItem[];
  lookups: Lookups;
  session: string;
  /** Set when orders or their payment status failed to load, so what's shown may be incomplete. */
  error: unknown;
  onRetry: () => void;
}) {
  const router = useRouter();
  const { invalidateRecords } = useDashboard();
  const [prefill, setPrefill] = useState<RecordPrefill | null>(null);
  const shownPrefill = useLastPresent(prefill);
  const activeAccounts = [...lookups.accounts.values()].filter((a) => !a.archived);

  // The API can't link a record to a planned payment, so this only fills the
  // form in. A due date that has passed is kept; otherwise the record is
  // dated now, when it's actually being paid.
  function addRecordFor(order: StandingOrder, date?: string) {
    const now = new Date();
    let recordDate = now;
    if (date && differenceInCalendarDays(parseISO(date), now) < 0) {
      recordDate = parseISO(date);
      recordDate.setHours(now.getHours(), now.getMinutes());
    }
    setPrefill({
      recordType: order.type,
      amount: order.amount,
      accountId: order.accountId,
      categoryId: order.categoryId,
      note: order.note ?? order.name,
      counterParty: order.counterParty,
      labelIds: order.labels.map((l) => l.id),
      recordDate,
    });
  }
  const today = startOfDay(new Date());
  const ordersById = new Map(orders.map((o) => [o.id, o]));

  const overdue = items
    .filter((i) => !i.paidDate && differenceInCalendarDays(parseISO(i.originalDate), today) < 0)
    .filter((i) => ordersById.has(i.standingOrderId))
    .sort((a, b) => a.originalDate.localeCompare(b.originalDate))
    .map((i) => ({ key: i.id, order: ordersById.get(i.standingOrderId)!, date: i.originalDate }));

  // Every date a payment falls on in the next 30 days gets its own row, so a
  // weekly payment counts each week. Orders with nothing until later show once.
  const horizon = endOfDay(addDays(today, 30));
  const paid = new Set(items.filter((i) => i.paidDate).map((i) => `${i.standingOrderId}|${localDay(i.originalDate)}`));
  const upcoming = orders
    .flatMap((order) =>
      upcomingDates(order.dueDate, order.recurrenceRule, today, horizon).map((d) => {
        const date = d.toISOString();
        return { key: `${order.id}|${localDay(date)}`, order, date, days: differenceInCalendarDays(d, today) };
      })
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const unpaid = upcoming.filter((r) => !paid.has(r.key));
  const thisWeek = unpaid.filter((r) => r.days <= 7);
  const thisMonth = unpaid.filter((r) => r.days > 7 && r.days <= 30);
  const later = unpaid.filter((r) => r.days > 30);
  // Orders with no dates left have ended, so they don't count towards a month's total.
  const activeIds = new Set(upcoming.map((r) => r.order.id));
  const unscheduled = orders.filter((o) => !activeIds.has(o.id)).map((o) => ({ key: o.id, order: o, date: undefined }));

  const monthly = (type: StandingOrder["type"]) =>
    fmtTotals(
      orders
        .filter((o) => o.type === type && activeIds.has(o.id))
        .map((o) => ({ amount: o.amount * occurrencesPerMonth(o.recurrenceRule), currencyCode: o.currencyCode }))
        .filter((e) => e.amount > 0)
    );
  const signedTotal = (rows: { order: StandingOrder }[]) =>
    fmtTotals(rows.map(({ order: o }) => ({ amount: o.type === "income" ? o.amount : -o.amount, currencyCode: o.currencyCode })));
  const next30 = [...thisWeek, ...thisMonth];

  return (
    <Page title="Planned Payments">
      <ErrorBox error={error} onRetry={onRetry} />

      {orders.length === 0 ? !error && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><HugeiconsIcon icon={Calendar03Icon} /></EmptyMedia>
            <EmptyTitle>No planned payments yet</EmptyTitle>
            <EmptyDescription>Recurring payments you set up in the Wallet app show up here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-3">
            <SummaryCard label="Monthly expenses" value={monthly("expense")} />
            <SummaryCard label="Monthly income" value={monthly("income")} className="text-success" />
            <SummaryCard label="Next 30 days" value={signedTotal(next30)} />
            <SummaryCard label="Overdue" value={overdue.length ? signedTotal(overdue) : error ? "—" : "None"} className={overdue.length ? "text-destructive" : undefined} />
          </div>

          <PaymentSection title="Overdue" total={signedTotal(overdue)} rows={overdue} lookups={lookups} today={today} onSelect={addRecordFor} />
          <PaymentSection title="Next 7 days" total={signedTotal(thisWeek)} rows={thisWeek} lookups={lookups} today={today} onSelect={addRecordFor} />
          <PaymentSection title="In 8 to 30 days" total={signedTotal(thisMonth)} rows={thisMonth} lookups={lookups} today={today} onSelect={addRecordFor} />
          <PaymentSection title="Later" rows={later} lookups={lookups} today={today} onSelect={addRecordFor} />
          <PaymentSection title="No upcoming date" rows={unscheduled} lookups={lookups} today={today} onSelect={addRecordFor} />
        </>
      )}

      {shownPrefill && (
        <AddRecordModal
          // A new payment starts a new form, even while the last one is still closing.
          key={shownPrefill.recordDate?.getTime()}
          session={session}
          accounts={activeAccounts}
          prefill={shownPrefill}
          isOpen={!!prefill}
          onClose={() => setPrefill(null)}
          onSuccess={invalidateRecords}
          onOpenRecord={(rec) => { setPrefill(null); router.push(`/account/${rec.accountId}`); }}
        />
      )}
    </Page>
  );
}

export function PlannedPaymentsView() {
  const { session, tokenReady, handleSave } = useDashboard();
  const overdueFrom = format(subDays(new Date(), OVERDUE_LOOKBACK_DAYS), "yyyy-MM-dd");

  const { data: orders = [], isLoading: ordersLoading, error: ordersError, refetch: refetchOrders } = useQuery(standingOrdersQuery(session));
  const { data: items = [], isLoading: itemsLoading, error: itemsError, refetch: refetchItems } = useQuery(standingOrderItemsQuery(session, overdueFrom));
  const { data: accounts = [] } = useQuery(accountsQuery(session));
  const { data: categories = [] } = useCategories(session);

  if (tokenReady && !session) {
    return <TokenConnectForm onSave={handleSave} />;
  }

  if (!tokenReady || ordersLoading || itemsLoading) {
    return (
      <Page title="Planned Payments">
        <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-17 rounded-xl" />)}
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
      </Page>
    );
  }

  const lookups: Lookups = {
    accounts: new Map(accounts.map((a) => [a.id, a])),
    categories: new Map(categories.map((c) => [c.id, c])),
  };

  return (
    <PlannedPayments
      orders={orders}
      items={items}
      lookups={lookups}
      session={session}
      error={ordersError ?? itemsError}
      onRetry={() => {
        if (ordersError) void refetchOrders();
        if (itemsError) void refetchItems();
      }}
    />
  );
}
