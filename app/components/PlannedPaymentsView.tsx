"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { addDays, differenceInCalendarDays, endOfDay, format, parseISO, startOfDay, subDays } from "date-fns";
import type { Account, Category, StandingOrder, StandingOrderItem } from "../actions";
import { ICON_BG_COLORS, hashStr, getAccountIcon, getCategoryIcon } from "@/lib/utils";
import { accountsQuery, standingOrderItemsQuery, standingOrdersQuery, useCategories } from "@/hooks/use-wallet-data";
import { Skeleton } from "@/components/ui/skeleton";
import { BackButton } from "./BackButton";
import { SidebarToggle } from "./SidebarToggle";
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

function PaymentRow({
  order,
  date,
  index,
  isFirst,
  isLast,
  lookups,
  today,
  onSelect,
}: {
  order: StandingOrder;
  date?: string;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  lookups: Lookups;
  today: Date;
  onSelect: (order: StandingOrder, date?: string) => void;
}) {
  const category = order.categoryId ? lookups.categories.get(order.categoryId) : undefined;
  const account = order.accountId ? lookups.accounts.get(order.accountId) : undefined;
  const categoryIcon = getCategoryIcon(category?.name ?? order.name, category?.group?.name);
  const iconColor = ICON_BG_COLORS[hashStr(category?.name ?? order.name) % ICON_BG_COLORS.length];
  const accountIcon = getAccountIcon(account?.accountType ?? "", account?.name ?? "");
  const income = order.type === "income";
  const days = date ? differenceInCalendarDays(parseISO(date), today) : null;
  const subtitle = [account?.name, describeRule(order.recurrenceRule), order.counterParty].filter(Boolean).join(" · ");

  return (
    <div
      onClick={() => onSelect(order, date)}
      title="Add a record for this payment"
      className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-default transition-colors ${index % 2 === 1 ? "bg-card-2" : "bg-card"} ${isFirst ? "rounded-t-xl" : ""} ${isLast ? "rounded-b-xl" : ""}`}
    >
      <div className={`size-9 shrink-0 rounded-full flex items-center justify-center ${iconColor}`}>
        <HugeiconsIcon icon={categoryIcon} className="size-4" />
      </div>

      <div className="min-w-0 flex-1 @3xl:w-48 @3xl:flex-none">
        <p className="text-sm font-medium text-foreground truncate">{order.name || category?.name || "—"}</p>
        <p className="text-xs text-muted truncate @xl:hidden">{subtitle}</p>
        <p className="hidden @xl:block text-xs text-muted truncate">
          {category?.name ?? "Uncategorized"}
          {order.manualPayment ? " · Manual" : ""}
        </p>
      </div>

      <div className="hidden @xl:flex flex-col min-w-0 w-40 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <HugeiconsIcon icon={accountIcon} className="size-3.5 shrink-0" style={{ color: account?.color ?? "var(--muted-foreground)" }} />
          <span className="text-sm text-muted truncate">{account?.name ?? "—"}</span>
        </div>
        <span className="text-xs text-muted truncate">{describeRule(order.recurrenceRule)}</span>
      </div>

      <div className="hidden @3xl:flex flex-1 min-w-0 items-center gap-2">
        <span className="text-sm text-muted truncate">{order.note ?? order.counterParty ?? ""}</span>
        {order.labels.slice(0, 2).map((l) => <LabelChip key={l.id} label={l} />)}
        {order.labels.length > 2 && <span className="text-xs text-muted shrink-0">+{order.labels.length - 2}</span>}
      </div>

      <div className="shrink-0 text-right">
        <p className={`text-sm font-semibold tabular-nums ${income ? "text-success" : "text-danger"}`}>
          {income ? "+" : "-"}{formatMoney(order.amount, order.currencyCode)}
        </p>
        <p className={`text-xs ${days != null && days < 0 ? "text-danger" : "text-muted"}`}>
          {date ? `${format(parseISO(date), "d MMM")} · ${dueLabel(days!)}` : "No upcoming date"}
        </p>
      </div>
    </div>
  );
}

function Section({
  title,
  total,
  rows,
  lookups,
  today,
  onSelect,
}: {
  title: string;
  total?: string;
  rows: { key: string; order: StandingOrder; date?: string }[];
  lookups: Lookups;
  today: Date;
  onSelect: (order: StandingOrder, date?: string) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">{title}</p>
        {total && <span className="text-xs font-medium text-muted tabular-nums">{total}</span>}
      </div>
      <div>
        {rows.map((r, i) => (
          <PaymentRow
            key={r.key}
            order={r.order}
            date={r.date}
            index={i}
            isFirst={i === 0}
            isLast={i === rows.length - 1}
            lookups={lookups}
            today={today}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: string; tone?: "danger" | "success" }) {
  const color = tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-foreground";
  return (
    <div className="rounded-xl p-4 space-y-1 bg-card min-w-0">
      <p className="text-xs text-muted">{label}</p>
      <p className={`text-sm font-semibold tabular-nums truncate ${color}`}>{value}</p>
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
    <div className="px-4 sm:px-6 py-6 space-y-6">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
        <BackButton />
        <SidebarToggle />
        Planned Payments
      </h2>

      <ErrorBox error={error} onRetry={onRetry} />

      {orders.length === 0 ? !error && (
        <p className="text-sm text-muted">No planned payments yet.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-3">
            <SummaryCard label="Monthly expenses" value={monthly("expense")} tone="danger" />
            <SummaryCard label="Monthly income" value={monthly("income")} tone="success" />
            <SummaryCard label="Next 30 days" value={signedTotal(next30)} />
            <SummaryCard label="Overdue" value={overdue.length ? signedTotal(overdue) : error ? "—" : "None"} tone={overdue.length ? "danger" : undefined} />
          </div>

          <Section title="Overdue" total={signedTotal(overdue)} rows={overdue} lookups={lookups} today={today} onSelect={addRecordFor} />
          <Section title="Next 7 days" total={signedTotal(thisWeek)} rows={thisWeek} lookups={lookups} today={today} onSelect={addRecordFor} />
          <Section title="In 8 to 30 days" total={signedTotal(thisMonth)} rows={thisMonth} lookups={lookups} today={today} onSelect={addRecordFor} />
          <Section title="Later" rows={later} lookups={lookups} today={today} onSelect={addRecordFor} />
          <Section title="No upcoming date" rows={unscheduled} lookups={lookups} today={today} onSelect={addRecordFor} />
        </>
      )}

      {prefill && (
        <AddRecordModal
          session={session}
          accounts={activeAccounts}
          prefill={prefill}
          isOpen={!!prefill}
          onClose={() => setPrefill(null)}
          onSuccess={invalidateRecords}
          onOpenRecord={(rec) => { setPrefill(null); router.push(`/account/${rec.accountId}`); }}
        />
      )}
    </div>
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
      <div className="px-4 sm:px-6 py-6 space-y-4">
        <Skeleton className="h-5 w-40" />
        <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
        </div>
      </div>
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
