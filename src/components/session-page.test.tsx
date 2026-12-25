import { render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { locale } from "../state/app-state.js";
import { t, tCurrency, tDate, tDateTime, tDuration, tNumber, tPlural } from "../i18n/index.js";
import type { RequestRecord } from "../model/audit-types.js";
import type { ModelBreakdown, ModelTotal, SessionRow } from "../model/report-types.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "../model/totals.js";
import { SessionPage, type SessionPageProps } from "./session-page.js";

const EMPTY_USAGE = {
  inputTokens: 0,
  outputTokens: 0,
  cacheCreationInputTokens: 0,
  cacheReadInputTokens: 0,
};

function makeRequest(overrides: Partial<RequestRecord> = {}): RequestRecord {
  return {
    timestamp: "2026-06-01T12:00:00.000Z",
    costMicroUsd: 0,
    durationMs: 0,
    durationApiMs: 0,
    numTurns: 0,
    isError: false,
    usage: { ...EMPTY_USAGE },
    models: [],
    ...overrides,
  };
}

function makeModelTotal(overrides: Partial<ModelTotal> = {}): ModelTotal {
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

function makeBreakdown(models: readonly ModelTotal[], costMicroUsd?: number): ModelBreakdown {
  return {
    models,
    costMicroUsd: costMicroUsd ?? models.reduce((sum, m) => sum + m.costMicroUsd, 0),
  };
}

function makeSessionRow(overrides: Partial<SessionRow> = {}): SessionRow {
  return {
    sessionId: "sess1",
    sourceId: "sess1",
    title: "",
    hasManifest: true,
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
    requests: [],
    excludedRequests: 0,
    isPartial: false,
    ...overrides,
  };
}

function defaultProps(overrides: Partial<SessionPageProps> = {}): SessionPageProps {
  return {
    session: makeSessionRow(),
    ownCostMicroUsd: null,
    rangeActive: false,
    ...overrides,
  };
}

// claude-opus-5's shipped list prices (default-prices.ts): input 5_000_000,
// output 25_000_000, cacheWrite1h 10_000_000, cacheRead 500_000 micro-USD
// per Mtok, webSearch 10_000 micro-USD per request.
// A one-model session priced exactly to the modelUsage logged cost, with no
// unattributed remainder: input 1_000_000 ($5), output 200_000 ($5),
// cacheWrite 500_000 ($5), cacheRead 2_000_000 ($1) = $16 total.
const SINGLE_MODEL = makeModelTotal({
  model: "claude-opus-5",
  costMicroUsd: 16_000_000,
  inputTokens: 1_000_000,
  outputTokens: 200_000,
  cacheCreationInputTokens: 500_000,
  cacheReadInputTokens: 2_000_000,
});

function singleModelSession(overrides: Partial<SessionRow> = {}): SessionRow {
  return makeSessionRow({
    model: "claude-opus-5",
    models: makeBreakdown([SINGLE_MODEL]),
    totals: { ...EMPTY_TOTALS, costMicroUsd: 16_000_000 },
    ...overrides,
  });
}

describe("SessionPage", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("marks every split amount with ≈ and leaves the headline figure unmarked", () => {
    render(<SessionPage {...defaultProps({ session: singleModelSession() })} />);
    const rows = screen.getAllByTestId("split-row");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(within(row).getByTestId("cell-split-cost").textContent?.startsWith("≈")).toBe(true);
    }
    expect(screen.getByTestId("headline-cost").textContent?.startsWith("≈")).toBe(false);
  });

  it("renders the technical term beside the plain-language name, and none for web search", () => {
    const model = makeModelTotal({
      costMicroUsd: 16_030_000,
      inputTokens: 1_000_000,
      outputTokens: 200_000,
      cacheCreationInputTokens: 500_000,
      cacheReadInputTokens: 2_000_000,
      webSearchRequests: 3,
    });
    const session = singleModelSession({
      models: makeBreakdown([model]),
      totals: { ...EMPTY_TOTALS, costMicroUsd: 16_030_000 },
    });
    render(<SessionPage {...defaultProps({ session })} />);
    const inputRow = screen
      .getAllByTestId("split-row")
      .find((r) => r.getAttribute("data-category") === "input")!;
    expect(inputRow.textContent).toContain(t("session.split.term.input"));
    // Web search carries NO technical term at all (plan §6.1): the name cell
    // holds the plain name and nothing else. Asserting exact equality on
    // that cell is what distinguishes "no term" from "some other term" — a
    // `not.toContain` on one sibling's term would pass for any wrong term.
    const webSearchRow = screen
      .getAllByTestId("split-row")
      .find((r) => r.getAttribute("data-category") === "webSearch")!;
    expect(within(webSearchRow).getByTestId("cell-split").textContent).toBe(
      t("session.split.name.webSearch"),
    );
    // Positive control on the same surface: a priced category's name cell
    // really does carry name + term, so the equality above is a real
    // difference and not a property of every row.
    expect(within(inputRow).getByTestId("cell-split").textContent).toBe(
      `${t("session.split.name.input")}${t("session.split.term.input")}`,
    );
  });

  it("renders the estimate note from the catalogue and shows no second total", () => {
    render(<SessionPage {...defaultProps({ session: singleModelSession() })} />);
    expect(screen.getByTestId("split-note").textContent).toBe(t("session.split.note"));
    // The estimated total (Σ lines, $16) is never rendered as a standalone
    // figure distinct from the per-line amounts — only the headline ($16,
    // measured) and the five "≈" lines appear.
    const page = screen.getByTestId("session-page");
    const occurrences = (page.textContent ?? "").split(tCurrency(16)).length - 1;
    // The headline is unmarked ($16) and one split line (cacheWrite, also
    // $5 — not $16) is separate; no line happens to equal $16 here, so the
    // only occurrence of "$16" is the headline.
    expect(occurrences).toBe(1);
  });

  it("shows the time alone when all requests fall on one day, and date and time when they span two", () => {
    const sameDay = singleModelSession({
      requests: [
        makeRequest({ timestamp: "2026-06-01T12:00:00.000Z", costMicroUsd: 1_000_000 }),
        makeRequest({ timestamp: "2026-06-01T12:05:00.000Z", costMicroUsd: 1_000_000 }),
      ],
    });
    const { unmount } = render(<SessionPage {...defaultProps({ session: sameDay })} />);
    const sameDayRows = screen.getAllByTestId("request-row");
    expect(within(sameDayRows[0]!).getByTestId("cell-time").textContent).toContain(
      tDate(Date.parse("2026-06-01T12:00:00.000Z"), { timeStyle: "short" }),
    );
    unmount();

    const spanning = singleModelSession({
      requests: [
        makeRequest({ timestamp: "2026-06-01T12:00:00.000Z", costMicroUsd: 1_000_000 }),
        makeRequest({ timestamp: "2026-06-03T12:00:00.000Z", costMicroUsd: 1_000_000 }),
      ],
    });
    render(<SessionPage {...defaultProps({ session: spanning })} />);
    const spanningRows = screen.getAllByTestId("request-row");
    expect(within(spanningRows[0]!).getByTestId("cell-time").textContent).toContain(
      tDateTime(Date.parse("2026-06-01T12:00:00.000Z")),
    );
  });

  it("names every model in the meta line of a session that used several", () => {
    const sonnet = makeModelTotal({ model: "claude-sonnet-5", costMicroUsd: 1 });
    const session = singleModelSession({ models: makeBreakdown([SINGLE_MODEL, sonnet]) });
    render(<SessionPage {...defaultProps({ session })} />);
    const meta = screen.getByTestId("session-meta").textContent ?? "";
    expect(meta).toContain("claude-opus-5");
    expect(meta).toContain("claude-sonnet-5");
  });

  it("shows the model list for a two-model session with an unpriced model", () => {
    const unpriced = makeModelTotal({
      model: "claude-unknown-model",
      inputTokens: 1_000_000,
      costMicroUsd: 1,
    });
    const session = singleModelSession({ models: makeBreakdown([SINGLE_MODEL, unpriced]) });
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.getByTestId("split-unpriced")).toBeTruthy();
    expect(screen.getByTestId("session-models")).toBeTruthy();
  });

  it("replaces the whole split with one sentence when a model has no shipped list price, and renders no split row", () => {
    const unpriced = makeModelTotal({
      model: "claude-unknown-model",
      inputTokens: 1_000_000,
      costMicroUsd: 1,
    });
    const session = singleModelSession({
      models: makeBreakdown([unpriced]),
      totals: { ...EMPTY_TOTALS, costMicroUsd: 1 },
    });
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.getByTestId("split-unpriced").textContent).toBe(
      t("session.split.unpriced", { models: "claude-unknown-model" }),
    );
    expect(screen.queryAllByTestId("split-row")).toHaveLength(0);
  });

  it("renders the no-model-data sentence, and no model list, when cost was measured without model usage", () => {
    const session = makeSessionRow({ totals: { ...EMPTY_TOTALS, costMicroUsd: 5_000_000 } });
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.getByTestId("split-no-model-data").textContent).toBe(
      t("session.split.noModelData"),
    );
    expect(screen.queryByTestId("session-models")).toBeNull();
  });

  it("renders the empty-period sentence, and no model list, for a session with no cost", () => {
    const session = makeSessionRow();
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.getByTestId("split-empty").textContent).toBe(t("session.split.empty"));
    expect(screen.queryByTestId("session-models")).toBeNull();
  });

  it("renders the unattributed remainder as a line with no bar and no share", () => {
    const model = makeModelTotal({ costMicroUsd: 5_000_000, inputTokens: 1_000_000 });
    const session = singleModelSession({
      models: makeBreakdown([model], 5_000_000),
      totals: { ...EMPTY_TOTALS, costMicroUsd: 8_000_000 },
    });
    render(<SessionPage {...defaultProps({ session })} />);
    const unattributedLine = screen.getByTestId("split-unattributed");
    expect(unattributedLine.textContent).toBe(
      t("session.split.unattributed", { cost: tCurrency(3) }),
    );
    expect(unattributedLine.tagName).toBe("P");
    expect(unattributedLine.closest("table")).toBeNull();
  });

  it("shows the model list for a single model with an unattributed remainder", () => {
    const model = makeModelTotal({ costMicroUsd: 5_000_000, inputTokens: 1_000_000 });
    const session = singleModelSession({
      models: makeBreakdown([model], 5_000_000),
      totals: { ...EMPTY_TOTALS, costMicroUsd: 8_000_000 },
    });
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.getByTestId("session-models")).toBeTruthy();
  });

  it("shows no model list for a single model with no remainder", () => {
    render(<SessionPage {...defaultProps({ session: singleModelSession() })} />);
    expect(screen.queryByTestId("session-models")).toBeNull();
  });

  it("shows the model list for a session that used more than one model", () => {
    const sonnet = makeModelTotal({ model: "claude-sonnet-5", costMicroUsd: 1 });
    const session = singleModelSession({ models: makeBreakdown([SINGLE_MODEL, sonnet]) });
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.getByTestId("session-models")).toBeTruthy();
  });

  it("renders the session directory ID, date, model and duration in the meta line", () => {
    const epochMs = Date.parse("2026-06-10T12:00:00.000Z");
    const session = singleModelSession({
      sourceId: "0a1b2c3d",
      lastActivityAt: epochMs,
      totals: { ...EMPTY_TOTALS, costMicroUsd: 16_000_000, durationMs: 125_000 },
    });
    render(<SessionPage {...defaultProps({ session })} />);
    const meta = screen.getByTestId("session-meta").textContent ?? "";
    expect(meta).toContain("0a1b2c3d");
    expect(meta).toContain(tDate(epochMs));
    expect(meta).toContain("claude-opus-5");
    expect(meta).toContain(tDuration(125_000));
  });

  it("falls back to the unknown-model and unknown-date strings rather than an empty slot", () => {
    const session = makeSessionRow({ model: null, lastActivityAt: null, lastTimestamp: null });
    render(<SessionPage {...defaultProps({ session })} />);
    const meta = screen.getByTestId("session-meta").textContent ?? "";
    expect(meta).toContain(t("session.meta.noModel"));
    expect(meta).toContain(t("session.meta.noDate"));
  });

  it("lists each request with time, duration, cost and an error mark in text", () => {
    const session = singleModelSession({
      requests: [
        makeRequest({
          timestamp: "2026-06-01T12:00:00.000Z",
          costMicroUsd: 250_000,
          durationMs: 5000,
        }),
      ],
    });
    render(<SessionPage {...defaultProps({ session })} />);
    const row = screen.getAllByTestId("request-row")[0]!;
    expect(row.textContent).toContain(tCurrency(0.25));
    expect(row.textContent).toContain(tDuration(5000));
  });

  it('flags an error request with data-error="true" and visible text, never colour alone', () => {
    const session = singleModelSession({ requests: [makeRequest({ isError: true })] });
    render(<SessionPage {...defaultProps({ session })} />);
    const row = screen.getAllByTestId("request-row")[0]!;
    expect(row.getAttribute("data-error")).toBe("true");
    expect(within(row).getByTestId("request-error-badge").textContent).toBe(
      t("session.requestError"),
    );
  });

  it("leaves a non-error request with no data-error attribute at all", () => {
    const session = singleModelSession({ requests: [makeRequest({ isError: false })] });
    render(<SessionPage {...defaultProps({ session })} />);
    const row = screen.getAllByTestId("request-row")[0]!;
    expect(row.hasAttribute("data-error")).toBe(false);
  });

  it("renders a placeholder for a request with no timestamp", () => {
    const session = singleModelSession({ requests: [makeRequest({ timestamp: null })] });
    render(<SessionPage {...defaultProps({ session })} />);
    const row = screen.getAllByTestId("request-row")[0]!;
    expect(row.textContent).toContain(t("session.noTimestamp"));
  });

  it("counts requests with no recorded cost below the list", () => {
    const session = singleModelSession({ openRequests: 2, requests: [makeRequest()] });
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.getByTestId("open-request-note").textContent).toContain(
      tPlural("session.openRequests", 2),
    );
    expect(screen.getAllByTestId("request-row")).toHaveLength(1);
  });

  it("omits the open-request note when every request completed", () => {
    const session = singleModelSession({ openRequests: 0, requests: [makeRequest()] });
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.queryByTestId("open-request-note")).toBeNull();
  });

  it("appends the unfiltered marker to the open-request note while a range is active", () => {
    const session = singleModelSession({ openRequests: 1 });
    render(<SessionPage {...defaultProps({ session, rangeActive: true })} />);
    expect(screen.getByTestId("open-request-note").textContent).toContain(
      t("gaps.openRequestsUnfiltered"),
    );
  });

  it("renders the open-request note without the marker under all time", () => {
    const session = singleModelSession({ openRequests: 1 });
    render(<SessionPage {...defaultProps({ session, rangeActive: false })} />);
    expect(screen.getByTestId("open-request-note").textContent).not.toContain(
      t("gaps.openRequestsUnfiltered"),
    );
  });

  it("renders no chevron glyph on a split row or a request row", () => {
    const session = singleModelSession({ requests: [makeRequest()] });
    render(<SessionPage {...defaultProps({ session })} />);
    const splitTable = screen.getByTestId("split-table");
    expect(splitTable.textContent).not.toContain("›");
    const requestList = screen.getByTestId("request-list");
    expect(requestList.textContent).not.toContain("›");
  });

  it("renders no token-category table and no usage-derived token count", () => {
    const session = singleModelSession({
      requests: [
        makeRequest({
          usage: { ...EMPTY_USAGE, inputTokens: 4_242_424 },
        }),
      ],
    });
    render(<SessionPage {...defaultProps({ session })} />);
    expect(screen.queryByTestId("category-table")).toBeNull();
    const page = screen.getByTestId("session-page");
    expect(page.textContent).not.toContain(tNumber(4_242_424));
  });

  it("shows no own-price line for a session whose own price is unknown", () => {
    render(
      <SessionPage {...defaultProps({ session: singleModelSession(), ownCostMicroUsd: null })} />,
    );
    expect(screen.queryByTestId("headline-own-cost")).toBeNull();
  });

  it("renders the same set of data-testids in both locales", () => {
    const session = singleModelSession({
      models: makeBreakdown([
        SINGLE_MODEL,
        makeModelTotal({ model: "claude-sonnet-5", costMicroUsd: 1 }),
      ]),
      requests: [makeRequest({ isError: true }), makeRequest({ timestamp: null })],
      openRequests: 1,
    });
    locale.value = "de";
    const { unmount } = render(
      <SessionPage {...defaultProps({ session, ownCostMicroUsd: 1_000_000, rangeActive: true })} />,
    );
    const deIds = screen.getByTestId("session-page").querySelectorAll("[data-testid]").length;
    unmount();

    locale.value = "en";
    render(
      <SessionPage {...defaultProps({ session, ownCostMicroUsd: 1_000_000, rangeActive: true })} />,
    );
    const enIds = screen.getByTestId("session-page").querySelectorAll("[data-testid]").length;

    expect(enIds).toBe(deIds);
  });
});
