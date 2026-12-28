import { addDays, addMonths, addWeeks, addYears, endOfDay, getDaysInMonth, parseISO, startOfWeek } from "date-fns";

// Planned payments repeat by an RRULE string, e.g. "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR".

export function parseRule(rule: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (rule ?? "").replace(/^RRULE:/i, "").split(";")) {
    const [k, v] = part.split("=");
    if (k && v) out[k.toUpperCase()] = v;
  }
  return out;
}

const FREQ_UNITS: Record<string, [string, string]> = {
  DAILY: ["Daily", "days"],
  WEEKLY: ["Weekly", "weeks"],
  MONTHLY: ["Monthly", "months"],
  YEARLY: ["Yearly", "years"],
};

/** Days counted from Monday, matching the `weekStartsOn` used below. */
const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

function parseInterval(value: string | undefined) {
  const n = Math.floor(Number(value));
  return n >= 1 ? n : 1;
}

function parseWeekdays(value: string | undefined) {
  return (value ?? "").split(",").map((d) => WEEKDAYS.indexOf(d.trim().toUpperCase())).filter((i) => i >= 0).sort((a, b) => a - b);
}

export function describeRule(rule: string | undefined) {
  const { FREQ, INTERVAL } = parseRule(rule);
  const unit = FREQ_UNITS[FREQ ?? ""];
  if (!unit) return "One-time";
  const interval = parseInterval(INTERVAL);
  return interval > 1 ? `Every ${interval} ${unit[1]}` : unit[0];
}

/** How many times the rule runs per month, on average. 0 for one-time or unknown rules. */
export function occurrencesPerMonth(rule: string | undefined) {
  const { FREQ, INTERVAL, BYDAY } = parseRule(rule);
  const perMonth: Record<string, number> = {
    DAILY: 30.44,
    WEEKLY: (30.44 / 7) * Math.max(1, parseWeekdays(BYDAY).length),
    MONTHLY: 1,
    YEARLY: 1 / 12,
  };
  return (perMonth[FREQ ?? ""] ?? 0) / parseInterval(INTERVAL);
}

/** UNTIL is a date, optionally with a time ("20261231" or "20261231T000000Z"); that whole day is included. */
function parseUntil(value: string | undefined) {
  const m = value?.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  return m ? endOfDay(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : undefined;
}

/** Every date the rule falls on from `start` on, in order. Endless rules never finish, so callers must stop. */
function* occurrences(start: Date, rule: string | undefined): Generator<Date> {
  const { FREQ, INTERVAL, BYDAY, BYMONTHDAY } = parseRule(rule);
  const interval = parseInterval(INTERVAL);
  if (!FREQ_UNITS[FREQ ?? ""]) {
    yield start;
    return;
  }
  const weekdays = parseWeekdays(BYDAY);
  const monthDay = Number(BYMONTHDAY);
  for (let i = 0; ; i++) {
    if (FREQ === "DAILY") yield addDays(start, i * interval);
    else if (FREQ === "YEARLY") yield addYears(start, i * interval);
    else if (FREQ === "MONTHLY") {
      // Always stepped from `start`, so a 31st shortened by February goes back to the 31st.
      const date = addMonths(start, i * interval);
      if (monthDay >= 1) date.setDate(Math.min(monthDay, getDaysInMonth(date)));
      else if (monthDay === -1) date.setDate(getDaysInMonth(date));
      if (date >= start) yield date;
    } else if (weekdays.length === 0) yield addWeeks(start, i * interval);
    else {
      const monday = startOfWeek(start, { weekStartsOn: 1 });
      for (const day of weekdays) {
        const date = addDays(monday, i * interval * 7 + day);
        date.setHours(start.getHours(), start.getMinutes(), start.getSeconds(), start.getMilliseconds());
        if (date >= start) yield date;
      }
    }
  }
}

/** Stops a malformed or ancient rule from looping for long; daily for over 50 years. */
const MAX_OCCURRENCES = 20_000;

/**
 * The payment's dates from `from` through `until`. When none fall in that
 * window, the first date after it is returned alone, so an empty list means
 * the payment has ended (or has no due date).
 */
export function upcomingDates(dueDate: string | undefined, rule: string | undefined, from: Date, until: Date): Date[] {
  if (!dueDate) return [];
  const { COUNT, UNTIL } = parseRule(rule);
  const last = parseUntil(UNTIL);
  const max = Number(COUNT) >= 1 ? Math.min(Number(COUNT), MAX_OCCURRENCES) : MAX_OCCURRENCES;
  const dates: Date[] = [];
  let seen = 0;
  for (const date of occurrences(parseISO(dueDate), rule)) {
    if (++seen > max || (last && date > last)) break;
    if (date < from) continue;
    if (date > until) {
      if (dates.length === 0) dates.push(date);
      break;
    }
    dates.push(date);
  }
  return dates;
}
