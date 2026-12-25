/**
 * US-5.2's start-page comparison: the active "this month" total against the
 * same days of the previous month (S16e plan §3.3). Pure, `src/model/`: no
 * clock, no DOM, no i18n import — `nowMs` is always a parameter.
 */
import { containsInstant, startOfLocalDay, type DateRange } from "./date-range.js";
import type { SessionRow } from "./report-types.js";
import { dayKey, monthKey, parseTimestamp, type ZoneOffsetResolver } from "./time-buckets.js";

export interface ComparisonWindow {
  /** Half-open, local days. */
  readonly range: DateRange;
  /** "YYYY-MM-DD", first included day (always day 1). */
  readonly fromDay: string;
  /** "YYYY-MM-DD", last included day, clamped to the month's length. */
  readonly toDay: string;
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

function dayKeyFromParts(y: number, m: number, d: number): string {
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`;
}

/** Number of days in month `m` (1-based) of year `y`, via Date.UTC's own normalisation. */
function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Day 1 through today's day of month, in the PREVIOUS calendar month
 * (S16e plan §3.3 implementation note 1). The clamp to the previous month's
 * length happens BEFORE building the exclusive end instant — doing it after
 * would leak the window into the current month.
 */
export function sameDaysOfPreviousMonth(nowMs: number, zone: ZoneOffsetResolver): ComparisonWindow {
  const key = monthKey(nowMs, zone);
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  const todayDay = Number(dayKey(nowMs, zone).slice(8, 10));

  // Previous month, normalised through the same y*12+(m-1) arithmetic used
  // elsewhere in src/model/ (no Date involved, so no month-length case).
  const totalPrev = y * 12 + (m - 1) - 1;
  const prevY = Math.floor(totalPrev / 12);
  const prevM = (totalPrev % 12) + 1;

  const clampedDay = Math.min(todayDay, daysInMonth(prevY, prevM));

  const fromMs = startOfLocalDay(prevY, prevM, 1, zone);
  // The clamp happens BEFORE this call: startOfLocalDay tolerates a day one
  // past the end of ITS OWN month via Date.UTC's normalisation, but that is
  // not the same thing as clamping the comparison window's length.
  const toMs = startOfLocalDay(prevY, prevM, clampedDay + 1, zone);

  return {
    range: { fromMs, toMs },
    fromDay: dayKeyFromParts(prevY, prevM, 1),
    toDay: dayKeyFromParts(prevY, prevM, clampedDay),
  };
}

/** Sum of request cost whose timestamp lies in `range`. Undated requests count for ALL_TIME only. */
export function sumCostInRange(sessions: readonly SessionRow[], range: DateRange): number {
  let sum = 0;
  for (const session of sessions) {
    for (const request of session.requests) {
      const epochMs = parseTimestamp(request.timestamp);
      if (containsInstant(epochMs, range)) {
        sum += request.costMicroUsd;
      }
    }
  }
  return sum;
}

export interface PeriodComparison extends ComparisonWindow {
  /** > 0 by construction — a zero previous window yields null below. */
  readonly previousCostMicroUsd: number;
  /** (current - previous) / previous. */
  readonly ratio: number;
}

/** null when the comparison window carries no cost at all (US-5.2). */
export function buildPeriodComparison(
  currentCostMicroUsd: number,
  allSessions: readonly SessionRow[],
  nowMs: number,
  zone: ZoneOffsetResolver,
): PeriodComparison | null {
  const window = sameDaysOfPreviousMonth(nowMs, zone);
  const previousCostMicroUsd = sumCostInRange(allSessions, window.range);
  if (previousCostMicroUsd === 0) {
    return null;
  }
  const ratio = (currentCostMicroUsd - previousCostMicroUsd) / previousCostMicroUsd;
  return { ...window, previousCostMicroUsd, ratio };
}
