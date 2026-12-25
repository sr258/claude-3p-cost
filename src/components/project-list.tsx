/**
 * US-2.1's reduced project list (S16e plan §5.4, replacing
 * `overview-table.tsx`). name · bar · cost, nothing else: no requests
 * column, no duration column, no own-cost column, no `<tfoot>` total row
 * and no exclusion row (US-2.1: "the list has no total row" — the headline
 * is where the total lives now).
 *
 * Props only, no signal reads. Rendered in the order given: the model
 * already decided the sort (`compareByCostDescThenKeyAsc` in
 * `src/model/report.ts`), and this component never re-sorts or re-sums.
 */
import { t, tNumber, tPlural } from "../i18n/index.js";
import { CostBarRow } from "./cost-bar-row.js";
import { groupLabelText } from "./group-label.js";
import type { GroupRow } from "../model/report-types.js";

export interface ProjectListProps {
  /** Rendered in the order given; the component never sorts or re-sums. */
  readonly groups: readonly GroupRow[];
  readonly onOpen: (projectKey: string) => void;
}

export function ProjectList(props: ProjectListProps) {
  const { groups, onOpen } = props;
  const maxCostMicroUsd = Math.max(...groups.map((g) => g.totals.costMicroUsd), 1);

  return (
    <table class="project-list" data-testid="project-list">
      <thead class="visually-hidden">
        <tr>
          <th scope="col">{t("overview.columnProject")}</th>
          <th scope="col" aria-hidden="true" />
          <th scope="col">{t("overview.columnCost")}</th>
          <th scope="col" aria-hidden="true" />
        </tr>
      </thead>
      <tbody>
        {groups.map((group) => {
          const label = groupLabelText(group.label);
          const nameContent = (
            <>
              {label.parts.map((part, index) => (
                <span key={index}>
                  {index > 0 && ", "}
                  <span data-testid="folder-part" title={part.title}>
                    {part.text}
                  </span>
                  {part.isNetworkDrive && (
                    <span class="network-drive-badge" data-testid="network-drive-badge">
                      {t("overview.networkDrive")}
                    </span>
                  )}
                </span>
              ))}
            </>
          );
          const secondary =
            group.partialSessions > 0
              ? t("overview.sessionCountWithPartial", {
                  count: tNumber(group.sessionCount),
                  partial: tNumber(group.partialSessions),
                })
              : tPlural("overview.sessionCount", group.sessionCount);
          return (
            <CostBarRow
              key={group.key}
              rowTestId="group-row"
              rowAttributes={{ "data-group-key": group.key }}
              name={nameContent}
              nameTestId="cell-project"
              secondary={secondary}
              secondaryTestId="cell-group-sessions"
              secondaryBlock={false}
              costMicroUsd={group.totals.costMicroUsd}
              costTestId="cell-cost"
              barShare={group.totals.costMicroUsd / maxCostMicroUsd}
              barTestId={null}
              barData={null}
              approximate={false}
              onOpen={() => onOpen(group.key)}
              openTestId="group-open"
            />
          );
        })}
      </tbody>
    </table>
  );
}
