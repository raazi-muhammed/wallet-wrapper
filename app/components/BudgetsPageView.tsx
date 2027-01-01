"use client";

import { useQuery } from "@tanstack/react-query";
import { budgetsQuery } from "@/hooks/use-wallet-data";
import { BUDGET_TYPE_LABELS, budgetStatus, formatPeriod, type BudgetStatus } from "@/lib/budgets";
import { formatMoney } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import type { Budget } from "../actions";
import { BackButton } from "./BackButton";
import { SidebarToggle } from "./SidebarToggle";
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
  return <p className="text-xs text-muted">{text}{days}</p>;
}

function BudgetCard({ budget, status }: { budget: Budget; status: BudgetStatus | null }) {
  const currency = budget.currencyCode;
  const over = status?.remaining != null && status.remaining < 0;
  const period = status?.start && status.end ? formatPeriod(status.start, status.end) : null;

  return (
    <div className="rounded-xl p-4 space-y-3 bg-card">
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground truncate">{budget.name}</h3>
          <p className="text-xs text-muted">{[BUDGET_TYPE_LABELS[budget.type], period].filter(Boolean).join(" · ")}</p>
        </div>
        {status?.pct != null && (
          <span className={`text-sm font-semibold tabular-nums shrink-0 ${usageTextColor(status.pct)}`}>{Math.round(status.pct)}%</span>
        )}
      </div>

      {status ? (
        <>
          {status.pct !== null && <UsageBar pct={status.pct} label={`${budget.name}: share of budget spent`} />}
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="space-y-0.5 min-w-0">
              <p className="text-muted">Spent</p>
              <p className="font-semibold text-foreground tabular-nums truncate">{formatMoney(status.spent, currency)}</p>
            </div>
            <div className="space-y-0.5 min-w-0 text-center">
              <p className="text-muted">{over ? "Over by" : "Left"}</p>
              <p className={`font-semibold tabular-nums truncate ${over ? "text-danger" : "text-foreground"}`}>
                {formatMoney(status.remaining === null ? null : Math.abs(status.remaining), currency)}
              </p>
            </div>
            <div className="space-y-0.5 min-w-0 text-right">
              <p className="text-muted">Limit</p>
              <p className="font-semibold text-foreground tabular-nums truncate">{formatMoney(status.limit, currency)}</p>
            </div>
          </div>
          <RemainingLine status={status} currency={currency} />
        </>
      ) : (
        <p className="text-xs text-muted">
          {budget.spending?.error ? `Spending isn't available: ${budget.spending.error}` : "No spending data for this budget right now."}
        </p>
      )}
      {status && budget.spending?.incomplete && (
        <p className="text-xs text-warning">Wallet marked this total as incomplete, so the real figure may differ.</p>
      )}
    </div>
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
        <p className="text-sm text-muted">{closed > 0 ? "No open budgets." : "No budgets yet. Create one in the Wallet app to track it here."}</p>
      ) : (
        <>
          {over > 0 && <p className="text-sm text-danger">{over} budget{over === 1 ? " is" : "s are"} over the limit.</p>}
          <div className="grid gap-3 @3xl:grid-cols-2">
            {open.map(({ budget, status }) => <BudgetCard key={budget.id} budget={budget} status={status} />)}
          </div>
        </>
      )}
      {closed > 0 && (
        <p className="text-xs text-muted">{closed} closed budget{closed === 1 ? " is" : "s are"} hidden. See Manage data for all of them.</p>
      )}
    </>
  );
}

export function BudgetsPageView() {
  const { session, tokenReady, handleSave } = useDashboard();
  const { data: budgets, error, refetch } = useQuery(budgetsQuery(session));

  if (tokenReady && !session) return <TokenConnectForm onSave={handleSave} />;

  return (
    <div className="px-4 sm:px-6 py-6 space-y-4">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
        <BackButton />
        <SidebarToggle />
        Budgets
      </h2>
      {error && <ErrorBox error={error} onRetry={() => void refetch()} />}
      {budgets ? (
        <BudgetList budgets={budgets} />
      ) : !error && (
        <div className="grid gap-3 @3xl:grid-cols-2">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)}
        </div>
      )}
    </div>
  );
}
