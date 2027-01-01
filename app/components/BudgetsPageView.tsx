"use client";

import { useQuery } from "@tanstack/react-query";
import { budgetsQuery } from "@/hooks/use-wallet-data";
import { BUDGET_TYPE_LABELS, budgetStatus, formatPeriod, type BudgetStatus } from "@/lib/budgets";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HugeiconsIcon } from "@hugeicons/react";
import { PieChart01Icon } from "@hugeicons/core-free-icons";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { Budget } from "../actions";
import { Page, Stat } from "./Page";
import { TokenConnectForm } from "./TokenConnectForm";
import { useDashboard } from "./DashboardProvider";
import { ErrorBox, UsageBar, usageTextColor } from "./EditControls";

/** What's left, and what that allows per day while the period is still running. */
function RemainingLine({ status, currency }: { status: BudgetStatus; currency: string }) {
  const { remaining, daysLeft } = status;
  const days = daysLeft === undefined ? "" : daysLeft === 1 ? "last day" : `${daysLeft} days left`;
  let text = "";
  if (remaining !== null && remaining > 0 && daysLeft !== undefined && daysLeft > 1) {
    text = `About ${formatMoney(remaining / daysLeft, currency)} a day · `;
  }
  if (!text && !days) return null;
  return <p className="text-xs text-muted-foreground">{text}{days}</p>;
}

function BudgetCard({ budget, status }: { budget: Budget; status: BudgetStatus | null }) {
  const currency = budget.currencyCode;
  const over = status?.remaining != null && status.remaining < 0;
  const period = status?.start && status.end ? formatPeriod(status.start, status.end) : null;

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <CardTitle className="truncate">{budget.name}</CardTitle>
          <CardDescription>{[BUDGET_TYPE_LABELS[budget.type], period].filter(Boolean).join(" · ")}</CardDescription>
        </div>
        {status?.pct != null && (
          <span className={cn("shrink-0 text-xl font-semibold tabular-nums", usageTextColor(status.pct))}>{Math.round(status.pct)}%</span>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {status ? (
          <>
            {status.pct !== null && <UsageBar pct={status.pct} label={`${budget.name}: share of budget spent`} />}
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Spent" value={formatMoney(status.spent, currency)} />
              <Stat
                label={over ? "Over by" : "Left"}
                value={formatMoney(status.remaining === null ? null : Math.abs(status.remaining), currency)}
                className={cn("text-center", over && "text-destructive")}
              />
              <Stat label="Limit" value={formatMoney(status.limit, currency)} className="text-right" />
            </div>
            <RemainingLine status={status} currency={currency} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {budget.spending?.error ? `Spending isn't available: ${budget.spending.error}` : "No spending data for this budget right now."}
          </p>
        )}
        {status && budget.spending?.incomplete && (
          <p className="text-xs text-warning">Wallet marked this total as incomplete, so the real figure may differ.</p>
        )}
      </CardContent>
    </Card>
  );
}

function BudgetList({ budgets }: { budgets: Budget[] }) {
  const today = new Date();
  // Closest to (or furthest over) the limit first; budgets without a figure go last.
  const open = budgets
    .filter((b) => !b.closed)
    .map((budget) => ({ budget, status: budgetStatus(budget, today) }))
    .sort((a, b) => (b.status?.pct ?? -Infinity) - (a.status?.pct ?? -Infinity) || a.budget.name.localeCompare(b.budget.name));
  const closed = budgets.length - open.length;
  const over = open.filter(({ status }) => status?.remaining != null && status.remaining < 0).length;

  return (
    <>
      {open.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><HugeiconsIcon icon={PieChart01Icon} /></EmptyMedia>
            <EmptyTitle>{closed > 0 ? "No open budgets" : "No budgets yet"}</EmptyTitle>
            {closed === 0 && <EmptyDescription>Create one in the Wallet app to track it here.</EmptyDescription>}
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          {over > 0 && <p className="px-1 text-sm text-destructive">{over} budget{over === 1 ? " is" : "s are"} over the limit.</p>}
          <div className="grid gap-3 @3xl:grid-cols-2">
            {open.map(({ budget, status }) => <BudgetCard key={budget.id} budget={budget} status={status} />)}
          </div>
        </>
      )}
      {closed > 0 && (
        <p className="px-1 text-xs text-muted-foreground">{closed} closed budget{closed === 1 ? " is" : "s are"} hidden. See Manage data for all of them.</p>
      )}
    </>
  );
}

export function BudgetsPageView() {
  const { session, tokenReady, handleSave } = useDashboard();
  const { data: budgets, error, refetch } = useQuery(budgetsQuery(session));

  if (tokenReady && !session) return <TokenConnectForm onSave={handleSave} />;

  return (
    <Page title="Budgets">
      {error && <ErrorBox error={error} onRetry={() => void refetch()} />}
      {budgets ? (
        <BudgetList budgets={budgets} />
      ) : !error && (
        <div className="grid gap-3 @3xl:grid-cols-2">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-44 w-full rounded-xl" />)}
        </div>
      )}
    </Page>
  );
}
