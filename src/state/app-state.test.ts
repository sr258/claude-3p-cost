/**
 * S16c §3.1: `page` is a LOCATION, not a tab strip. This file keeps
 * `runScan`'s NFR-2/NFR-3 wiring tests and replaces every test that exercised
 * deleted signals (`grouping`, expansion, per-row scope) with the new
 * location/tab API.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_TIME, isAllTime } from "../model/date-range.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "../model/totals.js";
import type { AuditSession, ModelUsageRecord, RequestRecord } from "../model/audit-types.js";
import { buildReport } from "../model/report.js";
import type { Report } from "../model/report-types.js";
import type { ProjectRef, ResolvedSession } from "../model/project-types.js";
import type { Discovery } from "../services/discovery.js";
import type { ScanResult } from "../services/scan.js";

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

function makeModel(overrides: Partial<ModelUsageRecord> = {}): ModelUsageRecord {
  return {
    model: "claude-sonnet-5",
    costMicroUsd: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
    webSearchRequests: 0,
    provider: "foundry",
    costBasis: "list",
    contextWindow: 200_000,
    ...overrides,
  };
}

function makeRequest(overrides: Partial<RequestRecord> = {}): RequestRecord {
  return {
    timestamp: "2026-01-15T12:00:00.000Z",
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

function makeFixtureSession(
  sourceId: string,
  requests: readonly RequestRecord[],
  project: ProjectRef = { kind: "none" },
): ResolvedSession {
  const audit: AuditSession = {
    sourceId,
    sessionId: sourceId,
    cwd: null,
    initModel: null,
    cliSessionId: null,
    requests,
    lifecycle: { queued: 0, started: 0, completed: 0 },
    openRequests: 0,
    lineCount: requests.length,
    malformedLineCount: 0,
    encoding: null,
    problems: [],
    toolUses: [],
  };
  return { audit, meta: null, project, folders: [] };
}

const fakeDiscovery: Discovery = Object.freeze({
  roots: [],
  searched: [],
  profiles: [],
  sessions: [],
  accountCount: 0,
  profileCount: 0,
  problems: [],
});

function makeReport(sessionCount: number): Report {
  return Object.freeze({
    sessions: Object.freeze(Array.from({ length: sessionCount }, () => ({}) as never)),
    projectGroups: Object.freeze([]),
    folderGroups: Object.freeze([]),
    totals: EMPTY_TOTALS,
    models: EMPTY_MODEL_BREAKDOWN,
    byDay: Object.freeze([]),
    byMonth: Object.freeze([]),
    undated: Object.freeze({ requests: 0, costMicroUsd: 0 }),
    gaps: Object.freeze({
      openRequests: 0,
      sessionsWithoutManifest: 0,
      costMicroUsdWithoutManifest: 0,
      archivedSessions: 0,
    }),
    problems: Object.freeze([]),
    range: ALL_TIME,
    excluded: Object.freeze({ sessions: 0, requests: 0, costMicroUsd: 0, undatedRequests: 0 }),
  });
}

/** `scanDiscovery` now returns a `ScanResult` (S13 plan §4.5, §4.9). */
function makeScanResult(sessionCount: number): ScanResult {
  return { report: makeReport(sessionCount), sessions: [], problems: [], problemCount: 0 };
}

vi.mock("../services/filesystem.js", () => ({
  createFileSystem: vi.fn(async () => ({ kind: "fake" }) as never),
}));
vi.mock("../services/discovery.js", () => ({
  discover: vi.fn(async () => fakeDiscovery),
}));
vi.mock("../services/scan.js", () => ({
  scanDiscovery: vi.fn(),
}));
vi.mock("../services/price-export.js", () => ({
  saveJson: vi.fn(async () => ({ kind: "saved" })),
  loadJson: vi.fn(async () => ({ kind: "cancelled" })),
}));

