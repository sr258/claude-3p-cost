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
import { t, tCompareText, tNumber } from "./i18n/index.js";
import { AppBar } from "./components/app-bar.js";
import { ContextBar } from "./components/context-bar.js";
import { EmptyState } from "./components/empty-state.js";
import { GapIndicators } from "./components/gap-indicators.js";
import { groupLabelText } from "./components/group-label.js";
import { HeadlineTotal } from "./components/headline-total.js";
import { ModelPanel, type ModelScope } from "./components/model-panel.js";
import { OverviewTable } from "./components/overview-table.js";
import { rangeLabel } from "./components/range-label.js";
import { ReportTabs, panelId } from "./components/report-tabs.js";
import { SessionDetail } from "./components/session-detail.js";
import { SessionTable } from "./components/session-table.js";
import { SettingsPage } from "./components/settings-page.js";
import { TrendSection, type TrendScope } from "./components/trend-section.js";
import { dayStringsOf, isAllTime } from "./model/date-range.js";
import { projectKey } from "./model/project-assignment.js";
import { compareSessionRows, findGroup, findSession } from "./model/report.js";
import type { GroupRow } from "./model/report-types.js";
import { buildTrend } from "./model/trend.js";
import { localZoneOffset } from "./services/zone.js";
import {
  activeRange,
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
  rangeInvalid,
  rangePreset,
  recomputation,
  report,
  reportTab,
  runScan,
  scanState,
  sessionSortDirection,
  sessionSortField,
  setCustomDays,
  setRangePreset,
  setReportTab,
  setSessionSort,
  setTrendGranularity,
  trendGranularity,
} from "./state/app-state.js";
import { RecomputeNote } from "./components/recompute-note.js";

const NO_PROJECT_KEY = projectKey({ kind: "none" });

