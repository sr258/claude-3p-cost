/**
 * The active date range as display text (S16b plan §5.1). Extracted from
 * the private `rangePeriodText` of the since-deleted `status-bar.tsx`
 * (S16d), which the headline needs verbatim — the same pattern as
 * `group-label.ts`, a non-component `.ts` living in `components/` with its
 * own test file. The headline is now its only caller.
 */
import { t, tDate } from "../i18n/index.js";
import { isAllTime, type DateRange, type RangePresetId } from "../model/date-range.js";

/**
 * The active period, in the host zone (S13 plan §2 Q2, Q6). `fromMs`/`toMs`
 * are already correct instants regardless of zone, so `tDate` alone renders
 * them right — no need to round-trip through `dayStringsOf` here. `toMs` is
 * EXCLUSIVE (Q3), so the last included day is one ms earlier.
 */
export function rangePeriodText(fromMs: number | null, toMs: number | null): string {
  if (fromMs !== null && toMs !== null) {
    return t("range.span", { from: tDate(fromMs), to: tDate(toMs - 1) });
  }
  if (fromMs !== null) {
    return t("range.spanFrom", { from: tDate(fromMs) });
  }
  if (toMs !== null) {
    return t("range.spanTo", { to: tDate(toMs - 1) });
  }
  // Unreachable while isAllTime(range) is checked first, but total for NFR-3.
  return t("status.rangeAll");
}

/** `null` = all time — the caller omits the period slot entirely. */
export function rangeLabel(range: DateRange | null): string | null {
  if (range === null || isAllTime(range)) {
    return null;
  }
  return rangePeriodText(range.fromMs, range.toMs);
}

/**
 * The period-menu button's visible text (S16e plan §3.4, D12): US-5.1's "the
 * menu button names the active period". Unlike `rangePeriodText` above,
 * `thisMonth`/`lastMonth` format a REAL instant (`range.fromMs`, produced by
 * `startOfLocalDay`) through the host zone deliberately — `timeZone: "UTC"`
 * would be wrong here, the opposite of the rule for a bare day-key string.
 */
export function periodButtonLabel(preset: RangePresetId, range: DateRange): string {
  if (preset === "all") {
    return t("range.all");
  }
  if (preset === "thisMonth" || preset === "lastMonth") {
    // range.fromMs is always present for these two presets (resolvePreset
    // never leaves them unbounded).
    return tDate(range.fromMs!, { month: "long", year: "numeric" });
  }
  if (preset === "thisQuarter") {
    return t("range.thisQuarter");
  }
  return rangeLabel(range) ?? t("range.custom");
}
