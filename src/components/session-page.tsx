/**
 * US-3.1's session page (S16f plan §5), replacing `session-detail.tsx`. One
 * answer to "what did this session's money go on": the cost split (at
 * shipped list prices, §4's `cost-split.ts`), the per-model figures when the
 * session used more than one model, and the request list — nothing else.
 * The token-category table (`RequestRecord.usage`), the tool-usage section
 * and the own-price recomputation panel all go with the file this replaces.
 *
 * Props only, no signal reads — the `ModelPanel` contract. Sections, in
 * order: headline, meta line, split, models (conditional), requests, open
 * requests.
 */
import type { ComponentChildren } from "preact";
import { t, tCurrency, tDate, tDateTime, tDuration, tPlural } from "../i18n/index.js";
import { buildCostSplit, type CostSplit, type SplitCategory } from "../model/cost-split.js";
import { DEFAULT_PRICES } from "../model/default-prices.js";
import { unattributedCostMicroUsd } from "../model/report.js";
import { parseTimestamp } from "../model/time-buckets.js";
import type { RequestRecord } from "../model/audit-types.js";
import type { SessionRow } from "../model/report-types.js";
import { CostBarRow } from "./cost-bar-row.js";
import { HeadlineTotal } from "./headline-total.js";
import { ModelPanel } from "./model-panel.js";

export interface SessionPageProps {
  readonly session: SessionRow;
  /** Null unless own prices are on AND this session was not excluded from its own recomputation. */
  readonly ownCostMicroUsd: number | null;
  /** Whether a bounded period is active — drives the open-request note's marker (§5.5). */
  readonly rangeActive: boolean;
}

const SPLIT_NAME_KEY: Record<
  SplitCategory,
  | "session.split.name.cacheRead"
  | "session.split.name.cacheWrite"
  | "session.split.name.output"
  | "session.split.name.input"
  | "session.split.name.webSearch"
> = {
  cacheRead: "session.split.name.cacheRead",
  cacheWrite: "session.split.name.cacheWrite",
  output: "session.split.name.output",
  input: "session.split.name.input",
  webSearch: "session.split.name.webSearch",
};

const SPLIT_TERM_KEY: Record<
  Exclude<SplitCategory, "webSearch">,
  | "session.split.term.cacheRead"
  | "session.split.term.cacheWrite"
  | "session.split.term.output"
  | "session.split.term.input"
> = {
  cacheRead: "session.split.term.cacheRead",
  cacheWrite: "session.split.term.cacheWrite",
  output: "session.split.term.output",
  input: "session.split.term.input",
};

function requestKey(request: RequestRecord, index: number): string {
  return request.timestamp ?? `no-timestamp-${index}`;
}

/** Host-zone calendar day, for the request list's "all on one day" check. Not a clock: a pure function of its argument. */
function localDayKey(epochMs: number): string {
  return new Date(epochMs).toDateString();
}

function allRequestsShareOneDay(requests: readonly RequestRecord[]): boolean {
  let day: string | null = null;
  for (const request of requests) {
    const epochMs = parseTimestamp(request.timestamp);
    if (epochMs === null) {
      continue;
    }
    const key = localDayKey(epochMs);
    if (day === null) {
      day = key;
    } else if (day !== key) {
      return false;
    }
  }
  return true;
}

function splitSection(split: CostSplit): ComponentChildren {
  if (split.kind === "unpriced") {
    return (
      <p data-testid="split-unpriced">
        {t("session.split.unpriced", { models: split.models.join(", ") })}
      </p>
    );
  }
  if (split.kind === "noModelData") {
    return <p data-testid="split-no-model-data">{t("session.split.noModelData")}</p>;
  }
  if (split.kind === "empty") {
    return <p data-testid="split-empty">{t("session.split.empty")}</p>;
  }

  const maxAmountMicroUsd = Math.max(...split.lines.map((l) => l.amountMicroUsd), 1);

  return (
    <>
      <table class="split-table" data-testid="split-table">
        <caption class="visually-hidden">{t("session.split.tableCaption")}</caption>
        <thead class="visually-hidden">
          <tr>
            <th scope="col">{t("session.split.heading")}</th>
            <th scope="col" aria-hidden="true" />
            <th scope="col">{t("models.columnCost")}</th>
            <th scope="col" aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          {split.lines.map((line) => (
            <CostBarRow
              key={line.category}
              rowTestId="split-row"
              rowAttributes={{ "data-category": line.category }}
              name={t(SPLIT_NAME_KEY[line.category])}
              nameTestId="cell-split"
              secondary={line.category === "webSearch" ? null : t(SPLIT_TERM_KEY[line.category])}
              secondaryTestId={null}
              secondaryBlock={false}
              costMicroUsd={line.amountMicroUsd}
              costTestId="cell-split-cost"
              barShare={line.amountMicroUsd / maxAmountMicroUsd}
              barTestId="split-bar"
              barData={null}
              onOpen={null}
              openTestId={null}
              approximate={true}
            />
          ))}
        </tbody>
      </table>
      <p data-testid="split-note">{t("session.split.note")}</p>
      {split.unattributedCostMicroUsd > 0 && (
        <p class="session-page__unattributed" data-testid="split-unattributed">
          {t("session.split.unattributed", {
            cost: tCurrency(split.unattributedCostMicroUsd / 1e6),
          })}
        </p>
      )}
    </>
  );
}

