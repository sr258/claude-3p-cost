/**
 * The shared row for the project list, the session list and the Models tab
 * (S16e plan §5.4): name · secondary · bar · value, one presentational row
 * written once instead of three times drifting apart.
 *
 * Props only, no signal reads. `rowAttributes` and `barData` are the two
 * deliberate escape hatches: they let each of the three callers keep its
 * existing data attributes without this component knowing what any of them
 * mean.
 *
 * A `<table>` row with four cells (name, bar, cost, chevron): tabular
 * figures, and `.c3p-btn--row`'s `inset: 0` hit area resolves against a
 * `position: relative` `<tr>`. The bar cell and the chevron cell are both
 * `aria-hidden="true"` — the bar repeats a number already in the cost cell's
 * text (NFR-11), and the chevron is decorative, not a second control; the
 * whole row is one button.
 */
import type { ComponentChildren } from "preact";
import { tCurrency } from "../i18n/index.js";

export interface CostBarRowProps {
  readonly rowTestId: "group-row" | "session-row" | "model-row" | "model-unattributed-row";
  /** data-group-key / data-session-id / data-model / data-archived / data-partial. */
  readonly rowAttributes: Readonly<Record<string, string | undefined>> | null;
  readonly name: ComponentChildren;
  readonly nameTestId: "cell-project" | "cell-title" | "cell-model";
  /** The dimmed second line / suffix: session count, date, share. null omits it. */
  readonly secondary: ComponentChildren | null;
  /** A testid on the secondary element, e.g. "cell-model-share". null = none. */
  readonly secondaryTestId: string | null;
  /** true renders `secondary` on its own line (sessions), false inline (projects, models). */
  readonly secondaryBlock: boolean;
  readonly costMicroUsd: number;
  readonly costTestId: "cell-cost" | "cell-model-cost";
  /** 0..1, the bar's width. The CALLER divides by the list's largest cost. */
  readonly barShare: number;
  /** e.g. "model-share-bar". null = no testid on the bar. */
  readonly barTestId: string | null;
  /** e.g. { "data-share": "0.4211" }. Never the width. */
  readonly barData: Readonly<Record<string, string>> | null;
  /** null renders a static row with no button at all (models). */
  readonly onOpen: (() => void) | null;
  readonly openTestId: "group-open" | "session-open" | null;
}

export function CostBarRow(props: CostBarRowProps) {
  const {
    rowTestId,
    rowAttributes,
    name,
    nameTestId,
    secondary,
    secondaryTestId,
    secondaryBlock,
    costMicroUsd,
    costTestId,
    barShare,
    barTestId,
    barData,
    onOpen,
    openTestId,
  } = props;

  const secondaryNode =
    secondary !== null ? (
      <span
        class={
          secondaryBlock
            ? "cost-bar-row__secondary cost-bar-row__secondary--block"
            : "cost-bar-row__secondary"
        }
        data-testid={secondaryTestId ?? undefined}
      >
        {secondary}
      </span>
    ) : secondaryTestId !== null ? (
      // The unattributed model row keeps an empty node at this testid so an
      // existing "no share" assertion still has something to find.
      <span data-testid={secondaryTestId} />
    ) : null;

  return (
    <tr data-testid={rowTestId} {...(rowAttributes ?? {})}>
      <th scope="row" data-testid={nameTestId}>
        {onOpen !== null ? (
          <button
            type="button"
            class="c3p-btn c3p-btn--quiet c3p-btn--row"
            data-testid={openTestId ?? undefined}
            onClick={onOpen}
          >
            {name}
          </button>
        ) : (
          name
        )}
        {secondaryNode}
      </th>
      <td class="cost-bar-row__bar" aria-hidden="true">
        <span class="cost-bar">
          <span
            class="cost-bar__fill"
            data-testid={barTestId ?? undefined}
            {...(barData ?? {})}
            style={{ width: `${barShare * 100}%` }}
          />
        </span>
      </td>
      <td data-testid={costTestId}>{tCurrency(costMicroUsd / 1e6)}</td>
      <td aria-hidden="true">
        <span aria-hidden="true">›</span>
      </td>
    </tr>
  );
}
