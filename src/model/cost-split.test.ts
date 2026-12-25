import { describe, expect, it } from "vitest";
import { buildCostSplit, type SplitCategory } from "./cost-split.js";
import { recomputeBreakdown } from "./recompute.js";
import type { ModelPrice, PriceTable } from "./prices.js";
import type { ModelBreakdown, ModelTotal } from "./report-types.js";

function price(fields: Partial<ModelPrice> = {}): ModelPrice {
  return {
    input: 5_000_000,
    output: 25_000_000,
    cacheWrite1h: 10_000_000,
    cacheRead: 500_000,
    webSearch: 10_000,
    ...fields,
  };
}

function table(entries: Readonly<Record<string, ModelPrice>>): PriceTable {
  return new Map(Object.entries(entries));
}

function modelTotal(overrides: Partial<ModelTotal> = {}): ModelTotal {
  return {
    model: "claude-opus-5",
    costMicroUsd: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
    webSearchRequests: 0,
    requests: 1,
    ...overrides,
  };
}

function breakdown(models: readonly ModelTotal[], costMicroUsd?: number): ModelBreakdown {
  return {
    models,
    costMicroUsd: costMicroUsd ?? models.reduce((sum, m) => sum + m.costMicroUsd, 0),
  };
}

// §9.1's pinned fixture: one model, token counts chosen so every category's
// amount is a distinct round number against the shipped-shaped table above.
// cacheWrite: 1 200 000 units * 10_000_000/1e6 = 12_000_000
// cacheRead:  14 000 000 units * 500_000/1e6   =  7_000_000
// output:        200 000 units * 25_000_000/1e6 =  5_000_000
// input:         400 000 units * 5_000_000/1e6  =  2_000_000
// webSearch:          3 requests * 10_000        =     30_000
const PINNED_MODEL = modelTotal({
  model: "claude-opus-5",
  costMicroUsd: 25_000_000, // deliberately not equal to the estimated total
  inputTokens: 400_000,
  outputTokens: 200_000,
  cacheCreationInputTokens: 1_200_000,
  cacheReadInputTokens: 14_000_000,
  webSearchRequests: 3,
});
const PINNED_TABLE = table({ "claude-opus-5": price() });
const PINNED_MEASURED = 25_000_000; // differs from the estimated total (26 030 000)

function amountOf(split: ReturnType<typeof buildCostSplit>, category: SplitCategory): number {
  if (split.kind !== "ok") {
    throw new Error(`expected kind ok, got ${split.kind}`);
  }
  const line = split.lines.find((l) => l.category === category);
  return line?.amountMicroUsd ?? 0;
}

