import { describe, expect, it } from "vitest";
import type { RequestRecord } from "./audit-types.js";
import { utcOffset, type ZoneOffsetResolver } from "./time-buckets.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "./totals.js";
import type { SessionRow } from "./report-types.js";
import {
  buildPeriodComparison,
  sameDaysOfPreviousMonth,
  sumCostInRange,
} from "./period-comparison.js";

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

describe("sameDaysOfPreviousMonth", () => {
  it("the window ends on today's day of month", () => {
    const nowMs = Date.UTC(2026, 8, 17, 12); // 2026-09-17
    const window = sameDaysOfPreviousMonth(nowMs, utcOffset);
    expect(window.fromDay).toBe("2026-08-01");
    expect(window.toDay).toBe("2026-08-17");
  });

  it("31 March compares against 1 to 28 February", () => {
    const nowMs = Date.UTC(2026, 2, 31, 12); // 2026-03-31, not a leap year
    const window = sameDaysOfPreviousMonth(nowMs, utcOffset);
    expect(window.fromDay).toBe("2026-02-01");
    expect(window.toDay).toBe("2026-02-28");
  });

  it("29 February is reachable in a leap year", () => {
    const nowMs = Date.UTC(2028, 2, 31, 12); // 2028-03-31, 2028 is a leap year
    const window = sameDaysOfPreviousMonth(nowMs, utcOffset);
    expect(window.toDay).toBe("2028-02-29");
  });

  it("January compares against December of the previous year", () => {
    const nowMs = Date.UTC(2026, 0, 9, 12); // 2026-01-09
    const window = sameDaysOfPreviousMonth(nowMs, utcOffset);
    expect(window.fromDay).toBe("2025-12-01");
    expect(window.toDay).toBe("2025-12-09");
    expect(window.range.toMs).toBe(Date.UTC(2025, 11, 10));
  });

  it("the window never leaks into the current month", () => {
    const nowMs = Date.UTC(2026, 2, 31, 12); // 2026-03-31
    const window = sameDaysOfPreviousMonth(nowMs, utcOffset);
    expect(window.range.toMs).toBeLessThanOrEqual(Date.UTC(2026, 2, 1, 0));
  });

  it("sumCostInRange includes a request on the from boundary and excludes one on the to boundary", () => {
    const window = sameDaysOfPreviousMonth(Date.UTC(2026, 8, 17, 12), utcOffset);
    const rows = [
      row("s1", [
        req({ timestamp: "2026-08-01T00:00:00.000Z", costMicroUsd: 10 }), // fromMs, included
        req({ timestamp: "2026-08-18T00:00:00.000Z", costMicroUsd: 20 }), // toMs, excluded
        req({ timestamp: "2026-08-17T12:00:00.000Z", costMicroUsd: 5 }),
      ]),
    ];
    expect(sumCostInRange(rows, window.range)).toBe(15);
  });

  it("sumCostInRange ignores undated requests", () => {
    const window = sameDaysOfPreviousMonth(Date.UTC(2026, 8, 17, 12), utcOffset);
    const rows = [row("s1", [req({ timestamp: null, costMicroUsd: 999 })])];
    expect(sumCostInRange(rows, window.range)).toBe(0);
  });
});

describe("buildPeriodComparison", () => {
  const nowMs = Date.UTC(2026, 8, 17, 12); // 2026-09-17

  it("returns null when the previous window has no cost", () => {
    const result = buildPeriodComparison(1000, [], nowMs, utcOffset);
    expect(result).toBeNull();
  });

  it("the ratio is computed against the previous window, not the current one", () => {
    // Non-zero numerator (LEARNINGS): swapping numerator/denominator here
    // gives a DIFFERENT answer, not an equal one.
    const rows = [row("s1", [req({ timestamp: "2026-08-10T00:00:00.000Z", costMicroUsd: 100 })])];
    const result = buildPeriodComparison(300, rows, nowMs, utcOffset);
    expect(result).not.toBeNull();
    expect(result!.previousCostMicroUsd).toBe(100);
    expect(result!.ratio).toBeCloseTo((300 - 100) / 100, 10);
  });

  it("zone affects which bucket a boundary request falls into", () => {
    const plusTwo: ZoneOffsetResolver = () => 120;
    // 2026-07-31T23:00Z + 2h = 2026-08-01T01:00 local -> inside the window.
    const rows = [row("s1", [req({ timestamp: "2026-07-31T23:00:00.000Z", costMicroUsd: 50 })])];
    const resultLocal = buildPeriodComparison(10, rows, nowMs, plusTwo);
    expect(resultLocal!.previousCostMicroUsd).toBe(50);
    const resultUtc = buildPeriodComparison(10, rows, nowMs, utcOffset);
    expect(resultUtc).toBeNull();
  });
});
