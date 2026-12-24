/**
 * US-2.1's project overview table (S8 plan §6.4). Props only — no signal
 * reads inside. Rendered in the order given: the model already decided the
 * sort (`compareByCostDescThenKeyAsc` in `src/model/report.ts`), and this
 * component never re-sorts or re-sums (plan §2 Q6).
 *
 * S16c §4.2 (D4): a project row OPENS the project page instead of
 * expanding. One real `<button class="c3p-btn--row">` in the first cell,
 * its hit area stretched over the whole row by CSS; the button is NOT
 * positioned, so `::after { inset: 0 }` resolves against the `<tr>`. The
 * accessible name comes from the button's CONTENT (the label text, joined
 * part titles stay hover-only `title=` attributes on a descendant `<span>`),
 * never an `aria-label` — see CLAUDE.md "Visual system" and the S16c plan
 * §4.2. Folder grouping, the scope button, expansion and the nested
 * `SessionTable` row are all gone: the page IS the scope now. The `<tfoot>`
 * total row stays (D7) — it and S16e's removal of it are a separate change.
 */
import { t, tCurrency, tDuration, tNumber } from "../i18n/index.js";
import { groupLabelText } from "./group-label.js";
import type { CostTotals, GroupRow } from "../model/report-types.js";
import type { Recomputation } from "../model/recompute.js";

export interface OverviewTableProps {
  /** Rendered in the order given. The component never sorts (plan §2 Q6). */
  readonly groups: readonly GroupRow[];
  /** report.totals. Never a re-sum of `groups` (plan §2 Q6). */
  readonly totals: CostTotals;
  /** Opens the project page. Required (LEARNINGS: optional props leave the test unwritten). */
  readonly onOpen: (projectKey: string) => void;
  /** S16 Q1: the dual column is on only once the user has entered an own price. */
  readonly ownPricesConfigured: boolean;
  /** Keyed by `GroupRow.key` (S16 §4.2 `ReportRecomputation.byGroupKey`). */
  readonly groupRecomputations: ReadonlyMap<string, Recomputation> | null;
  /** The report-wide recomputation, for the `<tfoot>` own-cost and exclusion rows. */
  readonly totalRecomputation: Recomputation | null;
  /**
   * `report.sessions.length` — the report-wide count, NEVER a re-sum of
   * `groups`' `sessionCount` fields (S16b plan §5.4).
   */
  readonly totalSessions: number;
}