export function SessionPage(props: SessionPageProps) {
  const { session, ownCostMicroUsd, rangeActive } = props;

  const split = buildCostSplit(session.models, session.totals.costMicroUsd, DEFAULT_PRICES);
  const unattributed = unattributedCostMicroUsd(session.totals, session.models);
  const showModels =
    (split.kind === "ok" || split.kind === "unpriced") &&
    (session.models.models.length > 1 || unattributed > 0);

  const modelText =
    session.models.models.length > 1
      ? session.models.models.map((m) => m.model).join(", ")
      : (session.model ?? t("session.meta.noModel"));
  const lastActivity = session.lastActivityAt ?? parseTimestamp(session.lastTimestamp);
  const dateText = lastActivity === null ? t("session.meta.noDate") : tDate(lastActivity);

  const sameDay = allRequestsShareOneDay(session.requests);
  const maxRequestCostMicroUsd = Math.max(...session.requests.map((r) => r.costMicroUsd), 1);

  return (
    <div data-testid="session-page">
      <HeadlineTotal
        costMicroUsd={session.totals.costMicroUsd}
        sessionCount={null}
        ownCostMicroUsd={ownCostMicroUsd}
        ownExcludedSessions={0}
        comparison={null}
      />

      <p class="session-page__meta" data-testid="session-meta">
        {t("session.meta", {
          date: dateText,
          model: modelText,
          duration: tDuration(session.totals.durationMs),
          id: session.sourceId,
        })}
      </p>

      <section>
        <h2>{t("session.split.heading")}</h2>
        {splitSection(split)}
      </section>

      {showModels && (
        <section data-testid="session-models">
          <h2>{t("session.models.heading")}</h2>
          <ModelPanel
            breakdown={session.models}
            totals={session.totals}
            scope={{ kind: "session" }}
          />
        </section>
      )}

      <section>
        <h2>{tPlural("session.requestsHeading", session.requests.length)}</h2>
        <table class="request-list" data-testid="request-list">
          <caption class="visually-hidden">{t("session.requestList.caption")}</caption>
          <thead class="visually-hidden">
            <tr>
              <th scope="col">{t("session.columnTime")}</th>
              <th scope="col" aria-hidden="true" />
              <th scope="col">{t("session.columnCost")}</th>
              <th scope="col" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {session.requests.map((request, index) => {
              const epochMs = parseTimestamp(request.timestamp);
              const name =
                epochMs === null
                  ? t("session.noTimestamp")
                  : sameDay
                    ? tDate(epochMs, { timeStyle: "short" })
                    : tDateTime(epochMs);
              return (
                <CostBarRow
                  key={requestKey(request, index)}
                  rowTestId="request-row"
                  rowAttributes={{ "data-error": request.isError ? "true" : undefined }}
                  name={name}
                  nameTestId="cell-time"
                  secondary={
                    <>
                      {tDuration(request.durationMs)}
                      {request.isError && (
                        <>
                          {" "}
                          ·{" "}
                          <span data-testid="request-error-badge">{t("session.requestError")}</span>
                        </>
                      )}
                    </>
                  }
                  secondaryTestId={null}
                  secondaryBlock={false}
                  costMicroUsd={request.costMicroUsd}
                  costTestId="cell-request-cost"
                  barShare={request.costMicroUsd / maxRequestCostMicroUsd}
                  barTestId="request-bar"
                  barData={null}
                  onOpen={null}
                  openTestId={null}
                  approximate={false}
                />
              );
            })}
          </tbody>
        </table>
      </section>

      {session.openRequests > 0 && (
        <p data-testid="open-request-note">
          {tPlural("session.openRequests", session.openRequests)}
          {rangeActive && <> ({t("gaps.openRequestsUnfiltered")})</>}
        </p>
      )}
    </div>
  );
}
