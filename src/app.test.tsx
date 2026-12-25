/**
 * S16c §7.1: `app.tsx`'s routing over the four locations (start, project,
 * session, prices), the back-link rules (§4.5), the missing/ambiguous/
 * empty-period states (§4.3, §4.4), and the NFR-11 focus-on-navigation rule.
 *
 * `services/filesystem.js`, `services/discovery.js` and `services/scan.js`
 * are mocked at the module boundary, exactly as in `state/app-state.test.ts`
 * — `App`'s mount effect calls `runScan()`, which must not touch a real
 * filesystem here, and the scan mock never settles (LEARNINGS: a test file
 * that renders the whole app inherits every child's async side effects).
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vi } from "vitest";
import { act } from "preact/test-utils";

vi.mock("./services/filesystem.js", () => ({
  createFileSystem: vi.fn(async () => ({ kind: "fake" }) as never),
}));
vi.mock("./services/discovery.js", () => ({
  discover: vi.fn(async () => ({
    roots: [],
    searched: [],
    profiles: [],
    sessions: [],
    accountCount: 0,
    profileCount: 0,
    problems: [],
  })),
}));
vi.mock("./services/scan.js", () => ({
  scanDiscovery: vi.fn(() => new Promise(() => {})),
}));

import { App } from "./app.js";
import { t, tNumber } from "./i18n/index.js";
import { translate } from "./i18n/translate.js";
import { ALL_TIME, type DateRange } from "./model/date-range.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "./model/totals.js";
import type { GroupRow, Report, SessionRow } from "./model/report-types.js";
import * as appState from "./state/app-state.js";

function makeSession(overrides: Partial<SessionRow> = {}): SessionRow {
  return {
    sessionId: "sess1",
    sourceId: "sess1",
    title: "A session",
    hasManifest: true,
    isArchived: false,
    isStarred: false,
    // Matches the default group's key ("p1") so a session's LIVE project
    // (§4.5) agrees with the group it is fixtured under, unless a test
    // deliberately overrides it to exercise the "live wins over carried" rule.
    project: { kind: "named", spaceId: "p1", name: "Project One" },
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

function makeGroup(overrides: Partial<GroupRow> = {}): GroupRow {
  const sessions = overrides.sessions ?? [makeSession()];
  return {
    key: "p1",
    label: { kind: "project", project: { kind: "named", spaceId: "p1", name: "Project One" } },
    sessions,
    sessionCount: sessions.length,
    totals: EMPTY_TOTALS,
    models: EMPTY_MODEL_BREAKDOWN,
    partialSessions: 0,
    ...overrides,
  };
}

function makeReport(overrides: Partial<Report> = {}): Report {
  const group = makeGroup();
  return {
    sessions: group.sessions,
    projectGroups: [group],
    totals: EMPTY_TOTALS,
    models: EMPTY_MODEL_BREAKDOWN,
    undated: { requests: 0, costMicroUsd: 0 },
    gaps: {
      openRequests: 0,
      sessionsWithoutManifest: 0,
      costMicroUsdWithoutManifest: 0,
      archivedSessions: 0,
    },
    problems: [],
    range: ALL_TIME,
    excluded: { sessions: 0, requests: 0, costMicroUsd: 0, undatedRequests: 0 },
    ...overrides,
  };
}

/**
 * `App`'s mount effect fires `runScan()`, which sets `scanState` to
 * "scanning" synchronously as its first statement — before this helper can
 * do anything about it. The mocked `scanDiscovery` never settles (so a
 * leftover scan cannot leak state into another test), so a test that needs
 * the "not scanning" branches must force `scanState` back to "done" AFTER
 * mount and flush the resulting re-render through `act`, which — unlike a
 * raw signal write — flushes Preact's scheduled update synchronously.
 */
function renderDone() {
  const result = render(<App />);
  act(() => {
    appState.scanState.value = "done";
  });
  return result;
}

function resetSignals(): void {
  appState.locale.value = "en";
  appState.report.value = makeReport();
  appState.scanState.value = "done";
  appState.openStart();
  appState.setRangePreset("all");
}

