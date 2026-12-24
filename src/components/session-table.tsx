/**
 * US-2.2's session list (S9 plan §6.3). Props only — no signal reads, no
 * sorting inside: `sessions` arrives already sorted by the caller, exactly
 * like `OverviewTable` (S8 plan §2 Q6).
 *
 * S16c §4.2 (D4): a session row OPENS the session page instead of expanding
 * a detail row. One real `<button class="c3p-btn--row">` in the first
 * cell, its hit area stretched over the whole row by CSS; title (or the
 * directory id), the archived badge, the partial badge, and — on the
 * no-project page (`showFolder`) — the folder text all move INSIDE that
 * button, so the whole row is one hit target with a keyboard equivalent for
 * free, and its accessible name comes from its content (never an
 * `aria-label`). The folder's absolute path stays a hover-only `title=` on
 * a descendant `<span>` — it reaches neither the button's accessible name
 * (a descendant's `title` does not contribute to an ancestor's name from
 * content) nor its `textContent` (attribute values are not part of it) —
 * see CLAUDE.md "Visual system" and the S16c plan §4.2.
 */
import { t, tCurrency, tDateTime, tDuration, tNumber, tPercent } from "../i18n/index.js";
import { sessionFolderParts } from "./group-label.js";
import type { SessionRow } from "../model/report-types.js";
import { sessionLastActivity, type SessionSortField, type SortDirection } from "../model/report.js";
import type { SessionRecomputation } from "../model/recompute.js";

const SIGNED: Intl.NumberFormatOptions = { signDisplay: "exceptZero" };

/** The column headers, none of which take a placeholder. */
type ColumnLabelKey =
  | "session.columnTitle"
  | "session.columnRequests"
  | "session.columnCost"
  | "session.columnOutputTokens"
  | "session.columnCacheRead"
  | "session.columnDuration"
  | "session.columnLastActivity";

export interface SessionTableProps {
  /** The owning group's key. Used only for the table's data attribute, never for sorting. */
  readonly groupKey: string;
  /** The owning group's display label, for the (visually hidden) caption. */
  readonly groupLabel: string;
  /** Already sorted by the caller. This component never sorts (cf. S8 §2 Q6). */
  readonly sessions: readonly SessionRow[];
  readonly sortField: SessionSortField;
  readonly sortDirection: SortDirection;
  readonly onSort: (field: SessionSortField) => void;
  /** Opens the session page. Required (LEARNINGS: optional props leave the test unwritten). */
  readonly onOpen: (sessionId: string) => void;
  /** US-2.4: true only on the "(no project)" page. Required for the same reason as `onOpen`. */
  readonly showFolder: boolean;
  /** Keyed by `SessionRow.sessionId`. Null when no own price is configured (S16 §2.2). */
  readonly sessionRecomputations?: ReadonlyMap<string, SessionRecomputation> | null;
}

interface ColumnDef {
  readonly field: SessionSortField | null;
  readonly testId: string;
  readonly labelKey: ColumnLabelKey;
}

const COLUMNS: readonly ColumnDef[] = [
  { field: "title", testId: "cell-title", labelKey: "session.columnTitle" },
  { field: "requests", testId: "cell-requests", labelKey: "session.columnRequests" },
  { field: "cost", testId: "cell-cost", labelKey: "session.columnCost" },
  { field: null, testId: "cell-output-tokens", labelKey: "session.columnOutputTokens" },
  { field: null, testId: "cell-cache-read", labelKey: "session.columnCacheRead" },
  { field: "duration", testId: "cell-duration", labelKey: "session.columnDuration" },
  { field: "lastActivity", testId: "cell-last-activity", labelKey: "session.columnLastActivity" },
];