import { scanDiscovery } from "../services/scan.js";
import { DEFAULT_PRICES } from "../model/default-prices.js";
import {
  activeRange,
  clearRange,
  costBasis,
  exportPrices,
  fullReport,
  lastScanAt,
  openProject,
  openSession,
  openStart,
  ownPricesEnabled,
  page,
  pageKey,
  priceOverrides,
  priceTable,
  problemCount,
  rangeInvalid,
  rangePreset,
  recomputation,
  report,
  reportTab,
  resetAllPrices,
  runScan,
  scanState,
  sessionSortDirection,
  sessionSortField,
  setCustomDays,
  setOwnPricesEnabled,
  setPrice,
  setRangePreset,
  setReportTab,
  setSessionSort,
  trendGranularity,
} from "./app-state.js";

describe("runScan", () => {
  beforeEach(() => {
    lastScanAt.value = null;
    report.value = null;
    scanState.value = "idle";
    vi.mocked(scanDiscovery).mockReset();
  });

  it("sets lastScanAt on success", async () => {
    vi.mocked(scanDiscovery).mockResolvedValue(makeScanResult(0));

    await runScan();

    expect(scanState.value).toBe("done");
    expect(lastScanAt.value).not.toBeNull();
  });

  it("publishes a partial report before scanState becomes done", async () => {
    const seenStates: string[] = [];
    vi.mocked(scanDiscovery).mockImplementation(async (_fs, _discovery, options) => {
      options?.onPartial?.(makeReport(1));
      seenStates.push(scanState.value);
      return makeScanResult(2);
    });

    await runScan();

    expect(seenStates).toEqual(["scanning"]);
    expect(report.value?.sessions).toHaveLength(2);
  });

  it("a failed scan sets scanState failed and leaves lastScanAt null", async () => {
    vi.mocked(scanDiscovery).mockRejectedValue(new Error("boom"));

    await runScan();

    expect(scanState.value).toBe("failed");
    expect(lastScanAt.value).toBeNull();
  });
});

describe("page / pageKey / openStart / openProject / openSession (S16c §3.1)", () => {
  beforeEach(() => {
    openStart();
  });

  it("page defaults to / resets to start", () => {
    expect(page.value).toEqual({ kind: "start" });
  });

  it("openProject stores the project key and resets the report tab to list", () => {
    setReportTab("models");
    openProject("proj-1");
    expect(page.value).toEqual({ kind: "project", projectKey: "proj-1" });
    expect(reportTab.value).toBe("list");
  });

  it("openProject resets the report tab whether it is a forward navigation or a back link", () => {
    openProject("proj-1");
    setReportTab("models");
    // Simulates the session page's back link, which also calls openProject.
    openProject("proj-1");
    expect(reportTab.value).toBe("list");
  });

  it("openSession stores the session id and the project it was opened from", () => {
    openSession("sess-1", "proj-1");
    expect(page.value).toEqual({ kind: "session", sessionId: "sess-1", projectKey: "proj-1" });
  });

  it("openStart resets the report tab but leaves the period, the sort and the trend granularity alone", () => {
    setReportTab("models");
    setRangePreset("thisMonth");
    setSessionSort("duration");
    trendGranularity.value = "day";

    openStart();

    expect(page.value).toEqual({ kind: "start" });
    expect(reportTab.value).toBe("list");
    expect(rangePreset.value).toBe("thisMonth");
    expect(sessionSortField.value).toBe("duration");
    expect(trendGranularity.value).toBe("day");

    setRangePreset("all");
  });

  it("pageKey distinguishes two projects and two sessions", () => {
    expect(pageKey({ kind: "project", projectKey: "a" })).not.toBe(
      pageKey({ kind: "project", projectKey: "b" }),
    );
    expect(pageKey({ kind: "session", sessionId: "a", projectKey: "p" })).not.toBe(
      pageKey({ kind: "session", sessionId: "b", projectKey: "p" }),
    );
    expect(pageKey({ kind: "start" })).toBe(pageKey({ kind: "start" }));
  });
});

