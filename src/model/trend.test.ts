/**
 * `src/model/trend.ts` (S14 plan §6). Every test pins concrete per-bucket
 * values from a fixture built so a wrong bucketing rule (UTC instead of the
 * injected zone, an off-by-one fill window) yields a DIFFERENT key set, not
 * merely a different distribution (LEARNINGS: a "sums to N" invariant over
 * two views derived from one array is a tautology).
 */
import { describe, expect, it } from "vitest";
import { ALL_TIME, type DateRange } from "./date-range.js";
import type { RequestRecord } from "./audit-types.js";
import type { SessionRow } from "./report-types.js";
import type { ZoneOffsetResolver } from "./time-buckets.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "./totals.js";
import {
  bucketRows,
  buildChartSeries,
  buildTrend,
  MAX_TREND_POINTS,
  nextKey,
  pickGranularity,
} from "./trend.js";

const EMPTY_USAGE = {
  inputTokens: 0,
  outputTokens: 0,
  thinkingTokens: 0,
  cacheCreationInputTokens: 0,
  cacheReadInputTokens: 0,
  cacheCreation1hInputTokens: 0,
  cacheCreation5mInputTokens: 0,
  webSearchRequests: 0,
  webFetchRequests: 0,
};

function req(overrides: Partial<RequestRecord> = {}): RequestRecord {
  return {
    timestamp: "2026-01-01T00:00:00.000Z",
    costMicroUsd: 0,
    durationMs: 0,
    durationApiMs: 0,
    numTurns: 0,
    isError: false,
    usage: { ...EMPTY_USAGE },
    models: [],
    subagents: null,
    ...overrides,
  };
}

function row(sessionId: string, requests: readonly RequestRecord[]): SessionRow {
  return {
    sessionId,
    sourceId: sessionId,
    title: "",
    hasManifest: false,
    isArchived: false,
    isStarred: false,
    project: { kind: "none" },
    folder: { kind: "none" },
    model: null,
    openRequests: 0,
    firstTimestamp: null,
    lastTimestamp: null,
    lastActivityAt: null,
    totals: EMPTY_TOTALS,
    models: EMPTY_MODEL_BREAKDOWN,
    requests,
    toolUses: [],
    excludedRequests: 0,
    isPartial: false,
  };
}

// A resolver no default can produce (LEARNINGS: an injectable dependency
// whose default agrees with the injection on every fixture is untested by
// construction) — +13:45, minutes east of UTC.
const OFFBEAT_ZONE: ZoneOffsetResolver = () => 13 * 60 + 45;

describe("bucketRows", () => {
  it("groups requests into day keys in the INJECTED zone, not UTC", () => {
    // 2026-06-15T10:20:00Z + 13:45 = 2026-06-16T00:05:00 local -> "2026-06-16".
    // A UTC implementation would put this on "2026-06-15" instead: a
    // DIFFERENT key set, not merely a different distribution.
    const rows = [row("s1", [req({ timestamp: "2026-06-15T10:20:00.000Z", costMicroUsd: 500 })])];
    const { buckets } = bucketRows(rows, "day", OFFBEAT_ZONE);
    expect(buckets).toEqual([
      expect.objectContaining({ key: "2026-06-16", costMicroUsd: 500, requests: 1 }),
    ]);
  });

  it("groups into month keys and a local-midnight instant on the 1st lands in the right month", () => {
    // 2026-06-30T23:00:00Z + 13:45 = 2026-07-01T12:45:00 local -> July, not June.
    const rows = [row("s1", [req({ timestamp: "2026-06-30T23:00:00.000Z", costMicroUsd: 700 })])];
    const { buckets } = bucketRows(rows, "month", OFFBEAT_ZONE);
    expect(buckets).toEqual([
      expect.objectContaining({ key: "2026-07", costMicroUsd: 700, requests: 1 }),
    ]);
  });

  it("counts undated requests separately and never into a bucket", () => {
    const rows = [
      row("s1", [
        req({ timestamp: null, costMicroUsd: 42 }),
        req({ timestamp: "2026-01-01T00:00:00.000Z", costMicroUsd: 8 }),
      ]),
    ];
    const { buckets, undated } = bucketRows(rows, "day", OFFBEAT_ZONE);
    expect(undated).toEqual({ requests: 1, costMicroUsd: 42 });
    expect(buckets).toEqual([
      expect.objectContaining({ key: "2026-01-01", costMicroUsd: 8, requests: 1 }),
    ]);
  });
});