describe("buildCostSplit", () => {
  it("pins each category's amount and the estimated total for known token counts", () => {
    const split = buildCostSplit(breakdown([PINNED_MODEL]), PINNED_MEASURED, PINNED_TABLE);
    expect(split.kind).toBe("ok");
    expect(amountOf(split, "cacheWrite")).toBe(12_000_000);
    expect(amountOf(split, "cacheRead")).toBe(7_000_000);
    expect(amountOf(split, "output")).toBe(5_000_000);
    expect(amountOf(split, "input")).toBe(2_000_000);
    expect(amountOf(split, "webSearch")).toBe(30_000);
    if (split.kind !== "ok") throw new Error("unreachable");
    expect(split.estimatedTotalMicroUsd).toBe(26_030_000);
  });

  it("orders the lines by amount descending, tie-broken by category order", () => {
    const split = buildCostSplit(breakdown([PINNED_MODEL]), PINNED_MEASURED, PINNED_TABLE);
    if (split.kind !== "ok") throw new Error("unreachable");
    expect(split.lines.map((l) => l.category)).toEqual([
      "cacheWrite",
      "cacheRead",
      "output",
      "input",
      "webSearch",
    ]);
  });

  it("shares are computed against the estimated total, and the total is pinned", () => {
    const split = buildCostSplit(breakdown([PINNED_MODEL]), PINNED_MEASURED, PINNED_TABLE);
    if (split.kind !== "ok") throw new Error("unreachable");
    expect(split.estimatedTotalMicroUsd).toBe(26_030_000);
    for (const line of split.lines) {
      const expectedAmount = amountOf(split, line.category);
      expect(line.share).toBeCloseTo(expectedAmount / 26_030_000, 10);
    }
  });

  it("omits the web-search line when no request used web search, and includes it when one did", () => {
    const noSearch = modelTotal({ webSearchRequests: 0 });
    const withSearch = modelTotal({ webSearchRequests: 1 });
    const splitWithout = buildCostSplit(breakdown([noSearch]), 0, PINNED_TABLE);
    const splitWith = buildCostSplit(breakdown([withSearch]), 0, PINNED_TABLE);
    if (splitWithout.kind !== "ok" || splitWith.kind !== "ok") throw new Error("unreachable");
    expect(splitWithout.lines.some((l) => l.category === "webSearch")).toBe(false);
    expect(splitWith.lines.some((l) => l.category === "webSearch")).toBe(true);
  });

  it("keeps a token category whose amount is zero rather than dropping the row", () => {
    const model = modelTotal({ inputTokens: 0, outputTokens: 1_000_000 });
    const split = buildCostSplit(breakdown([model]), 0, PINNED_TABLE);
    if (split.kind !== "ok") throw new Error("unreachable");
    expect(split.lines.some((l) => l.category === "input" && l.amountMicroUsd === 0)).toBe(true);
  });

  it("prices cache write from the cacheWrite1h field", () => {
    const model = modelTotal({ cacheCreationInputTokens: 1_000_000 });
    const distinguishingTable = table({
      "claude-opus-5": price({
        input: 1_000_000,
        output: 2_000_000,
        cacheRead: 3_000_000,
        cacheWrite1h: 999_000_000, // the field that must be read
        webSearch: 4_000,
      }),
    });
    const split = buildCostSplit(breakdown([model]), 0, distinguishingTable);
    expect(amountOf(split, "cacheWrite")).toBe(999_000_000);
  });

  it("prices web search per request, never per million requests", () => {
    const model = modelTotal({ webSearchRequests: 3 });
    const split = buildCostSplit(breakdown([model]), 0, PINNED_TABLE);
    // 3 requests * 10_000 micro-USD/request = 30_000, NOT 3 * 10_000 / 1e6.
    expect(amountOf(split, "webSearch")).toBe(30_000);
  });

  it("never normalises a [1m] suffix", () => {
    const model = modelTotal({ model: "claude-opus-5[1m]", inputTokens: 1_000_000 });
    const suffixTable = table({
      "claude-opus-5": price({ input: 1_000_000 }),
      "claude-opus-5[1m]": price({ input: 9_000_000 }),
    });
    const split = buildCostSplit(breakdown([model]), 0, suffixTable);
    expect(amountOf(split, "input")).toBe(9_000_000);
  });

  it("never scales the lines to a measured total", () => {
    const split = buildCostSplit(breakdown([PINNED_MODEL]), PINNED_MEASURED, PINNED_TABLE);
    if (split.kind !== "ok") throw new Error("unreachable");
    const sumOfLines = split.lines.reduce((sum, l) => sum + l.amountMicroUsd, 0);
    expect(sumOfLines).toBe(split.estimatedTotalMicroUsd);
    expect(split.estimatedTotalMicroUsd).not.toBe(PINNED_MEASURED);
  });

  it("returns kind unpriced naming every model with no shipped list price", () => {
    const priced = modelTotal({ model: "claude-opus-5" });
    const unpriced = modelTotal({ model: "claude-unknown-model", inputTokens: 1_000_000 });
    const split = buildCostSplit(breakdown([priced, unpriced]), 0, PINNED_TABLE);
    expect(split).toEqual({ kind: "unpriced", models: ["claude-unknown-model"] });
  });

  it("returns kind unpriced when a price field is null and that category's token count is non-zero", () => {
    const model = modelTotal({ inputTokens: 1_000_000 });
    const nullInputTable = table({ "claude-opus-5": price({ input: null }) });
    const split = buildCostSplit(breakdown([model]), 0, nullInputTable);
    expect(split).toEqual({ kind: "unpriced", models: ["claude-opus-5"] });
  });

  it("returns kind ok when a null price field's category has zero usage", () => {
    const model = modelTotal({ inputTokens: 0, outputTokens: 1_000_000 });
    const nullInputTable = table({ "claude-opus-5": price({ input: null }) });
    const split = buildCostSplit(breakdown([model]), 0, nullInputTable);
    expect(split.kind).toBe("ok");
  });

  it("reports the unattributed remainder beside a complete split rather than folding it into a category", () => {
    const model = modelTotal({ inputTokens: 1_000_000, costMicroUsd: 5_000_000 });
    const split = buildCostSplit(breakdown([model], 5_000_000), 8_000_000, PINNED_TABLE);
    if (split.kind !== "ok") throw new Error("unreachable");
    expect(split.unattributedCostMicroUsd).toBe(3_000_000);
    expect(split.estimatedTotalMicroUsd).toBe(5_000_000); // input: 1_000_000 * 5_000_000/1e6
  });

  it("returns kind noModelData when cost was measured but no model usage was recorded", () => {
    const split = buildCostSplit(breakdown([]), 5_000_000, PINNED_TABLE);
    expect(split).toEqual({ kind: "noModelData", unattributedCostMicroUsd: 5_000_000 });
  });

  it("returns kind empty only when there is neither a model nor a measured cost", () => {
    const split = buildCostSplit(breakdown([]), 0, PINNED_TABLE);
    expect(split).toEqual({ kind: "empty" });
  });

  it("the sum of the lines equals recomputeBreakdown's own total", () => {
    const bd = breakdown([PINNED_MODEL]);
    const split = buildCostSplit(bd, PINNED_MEASURED, PINNED_TABLE);
    if (split.kind !== "ok") throw new Error("unreachable");
    const sumOfLines = split.lines.reduce((sum, l) => sum + l.amountMicroUsd, 0);
    // Ties the two code paths together so they cannot drift: the comparison
    // is against what `recomputeBreakdown` ACTUALLY returns, not against a
    // second copy of the literal the pin test already asserts — that would
    // make this a duplicate of that test rather than a cross-check.
    expect(sumOfLines).toBe(recomputeBreakdown(bd, PINNED_TABLE).costMicroUsd);
    expect(sumOfLines).toBe(26_030_000);
  });
});