describe("runScan does not touch the page, the period or the sort", () => {
  beforeEach(() => {
    vi.mocked(scanDiscovery).mockReset();
  });

  it("extends the existing rescan test with the new location signal", async () => {
    openProject("proj-1");
    setReportTab("models");
    setSessionSort("duration");
    setRangePreset("thisMonth");
    vi.mocked(scanDiscovery).mockResolvedValue(makeScanResult(0));

    await runScan();

    expect(page.value).toEqual({ kind: "project", projectKey: "proj-1" });
    expect(reportTab.value).toBe("models");
    expect(sessionSortField.value).toBe("duration");
    expect(rangePreset.value).toBe("thisMonth");

    openStart();
    clearRange();
  });
});

describe("setLocale leaves the page, the report tab and the period untouched", () => {
  it("does not reset navigation or period state", async () => {
    const { setLocale, locale } = await import("./app-state.js");
    openProject("proj-1");
    setReportTab("models");
    setRangePreset("thisMonth");
    const before = locale.value;

    setLocale(before === "de" ? "en" : "de");

    expect(page.value).toEqual({ kind: "project", projectKey: "proj-1" });
    expect(reportTab.value).toBe("models");
    expect(rangePreset.value).toBe("thisMonth");

    setLocale(before);
    openStart();
    clearRange();
  });
});

describe("sessionSortField / sessionSortDirection / setSessionSort", () => {
  beforeEach(() => {
    sessionSortField.value = "cost";
    sessionSortDirection.value = "desc";
  });

  it("setSessionSort flips the direction when the same field is chosen again", () => {
    setSessionSort("cost");
    expect(sessionSortField.value).toBe("cost");
    expect(sessionSortDirection.value).toBe("asc");
    setSessionSort("cost");
    expect(sessionSortDirection.value).toBe("desc");
  });

  it("setSessionSort switches field and applies that field's default direction", () => {
    setSessionSort("title");
    expect(sessionSortField.value).toBe("title");
    expect(sessionSortDirection.value).toBe("asc");

    setSessionSort("duration");
    expect(sessionSortField.value).toBe("duration");
    expect(sessionSortDirection.value).toBe("desc");
  });

  it("sort state survives a rescan", async () => {
    setSessionSort("title");
    vi.mocked(scanDiscovery).mockResolvedValue(makeScanResult(0));

    await runScan();

    expect(sessionSortField.value).toBe("title");
    expect(sessionSortDirection.value).toBe("asc");
  });
});

describe("date range filter (S13 plan §4.7)", () => {
  beforeEach(async () => {
    clearRange();
    vi.mocked(scanDiscovery).mockReset();
    vi.mocked(scanDiscovery).mockResolvedValue(makeScanResult(0));
    await runScan();
    vi.mocked(scanDiscovery).mockClear();
  });

  afterEach(() => {
    clearRange();
  });

  it("changing the preset rebuilds the report without calling scanDiscovery again", () => {
    expect(isAllTime(report.value!.range)).toBe(true);

    setRangePreset("thisMonth");

    expect(isAllTime(report.value!.range)).toBe(false);
    expect(scanDiscovery).not.toHaveBeenCalled();
  });

  it("an invalid custom pair leaves the previously active range applied", () => {
    setRangePreset("custom");

    setCustomDays("2026-03-01", "2026-01-01"); // "from" after "to"

    expect(rangeInvalid.value).toBe(true);
    expect(isAllTime(activeRange.value)).toBe(true);
    expect(isAllTime(report.value!.range)).toBe(true);
  });

  it("runScan does not reset the active range", async () => {
    setRangePreset("thisMonth");
    const rangeBefore = activeRange.value;
    vi.mocked(scanDiscovery).mockResolvedValue(makeScanResult(0));

    await runScan();

    expect(rangePreset.value).toBe("thisMonth");
    expect(activeRange.value).toEqual(rangeBefore);
  });
});

