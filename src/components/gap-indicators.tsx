/**
 * US-1.5's data gaps, as plain sentences (S16e plan §5.5, rewriting the S10
 * chip strip). Rendered below the tab panel on the start page only. Renders
 * nothing at all — not even an empty `<section>` — when every count is zero
 * (US-1.5: "a gap whose count is zero is not mentioned"), which is why there
 * is no `gaps.none` sentence any more.
 *
 * Reads no signals -- `gaps` is `report.gaps`, the S4 `summarizeGaps` figure,
 * passed straight through `Report` (LEARNINGS: `CostTotals` carries no
 * session count, so any total is necessarily derived; this component never
 * re-sums anything, it only reads the `ScanGaps` it is given).
 */
import { t, tCurrency, tNumber, tPlural } from "../i18n/index.js";
import type { ScanGaps } from "../model/project-types.js";

export interface GapIndicatorsProps {
  readonly gaps: ScanGaps;
  /** Whether a bounded date range is active (S13 plan §4.8, Q9, Q10). */
  readonly rangeActive: boolean;
  /** `Report.excluded.undatedRequests`. Always 0 unless `rangeActive`. */
  readonly undatedExcluded: number;
}

export function GapIndicators(props: GapIndicatorsProps) {
  const { gaps, rangeActive, undatedExcluded } = props;
  const hasAnyGap =
    gaps.openRequests > 0 ||
    gaps.sessionsWithoutManifest > 0 ||
    gaps.archivedSessions > 0 ||
    (rangeActive && undatedExcluded > 0);

  if (!hasAnyGap) {
    return null;
  }

  return (
    <section class="gap-notes" data-testid="gap-indicators" aria-label={t("gaps.heading")}>
      {gaps.openRequests > 0 && (
        <p data-testid="gap-open-requests">
          {/* The sentence already carries the "cost not recorded"
              explanation (plan §5.5); appending the S10 chip fragment
              `gaps.openRequestsExplanation` on top of it repeated the same
              statement twice in one line. */}
          {tPlural("gaps.openRequestsSentence", gaps.openRequests)}
          {rangeActive && <> ({t("gaps.openRequestsUnfiltered")})</>}
        </p>
      )}
      {rangeActive && undatedExcluded > 0 && (
        <p data-testid="gap-undated-excluded">
          {tPlural("gaps.undatedExcludedSentence", undatedExcluded)}
        </p>
      )}
      {gaps.sessionsWithoutManifest > 0 && (
        <p data-testid="gap-sessions-without-manifest">
          {t(
            gaps.sessionsWithoutManifest === 1
              ? "gaps.sessionsWithoutManifestSentence.one"
              : "gaps.sessionsWithoutManifestSentence.other",
            {
              count: tNumber(gaps.sessionsWithoutManifest),
              cost: tCurrency(gaps.costMicroUsdWithoutManifest / 1e6),
            },
          )}
        </p>
      )}
      {gaps.archivedSessions > 0 && (
        <p data-testid="gap-archived-sessions">
          {tPlural("gaps.archivedSessionsSentence", gaps.archivedSessions)}
        </p>
      )}
    </section>
  );
}
