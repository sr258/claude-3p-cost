/**
 * Root application component.
 *
 * S16c (CLAUDE.md rule 9, plan §0/§3/§4): `page` is a LOCATION, not a tab
 * strip over one report. Start, a project (with its key) and a session
 * (with its id and the project it was opened from) each open their own
 * page; a project/session row opens its page instead of expanding (D4); the
 * model breakdown is a tab beside the list on the start and project pages
 * (D5/D6); the trend section sits below the tab panel on both (unchanged
 * until S16e); the existing session detail moves onto the session page
 * unchanged until S16f.
 *
 * The branch order on every report page, outermost first (plan §4.3):
 * 1. `report === null` -> the scanning indicator (if scanning) plus
 *    `EmptyState`.
 * 2. `report.projectGroups.length === 0`: if the range is bounded and some
 *    data was excluded by it (`emptyPeriod`), the start page shows one
 *    sentence instead of a headline, and a project/session page falls
 *    through to its own subject lookup below (which finds nothing in an
 *    empty array and renders the missing state) — otherwise `EmptyState`
 *    (US-1.1's genuine no-data surface), for every page alike.
 * 3. `report.projectGroups.length > 0` -> the page body. A project or
 *    session page looks its subject up here (§4.4) — the SAME lookup runs
 *    whether the subject is missing because this one project/session fell
 *    out, or because the whole report currently has none (branch 2's
 *    `emptyPeriod` case), which is why project/session pages do not need
 *    their own `emptyPeriod` branch.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { t, tNumber } from "./i18n/index.js";
import { AppBar } from "./components/app-bar.js";
import { CostChart } from "./components/cost-chart.js";
import { EmptyState } from "./components/empty-state.js";
import { GapIndicators } from "./components/gap-indicators.js";
import { groupLabelText } from "./components/group-label.js";
import { HeadlineTotal } from "./components/headline-total.js";
import { ModelPanel, type ModelScope } from "./components/model-panel.js";
import { ProjectList } from "./components/project-list.js";
import { periodButtonLabel, rangeLabel } from "./components/range-label.js";
import type { PeriodMenuProps } from "./components/period-menu.js";
import { ReportTabs, panelId } from "./components/report-tabs.js";
import { SessionDetail } from "./components/session-detail.js";
import {
  SessionList,
  SessionOrderToggle,
  VISIBLE_SESSION_LIMIT,
} from "./components/session-list.js";
import { SettingsPage } from "./components/settings-page.js";
import { dayStringsOf, isAllTime } from "./model/date-range.js";
import { projectKey } from "./model/project-assignment.js";
import { compareSessionRows, findGroup, findSession } from "./model/report.js";
import type { GroupRow } from "./model/report-types.js";
import { buildChartSeries } from "./model/trend.js";
import { localZoneOffset } from "./services/zone.js";
import {
  activeRange,
  clearRange,
  closeSettings,
  customFromDay,
  customToDay,
  lastScanAt,
  openProject,
  openSession,
  openSettings,
  openStart,
  ownPricesEnabled,
  page,
  pageKey,
  periodComparison,
  rangeInvalid,
  rangePreset,
  recomputation,
  report,
  reportTab,
  runScan,
  scanState,
  sessionOrder,
  setCustomDays,
  setRangePreset,
  setReportTab,
  setSessionOrder,
  showAllSessions,
} from "./state/app-state.js";

const NO_PROJECT_KEY = projectKey({ kind: "none" });

export function App() {
  useEffect(() => {
    void runScan();
  }, []);

  const currentReport = report.value;
  const currentPage = page.value;

  const emptyPeriod =
    currentReport !== null &&
    currentReport.projectGroups.length === 0 &&
    !isAllTime(currentReport.range) &&
    currentReport.excluded.sessions > 0;

  // US-5.1 (S13): rangeActive is a property of the report actually shown,
  // not of the control state.
  const rangeActive = currentReport !== null && !isAllTime(currentReport.range);
  const currentPreset = rangePreset.value;
  const { from: displayFromDay, to: displayToDay } =
    currentPreset === "custom"
      ? { from: customFromDay.value, to: customToDay.value }
      : dayStringsOf(activeRange.value, localZoneOffset);

  // S16e D2: the period menu lives in the app bar, on every report page.
  const periodMenuProps: PeriodMenuProps = {
    preset: currentPreset,
    activeLabel: periodButtonLabel(currentPreset, activeRange.value),
    fromDay: displayFromDay,
    toDay: displayToDay,
    invalid: rangeInvalid.value,
    onPreset: setRangePreset,
    onCustomDays: setCustomDays,
  };

  // NFR-11: focus moves to the new page's heading on navigation, but NOT on
  // first mount. S16e plan §5.5: the empty-period "Alles" button also moves
  // focus to the heading, because the button itself disappears once the
  // branch stops applying — `pendingHeadingFocusRef` is the mechanism the
  // button sets, honoured by this same effect alongside the pageKey
  // comparison.
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const previousPageKeyRef = useRef<string | null>(null);
  const pendingHeadingFocusRef = useRef(false);
  const currentPageKey = pageKey(currentPage);
  useEffect(() => {
    if (
      (previousPageKeyRef.current !== null && previousPageKeyRef.current !== currentPageKey) ||
      pendingHeadingFocusRef.current
    ) {
      headingRef.current?.focus();
    }
    pendingHeadingFocusRef.current = false;
    previousPageKeyRef.current = currentPageKey;
  }, [currentPageKey, emptyPeriod]);

  // S16e plan §5.4: focus after "show all" moves to the open button of the
  // first newly revealed row (the ninth session), not to the heading — the
  // list did not change identity, it grew. Same pending-flag mechanism as
  // the heading above, triggered by `showAllSessions` rather than the page.
  const pendingShowAllFocusRef = useRef(false);
  const showAllSessionsValue = showAllSessions.value;
  useEffect(() => {
    if (pendingShowAllFocusRef.current) {
      const openButtons = document.querySelectorAll<HTMLButtonElement>(
        '[data-testid="session-open"]',
      );
      openButtons[VISIBLE_SESSION_LIMIT]?.focus();
    }
    pendingShowAllFocusRef.current = false;
  }, [showAllSessionsValue]);

  const scanIndicator = scanState.value === "scanning" && (
    <p data-testid="scan-running">{t("scan.running")}</p>
  );

  function heading(text: string): ComponentChildren {
    return (
      <h1 ref={headingRef} tabIndex={-1} data-testid="page-heading">
        {text}
      </h1>
    );
  }

  function backLink(label: string, onClick: () => void): ComponentChildren {
    return (
      <p class="page-back">
        <button
          type="button"
          class="c3p-btn c3p-btn--quiet"
          data-testid="back-link"
          onClick={onClick}
        >
          {label}
        </button>
      </p>
    );
  }

  function missingBody(
    back: ComponentChildren | null,
    headingText: string,
    message: string,
  ): ComponentChildren {
    return (
      <>
        {back}
        {heading(headingText)}
        <p class="page-missing" data-testid="page-missing">
          {message}
        </p>
      </>
    );
  }

  function scanningBody(back: ComponentChildren | null, headingText: string): ComponentChildren {
    return (
      <>
        {back}
        {heading(headingText)}
        {scanIndicator}
      </>
    );
  }

  /** S16d D10: a project/session page whose rescan finds nothing gets its back link above EmptyState. */
  function notReadyPage(back: ComponentChildren | null = null): ComponentChildren {
    return (
      <>
        {back}
        {scanIndicator}
        <EmptyState />
      </>
    );
  }

  function startPage(): ComponentChildren {
    if (currentReport === null) {
      return notReadyPage();
    }
    if (currentReport.projectGroups.length === 0) {
      if (!emptyPeriod) {
        return notReadyPage();
      }
      if (scanState.value === "scanning") {
        return (
          <>
            {heading(t("overview.heading"))}
            {scanIndicator}
          </>
        );
      }
      // S16e review: the sentence names the period exactly as the period
      // menu's own button does, so the two cannot disagree on screen. The
      // catalogue quotes `{period}`, because a preset name ("Dieses
      // Quartal") is not grammatical inserted bare into the sentence.
      const period = periodButtonLabel(currentPreset, currentReport.range);
      return (
        <>
          {heading(t("overview.heading"))}
          <p data-testid="page-empty-period">{t("start.emptyPeriod", { period })}</p>
          <button
            type="button"
            class="c3p-btn c3p-btn--primary"
            data-testid="empty-period-clear"
            onClick={() => {
              pendingHeadingFocusRef.current = true;
              clearRange();
            }}
          >
            {t("start.emptyPeriodAction")}
          </button>
        </>
      );
    }

    const idPrefix = "start";
    const tab = reportTab.value;
    const headlineCostMicroUsd = currentReport.totals.costMicroUsd;
    const headlineSessionCount = currentReport.sessions.length;
    const headlineRecomputation = recomputation.value?.total ?? null;
    const headlineOwnCostMicroUsd = ownPricesEnabled.value
      ? (headlineRecomputation?.costMicroUsd ?? null)
      : null;
    const headlineOwnExcludedSessions = ownPricesEnabled.value
      ? (headlineRecomputation?.excluded.sessions ?? 0)
      : 0;
    const chartSeries = buildChartSeries(
      currentReport.sessions,
      localZoneOffset,
      currentReport.range,
    );
    const scope: ModelScope = { kind: "all" };

    return (
      <>
        {scanIndicator}
        {heading(t("overview.heading"))}
        <HeadlineTotal
          costMicroUsd={headlineCostMicroUsd}
          sessionCount={headlineSessionCount}
          ownCostMicroUsd={headlineOwnCostMicroUsd}
          ownExcludedSessions={headlineOwnExcludedSessions}
          comparison={periodComparison.value}
        />
        <CostChart series={chartSeries} label={t("chart.label")} />
        <ReportTabs
          value={tab}
          onChange={setReportTab}
          listLabelKey="tabs.projects"
          idPrefix={idPrefix}
          trailing={null}
        />
        <div
          role="tabpanel"
          id={panelId(idPrefix, "list")}
          aria-labelledby={`${idPrefix}-tab-list`}
          hidden={tab !== "list"}
          data-testid="tabpanel"
        >
          {tab === "list" && (
            <ProjectList groups={currentReport.projectGroups} onOpen={openProject} />
          )}
        </div>
        <div
          role="tabpanel"
          id={panelId(idPrefix, "models")}
          aria-labelledby={`${idPrefix}-tab-models`}
          hidden={tab !== "models"}
          data-testid="tabpanel"
        >
          {tab === "models" && (
            <ModelPanel
              breakdown={currentReport.models}
              totals={currentReport.totals}
              scope={scope}
            />
          )}
        </div>
        <GapIndicators
          gaps={currentReport.gaps}
          rangeActive={rangeActive}
          undatedExcluded={currentReport.excluded.undatedRequests}
        />
      </>
    );
  }

  function projectPage(projectKeyValue: string): ComponentChildren {
    const back = backLink(t("nav.backToProjects"), openStart);

    if (currentReport === null) {
      return notReadyPage(back);
    }
    if (currentReport.projectGroups.length === 0 && !emptyPeriod) {
      return notReadyPage(back);
    }

    const group: GroupRow | null = findGroup(currentReport.projectGroups, projectKeyValue);

    if (group === null) {
      if (scanState.value === "scanning") {
        return scanningBody(back, t("project.heading"));
      }
      const period = rangeLabel(currentReport.range);
      const message =
        period !== null ? t("project.missingPeriod", { period }) : t("project.missingAll");
      return missingBody(back, t("project.heading"), message);
    }

    const label = groupLabelText(group.label);
    const showFolder = group.key === NO_PROJECT_KEY;
    // US-2.2's two orders (S16e plan §4.3): "cost" sorts by cost, "recent"
    // by last activity, both always descending — there is no other order
    // and no direction control any more.
    const sortedSessions = [...group.sessions].sort(
      compareSessionRows(sessionOrder.value === "cost" ? "cost" : "lastActivity", "desc"),
    );
    const groupRecompute = recomputation.value?.byGroupKey.get(group.key) ?? null;
    const headlineOwnCostMicroUsd = ownPricesEnabled.value
      ? (groupRecompute?.costMicroUsd ?? null)
      : null;
    const headlineOwnExcludedSessions = ownPricesEnabled.value
      ? (groupRecompute?.excluded.sessions ?? 0)
      : 0;
    const idPrefix = "project";
    const tab = reportTab.value;
    const scope: ModelScope = { kind: "group", label: label.text };
    const chartSeries = buildChartSeries(group.sessions, localZoneOffset, currentReport.range);

    return (
      <>
        {scanIndicator}
        {back}
        {heading(label.text)}
        <HeadlineTotal
          costMicroUsd={group.totals.costMicroUsd}
          sessionCount={group.sessionCount}
          ownCostMicroUsd={headlineOwnCostMicroUsd}
          ownExcludedSessions={headlineOwnExcludedSessions}
          comparison={null}
        />
        <CostChart series={chartSeries} label={t("chart.label")} />
        <ReportTabs
          value={tab}
          onChange={setReportTab}
          listLabelKey="tabs.sessions"
          idPrefix={idPrefix}
          trailing={
            tab === "list" ? (
              <SessionOrderToggle order={sessionOrder.value} onOrder={setSessionOrder} />
            ) : null
          }
        />
        <div
          role="tabpanel"
          id={panelId(idPrefix, "list")}
          aria-labelledby={`${idPrefix}-tab-list`}
          hidden={tab !== "list"}
          data-testid="tabpanel"
        >
          {tab === "list" && (
            <SessionList
              groupKey={group.key}
              groupLabel={label.text}
              sessions={sortedSessions}
              showAll={showAllSessions.value}
              onShowAll={() => {
                pendingShowAllFocusRef.current = true;
                showAllSessions.value = true;
              }}
              onOpen={(sessionId) => openSession(sessionId, group.key)}
              showFolder={showFolder}
            />
          )}
        </div>
        <div
          role="tabpanel"
          id={panelId(idPrefix, "models")}
          aria-labelledby={`${idPrefix}-tab-models`}
          hidden={tab !== "models"}
          data-testid="tabpanel"
        >
          {tab === "models" && (
            <ModelPanel breakdown={group.models} totals={group.totals} scope={scope} />
          )}
        </div>
      </>
    );
  }

  function sessionPage(sessionId: string, carriedProjectKey: string): ComponentChildren {
    // S16d D10: no report at all yet — build a fallback back link from the
    // carried project key alone, since no group lookup is possible.
    const fallbackBack = backLink(t("nav.backToProject", { name: t("project.heading") }), () =>
      openProject(carriedProjectKey),
    );
    if (currentReport === null) {
      return notReadyPage(fallbackBack);
    }
    if (currentReport.projectGroups.length === 0 && !emptyPeriod) {
      return notReadyPage(fallbackBack);
    }

    const lookup = findSession(currentReport.sessions, sessionId);

    // §4.5: the live session's current project wins the back link; the
    // carried key is the fallback once the session itself is gone.
    const backKeyValue =
      lookup.kind === "one" ? projectKey(lookup.session.project) : carriedProjectKey;
    const backGroup = findGroup(currentReport.projectGroups, backKeyValue);
    const backName =
      backGroup !== null ? groupLabelText(backGroup.label).text : t("project.heading");
    const back = backLink(t("nav.backToProject", { name: backName }), () =>
      openProject(backKeyValue),
    );

    if (lookup.kind === "ambiguous") {
      return missingBody(
        back,
        t("session.heading"),
        t("session.ambiguous", { count: tNumber(lookup.count) }),
      );
    }

    if (lookup.kind === "none") {
      if (scanState.value === "scanning") {
        return scanningBody(back, t("session.heading"));
      }
      const period = rangeLabel(currentReport.range);
      const message =
        period !== null ? t("session.missingPeriod", { period }) : t("session.missingAll");
      return missingBody(back, t("session.heading"), message);
    }

    const session = lookup.session;
    const sessionRecompute = recomputation.value?.bySessionId.get(session.sessionId) ?? null;
    // A session excluded from its own recomputation (price unknown) has
    // `costMicroUsd === 0` — showing that as "≈ 0.00 USD" would read as a
    // computed figure, so the own-cost line is omitted entirely rather than
    // reusing the group-level "partially excluded" warning glyph, which
    // assumes a real figure for the sessions that DID compute.
    const headlineOwnCostMicroUsd =
      ownPricesEnabled.value && sessionRecompute !== null && !sessionRecompute.sessionExcluded
        ? sessionRecompute.costMicroUsd
        : null;
    const headingText = session.title === "" ? session.sessionId : session.title;

    return (
      <>
        {scanIndicator}
        {back}
        {heading(headingText)}
        {(session.isArchived || session.isPartial) && (
          <p data-testid="page-badges">
            {session.isArchived && (
              <span data-testid="archived-badge">{t("session.archived")}</span>
            )}
            {session.isPartial && (
              <span
                class="session-list__partial"
                data-testid="partial-badge"
                title={t("session.partialTitle", {
                  included: tNumber(session.totals.requests),
                  total: tNumber(session.totals.requests + session.excludedRequests),
                })}
              >
                {t("session.partial")}
                {/* The same visually-hidden copy the list row carries: the
                    `title` alone reaches neither a screen reader reliably
                    nor a keyboard user, and unlike the folder display this
                    sentence holds two counts, never a path, so a hidden
                    copy is allowed here (CLAUDE.md "Visual system"). */}
                <span class="visually-hidden">
                  {t("session.partialTitle", {
                    included: tNumber(session.totals.requests),
                    total: tNumber(session.totals.requests + session.excludedRequests),
                  })}
                </span>
              </span>
            )}
          </p>
        )}
        <HeadlineTotal
          costMicroUsd={session.totals.costMicroUsd}
          sessionCount={null}
          ownCostMicroUsd={headlineOwnCostMicroUsd}
          ownExcludedSessions={0}
          comparison={null}
        />
        <SessionDetail
          session={session}
          rangeActive={rangeActive}
          recomputation={sessionRecompute}
        />
      </>
    );
  }

  return (
    <main class="app-shell" data-testid="app-shell">
      <AppBar
        scanning={scanState.value === "scanning"}
        lastScanAt={lastScanAt.value}
        onOpenSettings={openSettings}
        period={currentPage.kind === "settings" ? null : periodMenuProps}
      />

      <div class="page">
        {currentPage.kind === "start" && startPage()}
        {currentPage.kind === "project" && projectPage(currentPage.projectKey)}
        {currentPage.kind === "session" &&
          sessionPage(currentPage.sessionId, currentPage.projectKey)}
        {currentPage.kind === "settings" && (
          <>
            {backLink(t("settings.back"), closeSettings)}
            {heading(t("settings.heading"))}
            <SettingsPage />
          </>
        )}
      </div>
    </main>
  );
}
