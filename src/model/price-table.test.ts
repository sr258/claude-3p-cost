import { describe, expect, it } from "vitest";
import type { ModelTotal } from "./report-types.js";
import type { ModelPrice, PriceField, PriceOverrides, PriceTable } from "./prices.js";
import {
  buildPriceRows,
  decodePriceJson,
  encodePriceJson,
  resetAll,
  resetRow,
  resolvePriceTable,
  setOverride,
} from "./price-table.js";

function price(input: number): ModelPrice {
  return {
    input,
    output: input * 5,
    cacheWrite5m: (input * 5) / 4,
    cacheWrite1h: input * 2,
    cacheRead: input / 10,
    webSearch: 10_000,
  };
}

/**
 * The fallback this file's tests inject is deliberately NOT a value a
 * shipped constant could produce (LEARNINGS: "an injectable dependency
 * whose default agrees with the injection on every fixture is untested by
 * construction") — every editable field is a distinctive sentinel, and
 * webSearch is a value DEFAULT_PRICE_FALLBACK's real 10_000 is not.
 */
const SYNTHETIC_FALLBACK: ModelPrice = {
  input: null,
  output: null,
  cacheWrite5m: null,
  cacheWrite1h: null,
  cacheRead: null,
  webSearch: 777_777,
};

function modelTotal(model: string, costMicroUsd: number): ModelTotal {
  return {
    model,
    costMicroUsd,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
    webSearchRequests: 0,
    requests: 1,
  };
}

function overridesOf(
  entries: readonly [string, readonly [PriceField, number | null][]][],
): PriceOverrides {
  return new Map(entries.map(([model, fields]) => [model, new Map(fields)]));
}

const DEFAULTS: PriceTable = new Map([
  ["model-a", price(5_000_000)],
  ["model-b", price(3_000_000)],
]);

describe("resolvePriceTable", () => {
  it("leaves an unedited model at its default", () => {
    const resolved = resolvePriceTable(DEFAULTS, SYNTHETIC_FALLBACK, new Map());
    expect(resolved.get("model-a")).toEqual(price(5_000_000));
  });

  it("applies a single-field override and leaves the other four at default", () => {
    const overrides = overridesOf([["model-a", [["input", 9_000_000]]]]);
    const resolved = resolvePriceTable(DEFAULTS, SYNTHETIC_FALLBACK, overrides);
    const row = resolved.get("model-a")!;
    expect(row.input).toBe(9_000_000);
    expect(row.output).toBe(price(5_000_000).output);
    expect(row.cacheWrite5m).toBe(price(5_000_000).cacheWrite5m);
    expect(row.cacheWrite1h).toBe(price(5_000_000).cacheWrite1h);
    expect(row.cacheRead).toBe(price(5_000_000).cacheRead);
  });

  it("applies a null override as unknown, not as the default", () => {
    const overrides = overridesOf([["model-a", [["input", null]]]]);
    const resolved = resolvePriceTable(DEFAULTS, SYNTHETIC_FALLBACK, overrides);
    expect(resolved.get("model-a")!.input).toBeNull();
  });

  it("keeps a model with no default and no override entirely unknown except the fallback's webSearch", () => {
    // An override ENTRY exists for the model (an empty per-field map), but no
    // field is actually overridden, and no default exists either — every
    // editable field must resolve to null; webSearch resolves from the
    // fallback (S16d §3.5), never from some accidental default.
    const overrides = overridesOf([["hausmodell-x", []]]);
    const resolved = resolvePriceTable(DEFAULTS, SYNTHETIC_FALLBACK, overrides);
    const row = resolved.get("hausmodell-x")!;
    expect(row).toEqual({
      input: null,
      output: null,
      cacheWrite5m: null,
      cacheWrite1h: null,
      cacheRead: null,
      webSearch: 777_777,
    });
  });

  it("a model with no shipped default resolves web search from the fallback", () => {
    const overrides = overridesOf([
      [
        "hausmodell-x",
        [
          ["input", 1_000_000],
          ["output", 2_000_000],
          ["cacheWrite1h", 3_000_000],
          ["cacheRead", 4_000_000],
        ],
      ],
    ]);
    const resolved = resolvePriceTable(DEFAULTS, SYNTHETIC_FALLBACK, overrides);
    const row = resolved.get("hausmodell-x")!;
    expect(row.webSearch).toBe(777_777);
    expect(row.input).toBe(1_000_000);
  });

  it("a model with a shipped default never consults the fallback", () => {
    // SYNTHETIC_FALLBACK's webSearch (777_777) must never leak into a model
    // that HAS a shipped row, even though that row's own webSearch (10_000,
    // via `price()`) differs from the fallback.
    const resolved = resolvePriceTable(DEFAULTS, SYNTHETIC_FALLBACK, new Map());
    expect(resolved.get("model-a")!.webSearch).toBe(10_000);
  });
});