export function SessionTable(props: SessionTableProps) {
  const {
    groupKey,
    groupLabel,
    sessions,
    sortField,
    sortDirection,
    onSort,
    onOpen,
    showFolder,
    sessionRecomputations,
  } = props;

  return (
    <table class="session-table" data-testid="session-table" data-group-key={groupKey}>
      <caption class="visually-hidden">
        {t("session.tableCaption", { project: groupLabel })}
      </caption>
      <thead>
        <tr>
          {COLUMNS.map((column) => {
            if (column.field === null) {
              return (
                <th scope="col" key={column.testId}>
                  {t(column.labelKey)}
                </th>
              );
            }
            const isActive = sortField === column.field;
            const ariaSort: "ascending" | "descending" | "none" = isActive
              ? sortDirection === "asc"
                ? "ascending"
                : "descending"
              : "none";
            return (
              <th scope="col" key={column.testId} aria-sort={ariaSort}>
                <button
                  type="button"
                  class="c3p-btn c3p-btn--quiet"
                  data-testid={`sort-${column.field}`}
                  aria-label={t("session.sortBy", { column: t(column.labelKey) })}
                  onClick={() => onSort(column.field as SessionSortField)}
                >
                  {t(column.labelKey)}
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {sessions.map((session) => {
          const lastActivity = sessionLastActivity(session);
          const folderParts = showFolder ? sessionFolderParts(session.folder) : [];
          return (
            <tr
              data-testid="session-row"
              data-session-id={session.sessionId}
              data-archived={session.isArchived ? "true" : undefined}
              data-partial={session.isPartial}
              key={session.sessionId}
            >
              <th scope="row" data-testid="cell-title">
                <button
                  type="button"
                  class="c3p-btn c3p-btn--quiet c3p-btn--row"
                  data-testid="session-open"
                  onClick={() => onOpen(session.sessionId)}
                >
                  {session.title === "" ? (
                    <span class="session-table__id">{session.sessionId}</span>
                  ) : (
                    session.title
                  )}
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
                      <span class="visually-hidden">
                        {t("session.partialTitle", {
                          included: tNumber(session.totals.requests),
                          total: tNumber(session.totals.requests + session.excludedRequests),
                        })}
                      </span>
                    </span>
                  )}
                  {folderParts.length > 0 && (
                    <span data-testid="session-folder" class="session-table__folder">
                      {t("session.folderLabel")}{" "}
                      {folderParts.map((part, index) => (
                        <span key={index}>
                          {index > 0 && ", "}
                          <span title={part.title}>{part.text}</span>
                          {part.isNetworkDrive && (
                            <span class="network-drive-badge" data-testid="network-drive-badge">
                              {t("overview.networkDrive")}
                            </span>
                          )}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              </th>
              <td data-testid="cell-requests">{tNumber(session.totals.requests)}</td>
              <td data-testid="cell-cost">
                {tCurrency(session.totals.costMicroUsd / 1e6)}
                {(() => {
                  const own = sessionRecomputations?.get(session.sessionId) ?? null;
                  if (own === null) {
                    return null;
                  }
                  let text: string;
                  if (own.sessionExcluded) {
                    text = t("session.costOwnNotComputable");
                  } else if (own.deviationRatio === null) {
                    text = t("session.costOwnNoBase", {
                      cost: tCurrency(own.costMicroUsd / 1e6),
                    });
                  } else {
                    text = t("session.costOwn", {
                      cost: tCurrency(own.costMicroUsd / 1e6),
                      ratio: tPercent(own.deviationRatio, SIGNED),
                    });
                  }
                  return (
                    <span
                      class="session-table__cost-own"
                      data-testid="cell-cost-own"
                      data-computed="true"
                    >
                      <span class="visually-hidden">{t("headline.ownCostLabel")} </span>
                      {text}
                    </span>
                  );
                })()}
              </td>
              <td data-testid="cell-output-tokens">
                {tNumber(session.totals.tokens.outputTokens)}
              </td>
              <td data-testid="cell-cache-read">
                {tNumber(session.totals.tokens.cacheReadInputTokens)}
              </td>
              <td data-testid="cell-duration">{tDuration(session.totals.durationMs)}</td>
              <td data-testid="cell-last-activity">
                {lastActivity === null ? t("session.noActivity") : tDateTime(lastActivity)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
