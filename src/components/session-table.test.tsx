import { render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "../i18n/index.js";
import { locale } from "../state/app-state.js";
import { EMPTY_TOTALS } from "../model/totals.js";
import type { CostTotals, SessionRow } from "../model/report-types.js";
import { SessionTable } from "./session-table.js";
import { formatCurrency, formatPercent } from "../i18n/format.js";
import type { SessionRecomputation } from "../model/recompute.js";

/**
 * The element's text with every `visually-hidden` alternative stripped —
 * i.e. what a sighted reader sees (LEARNINGS: `toContain` would silently
 * widen an exact-equality assertion to "somewhere in here").
 */
function visibleText(element: Element): string {
  const clone = element.cloneNode(true) as Element;
  for (const hidden of Array.from(clone.querySelectorAll(".visually-hidden"))) {
    hidden.remove();
  }
  return clone.textContent ?? "";
}

function totalsOf(partial: Partial<CostTotals>): CostTotals {
  return {
    ...EMPTY_TOTALS,
    ...partial,
    tokens: { ...EMPTY_TOTALS.tokens, ...partial.tokens },
  };
}

function sessionRow(partial: Partial<SessionRow> & Pick<SessionRow, "sessionId">): SessionRow {
  return {
    sourceId: partial.sessionId,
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
    models: { models: [], costMicroUsd: 0 },
    requests: [],
    toolUses: [],
    excludedRequests: 0,
    isPartial: false,
    ...partial,
  };
}

const NOOP_SORT = () => {};
const NOOP_OPEN = () => {};

function renderTable(
  sessions: readonly SessionRow[],
  overrides: Partial<{
    onOpen: (id: string) => void;
    showFolder: boolean;
    sessionRecomputations: ReadonlyMap<string, SessionRecomputation> | null;
  }> = {},
) {
  return render(
    <SessionTable
      groupKey="p1"
      groupLabel="Project One"
      sessions={sessions}
      sortField="cost"
      sortDirection="desc"
      onSort={NOOP_SORT}
      onOpen={overrides.onOpen ?? NOOP_OPEN}
      showFolder={overrides.showFolder ?? false}
      sessionRecomputations={overrides.sessionRecomputations ?? null}
    />,
  );
}

describe("SessionTable", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("renders one row per session in the order given, and never re-sorts", () => {
    const sessions = [
      sessionRow({ sessionId: "s1", title: "First" }),
      sessionRow({ sessionId: "s2", title: "Second" }),
    ];
    renderTable(sessions);
    const rows = screen.getAllByTestId("session-row");
    expect(rows.map((r) => r.getAttribute("data-session-id"))).toEqual(["s1", "s2"]);
  });

  it("marks an archived session with a text badge, not colour alone", () => {
    const sessions = [sessionRow({ sessionId: "s1", isArchived: true })];
    renderTable(sessions);
    expect(screen.getByTestId("archived-badge")).toBeTruthy();
    expect(screen.getByTestId("session-row").getAttribute("data-archived")).toBe("true");
  });

  it("a row's open button calls onOpen with the session id", () => {
    const onOpen = vi.fn();
    const sessions = [sessionRow({ sessionId: "s1" })];
    renderTable(sessions, { onOpen });
    screen.getByTestId("session-open").click();
    expect(onOpen).toHaveBeenCalledWith("s1");
  });

  it("an untitled session's button is named by its directory id", () => {
    const sessions = [sessionRow({ sessionId: "abc123", title: "" })];
    renderTable(sessions);
    const button = screen.getByTestId("session-open");
    expect(button.textContent).toContain("abc123");
  });

  it("the archived and partial badges are inside the row's open button", () => {
    const sessions = [
      sessionRow({
        sessionId: "s1",
        isArchived: true,
        isPartial: true,
        totals: totalsOf({ requests: 2 }),
        excludedRequests: 1,
      }),
    ];
    renderTable(sessions);
    const button = screen.getByTestId("session-open");
    expect(button.querySelector('[data-testid="archived-badge"]')).toBeTruthy();
    expect(button.querySelector('[data-testid="partial-badge"]')).toBeTruthy();
  });

  it("showFolder false renders no folder text even for a session that has one", () => {
    const sessions = [
      sessionRow({
        sessionId: "s1",
        folder: {
          kind: "folders",
          key: "k",
          folders: [{ display: "notes", path: "/home/me/notes", kind: "local" }],
        },
      }),
    ];
    renderTable(sessions, { showFolder: false });
    expect(screen.queryByTestId("session-folder")).toBeNull();
  });

  it("showFolder true renders the folder basename and keeps the absolute path out of the button's textContent", () => {
    const sessions = [
      sessionRow({
        sessionId: "s1",
        folder: {
          kind: "folders",
          key: "k",
          folders: [{ display: "notes", path: "/home/me/notes", kind: "local" }],
        },
      }),
    ];
    renderTable(sessions, { showFolder: true });
    const button = screen.getByTestId("session-open");
    expect(visibleText(button)).toContain("notes");
    expect(button.textContent).not.toContain("/home/me/notes");
  });

  it("the folder path is on a title attribute and is not part of the button's accessible name", () => {
    const sessions = [
      sessionRow({
        sessionId: "s1",
        folder: {
          kind: "folders",
          key: "k",
          folders: [{ display: "notes", path: "/home/me/notes", kind: "local" }],
        },
      }),
    ];
    renderTable(sessions, { showFolder: true });
    const button = screen.getByTestId("session-open");
    expect(button.hasAttribute("aria-label")).toBe(false);
    const titled = button.querySelector("[title]");
    expect(titled?.getAttribute("title")).toBe("/home/me/notes");
  });

  it("a network-drive folder carries the badge", () => {
    const sessions = [
      sessionRow({
        sessionId: "s1",
        folder: {
          kind: "folders",
          key: "k",
          folders: [{ display: "share", path: "//nas/share", kind: "network-drive" }],
        },
      }),
    ];
    renderTable(sessions, { showFolder: true });
    expect(screen.getByTestId("network-drive-badge")).toBeTruthy();
  });

  it("a session with no connected folder renders no folder element", () => {
    const sessions = [sessionRow({ sessionId: "s1", folder: { kind: "none" } })];
    renderTable(sessions, { showFolder: true });
    expect(screen.queryByTestId("session-folder")).toBeNull();
  });

  it("uses the session id as the title cell of an untitled session (visible text)", () => {
    const sessions = [sessionRow({ sessionId: "abc123", title: "" })];
    renderTable(sessions);
    expect(visibleText(screen.getByTestId("cell-title"))).toContain("abc123");
  });

  it("sets aria-sort on the active column only", () => {
    const sessions = [sessionRow({ sessionId: "s1" })];
    render(
      <SessionTable
        groupKey="p1"
        groupLabel="Project One"
        sessions={sessions}
        sortField="requests"
        sortDirection="asc"
        onSort={NOOP_SORT}
        onOpen={NOOP_OPEN}
        showFolder={false}
      />,
    );
    const headers = screen.getByTestId("session-table").querySelectorAll("thead th");
    const sorts = [...headers].map((h) => h.getAttribute("aria-sort"));
    // title, requests, cost, output-tokens, cache-read, duration, last-activity
    expect(sorts[1]).toBe("ascending");
    expect(sorts.filter((s) => s === "ascending")).toHaveLength(1);
  });

  it("calls onSort with the field of the clicked header", () => {
    const onSort = vi.fn();
    const sessions = [sessionRow({ sessionId: "s1" })];
    render(
      <SessionTable
        groupKey="p1"
        groupLabel="Project One"
        sessions={sessions}
        sortField="cost"
        sortDirection="desc"
        onSort={onSort}
        onOpen={NOOP_OPEN}
        showFolder={false}
      />,
    );
    screen.getByTestId("sort-duration").click();
    expect(onSort).toHaveBeenCalledWith("duration");
  });

  it("renders identical data-testids in German and in English", () => {
    const sessions = [sessionRow({ sessionId: "s1" })];
    locale.value = "de";
    const { unmount } = renderTable(sessions);
    const deIds = screen.getByTestId("session-row").querySelectorAll("[data-testid]").length;
    unmount();
    locale.value = "en";
    renderTable(sessions);
    const enIds = screen.getByTestId("session-row").querySelectorAll("[data-testid]").length;
    expect(enIds).toBe(deIds);
  });
});