describe("buildPriceRows", () => {
  it("marks only the overridden field as edited", () => {
    const overrides = overridesOf([["model-a", [["output", 30_000_000]]]]);
    const rows = buildPriceRows([modelTotal("model-a", 100)], DEFAULTS, overrides);
    const row = rows[0]!;
    expect(row.cells.output.isEdited).toBe(true);
    expect(row.cells.input.isEdited).toBe(false);
    expect(row.cells.cacheWrite5m.isEdited).toBe(false);
    expect(row.isEdited).toBe(true);
  });

  it("orders in-data rows by cost descending and override-only rows by code unit", () => {
    const models = [modelTotal("low-cost", 10), modelTotal("high-cost", 1000)];
    // NOTE: buildPriceRows keeps the IN-DATA order given, cost-descending is
    // the caller's responsibility (Report.models.models already provides
    // it) — passed here already in that order.
    const inDataInCostOrder = [modelTotal("high-cost", 1000), modelTotal("low-cost", 10)];
    void models;

    // S16d D5: the tail now comes from OVERRIDES, not from the default
    // table's remaining keys — a model with a shipped default the user
    // never touched is no longer listed at all.
    const overrides = overridesOf([
      ["zzz-model", [["input", 1]]],
      ["aaa-model", [["input", 2]]],
      ["mmm-model", [["input", 3]]],
    ]);

    const rows = buildPriceRows(inDataInCostOrder, DEFAULTS, overrides);

    const inData = rows.filter((r) => r.inData);
    const otherModels = rows.filter((r) => !r.inData).map((r) => r.model);

    expect(inData.map((r) => r.model)).toEqual(["high-cost", "low-cost"]);
    // Code-unit order, never `localeCompare`/`Intl.Collator`.
    expect(otherModels).toEqual(["aaa-model", "mmm-model", "zzz-model"]);
  });

  it("buildPriceRows no longer lists shipped-default-only models", () => {
    // DEFAULTS has model-a and model-b; neither is in the data and neither
    // carries an override — the roadmap's removal.
    const rows = buildPriceRows([], DEFAULTS, new Map());
    expect(rows).toEqual([]);
  });

  it("buildPriceRows lists an override-only model, marked not-in-data", () => {
    const overrides = overridesOf([["ghost-model", [["input", 1_000_000]]]]);
    const rows = buildPriceRows([], DEFAULTS, overrides);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.model).toBe("ghost-model");
    expect(rows[0]!.inData).toBe(false);
  });

  it("emits an empty row for a model in the data with no shipped default", () => {
    const rows = buildPriceRows([modelTotal("hausmodell-x", 42)], DEFAULTS, new Map());
    const row = rows[0]!;
    expect(row.hasDefault).toBe(false);
    for (const field of [
      "input",
      "output",
      "cacheWrite5m",
      "cacheWrite1h",
      "cacheRead",
      "webSearch",
    ] as const) {
      expect(row.cells[field].value).toBeNull();
    }
  });

  it("never normalises the [1m] suffix", () => {
    const overrides = overridesOf([
      ["model-a", [["input", 1_000_000]]],
      ["model-a[1m]", [["input", 2_000_000]]],
    ]);
    const defaultsWithVariant: PriceTable = new Map([
      ...DEFAULTS,
      ["model-a[1m]", price(5_000_000)],
    ]);
    const rows = buildPriceRows(
      [modelTotal("model-a", 10), modelTotal("model-a[1m]", 20)],
      defaultsWithVariant,
      overrides,
    );
    const base = rows.find((r) => r.model === "model-a")!;
    const longContext = rows.find((r) => r.model === "model-a[1m]")!;
    expect(base.cells.input.value).toBe(1_000_000);
    expect(longContext.cells.input.value).toBe(2_000_000);
  });

  it("isComplete is false when any one editable field is null", () => {
    const overrides = overridesOf([["model-a", [["input", null]]]]);
    const rows = buildPriceRows([modelTotal("model-a", 10)], DEFAULTS, overrides);
    expect(rows[0]!.isComplete).toBe(false);
  });

  it("a no-default row with all four editable prices filled is complete", () => {
    const overrides = overridesOf([
      [
        "hausmodell-x",
        [
          ["input", 1_000_000],
          ["output", 2_000_000],
          ["cacheWrite1h", 3_000_000],
          ["cacheRead", 4_000_000],
        ],
      ],
    ]);
    const rows = buildPriceRows([modelTotal("hausmodell-x", 10)], DEFAULTS, overrides);
    // cacheWrite5m and webSearch are both still null (no default, no
    // fallback applied by buildPriceRows), yet isComplete only ranges over
    // the four editable fields.
    expect(rows[0]!.cells.cacheWrite5m.value).toBeNull();
    expect(rows[0]!.isComplete).toBe(true);
  });

  it("an imported row for a model not in the data, differing from the defaults, becomes a marked row", () => {
    const json = encodePriceJson(
      buildPriceRows(
        [modelTotal("model-a", 10)],
        DEFAULTS,
        overridesOf([["model-a", [["input", 9_000_000]]]]),
      ),
    );
    const decoded = decodePriceJson(json, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind !== "ok") return;
    // model-a is not passed as in-data below — exercises exactly the D5 tail.
    const rows = buildPriceRows([], DEFAULTS, decoded.overrides);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.model).toBe("model-a");
    expect(rows[0]!.inData).toBe(false);
  });

  it("an imported row equal to the shipped defaults records no override and is not listed", () => {
    const json = encodePriceJson(buildPriceRows([modelTotal("model-a", 10)], DEFAULTS, new Map()));
    const decoded = decodePriceJson(json, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind !== "ok") return;
    const rows = buildPriceRows([], DEFAULTS, decoded.overrides);
    expect(rows).toEqual([]);
  });
});

