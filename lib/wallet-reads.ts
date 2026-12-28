import { createWalletClient, type ApiStats } from "@/lib/wallet-client";

// Server-side read helpers, served to the client through app/api/wallet/[resource]/route.ts.
// Reads deliberately aren't Server Actions: Next dispatches those one at a time,
// which would serialize every query on a page.

/** Every account, plus the API stats read off the first page's headers (saves a separate stats request). */
export async function fetchAccounts(token: string) {
  const client = createWalletClient(token);
  const all: Awaited<ReturnType<typeof client.getAccounts>>["accounts"] = [];
  let stats: ApiStats | undefined;
  let offset = 0;
  while (true) {
    const page = await client.getAccounts({ limit: 200, offset });
    stats ??= page.stats;
    all.push(...page.accounts);
    if (!page.nextOffset || page.accounts.length === 0) break;
    offset = page.nextOffset;
  }
  return { accounts: all, stats: stats! };
}

export async function fetchRecords(
  token: string,
  opts: { accountId?: string; from?: string; offset?: number; limit?: number; note?: string; counterParty?: string } = {}
) {
  const { accountId, from, offset = 0, limit = 200, note, counterParty } = opts;
  const client = createWalletClient(token);
  const { records, nextOffset } = await client.getRecords({
    limit,
    offset,
    ...(accountId ? { accountId } : {}),
    ...(from ? { recordDate: `gte.${from}` } : {}),
    ...(note ? { note: `contains-i.${note}` } : {}),
    ...(counterParty ? { counterParty: `contains-i.${counterParty}` } : {}),
  });
  return { records, nextOffset: nextOffset ?? null };
}

export async function fetchApiStats(token: string) {
  return createWalletClient(token).getStats();
}

/** Follows `nextOffset` until every page is loaded. */
async function fetchAllPages<T>(fetchPage: (page: { limit: number; offset: number }) => Promise<{ items: T[]; nextOffset?: number }>) {
  const all: T[] = [];
  let offset = 0;
  while (true) {
    const { items, nextOffset } = await fetchPage({ limit: 200, offset });
    all.push(...items);
    if (!nextOffset || items.length === 0) return all;
    offset = nextOffset;
  }
}

export async function fetchCategories(token: string) {
  const client = createWalletClient(token);
  return fetchAllPages(async (page) => {
    const { categories, nextOffset } = await client.getCategories(page);
    return { items: categories, nextOffset };
  });
}

export async function fetchLabels(token: string) {
  const client = createWalletClient(token);
  return fetchAllPages(async (page) => {
    const { labels, nextOffset } = await client.getLabels(page);
    return { items: labels, nextOffset };
  });
}

/** Every budget, with what has been spent in its current period. */
export async function fetchBudgets(token: string) {
  const client = createWalletClient(token);
  return fetchAllPages(async (page) => {
    const { budgets, nextOffset } = await client.getBudgets({ ...page, spending: "current" });
    return { items: budgets, nextOffset };
  });
}

export async function fetchStandingOrders(token: string) {
  const client = createWalletClient(token);
  return fetchAllPages(async (page) => {
    const { standingOrders, nextOffset } = await client.getStandingOrders(page);
    return { items: standingOrders, nextOffset };
  });
}

/** Occurrences of every standing order whose original date is on or after `from` (ISO date), excluding dismissed ones. */
export async function fetchStandingOrderItems(token: string, from: string) {
  const client = createWalletClient(token);
  return fetchAllPages((page) => client.getStandingOrderItems({ ...page, dismissed: false, originalDate: `gte.${from}` }));
}