describe("App — routing (S16c)", () => {
  beforeEach(() => {
    resetSignals();
  });

  afterEach(() => {
    resetSignals();
  });

  it("clicking a project row opens that project's page", () => {
    render(<App />);
    screen.getByTestId("group-open").click();
    expect(appState.page.value).toEqual({ kind: "project", projectKey: "p1" });
  });

  it("clicking a session row opens that session's page", () => {
    appState.openProject("p1");
    render(<App />);
    screen.getByTestId("session-open").click();
    expect(appState.page.value).toEqual({ kind: "session", sessionId: "sess1", projectKey: "p1" });
  });

  it("the project page's back link returns to the start page", () => {
    appState.openProject("p1");
    render(<App />);
    screen.getByTestId("back-link").click();
    expect(appState.page.value).toEqual({ kind: "start" });
  });

  it("the session page's back link returns to the project it was opened from", () => {
    appState.openSession("sess1", "p1");
    render(<App />);
    screen.getByTestId("back-link").click();
    expect(appState.page.value).toEqual({ kind: "project", projectKey: "p1" });
  });

  it("back from a session opens its project page on the list tab", () => {
    appState.openSession("sess1", "p1");
    appState.setReportTab("models");
    render(<App />);
    screen.getByTestId("back-link").click();
    expect(appState.reportTab.value).toBe("list");
  });

  it("focus moves to the new page's heading on navigation and not on first mount", async () => {
    render(<App />);
    expect(document.activeElement).not.toBe(screen.getByTestId("page-heading"));

    screen.getByTestId("group-open").click();

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("page-heading"));
    });
  });

  it("a project page whose group is absent from the report shows the missing state and no cost figure", () => {
    appState.openProject("does-not-exist");
    renderDone();
    expect(screen.getByTestId("page-missing")).toBeTruthy();
    expect(screen.queryByTestId("headline-cost")).toBeNull();
  });

  it("a session page whose session is absent shows the missing state and no cost figure", () => {
    appState.openSession("does-not-exist", "p1");
    renderDone();
    expect(screen.getByTestId("page-missing")).toBeTruthy();
    expect(screen.queryByTestId("headline-cost")).toBeNull();
  });

  it("an ambiguous session id shows the ambiguous state and no figures", () => {
    const dup1 = makeSession({ sessionId: "dup" });
    const dup2 = makeSession({ sessionId: "dup" });
    const group = makeGroup({ sessions: [dup1, dup2], sessionCount: 2 });
    appState.report.value = makeReport({
      sessions: [dup1, dup2],
      projectGroups: [group],
    });
    appState.openSession("dup", "p1");
    render(<App />);
    expect(screen.getByTestId("page-missing").textContent).toBe(
      t("session.ambiguous", { count: tNumber(2) }),
    );
    expect(screen.queryByTestId("headline-cost")).toBeNull();
  });

  it("the missing message is the all-time wording under ALL_TIME and the period wording under a bounded range", () => {
    appState.openProject("does-not-exist");
    const { unmount } = renderDone();
    expect(screen.getByTestId("page-missing").textContent).toBe(t("project.missingAll"));
    unmount();

    const bounded: DateRange = {
      fromMs: Date.UTC(2026, 0, 1),
      toMs: Date.UTC(2026, 1, 1),
    };
    appState.report.value = makeReport({ range: bounded });
    renderDone();
    expect(screen.getByTestId("page-missing").textContent).not.toBe(t("project.missingAll"));
  });

  // S16f review: the missing-project sentence used `rangeLabel` (a day span)
  // while the app bar's period button used `periodButtonLabel` (the month
  // name), so a missing project could name the same period two different
  // ways. Mounting with a month preset and reading both live DOM nodes is
  // what catches that leftover disagreement.
  it("names the period in the missing-project sentence exactly as the period menu's button does", () => {
    appState.setRangePreset("thisMonth");
    appState.report.value = makeReport({ range: appState.activeRange.value });
    appState.openProject("does-not-exist");
    renderDone();
    const buttonText = screen.getByTestId("period-button").textContent ?? "";
    expect(buttonText.length).toBeGreaterThan(0);
    expect(screen.getByTestId("page-missing").textContent).toContain(buttonText);
  });

  it("names the period in the missing-session sentence exactly as the period menu's button does", () => {
    appState.setRangePreset("thisMonth");
    appState.report.value = makeReport({ range: appState.activeRange.value });
    appState.openSession("does-not-exist", "p1");
    renderDone();
    const buttonText = screen.getByTestId("period-button").textContent ?? "";
    expect(buttonText.length).toBeGreaterThan(0);
    expect(screen.getByTestId("page-missing").textContent).toContain(buttonText);
  });

  it("uses the all-time sentence when the range is all time", () => {
    appState.openProject("does-not-exist");
    renderDone();
    expect(screen.getByTestId("page-missing").textContent).toBe(t("project.missingAll"));
  });

  it("renders the session page on a session location and no session detail anywhere", () => {
    appState.openSession("sess1", "p1");
    renderDone();
    expect(screen.getByTestId("session-page")).toBeTruthy();
    expect(screen.queryByTestId("session-detail")).toBeNull();
  });

  it("the session page's back link follows the session's current project, not the one it was opened from", () => {
    const liveGroup = makeGroup({
      key: "live-project",
      label: { kind: "project", project: { kind: "named", spaceId: "live", name: "Live Project" } },
      // The back-link key comes from the session's own `project` field
      // (§4.5), not the group's label — so the fixture's spaceId has to
      // match the group's key ("live-project") for findGroup to resolve it.
      sessions: [
        makeSession({
          project: { kind: "named", spaceId: "live-project", name: "Live Project" },
        }),
      ],
    });
    appState.report.value = makeReport({
      sessions: liveGroup.sessions,
      projectGroups: [liveGroup],
    });
    // Carried key says "old-project", but the session's live row belongs to
    // "live-project" — the live lookup must win (§4.5).
    appState.openSession("sess1", "old-project");
    render(<App />);
    screen.getByTestId("back-link").click();
    expect(appState.page.value).toEqual({ kind: "project", projectKey: "live-project" });
  });

  it("the back link falls back to the carried project key when the session is gone", () => {
    appState.openSession("does-not-exist", "p1");
    render(<App />);
    screen.getByTestId("back-link").click();
    expect(appState.page.value).toEqual({ kind: "project", projectKey: "p1" });
  });

  it("the back link is named generically when its target project is absent from the report", () => {
    appState.openSession("does-not-exist", "does-not-exist-either");
    render(<App />);
    expect(screen.getByTestId("back-link").textContent).toBe(
      t("nav.backToProject", { name: t("project.heading") }),
    );
  });

  it("a project page shows the empty state, not the missing state, before the first report exists", () => {
    appState.report.value = null;
    appState.openProject("p1");
    render(<App />);
    expect(screen.getByTestId("empty-state")).toBeTruthy();
    expect(screen.queryByTestId("page-missing")).toBeNull();
  });

  it("a project page shows the empty state, not the missing state, when the scan finished with no groups and nothing was excluded", () => {
    appState.report.value = makeReport({ projectGroups: [], sessions: [] });
    appState.openProject("p1");
    render(<App />);
    expect(screen.getByTestId("empty-state")).toBeTruthy();
    expect(screen.queryByTestId("page-missing")).toBeNull();
  });

  it("a project page with no data at all still has a back link (S16c handover, S16d D10)", () => {
    appState.report.value = null;
    appState.openProject("p1");
    render(<App />);
    expect(screen.getByTestId("empty-state")).toBeTruthy();
    expect(screen.getByTestId("back-link")).toBeTruthy();
  });

  it("a session page with no data at all still has a back link (D10)", () => {
    appState.report.value = null;
    appState.openSession("sess1", "p1");
    render(<App />);
    expect(screen.getByTestId("empty-state")).toBeTruthy();
    expect(screen.getByTestId("back-link")).toBeTruthy();
  });

  it("a rescan does not show the missing state for an open project the partial report has not reached yet", () => {
    appState.scanState.value = "scanning";
    appState.report.value = makeReport({ projectGroups: [], sessions: [] }); // partial, not yet containing p1
    // Not emptyPeriod (ALL_TIME), so it would fall into EmptyState normally,
    // but with a group that is simply not loaded yet under a bounded range
    // we expect the scanning view, never the missing sentence.
    const bounded: DateRange = { fromMs: Date.UTC(2026, 0, 1), toMs: Date.UTC(2026, 1, 1) };
    appState.report.value = makeReport({
      projectGroups: [],
      sessions: [],
      range: bounded,
      excluded: { sessions: 1, requests: 1, costMicroUsd: 0, undatedRequests: 0 },
    });
    appState.openProject("p1");
    render(<App />);
    expect(screen.queryByTestId("page-missing")).toBeNull();
    expect(screen.getByTestId("scan-running")).toBeTruthy();
  });

  it("an empty bounded period keeps the start page's heading and period control and shows one sentence instead of a figure", () => {
    const bounded: DateRange = { fromMs: Date.UTC(2026, 0, 1), toMs: Date.UTC(2026, 1, 1) };
    appState.report.value = makeReport({
      projectGroups: [],
      sessions: [],
      range: bounded,
      excluded: { sessions: 1, requests: 1, costMicroUsd: 0, undatedRequests: 0 },
    });
    renderDone();
    expect(screen.getByTestId("page-heading")).toBeTruthy();
    expect(screen.getByTestId("period-menu")).toBeTruthy();
    expect(screen.getByTestId("page-empty-period")).toBeTruthy();
    expect(screen.queryByTestId("headline-cost")).toBeNull();
  });

  // S16e review: the sentence used `rangeLabel` (a day span) while the app
  // bar's button used `periodButtonLabel` (the month name), so one empty
  // page named the same period two different ways. The claim is now a
  // cross-check between two live DOM nodes, not a re-derivation of either.
  it("the empty-period sentence names the period exactly as the menu button does", () => {
    for (const preset of ["thisMonth", "lastMonth", "thisQuarter"] as const) {
      appState.setRangePreset(preset);
      appState.report.value = makeReport({
        projectGroups: [],
        sessions: [],
        range: appState.activeRange.value,
        excluded: { sessions: 1, requests: 1, costMicroUsd: 0, undatedRequests: 0 },
      });
      const { unmount } = renderDone();
      const buttonText = screen.getByTestId("period-button").textContent ?? "";
      expect(buttonText.length).toBeGreaterThan(0);
      expect(screen.getByTestId("page-empty-period").textContent).toContain(buttonText);
      unmount();
    }
  });

  it("the German empty-period sentence stays grammatical for a bare preset name", () => {
    // "Für Dieses Quartal sind keine Kosten erfasst" is what splicing the
    // button's own label into the old sentence produced; the catalogue
    // quotes the period instead, which is grammatical for every label the
    // button can show.
    appState.locale.value = "de";
    appState.setRangePreset("thisQuarter");
    appState.report.value = makeReport({
      projectGroups: [],
      sessions: [],
      range: appState.activeRange.value,
      excluded: { sessions: 1, requests: 1, costMicroUsd: 0, undatedRequests: 0 },
    });
    renderDone();
    const quarter = translate("de", "range.thisQuarter");
    const sentence = screen.getByTestId("page-empty-period").textContent ?? "";
    expect(sentence).toContain(quarter);
    expect(sentence).not.toContain(`Für ${quarter}`);
  });

  it("the empty-period button clears the range and moves focus to the heading", async () => {
    const bounded: DateRange = { fromMs: Date.UTC(2026, 0, 1), toMs: Date.UTC(2026, 1, 1) };
    appState.report.value = makeReport({
      projectGroups: [],
      sessions: [],
      range: bounded,
      excluded: { sessions: 1, requests: 1, costMicroUsd: 0, undatedRequests: 0 },
    });
    renderDone();
    expect(screen.getByTestId("page-empty-period")).toBeTruthy();

    screen.getByTestId("empty-period-clear").click();
    expect(appState.rangePreset.value).toBe("all");

    // `clearRange()`'s `rebuildReport()` is a no-op without a real scan
    // (`scanInput` is null in this unit test, which never calls `runScan`);
    // simulate what a real rescan would land on, the same transition the
    // empty-period button exists for.
    act(() => {
      appState.report.value = makeReport({ range: ALL_TIME });
    });

    // Retrying, not a same-tick read (LEARNINGS: `render` is act-wrapped, a
    // click is not) — the button itself unmounts with the branch.
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("page-heading"));
    });
  });

  it("an empty bounded period shows the missing state on a project page and on a session page", () => {
    const bounded: DateRange = { fromMs: Date.UTC(2026, 0, 1), toMs: Date.UTC(2026, 1, 1) };
    appState.report.value = makeReport({
      projectGroups: [],
      sessions: [],
      range: bounded,
      excluded: { sessions: 1, requests: 1, costMicroUsd: 0, undatedRequests: 0 },
    });
    appState.openProject("p1");
    const { unmount } = renderDone();
    expect(screen.getByTestId("page-missing")).toBeTruthy();
    unmount();

    appState.openSession("sess1", "p1");
    renderDone();
    expect(screen.getByTestId("page-missing")).toBeTruthy();
  });

  it("a bounded period over genuinely empty data shows the empty state, not the empty-period sentence", () => {
    const bounded: DateRange = { fromMs: Date.UTC(2026, 0, 1), toMs: Date.UTC(2026, 1, 1) };
    appState.report.value = makeReport({
      projectGroups: [],
      sessions: [],
      range: bounded,
      excluded: { sessions: 0, requests: 0, costMicroUsd: 0, undatedRequests: 0 },
    });
    render(<App />);
    expect(screen.getByTestId("empty-state")).toBeTruthy();
    expect(screen.queryByTestId("page-empty-period")).toBeNull();
  });

  it("a project with zero cost but a session shows its page, not the missing state", () => {
    const group = makeGroup({ totals: EMPTY_TOTALS });
    appState.report.value = makeReport({ sessions: group.sessions, projectGroups: [group] });
    appState.openProject("p1");
    render(<App />);
    expect(screen.queryByTestId("page-missing")).toBeNull();
    expect(screen.getByTestId("headline-cost")).toBeTruthy();
  });

  it("a session with zero cost shows its page, not the missing state", () => {
    const session = makeSession({ sessionId: "sess1", totals: EMPTY_TOTALS });
    const group = makeGroup({ sessions: [session] });
    appState.report.value = makeReport({ sessions: [session], projectGroups: [group] });
    appState.openSession("sess1", "p1");
    render(<App />);
    expect(screen.queryByTestId("page-missing")).toBeNull();
    expect(screen.getByTestId("headline-cost")).toBeTruthy();
  });

  it("the project page's figures come from the group and the start page's from the report", () => {
    const groupA = makeGroup({
      key: "a",
      sessionCount: 2,
      totals: { ...EMPTY_TOTALS, costMicroUsd: 1_000_000 },
    });
    appState.report.value = makeReport({
      sessions: groupA.sessions,
      projectGroups: [groupA],
      totals: { ...EMPTY_TOTALS, costMicroUsd: 999_000_000 },
    });

    const { unmount } = render(<App />);
    expect(screen.getByTestId("headline-cost").textContent).toContain("999.00");
    unmount();

    appState.openProject("a");
    render(<App />);
    expect(screen.getByTestId("headline-cost").textContent).toContain("1.00");
  });

  it("settings returns to the project page it was opened from, with the Models tab still selected (D9)", () => {
    appState.openProject("p1");
    appState.setReportTab("models");
    renderDone();

    fireEvent.click(screen.getByTestId("app-bar-settings"));
    expect(appState.page.value).toEqual({
      kind: "settings",
      from: { kind: "project", projectKey: "p1" },
    });
    expect(screen.getByTestId("settings-page")).toBeTruthy();

    fireEvent.click(screen.getByTestId("back-link"));
    expect(appState.page.value).toEqual({ kind: "project", projectKey: "p1" });
    expect(appState.reportTab.value).toBe("models");
  });

  it("settings from the start page returns to the start page", () => {
    appState.openStart();
    renderDone();

    fireEvent.click(screen.getByTestId("app-bar-settings"));
    expect(appState.page.value).toEqual({ kind: "settings", from: { kind: "start" } });

    fireEvent.click(screen.getByTestId("back-link"));
    expect(appState.page.value).toEqual({ kind: "start" });
  });

  // Plan §7.1 names this case; it went unwritten. `closeSettings` assigns
  // `from` directly, so a session location has to survive intact — both its
  // id and the project key it carries.
  it("closeSettings from a session page returns to that session (D9)", () => {
    appState.openSession("sess1", "p1");
    renderDone();

    fireEvent.click(screen.getByTestId("app-bar-settings"));
    expect(appState.page.value).toEqual({
      kind: "settings",
      from: { kind: "session", sessionId: "sess1", projectKey: "p1" },
    });

    fireEvent.click(screen.getByTestId("back-link"));
    expect(appState.page.value).toEqual({
      kind: "session",
      sessionId: "sess1",
      projectKey: "p1",
    });
  });

  /**
   * The app bar renders on the settings page as well, so its settings button
   * IS pressable while already in settings — D15 assumed it was not. Pressing
   * it again must not re-capture `from`, or "‹ Zurück" would land on the
   * start page instead of the project the user came from.
   */
  it("pressing the settings button while already in settings keeps the captured origin", () => {
    appState.openProject("p1");
    renderDone();

    fireEvent.click(screen.getByTestId("app-bar-settings"));
    fireEvent.click(screen.getByTestId("app-bar-settings"));

    expect(appState.page.value).toEqual({
      kind: "settings",
      from: { kind: "project", projectKey: "p1" },
    });

    fireEvent.click(screen.getByTestId("back-link"));
    expect(appState.page.value).toEqual({ kind: "project", projectKey: "p1" });
  });

  /**
   * S16d §4.6: a language switch writes only `locale`, so `page` survives and
   * `pageKey` is unchanged — the focus effect must therefore NOT fire, and
   * focus must stay on the switcher button the user just pressed rather than
   * jumping to the page heading. Asserted, not assumed.
   *
   * The two assertions are deliberately separate properties: that the page is
   * still settings (nothing resets `page`), and that focus did not move. The
   * focus half can fail: keying the focus effect on anything that changes
   * with the locale — or dropping the `pageKey` dependency — moves focus to
   * the heading here.
   */
  it("a language switch inside settings keeps the page and does not move focus to the heading", async () => {
    appState.openProject("p1");
    renderDone();
    fireEvent.click(screen.getByTestId("app-bar-settings"));
    // Navigating INTO settings does move focus to the heading; wait for that
    // to settle first, so the assertion below cannot pass merely because the
    // navigation effect has not run yet.
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("page-heading"));
    });

    // jsdom does not focus a button on a synthetic click, so focus is put
    // where a real browser would put it before the switch is pressed.
    const germanButton = screen
      .getByTestId("language-switcher")
      .querySelector("button") as HTMLButtonElement;
    germanButton.focus();
    expect(document.activeElement).toBe(germanButton);

    fireEvent.click(germanButton);

    expect(appState.locale.value).toBe("de");
    expect(appState.page.value).toEqual({
      kind: "settings",
      from: { kind: "project", projectKey: "p1" },
    });
    expect(screen.getByTestId("settings-page")).toBeTruthy();

    // A plain assertion would read before Preact's post-paint effects; if the
    // focus effect were going to fire, it fires within this window.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.activeElement).not.toBe(screen.getByTestId("page-heading"));
    expect(document.activeElement).toBe(
      screen.getByTestId("language-switcher").querySelector("button"),
    );
  });
});
