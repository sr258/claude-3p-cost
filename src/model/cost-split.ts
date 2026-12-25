/**
 * US-3.1's cost split, at shipped LIST prices (S16f plan §4). Pure: no I/O,
 * no clock, no `src/i18n/` import, no `localeCompare`.
 *
 * Built on `recomputeBreakdown` (`recompute.ts`), which already knows how to
 * price a `ModelBreakdown`'s token counts and which category a null price
 * field excludes. This module adds nothing to that arithmetic — it only
 * aggregates the five categories across models, sorts them for display, and
 * classifies the result into the four cases US-3.1 needs a sentence for.
 *
 * `listPrices` is ALWAYS the shipped table (`DEFAULT_PRICES`), never the
 * user's resolved table (plan D8) — passed in as a parameter rather than
 * imported, so a test can supply a table no shipped constant could produce
 * (LEARNINGS: "an injectable dependency whose default agrees with the
 * injection on every fixture is untested by construction").
 */
import { recomputeBreakdown } from "./recompute.js";
import type { ModelBreakdown } from "./report-types.js";
import type { PriceTable } from "./prices.js";

/** Fixed order, used ONLY as the tie-break when two amounts are equal. */
export type SplitCategory = "cacheRead" | "cacheWrite" | "output" | "input" | "webSearch";

const CATEGORY_ORDER: readonly SplitCategory[] = [
  "cacheRead",
  "cacheWrite",
  "output",
  "input",
  "webSearch",
];

export interface SplitLine {
  readonly category: SplitCategory;
  /** Integer micro-USD, summed over every model. Never scaled to the measured total. */
  readonly amountMicroUsd: number;
  /** amountMicroUsd / estimatedTotalMicroUsd; 0 when that total is 0. */
  readonly share: number;
}

export type CostSplit =
  /** Every model has a complete shipped list price. */
  | {
      readonly kind: "ok";
      /** Amount descending, then SplitCategory order. `webSearch` omitted when its request count is 0. */
      readonly lines: readonly SplitLine[];
      /** Σ lines — the share denominator. NOT the measured cost. */
      readonly estimatedTotalMicroUsd: number;
      readonly webSearchRequests: number;
      /**
       * measured − Σ modelUsage, when positive: measured cost no model
       * accounts for. Its own line, never a bar, never a share, never folded
       * into a category. 0 throughout the reference tree.
       */
      readonly unattributedCostMicroUsd: number;
    }
  /** At least one model has no shipped list price (distinct names, code-unit order). */
  | { readonly kind: "unpriced"; readonly models: readonly string[] }
  /** Cost was measured but `modelUsage` is empty — there is nothing to split from. */
  | { readonly kind: "noModelData"; readonly unattributedCostMicroUsd: number }
  /** No models AND no measured cost. */
  | { readonly kind: "empty" };

function categoryOrderIndex(category: SplitCategory): number {
  return CATEGORY_ORDER.indexOf(category);
}

export function buildCostSplit(
  breakdown: ModelBreakdown,
  measuredCostMicroUsd: number,
  listPrices: PriceTable,
): CostSplit {
  const recomputation = recomputeBreakdown(breakdown, listPrices);

  if (recomputation.excluded.sessions > 0) {
    return Object.freeze({
      kind: "unpriced",
      models: recomputation.excluded.models,
    });
  }

  if (breakdown.models.length === 0) {
    if (measuredCostMicroUsd === 0) {
      return Object.freeze({ kind: "empty" });
    }
    return Object.freeze({ kind: "noModelData", unattributedCostMicroUsd: measuredCostMicroUsd });
  }

  const amounts = new Map<SplitCategory, number>();
  const units = new Map<SplitCategory, number>();
  for (const category of CATEGORY_ORDER) {
    amounts.set(category, 0);
    units.set(category, 0);
  }
  let webSearchRequests = 0;
  for (const model of recomputation.models) {
    for (const line of model.lines) {
      const category: SplitCategory = line.category;
      amounts.set(category, amounts.get(category)! + (line.amountMicroUsd ?? 0));
      units.set(category, units.get(category)! + line.units);
    }
    webSearchRequests += model.webSearchRequests;
  }

  const includedCategories = CATEGORY_ORDER.filter(
    (category) => category !== "webSearch" || units.get(category)! > 0,
  );

  const estimatedTotalMicroUsd = includedCategories.reduce(
    (sum, category) => sum + amounts.get(category)!,
    0,
  );

  const lines: SplitLine[] = includedCategories
    .map((category) =>
      Object.freeze({
        category,
        amountMicroUsd: amounts.get(category)!,
        share: estimatedTotalMicroUsd === 0 ? 0 : amounts.get(category)! / estimatedTotalMicroUsd,
      }),
    )
    .sort((a, b) => {
      if (a.amountMicroUsd !== b.amountMicroUsd) {
        return b.amountMicroUsd - a.amountMicroUsd;
      }
      return categoryOrderIndex(a.category) - categoryOrderIndex(b.category);
    });

  const unattributedCostMicroUsd = Math.max(0, measuredCostMicroUsd - breakdown.costMicroUsd);

  return Object.freeze({
    kind: "ok",
    lines: Object.freeze(lines),
    estimatedTotalMicroUsd,
    webSearchRequests,
    unattributedCostMicroUsd,
  });
}
