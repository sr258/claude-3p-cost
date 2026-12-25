/**
 * D13's headline total (S16b plan §0.1 Q1/Q2/Q3, §5.2; S16e plan §5.2
 * replaces the scope/period line with session count · comparison). The
 * banner band above every report page's chart: cost as a display-size
 * number, one secondary line reading session count · comparison, and —
 * only when own prices are configured and a recomputation exists — a
 * second smaller line carrying the own-price figure.
 *
 * Props only, no signal reads: the `ModelPanel` contract. `costMicroUsd`
 * and `sessionCount` are never re-aggregated here — they come from
 * `report.totals` / `report.sessions.length` or the selected group's own
 * fields (LEARNINGS: `CostTotals` carries no session count, so any total is
 * necessarily derived, and must never be a re-sum of visible rows).
 *
 * S16c (plan §5.2)/S16e: `scopeLabel` and `periodLabel` are gone — the page
 * itself is the scope, and the period is now named by the app bar's period
 * menu (D2) rather than repeated here. `sessionCount` is `number | null`:
 * `null` omits the session-count slot entirely, for the session page, where
 * a single session's own request count belongs to a different line, not
 * here.
 */
import { t, tCurrency, tDate, tNumber, tPercent, tPlural } from "../i18n/index.js";
import type { PeriodComparison } from "../model/period-comparison.js";

export interface HeadlineTotalProps {
  /** report.totals.costMicroUsd, or the selected group's. Never re-aggregated here. */
  readonly costMicroUsd: number;
  /** report.sessions.length, or the group's own sessionCount. null omits the slot. */
  readonly sessionCount: number | null;
  /** null unless own prices are configured AND a recomputation exists. */
  readonly ownCostMicroUsd: number | null;
  readonly ownExcludedSessions: number;
  /** null = no comparison line (not "thisMonth", no previous cost, no fullReport). */
  readonly comparison: PeriodComparison | null;
}

/**
 * The comparison sentence (S16e plan §5.2). The displayed magnitude and the
 * chosen translation key both come from the same rounded integer, so they
 * cannot disagree. `Math.abs` BEFORE rounding — never
 * `Math.abs(Math.round(ratio * 100))` — avoids the `Math.round(-0.5) === -0`
 * vs. `Intl` half-expand disagreement at exactly -0.005.
 */
function comparisonText(comparison: PeriodComparison): string {
  const points = Math.round(Math.abs(comparison.ratio) * 100);
  const key =
    points === 0
      ? "headline.comparisonSame"
      : comparison.ratio > 0
        ? "headline.comparisonMore"
        : "headline.comparisonLess";
  const percent = tPercent(points / 100, { maximumFractionDigits: 0 });
  const from = tNumber(Number(comparison.fromDay.slice(8, 10)));
  const toY = Number(comparison.toDay.slice(0, 4));
  const toM = Number(comparison.toDay.slice(5, 7));
  const toD = Number(comparison.toDay.slice(8, 10));
  const to = tDate(Date.UTC(toY, toM - 1, toD), { day: "numeric", month: "long", timeZone: "UTC" });
  const range = t("headline.comparisonRange", { from, to });
  return t(key, { percent, range });
}

export function HeadlineTotal(props: HeadlineTotalProps) {
  const { costMicroUsd, sessionCount, ownCostMicroUsd, ownExcludedSessions, comparison } = props;

  return (
    <div class="headline-total" data-testid="headline-total">
      <p class="headline-total__cost" data-testid="headline-cost">
        <span class="visually-hidden">{t("headline.costLabel")} </span>
        {tCurrency(costMicroUsd / 1e6)}
      </p>
      <p class="headline-total__meta" data-testid="headline-meta">
        {sessionCount !== null && (
          <span data-testid="headline-sessions">{tPlural("scan.sessionCount", sessionCount)}</span>
        )}
        {comparison !== null && (
          <span data-testid="headline-comparison">{comparisonText(comparison)}</span>
        )}
      </p>
      {ownCostMicroUsd !== null && (
        <p class="headline-total__own" data-testid="headline-own-cost">
          <span class="visually-hidden">{t("headline.ownCostLabel")} </span>
          {`≈ ${tCurrency(ownCostMicroUsd / 1e6)}`}
          {ownExcludedSessions > 0 && (
            <span class="headline-total__own-excluded" data-testid="headline-own-excluded">
              <span aria-hidden="true"> ⚠</span>
              <span class="visually-hidden">
                {t(
                  ownExcludedSessions === 1 ? "recompute.excluded.one" : "recompute.excluded.other",
                  { count: tNumber(ownExcludedSessions), total: tNumber(sessionCount ?? 0) },
                )}
              </span>
            </span>
          )}
        </p>
      )}
    </div>
  );
}