export function App() {
  useEffect(() => {
    void runScan();
  }, []);

  const currentReport = report.value;
  const currentPage = page.value;

  // US-5.1 (S13): rangeActive is a property of the report actually shown,
  // not of the control state.
  const rangeActive = currentReport !== null && !isAllTime(currentReport.range);
  const currentPreset = rangePreset.value;
  const { from: displayFromDay, to: displayToDay } =
    currentPreset === "custom"
      ? { from: customFromDay.value, to: customToDay.value }
      : dayStringsOf(activeRange.value, localZoneOffset);

  const contextBar = (
    <ContextBar
      range={{
        preset: currentPreset,
        fromDay: displayFromDay,
        toDay: displayToDay,
        invalid: rangeInvalid.value,
        onPreset: setRangePreset,
        onCustomDays: setCustomDays,
      }}
    />
  );

  // NFR-11: focus moves to the new page's heading on navigation, but NOT on
  // first mount.
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const previousPageKeyRef = useRef<string | null>(null);
  const currentPageKey = pageKey(currentPage);
  useEffect(() => {
    if (previousPageKeyRef.current !== null && previousPageKeyRef.current !== currentPageKey) {
      headingRef.current?.focus();
    }
    previousPageKeyRef.current = currentPageKey;
  }, [currentPageKey]);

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
        {contextBar}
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
        {contextBar}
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

  const emptyPeriod =
    currentReport !== null &&
    currentReport.projectGroups.length === 0 &&
    !isAllTime(currentReport.range) &&
    currentReport.excluded.sessions > 0;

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
            {contextBar}
            {scanIndicator}
          </>
        );
      }
      const period = rangeLabel(currentReport.range);
      return (
        <>
          {heading(t("overview.heading"))}
          {contextBar}
          <p data-testid="page-empty-period">{t("start.emptyPeriod", { period: period ?? "" })}</p>
        </>
      );
    }

    const idPrefix = "start";
    const tab = reportTab.value;
    const headlineCostMicroUsd = currentReport.totals.costMicroUsd;
    const headlineSessionCount = currentReport.sessions.length;
    const headlinePeriodLabel = rangeLabel(currentReport.range);
    const headlineRecomputation = recomputation.value?.total ?? null;
    const headlineOwnCostMicroUsd = ownPricesEnabled.value
      ? (headlineRecomputation?.costMicroUsd ?? null)
      : null;
    const headlineOwnExcludedSessions = ownPricesEnabled.value
      ? (headlineRecomputation?.excluded.sessions ?? 0)
      : 0;
    const trendSeries = buildTrend(
      currentReport.sessions,
      trendGranularity.value,
      localZoneOffset,
      currentReport.range,
    );
    const scope: TrendScope = { kind: "all" };

    return (
      <>
        {scanIndicator}
        <GapIndicators
          gaps={currentReport.gaps}
          rangeActive={rangeActive}
          undatedExcluded={currentReport.excluded.undatedRequests}
        />
        {heading(t("overview.heading"))}
        <HeadlineTotal
          costMicroUsd={headlineCostMicroUsd}
          sessionCount={headlineSessionCount}
          scopeLabel={null}
          periodLabel={headlinePeriodLabel}
          ownCostMicroUsd={headlineOwnCostMicroUsd}
          ownExcludedSessions={headlineOwnExcludedSessions}
        />
        {contextBar}
        <ReportTabs
          value={tab}
          onChange={setReportTab}
          listLabelKey="tabs.projects"
          idPrefix={idPrefix}
        />
        <div
          role="tabpanel"
          id={panelId(idPrefix, "list")}
          aria-labelledby={`${idPrefix}-tab-list`}
          hidden={tab !== "list"}
          data-testid="tabpanel"
        >
          {tab === "list" && (
            <OverviewTable
              groups={currentReport.projectGroups}
              totals={currentReport.totals}
              onOpen={openProject}
              ownPricesConfigured={ownPricesEnabled.value}
              groupRecomputations={recomputation.value?.byGroupKey ?? null}
              totalRecomputation={recomputation.value?.total ?? null}
              totalSessions={currentReport.sessions.length}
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
            <ModelPanel
              breakdown={currentReport.models}
              totals={currentReport.totals}
              scope={scope}
            />
          )}
        </div>
        <RecomputeNote
          recomputation={recomputation.value?.total ?? null}
          totalSessions={currentReport.sessions.length}
        />
        <TrendSection
          series={trendSeries}
          granularity={trendGranularity.value}
          scope={scope}
          onGranularity={setTrendGranularity}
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
    const sortedSessions = [...group.sessions].sort(
      compareSessionRows(sessionSortField.value, sessionSortDirection.value, {
        compareText: tCompareText,
      }),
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
    const scope: ModelScope & TrendScope = { kind: "group", label: label.text };
    const trendSeries = buildTrend(
      group.sessions,
      trendGranularity.value,
      localZoneOffset,
      currentReport.range,
    );

    return (
      <>
        {scanIndicator}
        {back}
        {heading(label.text)}
        <HeadlineTotal
          costMicroUsd={group.totals.costMicroUsd}
          sessionCount={group.sessionCount}
          scopeLabel={null}
          periodLabel={rangeLabel(currentReport.range)}
          ownCostMicroUsd={headlineOwnCostMicroUsd}
          ownExcludedSessions={headlineOwnExcludedSessions}
        />
        {contextBar}
        <ReportTabs
          value={tab}
          onChange={setReportTab}
          listLabelKey="tabs.sessions"
          idPrefix={idPrefix}
        />
        <div
          role="tabpanel"
          id={panelId(idPrefix, "list")}
          aria-labelledby={`${idPrefix}-tab-list`}
          hidden={tab !== "list"}
          data-testid="tabpanel"
        >
          {tab === "list" && (
            <SessionTable
              groupKey={group.key}
              groupLabel={label.text}
              sessions={sortedSessions}
              sortField={sessionSortField.value}
              sortDirection={sessionSortDirection.value}
              onSort={setSessionSort}
              onOpen={(sessionId) => openSession(sessionId, group.key)}
              showFolder={showFolder}
              sessionRecomputations={recomputation.value?.bySessionId ?? null}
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
        <TrendSection
          series={trendSeries}
          granularity={trendGranularity.value}
          scope={scope}
          onGranularity={setTrendGranularity}
        />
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
                class="session-table__partial"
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
          scopeLabel={null}
          periodLabel={rangeLabel(currentReport.range)}
          ownCostMicroUsd={headlineOwnCostMicroUsd}
          ownExcludedSessions={0}
        />
        {contextBar}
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