describe("price signals (S15 plan §5.4)", () => {
  beforeEach(() => {
    localStorage.clear();
    resetAllPrices();
  });

  it("setPrice persists through price-store and updates priceTable", () => {
    const [firstModel] = DEFAULT_PRICES.keys();
    setPrice(firstModel!, "input", 1_234_000);

    expect(priceTable.value.get(firstModel!)!.input).toBe(1_234_000);

    const stored = JSON.parse(localStorage.getItem("claude3pcost.prices")!) as Record<
      string,
      Record<string, number>
    >;
    expect(stored[firstModel!]!.input).toBe(1_234_000);
  });

  it("resetAllPrices restores every default", () => {
    const [firstModel] = DEFAULT_PRICES.keys();
    setPrice(firstModel!, "input", 1_234_000);

    resetAllPrices();

    expect(priceOverrides.value.size).toBe(0);
    expect(priceTable.value.get(firstModel!)).toEqual(DEFAULT_PRICES.get(firstModel!));
  });

  it("runScan leaves priceOverrides untouched", async () => {
    const [firstModel] = DEFAULT_PRICES.keys();
    setPrice(firstModel!, "input", 1_234_000);
    vi.mocked(scanDiscovery).mockResolvedValue(makeScanResult(0));

    await runScan();

    expect(priceOverrides.value.get(firstModel!)?.get("input")).toBe(1_234_000);
  });

  it("switching ownPricesEnabled off keeps priceOverrides and switching on restores the recomputation", async () => {
    vi.mocked(scanDiscovery).mockResolvedValue(makeScanResult(0));
    await runScan();
    const [firstModel] = DEFAULT_PRICES.keys();
    setPrice(firstModel!, "input", 1_234_000);
    setOwnPricesEnabled(true);
    expect(ownPricesEnabled.value).toBe(true);
    expect(recomputation.value).not.toBeNull();

    setOwnPricesEnabled(false);
    expect(recomputation.value).toBeNull();
    // The data itself survives — only the display is gated.
    expect(priceOverrides.value.get(firstModel!)?.get("input")).toBe(1_234_000);

    setOwnPricesEnabled(true);
    expect(recomputation.value).not.toBeNull();
  });
});

describe("ownPricesEnabled migration (S16d D7)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("no stored switch + an editable override -> on", async () => {
    vi.resetModules();
    localStorage.setItem(
      "claude3pcost.prices",
      JSON.stringify({ "model-a": { input: 1_000_000 } }),
    );
    const fresh = await import("./app-state.js");
    expect(fresh.ownPricesEnabled.value).toBe(true);
  });

  it("the migration writes the derived value back, so a restart with the overrides cleared still finds the switch on", async () => {
    vi.resetModules();
    localStorage.setItem(
      "claude3pcost.prices",
      JSON.stringify({ "model-a": { input: 1_000_000 } }),
    );
    await import("./app-state.js");
    expect(localStorage.getItem("claude3pcost.ownPrices")).toBe("true");

    // Simulate a restart with the overrides cleared: the stored switch value
    // must now be the authority, not a re-derivation from (now absent) overrides.
    vi.resetModules();
    localStorage.removeItem("claude3pcost.prices");
    const restarted = await import("./app-state.js");
    expect(restarted.ownPricesEnabled.value).toBe(true);
  });

  it("no stored switch + no override -> off, and nothing is written to storage", async () => {
    vi.resetModules();
    const fresh = await import("./app-state.js");
    expect(fresh.ownPricesEnabled.value).toBe(false);
    expect(localStorage.getItem("claude3pcost.ownPrices")).toBeNull();
  });

  it("no stored switch + only an ignored-field override -> off", async () => {
    vi.resetModules();
    // cacheWrite5m is outside EDITABLE_PRICE_FIELDS: price-store filters it
    // out entirely, so priceOverrides never sees it and D7's derivation sees
    // zero overrides.
    localStorage.setItem(
      "claude3pcost.prices",
      JSON.stringify({ "model-a": { cacheWrite5m: 1_000_000 } }),
    );
    const fresh = await import("./app-state.js");
    expect(fresh.ownPricesEnabled.value).toBe(false);
  });

  it("a stored off wins over existing overrides", async () => {
    vi.resetModules();
    localStorage.setItem("claude3pcost.ownPrices", "false");
    localStorage.setItem(
      "claude3pcost.prices",
      JSON.stringify({ "model-a": { input: 1_000_000 } }),
    );
    const fresh = await import("./app-state.js");
    expect(fresh.ownPricesEnabled.value).toBe(false);
  });
});