describe("SessionTable — own-price column (S16)", () => {
  const sessions = [sessionRow({ sessionId: "s1", totals: totalsOf({ costMicroUsd: 1_000_000 }) })];

  it("renders no secondary line at all when no own price is configured", () => {
    renderTable(sessions, { sessionRecomputations: null });
    expect(screen.queryByTestId("cell-cost-own")).toBeNull();
  });

  it("renders the own figure and a signed deviation per session", () => {
    const map = new Map<string, SessionRecomputation>([
      [
        "s1",
        {
          models: [],
          costMicroUsd: 900_000,
          listCostMicroUsd: 1_000_000,
          scopeListCostMicroUsd: 1_000_000,
          deviationMicroUsd: -100_000,
          deviationRatio: -0.1,
          excluded: { sessions: 0, models: [], listCostMicroUsd: 0 },
          bracket: null,
          bracketUnavailableModels: [],
          webSearchRequests: 0,
          isEmpty: false,
          sessionExcluded: false,
        },
      ],
    ]);
    renderTable(sessions, { sessionRecomputations: map });
    const cell = screen.getByTestId("cell-cost-own");
    expect(cell.textContent).toContain(formatCurrency("en", 0.9));
    expect(cell.textContent).toContain(formatPercent("en", -0.1, { signDisplay: "exceptZero" }));
  });

  it("marks an excluded session instead of showing a zero-formatted figure", () => {
    const map = new Map<string, SessionRecomputation>([
      [
        "s1",
        {
          models: [],
          costMicroUsd: 0,
          listCostMicroUsd: 0,
          scopeListCostMicroUsd: 1_000_000,
          deviationMicroUsd: 0,
          deviationRatio: null,
          excluded: { sessions: 1, models: ["model-x"], listCostMicroUsd: 1_000_000 },
          bracket: null,
          bracketUnavailableModels: [],
          webSearchRequests: 0,
          isEmpty: true,
          sessionExcluded: true,
        },
      ],
    ]);
    renderTable(sessions, { sessionRecomputations: map });
    const cell = screen.getByTestId("cell-cost-own");
    expect(visibleText(cell)).toBe(t("session.costOwnNotComputable"));
    expect(cell.textContent).not.toContain(formatCurrency("en", 0));
  });
});
