import { fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatCurrency } from "../i18n/format.js";
import { translatePlural } from "../i18n/translate.js";
import { locale } from "../state/app-state.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "../model/totals.js";
import type { CostTotals, GroupRow } from "../model/report-types.js";
import { ProjectList } from "./project-list.js";

function totalsOf(partial: Partial<CostTotals>): CostTotals {
  return { ...EMPTY_TOTALS, ...partial };
}

function groupRow(partial: Partial<GroupRow> & Pick<GroupRow, "key" | "label">): GroupRow {
  return {
    sessions: [],
    sessionCount: 0,
    totals: EMPTY_TOTALS,
    models: EMPTY_MODEL_BREAKDOWN,
    partialSessions: 0,
    ...partial,
  };
}

function namedGroup(key: string, name: string, overrides: Partial<GroupRow> = {}): GroupRow {
  return groupRow({
    key,
    label: { kind: "project", project: { kind: "named", spaceId: key, name } },
    ...overrides,
  });
}

describe("ProjectList", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("renders one row per group in the order given, and never re-sorts", () => {
    const groups = [
      namedGroup("b", "Beta", { totals: totalsOf({ costMicroUsd: 1_000_000 }) }),
      namedGroup("a", "Alpha", { totals: totalsOf({ costMicroUsd: 2_000_000 }) }),
    ];
    render(<ProjectList groups={groups} onOpen={() => {}} />);
    const rows = screen.getAllByTestId("group-row");
    expect(rows.map((r) => r.getAttribute("data-group-key"))).toEqual(["b", "a"]);
  });

  it("renders exactly four columns", () => {
    render(<ProjectList groups={[namedGroup("a", "Alpha")]} onOpen={() => {}} />);
    const headers = document.querySelectorAll('[data-testid="project-list"] > thead > tr > th');
    expect(headers).toHaveLength(4);
  });

  it("the column headers are present but visually hidden", () => {
    render(<ProjectList groups={[]} onOpen={() => {}} />);
    const thead = document.querySelector('[data-testid="project-list"] > thead');
    expect(thead?.classList.contains("visually-hidden")).toBe(true);
  });

  it("renders no total row and no exclusion row", () => {
    render(<ProjectList groups={[namedGroup("a", "Alpha")]} onOpen={() => {}} />);
    expect(screen.queryByTestId("total-row")).toBeNull();
    expect(screen.queryByTestId("excluded-row")).toBeNull();
  });

  it("a row's open button calls onOpen with the group key", () => {
    const onOpen = vi.fn();
    render(<ProjectList groups={[namedGroup("nebula", "Nebula")]} onOpen={onOpen} />);
    fireEvent.click(screen.getByTestId("group-open"));
    expect(onOpen).toHaveBeenCalledWith("nebula");
  });

  it("the open button has no aria-label, so its name comes from its content", () => {
    render(<ProjectList groups={[namedGroup("nebula", "Nebula")]} onOpen={() => {}} />);
    const button = screen.getByTestId("group-open");
    expect(button.hasAttribute("aria-label")).toBe(false);
    expect(button.textContent).toContain("Nebula");
  });

  it("a group with partial sessions shows the roll-up count", () => {
    render(
      <ProjectList
        groups={[namedGroup("a", "Alpha", { sessionCount: 5, partialSessions: 2 })]}
        onOpen={() => {}}
      />,
    );
    expect(screen.getByTestId("cell-group-sessions").textContent).toContain("2");
  });

  it("a group with no partial sessions shows the plain session count", () => {
    // The count is a named plural (`overview.sessionCount`), not a bare
    // numeral: a lone "3" beside a project name says nothing, and the
    // sketch's row reads "3 sessions".
    render(
      <ProjectList
        groups={[namedGroup("a", "Alpha", { sessionCount: 3, partialSessions: 0 })]}
        onOpen={() => {}}
      />,
    );
    expect(screen.getByTestId("cell-group-sessions").textContent).toBe(
      translatePlural("en", "overview.sessionCount", 3),
    );
  });

  it("a one-session group uses the singular form", () => {
    render(
      <ProjectList
        groups={[namedGroup("a", "Alpha", { sessionCount: 1, partialSessions: 0 })]}
        onOpen={() => {}}
      />,
    );
    expect(screen.getByTestId("cell-group-sessions").textContent).toBe(
      translatePlural("en", "overview.sessionCount", 1),
    );
  });

  it("the folder parts keep the absolute path out of the button's textContent", () => {
    const group = groupRow({
      key: "f",
      label: {
        kind: "folder",
        folder: {
          kind: "folders",
          key: "/Users/e2e/project",
          folders: [{ path: "/Users/e2e/project", display: "project", kind: "local" }],
        },
      },
    });
    render(<ProjectList groups={[group]} onOpen={() => {}} />);
    const button = screen.getByTestId("group-open");
    expect(button.textContent).not.toContain("/Users/e2e/project");
    expect(button.textContent).toContain("project");
    expect(screen.getByTestId("folder-part").getAttribute("title")).toBe("/Users/e2e/project");
  });

  it("formats cost for the active locale in German and in English", () => {
    const group = namedGroup("a", "Alpha", { totals: totalsOf({ costMicroUsd: 1_234_560_000 }) });

    locale.value = "de";
    const { unmount } = render(<ProjectList groups={[group]} onOpen={() => {}} />);
    expect(screen.getByTestId("cell-cost").textContent).toBe(formatCurrency("de", 1234.56));
    unmount();

    locale.value = "en";
    render(<ProjectList groups={[group]} onOpen={() => {}} />);
    expect(screen.getByTestId("cell-cost").textContent).toBe(formatCurrency("en", 1234.56));
  });

  it("renders identical data-testids in both locales", () => {
    const group = namedGroup("a", "Alpha");
    locale.value = "de";
    const { unmount } = render(<ProjectList groups={[group]} onOpen={() => {}} />);
    const deIds = Array.from(document.querySelectorAll("[data-testid]")).map((el) =>
      el.getAttribute("data-testid"),
    );
    unmount();

    locale.value = "en";
    render(<ProjectList groups={[group]} onOpen={() => {}} />);
    const enIds = Array.from(document.querySelectorAll("[data-testid]")).map((el) =>
      el.getAttribute("data-testid"),
    );
    expect(enIds).toEqual(deIds);
  });

  it("bars scale against the largest row, which renders at full width", () => {
    const groups = [
      namedGroup("a", "Alpha", { totals: totalsOf({ costMicroUsd: 2_000_000 }) }),
      namedGroup("b", "Beta", { totals: totalsOf({ costMicroUsd: 1_000_000 }) }),
    ];
    render(<ProjectList groups={groups} onOpen={() => {}} />);
    const fills = document.querySelectorAll(".cost-bar__fill");
    expect((fills[0] as HTMLElement).style.width).toBe("100%");
    expect((fills[1] as HTMLElement).style.width).toBe("50%");
  });

  it("a group with zero sessions renders without crashing", () => {
    expect(() =>
      render(
        <ProjectList groups={[namedGroup("a", "Alpha", { sessionCount: 0 })]} onOpen={() => {}} />,
      ),
    ).not.toThrow();
  });
});
