import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, format, parseISO } from "date-fns";
import type { Budget } from "@/lib/wallet-client";

export const BUDGET_TYPE_LABELS: Record<Budget["type"], string> = {
  BUDGET_INTERVAL_WEEK: "Weekly",
  BUDGET_INTERVAL_MONTH: "Monthly",
  BUDGET_INTERVAL_YEAR: "Yearly",
  BUDGET_CUSTOM: "Custom period",
  BUDGET_ALL: "All time (legacy)",
};

export type BudgetStatus = {
  spent: number;
  /** Null when the budget has no limit to measure against. */
  limit: number | null;
  /** Negative when overspent. */
  remaining: number | null;
  /** Share of the limit used, 0 to 100 and beyond. */
  pct: number | null;
  /** First and last day of the period, both included. */
  start?: Date;
  end?: Date;
  /** Days left including today. Undefined when the period's dates aren't known or it isn't running today. */
  daysLeft?: number;
};

/** The calendar day of an API date, whether or not it carries a time. */
const day = (value: string | undefined) => (value ? parseISO(value.slice(0, 10)) : undefined);

/** Last day of the period. Repeating periods are measured from their start, since the API doesn't say whether its end date is included. */
function periodEnd(budget: Budget, start: Date | undefined) {
  if (start && budget.type === "BUDGET_INTERVAL_WEEK") return addDays(addWeeks(start, 1), -1);
  if (start && budget.type === "BUDGET_INTERVAL_MONTH") return addDays(addMonths(start, 1), -1);
  if (start && budget.type === "BUDGET_INTERVAL_YEAR") return addDays(addYears(start, 1), -1);
  return day(budget.endDate ?? budget.spending?.periodEnd);
}

/** Where a budget stands in its current period, or null when the API has no spending figure for it. */
export function budgetStatus(budget: Budget, today: Date): BudgetStatus | null {
  const spending = budget.spending;
  if (spending?.spent == null) return null;
  const spent = spending.spent;
  const limit = spending.effectiveLimit ?? budget.limit;
  const start = day(spending.periodStart ?? budget.startDate);
  const end = budget.type === "BUDGET_ALL" ? undefined : periodEnd(budget, start);
  const daysLeft = end ? differenceInCalendarDays(end, today) + 1 : undefined;
  const running = daysLeft !== undefined && daysLeft > 0 && !(start && differenceInCalendarDays(start, today) > 0);
  return {
    spent,
    limit,
    remaining: limit === null ? null : limit - spent,
    pct: limit ? (spent / limit) * 100 : null,
    start,
    end,
    daysLeft: running ? daysLeft : undefined,
  };
}

/** "1 – 31 Dec 2026", shortening whatever the two dates share. */
export function formatPeriod(start: Date, end: Date) {
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  return `${format(start, sameMonth ? "d" : sameYear ? "d MMM" : "d MMM yyyy")} – ${format(end, "d MMM yyyy")}`;
}
