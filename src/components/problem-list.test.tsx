import { render, screen } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import type { Problem, ProblemKind } from "../model/problems.js";
import { translate } from "../i18n/translate.js";
import { ProblemList } from "./problem-list.js";

const ALL_KINDS: readonly ProblemKind[] = [
  "malformed-line",
  "non-object-line",
  "missing-cost",
  "decode-replacement",
  "malformed-manifest",
  "malformed-spaces",
  "unknown-space",
  "duplicate-session-key",
  "unreadable-directory",
  "unreadable-file",
];

describe("ProblemList", () => {
  it("every ProblemKind renders its translated label in the DOM", () => {
    const problems: Problem[] = ALL_KINDS.map((kind) => ({ kind, scope: `scope-${kind}` }));
    render(<ProblemList problems={problems} totalCount={problems.length} />);

    const entries = screen.getAllByTestId("problem-entry");
    expect(entries).toHaveLength(ALL_KINDS.length);

    ALL_KINDS.forEach((kind, index) => {
      const expected = translate("en", `problem.kind.${kind}` as never);
      // A missing catalogue entry falls back to the raw key (translate.ts),
      // so this is what catches a key `tsc` cannot check through the
      // template literal above.
      expect(expected).not.toBe(`problem.kind.${kind}`);
      // ...and the component must actually put that label on screen: the
      // assertion above alone would pass even if nothing were rendered.
      expect(entries[index]!.textContent).toBe(`${expected} — scope-${kind}`);
    });
  });

  it("an entry renders kind, scope and line and nothing else", () => {
    const problems: Problem[] = [{ kind: "malformed-line", scope: "sess-1", line: 42 }];
    render(<ProblemList problems={problems} totalCount={1} />);
    const entry = screen.getByTestId("problem-entry");
    // Exact, not `toContain`: "and nothing else" is the claim, and a
    // containment check cannot make it (LEARNINGS: `toContain` silently
    // widens an assertion to "somewhere in here").
    expect(entry.textContent).toBe(
      `${translate("en", "problem.kind.malformed-line")} — sess-1 (42)`,
    );
  });

  it("an entry with no line number renders no parenthesis", () => {
    const problems: Problem[] = [{ kind: "unreadable-file", scope: "sess-2" }];
    render(<ProblemList problems={problems} totalCount={1} />);
    expect(screen.getByTestId("problem-entry").textContent).toBe(
      `${translate("en", "problem.kind.unreadable-file")} — sess-2`,
    );
  });

  it("the first-N-of-M sentence appears only when the list is shorter than the count, and not at exactly 20 of 20", () => {
    const twenty: Problem[] = Array.from({ length: 20 }, () => ({
      kind: "unreadable-file" as const,
      scope: "x",
    }));
    const { unmount } = render(<ProblemList problems={twenty} totalCount={20} />);
    expect(screen.queryByTestId("problem-shown")).toBeNull();
    unmount();

    render(<ProblemList problems={twenty} totalCount={25} />);
    expect(screen.getByTestId("problem-shown")).toBeTruthy();
  });
});
