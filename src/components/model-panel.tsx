/**
 * US-2.3's model breakdown (S10 plan §1, §2 Q1/Q2/Q5/Q11, §6.4). One
 * breakdown on screen at a time, following the caller's scope: global by
 * default, or one selected group. Session scope is deferred to S11 (plan §2
 * Q2) — this component only ever receives a global or group-level
 * `ModelBreakdown` / `CostTotals` pair.
 *
 * S16a §5.5 made it a `<section>`, not an `<aside>`, and dropped `onClose`
 * and `onResetScope`. S16c made it the "Models" TAB of the start and
 * project pages (`ReportTabs`, plan D5) rather than a page of its own:
 * there is no Models page and no scope control any more, because the open
 * page IS the scope — `app.tsx` passes the report's breakdown on the start
 * page and the group's on a project page. What stays is the scope *label*,
 * and `models.heading` as the section's `aria-label` (its only accessible
 * name, since the tab panel carries no visible heading of its own).
 *
 * Shares are computed against `ModelBreakdown.costMicroUsd` (the sum over
 * `modelUsage`), never against `totals.costMicroUsd` (the authoritative
 * total, from `total_cost_usd`) — that is what makes them sum to 100%. The
 * difference between the two, when positive, is the unattributed remainder
 * (plan §2 Q5): shown, never absorbed, and never given a share.
 *
 * The share bar is hand-rolled CSS, `aria-hidden` (plan §2 Q11): the same
 * number is already text in the row, so a screen reader would otherwise
 * announce it twice, and nothing here is conveyed by colour or bar length
 * alone (NFR-11).
 *
 * S16e plan §5.4 (D15): the `<tbody>` becomes one `CostBarRow` per model,
 * aligning with the project and session lists. The bar's WIDTH now scales
 * to the largest row (including the unattributed row in that maximum),
 * exactly like the other two lists, while `data-share` keeps the model's
 * TRUE share — the two deliberately differ and both are asserted. Figures
 * and shares themselves are unchanged.
 */
import { t, tPercent } from "../i18n/index.js";
import { CostBarRow } from "./cost-bar-row.js";
import { costShare, unattributedCostMicroUsd } from "../model/report.js";
import type { CostTotals, ModelBreakdown } from "../model/report-types.js";

export type ModelScope =
  | { readonly kind: "all" }
  | { readonly kind: "group"; readonly label: string }
  /** S16f: the session page's model list. Renders no `models.scopeLabel` line. */
  | { readonly kind: "session" };

export interface ModelPanelProps {
  /** Rendered in the order given; never re-sorted (cf. S8 plan §2 Q6). */
  readonly breakdown: ModelBreakdown;
  /** The authoritative totals for the SAME scope. Used only for the unattributed row. */
  readonly totals: CostTotals;
  readonly scope: ModelScope;
}

export function ModelPanel(props: ModelPanelProps) {
  const { breakdown, totals, scope } = props;
  const unattributed = unattributedCostMicroUsd(totals, breakdown);
  const scopeText =
    scope.kind === "all" ? t("models.scopeAll") : scope.kind === "group" ? scope.label : null;

  return (
    <section
      class="model-panel"
      data-testid="model-panel"
      data-scope={scope.kind}
      data-scope-key={scope.kind === "group" ? scope.label : undefined}
      aria-label={t("models.heading")}
    >
      {/* No heading of its own: on the Models page `app.tsx` renders
          `models.heading` as the page's <h1>, and a second rendering of the
          same string one line below it was the S16a review's finding. The
          section stays labelled for assistive technology through
          `aria-label` above — the parallel change on `TrendSection`
          (which lost its own heading with the disclosure) is what this
          matches. S16f: the session scope renders no scope line at all —
          "session" is not a label worth repeating on a page that already
          names the session. */}
      {scopeText !== null && (
        <div class="model-panel__scope">
          <span data-testid="model-scope-label">
            {t("models.scopeLabel", { scope: scopeText })}
          </span>
        </div>
      )}

      {breakdown.models.length === 0 && unattributed === 0 ? (
        <p data-testid="model-empty">{t("models.empty")}</p>
      ) : (
        (() => {
          // The bar maximum includes the unattributed row (LEARNINGS: the
          // bar maximum and the true share are two different numbers — a
          // fixture where they differ is what proves this isn't a share-
          // scaled bar in disguise).
          const maxCostMicroUsd = Math.max(
            ...breakdown.models.map((m) => m.costMicroUsd),
            unattributed,
            1,
          );
          return (
            <table class="model-panel__table">
              <thead class="visually-hidden">
                <tr>
                  <th scope="col">{t("models.columnModel")}</th>
                  <th scope="col" aria-hidden="true" />
                  <th scope="col">{t("models.columnCost")}</th>
                  <th scope="col" aria-hidden="true" />
                </tr>
              </thead>
              <tbody>
                {breakdown.models.map((model) => {
                  const share = costShare(model.costMicroUsd, breakdown.costMicroUsd);
                  return (
                    <CostBarRow
                      key={model.model}
                      rowTestId="model-row"
                      rowAttributes={{ "data-model": model.model }}
                      name={model.model}
                      nameTestId="cell-model"
                      secondary={tPercent(share)}
                      secondaryTestId="cell-model-share"
                      secondaryBlock={false}
                      costMicroUsd={model.costMicroUsd}
                      costTestId="cell-model-cost"
                      barShare={model.costMicroUsd / maxCostMicroUsd}
                      barTestId="model-share-bar"
                      barData={{ "data-share": share.toFixed(4) }}
                      approximate={false}
                      onOpen={null}
                      openTestId={null}
                    />
                  );
                })}
                {unattributed > 0 && (
                  <CostBarRow
                    rowTestId="model-unattributed-row"
                    rowAttributes={null}
                    name={t("models.unattributed")}
                    nameTestId="cell-model"
                    secondary={null}
                    secondaryTestId="cell-model-share"
                    secondaryBlock={false}
                    costMicroUsd={unattributed}
                    costTestId="cell-model-cost"
                    barShare={unattributed / maxCostMicroUsd}
                    barTestId="model-share-bar"
                    barData={null}
                    approximate={false}
                    onOpen={null}
                    openTestId={null}
                  />
                )}
              </tbody>
            </table>
          );
        })()
      )}
    </section>
  );
}
