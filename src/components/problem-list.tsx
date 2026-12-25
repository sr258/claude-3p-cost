/**
 * NFR-3's problem summary (S16d §4.5, D18). Presentational: takes the
 * (possibly capped) list of problems the current scan actually surfaced and
 * the collector's UNCAPPED total. `totalCount` is REQUIRED, not optional
 * (LEARNINGS: "optional props are how a plan's test silently goes
 * unwritten") — the call-site fan-out forces this component's test to
 * exist.
 *
 * `scope`/`hint` on a `Problem` are audited, content-free, non-path
 * identifiers (CLAUDE.md "Data Model Essentials") — rendered as plain text,
 * no `title`/`visually-hidden` dance needed.
 */
import { t, tNumber } from "../i18n/index.js";
import type { Problem, ProblemKind } from "../model/problems.js";

/** Translated label for every `ProblemKind` — a switch so each `t()` call site is a literal. */
function problemKindLabel(kind: ProblemKind): string {
  switch (kind) {
    case "malformed-line":
      return t("problem.kind.malformed-line");
    case "non-object-line":
      return t("problem.kind.non-object-line");
    case "missing-cost":
      return t("problem.kind.missing-cost");
    case "decode-replacement":
      return t("problem.kind.decode-replacement");
    case "malformed-manifest":
      return t("problem.kind.malformed-manifest");
    case "malformed-spaces":
      return t("problem.kind.malformed-spaces");
    case "unknown-space":
      return t("problem.kind.unknown-space");
    case "duplicate-session-key":
      return t("problem.kind.duplicate-session-key");
    case "unreadable-directory":
      return t("problem.kind.unreadable-directory");
    case "unreadable-file":
      return t("problem.kind.unreadable-file");
  }
}

export interface ProblemListProps {
  readonly problems: readonly Problem[];
  /** The collector's uncapped count (D18) — never `problems.length`. */
  readonly totalCount: number;
}

export function ProblemList(props: ProblemListProps) {
  const { problems, totalCount } = props;

  return (
    <div class="problem-list" data-testid="problem-list">
      <ul role="list">
        {problems.map((problem, index) => (
          <li key={index} data-testid="problem-entry">
            <span>{problemKindLabel(problem.kind)}</span>
            {" — "}
            <span>{problem.scope}</span>
            {problem.line !== undefined && <span> ({tNumber(problem.line)})</span>}
          </li>
        ))}
      </ul>
      {problems.length < totalCount && (
        <p data-testid="problem-shown">
          {t("settings.problemsShown", {
            count: tNumber(problems.length),
            total: tNumber(totalCount),
          })}
        </p>
      )}
    </div>
  );
}