describe("resetRow / resetAll", () => {
  it("resetRow removes every override for that model and no other model's", () => {
    const overrides = overridesOf([
      [
        "model-a",
        [
          ["input", 1],
          ["output", 2],
        ],
      ],
      ["model-b", [["input", 3]]],
    ]);
    const next = resetRow(overrides, "model-a");
    expect(next.has("model-a")).toBe(false);
    expect(next.get("model-b")?.get("input")).toBe(3);
  });

  it("resetAll returns an empty override set", () => {
    expect(resetAll().size).toBe(0);
  });
});

describe("setOverride", () => {
  it("leaves other models and other fields untouched", () => {
    const overrides = overridesOf([["model-a", [["input", 1]]]]);
    const next = setOverride(overrides, "model-a", "output", 99);
    expect(next.get("model-a")?.get("input")).toBe(1);
    expect(next.get("model-a")?.get("output")).toBe(99);
  });
});

describe("encodePriceJson / decodePriceJson", () => {
  it("emits USD per Mtok, not the internal integer", () => {
    const rows = buildPriceRows(
      [modelTotal("model-a", 10)],
      DEFAULTS,
      overridesOf([["model-a", [["input", 9_000_000]]]]),
    );
    const json = JSON.parse(encodePriceJson(rows)) as { prices: Record<string, { input: number }> };
    expect(json.prices["model-a"]!.input).toBe(9); // 9_000_000 micro -> 9 USD/Mtok
  });

  it("encodePriceJson emits exactly the four editable fields at version 3", () => {
    const rows = buildPriceRows(
      [modelTotal("model-a", 10)],
      DEFAULTS,
      overridesOf([["model-a", [["input", 9_000_000]]]]),
    );
    const parsed = JSON.parse(encodePriceJson(rows)) as {
      version: number;
      prices: Record<string, Record<string, unknown>>;
    };
    expect(parsed.version).toBe(3);
    expect(Object.keys(parsed.prices["model-a"]!).sort()).toEqual(
      ["cacheRead", "cacheWrite1h", "input", "output"].sort(),
    );
  });

  it("round-trips through decodePriceJson", () => {
    const overrides = overridesOf([["model-a", [["input", 9_000_000]]]]);
    const rows = buildPriceRows([modelTotal("model-a", 10)], DEFAULTS, overrides).filter(
      (r) => r.model === "model-a",
    );
    const json = encodePriceJson(rows);
    const decoded = decodePriceJson(json, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind === "ok") {
      expect(decoded.overrides.get("model-a")?.get("input")).toBe(9_000_000);
      expect(decoded.models).toBe(1);
    }
  });

  it("encode -> decode preserves every editable override", () => {
    const overrides = overridesOf([
      [
        "model-a",
        [
          ["input", 9_000_000],
          ["output", 11_000_000],
          ["cacheWrite1h", 13_000_000],
          ["cacheRead", 1_000_000],
        ],
      ],
    ]);
    const rows = buildPriceRows([modelTotal("model-a", 10)], DEFAULTS, overrides);
    const decoded = decodePriceJson(encodePriceJson(rows), DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind !== "ok") return;
    const row = decoded.overrides.get("model-a")!;
    expect(row.get("input")).toBe(9_000_000);
    expect(row.get("output")).toBe(11_000_000);
    expect(row.get("cacheWrite1h")).toBe(13_000_000);
    expect(row.get("cacheRead")).toBe(1_000_000);
  });

  it("replaces rather than merges", () => {
    const before = overridesOf([["model-b", [["input", 1_000_000]]]]);
    const rows = buildPriceRows([modelTotal("model-a", 10)], DEFAULTS, new Map());
    const json = encodePriceJson(rows);
    const decoded = decodePriceJson(json, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind === "ok") {
      expect(decoded.overrides.has("model-b")).toBe(false);
      void before;
    }
  });

  it("stores an imported value equal to the default as not-edited", () => {
    const json = encodePriceJson(buildPriceRows([modelTotal("model-a", 10)], DEFAULTS, new Map()));
    const decoded = decodePriceJson(json, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind === "ok") {
      expect(decoded.overrides.has("model-a")).toBe(false);
    }
  });

  it("rejects malformed JSON, a wrong shape and a negative value with distinct reasons", () => {
    expect(decodePriceJson("not json", DEFAULTS)).toEqual({ kind: "invalid", reason: "json" });
    expect(decodePriceJson(JSON.stringify({ nope: true }), DEFAULTS)).toEqual({
      kind: "invalid",
      reason: "shape",
    });
    const badValue = JSON.stringify({
      format: "claude3pcost.prices",
      version: 3,
      currency: "USD",
      unit: "USD per 1M tokens",
      prices: {
        "model-a": { input: -1, output: 25, cacheWrite1h: 10, cacheRead: 0.5 },
      },
    });
    expect(decodePriceJson(badValue, DEFAULTS)).toEqual({ kind: "invalid", reason: "value" });
  });

  it("a document with a malformed cacheWrite5m value imports cleanly", () => {
    // cacheWrite5m is outside EDITABLE_PRICE_FIELDS: never read, so its
    // malformed value can never trip reason: "value", and the row's other
    // prices survive.
    const raw = JSON.stringify({
      format: "claude3pcost.prices",
      version: 1,
      currency: "USD",
      unit: "USD per 1M tokens",
      prices: {
        "model-a": {
          input: 9,
          output: 25,
          cacheWrite5m: "not a number",
          cacheWrite1h: 10,
          cacheRead: 0.5,
        },
      },
    });
    const decoded = decodePriceJson(raw, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind === "ok") {
      expect(decoded.overrides.get("model-a")?.get("input")).toBe(9_000_000);
      expect(decoded.overrides.get("model-a")?.has("cacheWrite5m")).toBe(false);
    }
  });

  it("a v1 document's 1h cache price becomes the cache-write override, and 5m/webSearch are ignored", () => {
    const raw = JSON.stringify({
      format: "claude3pcost.prices",
      version: 1,
      currency: "USD",
      unit: "USD per 1M tokens",
      prices: {
        "model-a": { input: 5, output: 25, cacheWrite5m: 999, cacheWrite1h: 77, cacheRead: 0.5 },
      },
    });
    const decoded = decodePriceJson(raw, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind === "ok") {
      expect(decoded.overrides.get("model-a")?.get("cacheWrite1h")).toBe(77_000_000);
      expect(decoded.overrides.get("model-a")?.has("cacheWrite5m")).toBe(false);
    }
  });

  it("an explicitly null cacheWrite1h records an unknown override", () => {
    const json = JSON.stringify({
      format: "claude3pcost.prices",
      version: 3,
      currency: "USD",
      unit: "USD per 1M tokens",
      prices: { "model-a": { input: 5, output: 25, cacheWrite1h: null, cacheRead: 0.5 } },
    });
    const decoded = decodePriceJson(json, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind === "ok") {
      expect(decoded.overrides.get("model-a")?.has("cacheWrite1h")).toBe(true);
      expect(decoded.overrides.get("model-a")?.get("cacheWrite1h")).toBeNull();
    }
  });

  it("an absent cacheWrite1h records no override", () => {
    const json = JSON.stringify({
      format: "claude3pcost.prices",
      version: 3,
      currency: "USD",
      unit: "USD per 1M tokens",
      prices: { "model-a": { input: 9, output: 25, cacheRead: 0.5 } },
    });
    const decoded = decodePriceJson(json, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind === "ok") {
      expect(decoded.overrides.get("model-a")?.has("cacheWrite1h")).toBe(false);
      // input still recorded — not dropping the whole row for a half-absent object.
      expect(decoded.overrides.get("model-a")?.get("input")).toBe(9_000_000);
    }
  });

  it("ignores __proto__, constructor and prototype keys and does not pollute the prototype", () => {
    const priceBody = '{ "input": 1, "output": 1, "cacheWrite1h": 1, "cacheRead": 1 }';
    const malicious =
      '{"format":"claude3pcost.prices","version":3,"currency":"USD",' +
      '"unit":"USD per 1M tokens","prices":{' +
      `"__proto__": ${priceBody},` +
      `"constructor": ${priceBody},` +
      `"prototype": ${priceBody},` +
      '"model-a": { "input": 9, "output": 25, "cacheWrite1h": 10, "cacheRead": 0.5 }' +
      "}}";

    const reparsed = JSON.parse(malicious) as { prices: Record<string, unknown> };
    expect(Object.prototype.hasOwnProperty.call(reparsed.prices, "__proto__")).toBe(true);
    expect(Object.keys(reparsed.prices)).toContain("constructor");

    const decoded = decodePriceJson(malicious, DEFAULTS);
    expect(decoded.kind).toBe("ok");
    if (decoded.kind === "ok") {
      expect(decoded.overrides.has("__proto__")).toBe(false);
      expect(decoded.overrides.has("constructor")).toBe(false);
      expect(decoded.overrides.has("prototype")).toBe(false);
      expect(decoded.models).toBe(1);
      expect(decoded.overrides.get("model-a")?.get("input")).toBe(9_000_000);
    }
    expect(Object.prototype.hasOwnProperty.call({}, "input")).toBe(false);
    expect(({} as Record<string, unknown>)["input"]).toBeUndefined();
  });
});
