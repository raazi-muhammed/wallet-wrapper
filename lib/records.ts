import type { Category, WalletRecord } from "@/lib/wallet-client";

export type EditableState = "cleared" | "uncleared" | "reconciled";

export const RECORD_STATES: { id: EditableState; label: string }[] = [
  { id: "cleared", label: "Cleared" },
  { id: "uncleared", label: "Uncleared" },
  { id: "reconciled", label: "Reconciled" },
];

/** The ids to delete for a record: a paired transfer goes together with its mirror. */
export function recordDeleteGroup(record: WalletRecord) {
  return record.transfer?.mirrorId ? [record.id, record.transfer.mirrorId] : [record.id];
}

/**
 * Both sides of a paired transfer, whichever leg `record` is: money leaves
 * `fromAccountId` (which `amount` is in the currency of) and arrives in
 * `toAccountId`. Parts the API didn't send are undefined. Null for anything
 * that isn't a paired transfer.
 */
export function transferLegs(record: WalletRecord) {
  if (!record.transfer?.paired) return null;
  const { mirrorAccountId, mirrorAmount } = record.transfer;
  const outgoing = record.amount.value < 0;
  const sent = outgoing ? record.amount.value : mirrorAmount?.value;
  return {
    fromAccountId: outgoing ? record.accountId : mirrorAccountId,
    toAccountId: outgoing ? mirrorAccountId : record.accountId,
    amount: sent === undefined ? undefined : Math.abs(sent),
  };
}

/** Whether a category is offered for a record type. Categories without a known type fit both. */
export function categoryFitsType(category: Category, type: "expense" | "income") {
  return !category.categoryType || category.categoryType.toLowerCase() === type;
}

/** The record's calendar day where the user is, as YYYY-MM-DD. Record dates arrive in UTC. */
export function localDay(isoDate: string) {
  const d = new Date(isoDate);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
