import { fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "../i18n/index.js";
import { locale } from "../state/app-state.js";
import { EMPTY_TOTALS } from "../model/totals.js";
import type { CostTotals, SessionRow } from "../model/report-types.js";
import { SessionList, SessionOrderToggle, VISIBLE_SESSION_LIMIT } from "./session-list.js";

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

const NOOP = () => {};

function manySessions(count: number): SessionRow[] {
  return Array.from({ length: count }, (_, i) =>
    sessionRow({
      sessionId: `s${i}`,
      title: `Session ${i}`,
      totals: totalsOf({ costMicroUsd: 1 }),
    }),
  );
}

function renderList(overrides: Partial<Parameters<typeof SessionList>[0]> = {}) {
  return render(
    <SessionList
      groupKey="g1"
      groupLabel="Group One"
      sessions={[]}
      showAll={false}
      onShowAll={NOOP}
      onOpen={NOOP}
      showFolder={false}
      {...overrides}
    />,
  );
}

describe("SessionList", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("shows the first eight sessions and the show-all action", () => {
    renderList({ sessions: manySessions(10) });
    expect(screen.getAllByTestId("session-row")).toHaveLength(VISIBLE_SESSION_LIMIT);
    expect(screen.getByTestId("session-show-all")).toBeTruthy();
  });

  it("shows no show-all action for exactly eight sessions", () => {
    renderList({ sessions: manySessions(8) });
    expect(screen.getAllByTestId("session-row")).toHaveLength(8);
    expect(screen.queryByTestId("session-show-all")).toBeNull();
  });

  it("shows nine rows and no action after show-all", () => {
    renderList({ sessions: manySessions(9), showAll: true });
    expect(screen.getAllByTestId("session-row")).toHaveLength(9);
    expect(screen.queryByTestId("session-show-all")).toBeNull();
  });

  it("a row shows title, last-activity date, bar and cost, and nothing else", () => {
    const session = sessionRow({
      sessionId: "s1",
      title: "My Session",
      lastActivityAt: Date.UTC(2026, 0, 15, 12),
      totals: totalsOf({ costMicroUsd: 2_500_000 }),
    });
    renderList({ sessions: [session] });
    expect(screen.getByTestId("cell-title").textContent).toContain("My Session");
    expect(screen.getByTestId("cell-last-activity")).toBeTruthy();
    expect(screen.getByTestId("cell-cost")).toBeTruthy();
    expect(screen.queryByTestId("cell-requests")).toBeNull();
    expect(screen.queryByTestId("cell-output-tokens")).toBeNull();
    expect(screen.queryByTestId("cell-duration")).toBeNull();
  });

  it("an untitled session's button is named by its directory id", () => {
    const session = sessionRow({ sessionId: "abc123", title: "" });
    renderList({ sessions: [session] });
    expect(screen.getByTestId("session-open").textContent).toContain("abc123");
  });

  it("a session with neither manifest activity nor a timestamp shows the no-activity text", () => {
    const session = sessionRow({ sessionId: "s1", lastActivityAt: null, lastTimestamp: null });
    renderList({ sessions: [session] });
    expect(screen.getByTestId("cell-last-activity").textContent).toBe(t("session.noActivity"));
  });

  it("archived and partial markings are both text and both inside the open button", () => {
    const session = sessionRow({
      sessionId: "s1",
      isArchived: true,
      isPartial: true,
      excludedRequests: 1,
      totals: totalsOf({ requests: 2 }),
    });
    renderList({ sessions: [session] });
    const button = screen.getByTestId("session-open");
    expect(button.querySelector('[data-testid="archived-badge"]')).toBeTruthy();
    expect(button.querySelector('[data-testid="partial-badge"]')).toBeTruthy();
  });

  it("showFolder false renders no folder text even for a session that has one", () => {
    const session = sessionRow({
      sessionId: "s1",
      folder: {
        kind: "folders",
        key: "/x",
        folders: [{ path: "/x", display: "x", kind: "local" }],
      },
    });
    renderList({ sessions: [session], showFolder: false });
    expect(screen.queryByTestId("session-folder")).toBeNull();
  });

  it("showFolder true renders the folder basename and keeps the absolute path out of the button's textContent", () => {
    const session = sessionRow({
      sessionId: "s1",
      folder: {
        kind: "folders",
        key: "/Users/e2e/project",
        folders: [{ path: "/Users/e2e/project", display: "project", kind: "local" }],
      },
    });
    renderList({ sessions: [session], showFolder: true });
    const button = screen.getByTestId("session-open");
    expect(button.textContent).toContain("project");
    expect(button.textContent).not.toContain("/Users/e2e/project");
  });

  it("the folder path is on a title attribute and is not part of the accessible name", () => {
    const session = sessionRow({
      sessionId: "s1",
      folder: {
        kind: "folders",
        key: "/Users/e2e/project",
        folders: [{ path: "/Users/e2e/project", display: "project", kind: "local" }],
      },
    });
    renderList({ sessions: [session], showFolder: true });
    const titled = screen.getByTestId("session-open").querySelector("[title]");
    expect(titled?.getAttribute("title")).toBe("/Users/e2e/project");
  });

  it("a network-drive folder carries the badge", () => {
    const session = sessionRow({
      sessionId: "s1",
      folder: {
        kind: "folders",
        key: "//nas/share",
        folders: [{ path: "//nas/share", display: "share", kind: "network-drive" }],
      },
    });
    renderList({ sessions: [session], showFolder: true });
    expect(screen.getByTestId("network-drive-badge")).toBeTruthy();
  });

  it("renders identical data-testids in both locales", () => {
    const session = sessionRow({ sessionId: "s1", title: "Alpha" });
    locale.value = "de";
    const { unmount } = renderList({ sessions: [session] });
    const deIds = Array.from(document.querySelectorAll("[data-testid]")).map((el) =>
      el.getAttribute("data-testid"),
    );
    unmount();

    locale.value = "en";
    renderList({ sessions: [session] });
    const enIds = Array.from(document.querySelectorAll("[data-testid]")).map((el) =>
      el.getAttribute("data-testid"),
    );
    expect(enIds).toEqual(deIds);
  });
});

describe("SessionOrderToggle", () => {
  it("names the inactive order and calls onOrder with it", () => {
    const onOrder = vi.fn();
    render(<SessionOrderToggle order="cost" onOrder={onOrder} />);
    const button = screen.getByTestId("session-order");
    expect(button.textContent).toContain(t("session.order.cost"));
    fireEvent.click(button);
    expect(onOrder).toHaveBeenCalledWith("recent");
  });

  it("announces the action via aria-label, naming the order it switches to", () => {
    render(<SessionOrderToggle order="recent" onOrder={NOOP} />);
    const button = screen.getByTestId("session-order");
    expect(button.getAttribute("aria-label")).toBe(
      t("session.orderChange", { order: t("session.order.cost") }),
    );
  });
});
