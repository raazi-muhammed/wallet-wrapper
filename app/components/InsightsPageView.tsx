"use client";

import { useQuery } from "@tanstack/react-query";
import { accountsQuery } from "@/hooks/use-wallet-data";
import type { Account } from "../actions";
import { cn, getAccountIcon } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { IconTile } from "./IconTile";
import { EmptyNote, Page, Section, Stat } from "./Page";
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
      return { currencyCode, count: cards.length, used, limit };
    })
    .filter((t) => t.count > 1);
  const currentAccountTotals = sumByCurrency(
    currentAccounts.map((a) => ({ amount: a.balance.currentBalance, currencyCode: a.balance.currencyCode }))
  ).filter((t) => currentAccounts.filter((a) => a.balance.currencyCode === t.currencyCode).length > 1);
  const totalLabel = (currencyCode: string, accounts: Account[]) =>
    accounts.some((a) => a.balance.currencyCode !== currencyCode) ? `Total ${currencyCode}` : "Total";

  return (
    <Page title="Insights">
      {accounts.length === 0 ? (
        <NoAccounts allArchived={allArchived} />
      ) : creditCards.length === 0 && currentAccounts.length === 0 && (
        <EmptyNote>Insights cover credit cards and current accounts. You don&apos;t have either yet.</EmptyNote>
      )}

      {creditCards.length > 0 && (
        <Section title="Credit Cards">
          <div className="grid gap-3 @3xl:grid-cols-2">
            {cardTotals.map((t) => (
              <CreditCardUsage key={t.currencyCode} name={totalLabel(t.currencyCode, creditCards)} used={t.used} limit={t.limit} currencyCode={t.currencyCode} />
            ))}
            {creditCards.map((a) => (
              <CreditCardUsage
                key={a.id}
                name={a.name}
                account={a}
                used={Math.abs(Math.min(a.balance.currentBalance, 0))}
                limit={a.balance.creditLimit ?? 0}
                currencyCode={a.balance.currencyCode}
              />
            ))}
          </div>
        </Section>
      )}

      {currentAccounts.length > 0 && (
        <Section title="Current Accounts">
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl bg-card">
            {currentAccounts.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <IconTile icon={getAccountIcon(a.accountType, a.name)} color={a.color} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.name}</span>
                <Balance amount={a.balance.currentBalance} currencyCode={a.balance.currencyCode} />
              </li>
            ))}
            {currentAccountTotals.map((t) => (
              <li key={t.currencyCode} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm text-muted-foreground">{totalLabel(t.currencyCode, currentAccounts)}</span>
                <Balance amount={t.amount} currencyCode={t.currencyCode} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}

function Balance({ amount, currencyCode }: { amount: number; currencyCode: string }) {
  return (
    <span className={cn("shrink-0 text-sm font-semibold tabular-nums", amount < 0 && "text-destructive")}>
      {formatMoney(amount, currencyCode)}
    </span>
  );
}

function CreditCardUsage({ name, account, used, limit, currencyCode }: {
  name: string;
  /** Left out for a total across cards. */
  account?: Account;
  used: number;
  limit: number;
  currencyCode: string;
}) {
  const pct = limit > 0 ? (used / limit) * 100 : 0;
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-3">
        {account && <IconTile icon={getAccountIcon(account.accountType, account.name)} color={account.color} />}
        <CardTitle className="min-w-0 flex-1 truncate">{name}</CardTitle>
        <span className={cn("shrink-0 text-xl font-semibold tabular-nums", usageTextColor(pct))}>{limit > 0 ? `${pct.toFixed(1)}%` : "—"}</span>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <UsageBar pct={pct} label={`${name}: credit used`} />
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Used" value={formatMoney(used, currencyCode)} />
          <Stat label="Limit" value={limit > 0 ? formatMoney(limit, currencyCode) : "—"} className="text-right" />
        </div>
      </CardContent>
    </Card>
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
      <Page title="Insights">
        <div className="grid gap-3 @3xl:grid-cols-2">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-34 w-full rounded-xl" />)}
        </div>
      </Page>
    );
  }

  if (accountsError && activeAccounts.length === 0) {
    return (
      <Page title="Insights">
        <ErrorBox error={accountsError} />
      </Page>
    );
  }

  return <InsightsView accounts={activeAccounts} allArchived={accounts.length > 0} />;
}