describe("fullReport (S16d D17)", () => {
  function sessionsFixture(): ResolvedSession[] {
    return [
      makeFixtureSession("s-included", [
        makeRequest({
          timestamp: "2026-01-15T12:00:00.000Z",
          costMicroUsd: 100_000,
          models: [makeModel({ model: "model-included", costMicroUsd: 100_000 })],
        }),
      ]),
      makeFixtureSession("s-excluded", [
        makeRequest({
          timestamp: "2020-06-15T12:00:00.000Z",
          costMicroUsd: 200_000,
          models: [makeModel({ model: "model-excluded", costMicroUsd: 200_000 })],
        }),
      ]),
    ];
  }

  beforeEach(() => {
    clearRange();
    vi.mocked(scanDiscovery).mockReset();
  });

  afterEach(() => {
    clearRange();
  });

  async function runBoundedScan(): Promise<void> {
    const sessions = sessionsFixture();
    vi.mocked(scanDiscovery).mockImplementation(async (_fs, _discovery, options) => ({
      report: buildReport(sessions, [], { range: options?.range ?? ALL_TIME }),
      sessions,
      problems: [],
      problemCount: 0,
    }));
    setRangePreset("custom");
    setCustomDays("2026-01-01", "2026-01-31");
    await runScan();
  }

  it("fullReport covers every model under a bounded range that excludes one", async () => {
    await runBoundedScan();

    expect(isAllTime(report.value!.range)).toBe(false);
    expect(report.value!.models.models.map((m) => m.model)).toEqual(["model-included"]);

    expect(fullReport.value).not.toBeNull();
    const fullModels = fullReport.value!.models.models.map((m) => m.model).sort();
    expect(fullModels).toEqual(["model-excluded", "model-included"]);
  });

  it("exportPrices builds its rows from fullReport, not from the filtered report", async () => {
    await runBoundedScan();
    const { saveJson } = await import("../services/price-export.js");
    vi.mocked(saveJson).mockClear();

    await exportPrices();

    expect(saveJson).toHaveBeenCalled();
    const contents = vi.mocked(saveJson).mock.calls[0]![1];
    expect(contents).toContain("model-excluded");
    expect(contents).toContain("model-included");
  });

  it("costBasis is computed over the whole scan, not the active period", async () => {
    await runBoundedScan();
    expect(costBasis.value).not.toBeNull();
    expect(costBasis.value!.entries).toBe(2);
  });

  it("an empty bounded period leaves fullReport fully populated", async () => {
    const sessions = sessionsFixture();
    vi.mocked(scanDiscovery).mockImplementation(async (_fs, _discovery, options) => ({
      report: buildReport(sessions, [], { range: options?.range ?? ALL_TIME }),
      sessions,
      problems: [],
      problemCount: 0,
    }));
    setRangePreset("custom");
    // A range with no data at all in it.
    setCustomDays("2019-01-01", "2019-01-02");
    await runScan();

    expect(report.value!.projectGroups).toEqual([]);
    const fullModels = fullReport.value!.models.models.map((m) => m.model).sort();
    expect(fullModels).toEqual(["model-excluded", "model-included"]);
  });

  it("fullReport is null during the first scan and is not written from onPartial", async () => {
    fullReport.value = null;
    vi.mocked(scanDiscovery).mockImplementation(async (_fs, _discovery, options) => {
      options?.onPartial?.(makeReport(1));
      // Mid-scan: fullReport must still be null.
      expect(fullReport.value).toBeNull();
      return makeScanResult(2);
    });

    await runScan();

    expect(fullReport.value).not.toBeNull();
  });
});

describe("problemCount (S16d D18)", () => {
  it("is written from ScanResult.problemCount on a successful scan", async () => {
    vi.mocked(scanDiscovery).mockReset();
    vi.mocked(scanDiscovery).mockResolvedValue({
      report: makeReport(0),
      sessions: [],
      problems: [],
      problemCount: 37,
    });

    await runScan();

    expect(problemCount.value).toBe(37);
  });
});
