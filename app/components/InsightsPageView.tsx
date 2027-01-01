"use client";

import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { accountsQuery } from "@/hooks/use-wallet-data";
import type { Account } from "../actions";
import { getAccountIcon } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { BackButton } from "./BackButton";
import { SidebarToggle } from "./SidebarToggle";
import { TokenConnectForm } from "./TokenConnectForm";
import { useDashboard } from "./DashboardProvider";
import { ErrorBox, NoAccounts, UsageBar, usageTextColor } from "./EditControls";
import { formatMoney, sumByCurrency } from "@/lib/format";

function InsightsView({ accounts, allArchived }: { accounts: Account[]; allArchived: boolean }) {
  const creditCards = accounts.filter((a) => a.accountType === "CreditCard");
  const currentAccounts = accounts.filter((a) => a.accountType === "CurrentAccount");

  // Balances only add up within a currency, so each one gets its own total,
  // and only when it covers more than one account.
  const cardTotals = [...new Set(creditCards.map((a) => a.balance.currencyCode))]
    .map((currencyCode) => {
      const cards = creditCards.filter((a) => a.balance.currencyCode === currencyCode);
      const used = cards.reduce((s, a) => s + Math.abs(Math.min(a.balance.currentBalance, 0)), 0);
      const limit = cards.reduce((s, a) => s + (a.balance.creditLimit ?? 0), 0);
      return { currencyCode, count: cards.length, used, limit, pct: limit > 0 ? (used / limit) * 100 : 0 };
    })
    .filter((t) => t.count > 1);
  const currentAccountTotals = sumByCurrency(
    currentAccounts.map((a) => ({ amount: a.balance.currentBalance, currencyCode: a.balance.currencyCode }))
  ).filter((t) => currentAccounts.filter((a) => a.balance.currencyCode === t.currencyCode).length > 1);
  const totalLabel = (currencyCode: string, accounts: Account[]) =>
    accounts.some((a) => a.balance.currencyCode !== currencyCode) ? `Total ${currencyCode}` : "Total";

  return (
    <div className="px-4 sm:px-6 py-6 space-y-6">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
        <BackButton />
        <SidebarToggle />
        Insights
      </h2>

      {accounts.length === 0 ? (
        <NoAccounts allArchived={allArchived} />
      ) : creditCards.length === 0 && currentAccounts.length === 0 && (
        <p className="text-sm text-muted">Insights cover credit cards and current accounts. You don&apos;t have either yet.</p>
      )}

      {/* Credit Cards section */}
      {creditCards.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">Credit Cards</p>

          {creditCards.map((a) => {
            const used = Math.abs(Math.min(a.balance.currentBalance, 0));
            const limit = a.balance.creditLimit ?? 0;
            const pct = limit > 0 ? (used / limit) * 100 : 0;
            const icon = getAccountIcon(a.accountType, a.name);

            return (
              <div key={a.id} className="rounded-xl p-4 space-y-3 bg-card">
                <div className="flex items-center gap-2.5 min-w-0">
                  <HugeiconsIcon icon={icon} className="size-4 shrink-0" style={{ color: a.color ?? "var(--muted-foreground)" }} />
                  <span className="text-sm font-medium text-foreground truncate">{a.name}</span>
                </div>
                <UsageBar pct={pct} label={`${a.name}: credit used`} />
                <div className="flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <p className="text-muted">Used</p>
                    <p className="font-semibold text-foreground tabular-nums">{formatMoney(used, a.balance.currencyCode)}</p>
                  </div>
                  <div className="space-y-0.5 text-center">
                    <p className="text-muted">Usage</p>
                    <p className={`font-semibold tabular-nums ${usageTextColor(pct)}`}>{pct.toFixed(1)}%</p>
                  </div>
                  <div className="space-y-0.5 text-right">
                    <p className="text-muted">Limit</p>
                    <p className="font-semibold text-foreground tabular-nums">{limit > 0 ? formatMoney(limit, a.balance.currencyCode) : "—"}</p>
                  </div>
                </div>
              </div>
            );
          })}

          {cardTotals.map((t) => (
            <div key={t.currencyCode} className="rounded-xl p-4 space-y-3 border border-border bg-card-2">
              <p className="text-xs font-semibold text-muted uppercase tracking-widest">{totalLabel(t.currencyCode, creditCards)}</p>
              <UsageBar pct={t.pct} label="Total credit used" />
              <div className="flex items-center justify-between text-xs">
                <div className="space-y-0.5">
                  <p className="text-muted">Used</p>
                  <p className="font-semibold text-foreground tabular-nums">{formatMoney(t.used, t.currencyCode)}</p>
                </div>
                <div className="space-y-0.5 text-center">
                  <p className="text-muted">Usage</p>
                  <p className={`font-semibold tabular-nums ${usageTextColor(t.pct)}`}>
                    {t.pct.toFixed(1)}%
                  </p>
                </div>
                <div className="space-y-0.5 text-right">
                  <p className="text-muted">Limit</p>
                  <p className="font-semibold text-foreground tabular-nums">{t.limit > 0 ? formatMoney(t.limit, t.currencyCode) : "—"}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Current Accounts section */}
      {currentAccounts.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">Current Accounts</p>

          {currentAccounts.map((a) => {
            const icon = getAccountIcon(a.accountType, a.name);
            const bal = a.balance.currentBalance;
            return (
              <div key={a.id} className="rounded-xl p-4 flex items-center justify-between gap-3 bg-card">
                <div className="flex items-center gap-2.5 min-w-0">
                  <HugeiconsIcon icon={icon} className="size-4 shrink-0" style={{ color: a.color ?? "var(--muted-foreground)" }} />
                  <span className="text-sm font-medium text-foreground truncate">{a.name}</span>
                </div>
                <span className={`shrink-0 text-sm font-semibold tabular-nums ${bal < 0 ? "text-danger" : "text-foreground"}`}>
                  {formatMoney(bal, a.balance.currencyCode)}
                </span>
              </div>
            );
          })}

          {currentAccountTotals.map((t) => (
            <div key={t.currencyCode} className="rounded-xl p-4 flex items-center justify-between border border-border bg-card-2">
              <span className="text-xs font-semibold text-muted uppercase tracking-widest">{totalLabel(t.currencyCode, currentAccounts)}</span>
              <span className={`text-sm font-semibold tabular-nums ${t.amount < 0 ? "text-danger" : "text-foreground"}`}>
                {formatMoney(t.amount, t.currencyCode)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function InsightsPageView() {
  const { session, tokenReady, handleSave } = useDashboard();

  const { data: accounts = [], isLoading: accountsLoading, error: accountsError } = useQuery(accountsQuery(session));

  const activeAccounts = accounts.filter((a) => !a.archived);
  const initialLoading = !tokenReady || (!!session && accountsLoading && activeAccounts.length === 0);

  if (tokenReady && !session) {
    return <TokenConnectForm onSave={handleSave} />;
  }

  if (initialLoading) {
    return (
      <div className="px-4 sm:px-6 py-6 space-y-4">
        <Skeleton className="h-5 w-24" />
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (accountsError && activeAccounts.length === 0) {
    return (
      <div className="px-4 sm:px-6 py-6">
        <ErrorBox error={accountsError} />
      </div>
    );
  }

  return <InsightsView accounts={activeAccounts} allArchived={accounts.length > 0} />;
}