export function OverviewTable(props: OverviewTableProps) {
  const {
    groups,
    totals,
    onOpen,
    ownPricesConfigured,
    groupRecomputations,
    totalRecomputation,
    totalSessions,
  } = props;

  return (
    <table class="overview-table" data-testid="overview-table">
      <thead>
        <tr>
          <th scope="col">{t("overview.columnProject")}</th>
          <th scope="col">{t("overview.columnSessions")}</th>
          <th scope="col">{t("overview.columnRequests")}</th>
          <th scope="col">
            {ownPricesConfigured ? t("overview.columnCostList") : t("overview.columnCost")}
          </th>
          {ownPricesConfigured && (
            <th scope="col" title={t("overview.columnCostOwnHint")} data-testid="col-cost-own">
              {t("overview.columnCostOwn")} <span aria-hidden="true">ⓘ</span>
              <span class="visually-hidden" data-testid="col-cost-own-hint">
                {t("overview.columnCostOwnHint")}
              </span>
            </th>
          )}
          <th scope="col">{t("overview.columnDuration")}</th>
        </tr>
      </thead>
      <tbody>
        {groups.map((group) => {
          const label = groupLabelText(group.label);
          return (
            <tr data-testid="group-row" data-group-key={group.key} key={group.key}>
              <th scope="row" data-testid="cell-project">
                <button
                  type="button"
                  class="c3p-btn c3p-btn--quiet c3p-btn--row"
                  data-testid="group-open"
                  onClick={() => onOpen(group.key)}
                >
                  {label.parts.map((part, index) => (
                    <span key={index}>
                      {index > 0 && ", "}
                      <span data-testid="folder-part" title={part.title}>
                        {part.text}
                      </span>
                      {part.isNetworkDrive && (
                        <span class="network-drive-badge" data-testid="network-drive-badge">
                          {t("overview.networkDrive")}
                        </span>
                      )}
                    </span>
                  ))}
                </button>
              </th>
              <td data-testid="cell-group-sessions">
                {group.partialSessions > 0
                  ? t("overview.sessionCountWithPartial", {
                      count: tNumber(group.sessionCount),
                      partial: tNumber(group.partialSessions),
                    })
                  : tNumber(group.sessionCount)}
              </td>
              <td data-testid="cell-requests">{tNumber(group.totals.requests)}</td>
              <td data-testid="cell-cost">{tCurrency(group.totals.costMicroUsd / 1e6)}</td>
              {ownPricesConfigured &&
                (() => {
                  const groupRecompute = groupRecomputations?.get(group.key) ?? null;
                  const fullyExcluded =
                    groupRecompute !== null &&
                    group.sessionCount > 0 &&
                    groupRecompute.excluded.sessions === group.sessionCount;
                  const partiallyExcluded =
                    groupRecompute !== null &&
                    !fullyExcluded &&
                    groupRecompute.excluded.sessions > 0;
                  return (
                    <td data-testid="cell-cost-own" data-computed="true">
                      {fullyExcluded || groupRecompute === null ? (
                        <span title={t("overview.costNotComputableTitle")}>
                          {t("overview.costNotComputable")}
                        </span>
                      ) : (
                        <>
                          <span class="visually-hidden">{t("headline.ownCostLabel")} </span>
                          {`≈ ${tCurrency(groupRecompute.costMicroUsd / 1e6)}`}
                        </>
                      )}
                      {partiallyExcluded && (
                        <span
                          data-testid="cell-cost-own-partial"
                          data-excluded-sessions={groupRecompute.excluded.sessions}
                          title={t(
                            groupRecompute.excluded.sessions === 1
                              ? "recompute.excluded.one"
                              : "recompute.excluded.other",
                            {
                              count: tNumber(groupRecompute.excluded.sessions),
                              total: tNumber(group.sessionCount),
                            },
                          )}
                        >
                          <span aria-hidden="true"> ⚠</span>
                          <span class="visually-hidden">
                            {t(
                              groupRecompute.excluded.sessions === 1
                                ? "recompute.excluded.one"
                                : "recompute.excluded.other",
                              {
                                count: tNumber(groupRecompute.excluded.sessions),
                                total: tNumber(group.sessionCount),
                              },
                            )}
                          </span>
                        </span>
                      )}
                    </td>
                  );
                })()}
              <td data-testid="cell-duration">{tDuration(group.totals.durationMs)}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr data-testid="total-row">
          <td data-testid="cell-project">{t("overview.totalRow")}</td>
          <td data-testid="cell-sessions">{tNumber(totalSessions)}</td>
          <td data-testid="cell-requests">{tNumber(totals.requests)}</td>
          <td data-testid="cell-cost">{tCurrency(totals.costMicroUsd / 1e6)}</td>
          {ownPricesConfigured && (
            <td data-testid="cell-cost-own" data-computed="true">
              {totalRecomputation === null ? (
                <span title={t("overview.costNotComputableTitle")}>
                  {t("overview.costNotComputable")}
                </span>
              ) : (
                <>
                  <span class="visually-hidden">{t("headline.ownCostLabel")} </span>
                  {`≈ ${tCurrency(totalRecomputation.costMicroUsd / 1e6)}`}
                </>
              )}
            </td>
          )}
          <td data-testid="cell-duration">{tDuration(totals.durationMs)}</td>
        </tr>
        {ownPricesConfigured &&
          totalRecomputation !== null &&
          totalRecomputation.excluded.sessions > 0 && (
            <tr data-testid="excluded-row" class="overview-table__excluded-row">
              <td data-testid="cell-project">
                <span aria-hidden="true">⚠</span> {t("overview.excludedRow")}
              </td>
              <td data-testid="cell-sessions">{tNumber(totalRecomputation.excluded.sessions)}</td>
              <td data-testid="cell-requests" />
              <td data-testid="cell-cost">
                {tCurrency(totalRecomputation.excluded.listCostMicroUsd / 1e6)}
              </td>
              <td data-testid="cell-cost-own">—</td>
              <td data-testid="cell-duration">—</td>
            </tr>
          )}
      </tfoot>
    </table>
  );
}