describe("buildTrend", () => {
  it("inserts zero points for every gap day and marks them isZero", () => {
    const rows = [
      row("s1", [
        req({ timestamp: "2026-01-01T00:00:00.000Z", costMicroUsd: 100 }),
        req({ timestamp: "2026-01-04T00:00:00.000Z", costMicroUsd: 400 }),
      ]),
    ];
    const series = buildTrend(rows, "day", () => 0, ALL_TIME);
    expect(series.points.map((p) => p.key)).toEqual([
      "2026-01-01",
      "2026-01-02",
      "2026-01-03",
      "2026-01-04",
    ]);
    expect(series.points.map((p) => p.isZero)).toEqual([false, true, true, false]);
    expect(series.points.map((p) => p.costMicroUsd)).toEqual([100, 0, 0, 400]);
  });

  it("under an unbounded range spans first observed to last observed bucket, with no padding", () => {
    const rows = [
      row("s1", [
        req({ timestamp: "2026-02-10T00:00:00.000Z", costMicroUsd: 1 }),
        req({ timestamp: "2026-02-12T00:00:00.000Z", costMicroUsd: 2 }),
      ]),
    ];
    const series = buildTrend(rows, "day", () => 0, ALL_TIME);
    expect(series.points.map((p) => p.key)).toEqual(["2026-02-10", "2026-02-11", "2026-02-12"]);
  });

  it("under a bounded range pads to the range bounds, and the last point is the last INCLUDED day", () => {
    // range.toMs is the start of the day AFTER the last included day
    // (S13 Q3) -- using it directly would append one spurious trailing zero
    // row. The off-by-one pin for §4.1 implementation note 3.
    const rows = [row("s1", [req({ timestamp: "2026-03-15T00:00:00.000Z", costMicroUsd: 9 })])];
    const range: DateRange = {
      fromMs: Date.parse("2026-03-13T00:00:00.000Z"),
      toMs: Date.parse("2026-03-16T00:00:00.000Z"), // last included day is 2026-03-15
    };
    const series = buildTrend(rows, "day", () => 0, range);
    expect(series.points.map((p) => p.key)).toEqual(["2026-03-13", "2026-03-14", "2026-03-15"]);
    expect(series.points[series.points.length - 1]!.key).toBe("2026-03-15");
  });

  it("month fill crosses a year boundary", () => {
    const rows = [
      row("s1", [
        req({ timestamp: "2025-11-15T00:00:00.000Z", costMicroUsd: 1 }),
        req({ timestamp: "2026-02-15T00:00:00.000Z", costMicroUsd: 2 }),
      ]),
    ];
    const series = buildTrend(rows, "month", () => 0, ALL_TIME);
    expect(series.points.map((p) => p.key)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(series.points.map((p) => p.isZero)).toEqual([false, true, true, false]);
  });

  it("returns filled false and the observed buckets when the window exceeds MAX_TREND_POINTS", () => {
    const rows = [
      row("s1", [
        req({ timestamp: "2020-01-01T00:00:00.000Z", costMicroUsd: 1 }),
        req({ timestamp: "2026-01-01T00:00:00.000Z", costMicroUsd: 2 }),
      ]),
    ];
    const series = buildTrend(rows, "day", () => 0, ALL_TIME);
    expect(series.points.length).toBeLessThanOrEqual(MAX_TREND_POINTS);
    expect(series.filled).toBe(false);
    expect(series.points.map((p) => p.key)).toEqual(["2020-01-01", "2026-01-01"]);
    expect(series.points.every((p) => p.isZero === false)).toBe(true);
  });

  it("the series cost equals a hand-pinned figure", () => {
    const rows = [
      row("s1", [
        req({ timestamp: "2026-01-01T00:00:00.000Z", costMicroUsd: 300 }),
        req({ timestamp: "2026-01-02T00:00:00.000Z", costMicroUsd: 700 }),
      ]),
    ];
    const series = buildTrend(rows, "day", () => 0, ALL_TIME);
    expect(series.costMicroUsd).toBe(1_000);
  });

  it("points are key-ascending regardless of session order", () => {
    const rows = [
      row("later", [req({ timestamp: "2026-01-05T00:00:00.000Z", costMicroUsd: 5 })]),
      row("earlier", [req({ timestamp: "2026-01-01T00:00:00.000Z", costMicroUsd: 1 })]),
    ];
    const series = buildTrend(rows, "day", () => 0, ALL_TIME);
    const keys = series.points.map((p) => p.key);
    expect(keys).toEqual([...keys].sort());
  });

  it("an empty row set yields zero points, filled true, and no throw (NFR-3)", () => {
    expect(() => buildTrend([], "day", () => 0, ALL_TIME)).not.toThrow();
    const series = buildTrend([], "day", () => 0, ALL_TIME);
    expect(series.points).toEqual([]);
    expect(series.filled).toBe(true);
    expect(series.costMicroUsd).toBe(0);
    expect(series.requests).toBe(0);
    expect(series.undated).toEqual({ requests: 0, costMicroUsd: 0 });
  });

  it("scopes undated totals to the given rows, not the global report", () => {
    const rows = [row("s1", [req({ timestamp: null, costMicroUsd: 77 })])];
    const series = buildTrend(rows, "day", () => 0, ALL_TIME);
    expect(series.undated).toEqual({ requests: 1, costMicroUsd: 77 });
    expect(series.points).toEqual([]);
  });

  it("is frozen all the way down", () => {
    const rows = [row("s1", [req({ timestamp: "2026-01-01T00:00:00.000Z", costMicroUsd: 1 })])];
    const series = buildTrend(rows, "day", () => 0, ALL_TIME);
    expect(Object.isFrozen(series)).toBe(true);
    expect(Object.isFrozen(series.points)).toBe(true);
    expect(Object.isFrozen(series.points[0])).toBe(true);
  });
});

describe("nextKey", () => {
  it("steps a day forward, rolling over a month end", () => {
    expect(nextKey("2026-09-17", "day")).toBe("2026-09-18");
    expect(nextKey("2026-09-30", "day")).toBe("2026-10-01");
  });

  it("steps a month forward, rolling over a year end", () => {
    expect(nextKey("2026-12", "month")).toBe("2027-01");
    expect(nextKey("2026-05", "month")).toBe("2026-06");
  });
});

describe("pickGranularity", () => {
  it("returns day at exactly 62 days and week at 63", () => {
    expect(pickGranularity(62)).toBe("day");
    expect(pickGranularity(63)).toBe("week");
  });

  it("returns week at exactly 366 days and month at 367", () => {
    expect(pickGranularity(366)).toBe("week");
    expect(pickGranularity(367)).toBe("month");
  });
});

describe("buildChartSeries", () => {
  it("derives the window from a bounded range on both sides", () => {
    const rows = [row("s1", [req({ timestamp: "2026-01-05T00:00:00.000Z", costMicroUsd: 10 })])];
    const range: DateRange = {
      fromMs: Date.parse("2026-01-01T00:00:00.000Z"),
      toMs: Date.parse("2026-01-11T00:00:00.000Z"), // last included day 2026-01-10
    };
    const series = buildChartSeries(rows, () => 0, range);
    expect(series.granularity).toBe("day");
    expect(series.points).toHaveLength(10);
    expect(series.points[0]!.key).toBe("2026-01-01");
    expect(series.points[9]!.key).toBe("2026-01-10");
  });

  it("falls back to the observed first and last bucket when the range is unbounded", () => {
    const rows = [
      row("s1", [
        req({ timestamp: "2026-02-10T00:00:00.000Z", costMicroUsd: 1 }),
        req({ timestamp: "2026-02-12T00:00:00.000Z", costMicroUsd: 2 }),
      ]),
    ];
    const series = buildChartSeries(rows, () => 0, ALL_TIME);
    expect(series.points.map((p) => p.key)).toEqual(["2026-02-10", "2026-02-11", "2026-02-12"]);
  });

  it("snaps a week window to Mondays and keeps the first partial week's full cost", () => {
    // 2026-09-16 (Wed) through 2026-11-25 (Wed): 71 days -> week granularity.
    const rows = [row("s1", [req({ timestamp: "2026-09-17T00:00:00.000Z", costMicroUsd: 500 })])];
    const range: DateRange = {
      fromMs: Date.parse("2026-09-16T00:00:00.000Z"),
      toMs: Date.parse("2026-11-26T00:00:00.000Z"),
    };
    const series = buildChartSeries(rows, () => 0, range);
    expect(series.granularity).toBe("week");
    // The window's first Monday is 2026-09-14, before the period's own start.
    expect(series.points[0]!.key).toBe("2026-09-14");
    expect(series.points[0]!.costMicroUsd).toBe(500);
  });

  it("a week window draws exactly one column per week and none past the period", () => {
    // 2026-09-14 (Mon) through 2026-11-22 (Sun) inclusive: 70 days, exactly
    // 10 whole weeks, both ends already on a week boundary. An inclusive
    // `dayCount / 7 + 1` week count yields 11 columns, the last of them
    // 2026-11-23 — a Monday AFTER the period's last included day.
    const rows = [row("s1", [req({ timestamp: "2026-09-17T12:00:00.000Z", costMicroUsd: 1 })])];
    const range: DateRange = {
      fromMs: Date.parse("2026-09-14T00:00:00.000Z"),
      toMs: Date.parse("2026-11-23T00:00:00.000Z"), // last included day 2026-11-22
    };
    const series = buildChartSeries(rows, () => 0, range);
    expect(series.granularity).toBe("week");
    expect(series.points).toHaveLength(10);
    expect(series.points[0]!.key).toBe("2026-09-14");
    expect(series.points[9]!.key).toBe("2026-11-16");
  });

  it("a window starting mid-week keys its first column to the preceding Monday", () => {
    const rows = [row("s1", [req({ timestamp: "2026-09-17T00:00:00.000Z", costMicroUsd: 1 })])];
    const range: DateRange = {
      fromMs: Date.parse("2026-09-16T00:00:00.000Z"), // a Wednesday
      toMs: Date.parse("2026-11-26T00:00:00.000Z"),
    };
    const series = buildChartSeries(rows, () => 0, range);
    expect(series.points[0]!.key).toBe("2026-09-14");
  });

  it("zero-fills a week with no activity rather than omitting it", () => {
    const rows = [
      row("s1", [
        req({ timestamp: "2026-09-14T00:00:00.000Z", costMicroUsd: 1 }),
        req({ timestamp: "2026-09-28T00:00:00.000Z", costMicroUsd: 2 }),
      ]),
    ];
    const range: DateRange = {
      fromMs: Date.parse("2026-09-14T00:00:00.000Z"),
      toMs: Date.parse("2026-12-20T00:00:00.000Z"), // long enough to force week granularity
    };
    const series = buildChartSeries(rows, () => 0, range);
    expect(series.granularity).toBe("week");
    const midWeek = series.points.find((p) => p.key === "2026-09-21");
    expect(midWeek).toBeDefined();
    expect(midWeek!.isZero).toBe(true);
    expect(midWeek!.costMicroUsd).toBe(0);
  });

  it("a this-month window draws every day of the month, including days after the last request (D13)", () => {
    const rows = [row("s1", [req({ timestamp: "2026-05-03T00:00:00.000Z", costMicroUsd: 5 })])];
    const range: DateRange = {
      fromMs: Date.parse("2026-05-01T00:00:00.000Z"),
      toMs: Date.parse("2026-06-01T00:00:00.000Z"),
    };
    const series = buildChartSeries(rows, () => 0, range);
    expect(series.granularity).toBe("day");
    expect(series.points).toHaveLength(31);
    const isZeroByDay = series.points.map((p) => p.isZero);
    expect(isZeroByDay[2]).toBe(false); // 2026-05-03
    expect(isZeroByDay.slice(3)).toEqual(Array(28).fill(true));
  });

  it("the sum of points plus undated equals the sum of the input requests' cost, at day/week/month granularity", () => {
    const rows = [
      row("s1", [
        req({ timestamp: "2026-09-01T00:00:00.000Z", costMicroUsd: 111 }),
        req({ timestamp: "2026-09-20T00:00:00.000Z", costMicroUsd: 222 }),
        req({ timestamp: null, costMicroUsd: 333 }),
      ]),
    ];
    const totalInput = 111 + 222 + 333;
    for (const granularity of ["day", "week", "month"] as const) {
      const series = buildTrend(rows, granularity, () => 0, ALL_TIME);
      const sum =
        series.points.reduce((s, p) => s + p.costMicroUsd, 0) + series.undated.costMicroUsd;
      expect(sum).toBe(totalInput);
    }
  });

  it("a window spanning a DST change keeps seven days in every week bucket", () => {
    const jump = Date.parse("2026-03-29T01:00:00.000Z");
    const dstZone = (ms: number) => (ms < jump ? 0 : 60);
    const rows = [
      row("s1", [
        req({ timestamp: "2026-03-20T12:00:00.000Z", costMicroUsd: 1 }),
        req({ timestamp: "2026-04-05T12:00:00.000Z", costMicroUsd: 2 }),
      ]),
    ];
    const range: DateRange = {
      fromMs: Date.parse("2026-03-16T00:00:00.000Z"),
      toMs: Date.parse("2026-12-01T00:00:00.000Z"), // long enough to force week granularity
    };
    const series = buildChartSeries(rows, dstZone, range);
    expect(series.granularity).toBe("week");
    const keys = series.points.map((p) => p.key);
    for (let i = 1; i < keys.length; i += 1) {
      const diffDays =
        (Date.UTC(
          Number(keys[i]!.slice(0, 4)),
          Number(keys[i]!.slice(5, 7)) - 1,
          Number(keys[i]!.slice(8, 10)),
        ) -
          Date.UTC(
            Number(keys[i - 1]!.slice(0, 4)),
            Number(keys[i - 1]!.slice(5, 7)) - 1,
            Number(keys[i - 1]!.slice(8, 10)),
          )) /
        86_400_000;
      expect(diffDays).toBe(7);
    }
  });
});
