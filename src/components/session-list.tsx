/**
 * US-2.2's reduced session list (S16e plan §5.4, replacing
 * `session-table.tsx`). name · bar · cost, plus a secondary line (date,
 * archived/partial badges live in the name itself). No requests, output
 * token, cache-read or duration columns; no five-way sort, only the two
 * orders of US-2.2 toggled elsewhere (`ReportTabs.trailing`); no per-session
 * own-cost line (withdrawn with the second column).
 *
 * Props only, no signal reads, no sorting inside: `sessions` arrives already
 * sorted by the caller.
 */
import { t, tDateTime, tNumber } from "../i18n/index.js";
import { CostBarRow } from "./cost-bar-row.js";
import { sessionFolderParts } from "./group-label.js";
import type { SessionRow } from "../model/report-types.js";
import { sessionLastActivity } from "../model/report.js";
import type { SessionOrder } from "../state/app-state.js";

export const VISIBLE_SESSION_LIMIT = 8;

export interface SessionListProps {
  readonly groupKey: string;
  /** The visually hidden caption, `session.tableCaption`. */
  readonly groupLabel: string;
  /** Already sorted by the caller. */
  readonly sessions: readonly SessionRow[];
  readonly showAll: boolean;
  readonly onShowAll: () => void;
  readonly onOpen: (sessionId: string) => void;
  /** US-2.4: true only on the "(no project)" page. */
  readonly showFolder: boolean;
}

export function SessionList(props: SessionListProps) {
  const { groupKey, groupLabel, sessions, showAll, onShowAll, onOpen, showFolder } = props;
  const maxCostMicroUsd = Math.max(...sessions.map((s) => s.totals.costMicroUsd), 1);
  const visible = showAll ? sessions : sessions.slice(0, VISIBLE_SESSION_LIMIT);

  return (
    <>
      <table class="session-list" data-testid="session-list" data-group-key={groupKey}>
        <caption class="visually-hidden">
          {t("session.tableCaption", { project: groupLabel })}
        </caption>
        <thead class="visually-hidden">
          <tr>
            <th scope="col">{t("session.columnTitle")}</th>
            <th scope="col" aria-hidden="true" />
            <th scope="col">{t("session.columnCost")}</th>
            <th scope="col" aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          {visible.map((session) => {
            const lastActivity = sessionLastActivity(session);
            const folderParts = showFolder ? sessionFolderParts(session.folder) : [];
            const name = (
              <>
                {session.title === "" ? (
                  <span class="session-list__id">{session.sessionId}</span>
                ) : (
                  session.title
                )}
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
                    <span class="visually-hidden">
                      {t("session.partialTitle", {
                        included: tNumber(session.totals.requests),
                        total: tNumber(session.totals.requests + session.excludedRequests),
                      })}
                    </span>
                  </span>
                )}
                {folderParts.length > 0 && (
                  <span data-testid="session-folder" class="session-list__folder">
                    {t("session.folderLabel")}{" "}
                    {folderParts.map((part, partIndex) => (
                      <span key={partIndex}>
                        {partIndex > 0 && ", "}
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
              </>
            );
            return (
              <CostBarRow
                key={session.sessionId}
                rowTestId="session-row"
                rowAttributes={{
                  "data-session-id": session.sessionId,
                  "data-archived": session.isArchived ? "true" : undefined,
                  "data-partial": String(session.isPartial),
                }}
                name={name}
                nameTestId="cell-title"
                secondary={
                  lastActivity === null ? t("session.noActivity") : tDateTime(lastActivity)
                }
                secondaryTestId="cell-last-activity"
                secondaryBlock={true}
                costMicroUsd={session.totals.costMicroUsd}
                costTestId="cell-cost"
                barShare={session.totals.costMicroUsd / maxCostMicroUsd}
                barTestId={null}
                barData={null}
                approximate={false}
                onOpen={() => onOpen(session.sessionId)}
                openTestId="session-open"
              />
            );
          })}
        </tbody>
      </table>
      {!showAll && sessions.length > VISIBLE_SESSION_LIMIT && (
        <button
          type="button"
          class="c3p-btn c3p-btn--quiet session-show-all"
          data-testid="session-show-all"
          onClick={onShowAll}
        >
          {t("session.showAll", { count: tNumber(sessions.length) })}
        </button>
      )}
    </>
  );
}

/**
 * US-2.2's order toggle (D14): rendered as `ReportTabs.trailing` on a
 * project page's list tab, not inside `SessionList` itself, so it survives
 * independently of which rows are currently visible. Names the INACTIVE
 * order — pressing it switches to that order — and `aria-label` announces
 * the action, not only the state (`session.orderChange`).
 */
export interface SessionOrderToggleProps {
  readonly order: SessionOrder;
  readonly onOrder: (next: SessionOrder) => void;
}

export function SessionOrderToggle(props: SessionOrderToggleProps) {
  const { order, onOrder } = props;
  const other: SessionOrder = order === "cost" ? "recent" : "cost";
  const activeLabelKey = order === "cost" ? "session.order.cost" : "session.order.recent";
  const otherLabelKey = other === "cost" ? "session.order.cost" : "session.order.recent";
  return (
    <button
      type="button"
      class="c3p-btn c3p-btn--quiet"
      data-testid="session-order"
      aria-label={t("session.orderChange", { order: t(otherLabelKey) })}
      onClick={() => onOrder(other)}
    >
      {t(activeLabelKey)} <span aria-hidden="true">⇅</span>
    </button>
  );
}
