/**
 * S16a §5.4 / S16c §5.2 (D2): the persistent context bar. Reduced to the
 * period control alone — grouping and the scope select are gone with the
 * expansion/scope state they drove (S16c: the page IS the scope). Rendered
 * on all three report pages (start, project, session — D2), not Prices.
 * Kept as its own component rather than deleted: it still owns
 * `.context-bar`'s layout, which S16e replaces wholesale with the period
 * menu.
 */
import { DateRangeFilter, type DateRangeFilterProps } from "./date-range-filter.js";

export interface ContextBarProps {
  /** The existing S13 prop bundle, threaded through unchanged. */
  readonly range: DateRangeFilterProps;
}

export function ContextBar(props: ContextBarProps) {
  const { range } = props;

  return (
    <div class="context-bar" data-testid="context-bar">
      <DateRangeFilter {...range} />
    </div>
  );
}
