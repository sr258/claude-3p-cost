import { render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "../i18n/index.js";
import { locale } from "../state/app-state.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "../model/totals.js";
import type { CostTotals, GroupRow } from "../model/report-types.js";
import { OverviewTable, type OverviewTableProps } from "./overview-table.js";
import { formatCurrency, formatNumber } from "../i18n/format.js";
import type { Recomputation } from "../model/recompute.js";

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

const NOOP_OPEN = () => {};

function defaultProps(overrides: Partial<OverviewTableProps> = {}): OverviewTableProps {
  return {
    groups: [],
    totals: EMPTY_TOTALS,
    onOpen: NOOP_OPEN,
    ownPricesConfigured: false,
    groupRecomputations: null,
    totalRecomputation: null,
    totalSessions: 0,
    ...overrides,
  };
}

describe("OverviewTable", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("renders one row per group in the order given", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 3,
        totals: totalsOf({ costMicroUsd: 2_000_000, requests: 10 }),
      }),
      groupRow({
        key: "b",
        label: { kind: "project", project: { kind: "named", spaceId: "b", name: "Beta" } },
        sessionCount: 2,
        totals: totalsOf({ costMicroUsd: 1_000_000, requests: 5 }),
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups })} />);

    const rows = screen.getAllByTestId("group-row");
    expect(rows.map((row) => row.getAttribute("data-group-key"))).toEqual(["a", "b"]);
  });

  it("renders exactly the five US-2.1 columns", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups })} />);

    const row = screen.getAllByTestId("group-row")[0]!;
    expect(within(row).getByTestId("cell-project")).toBeTruthy();
    expect(within(row).getByTestId("cell-group-sessions")).toBeTruthy();
    expect(within(row).getByTestId("cell-requests")).toBeTruthy();
    expect(within(row).getByTestId("cell-cost")).toBeTruthy();
    expect(within(row).getByTestId("cell-duration")).toBeTruthy();
  });

  it("renders a total row from the totals prop, not a re-sum of the rows", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 1,
        totals: totalsOf({ costMicroUsd: 1_000_000, requests: 1 }),
      }),
    ];
    const totals = totalsOf({ costMicroUsd: 999_000_000, requests: 999 });

    render(<OverviewTable {...defaultProps({ groups, totals })} />);

    const totalRow = screen.getByTestId("total-row");
    expect(within(totalRow).getByTestId("cell-cost").textContent).toContain("999.00");
    expect(within(totalRow).getByTestId("cell-requests").textContent).toBe("999");
  });

  it("renders the footer session count from the totalSessions prop, not a sum of the group rows", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 2,
      }),
      groupRow({
        key: "b",
        label: { kind: "project", project: { kind: "named", spaceId: "b", name: "Beta" } },
        sessionCount: 3,
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups, totalSessions: 7 })} />);

    const totalRow = screen.getByTestId("total-row");
    expect(within(totalRow).getByTestId("cell-sessions").textContent).toBe("7");
  });

  it("formats cost for the active locale in German and in English", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        totals: totalsOf({ costMicroUsd: 1_413_580_000 }),
      }),
    ];

    locale.value = "de";
    const { unmount } = render(<OverviewTable {...defaultProps({ groups })} />);
    expect(screen.getAllByTestId("cell-cost")[0]!.textContent).toBe(formatCurrency("de", 1413.58));
    unmount();

    locale.value = "en";
    render(<OverviewTable {...defaultProps({ groups })} />);
    expect(screen.getAllByTestId("cell-cost")[0]!.textContent).toBe(formatCurrency("en", 1413.58));
  });

  it("renders a group with zero sessions without crashing", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "empty",
        label: { kind: "project", project: { kind: "none" } },
        sessionCount: 0,
        totals: EMPTY_TOTALS,
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups })} />);

    expect(screen.getAllByTestId("group-row")).toHaveLength(1);
  });

  it("renders in both locales with identical data-testids", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
      }),
    ];

    locale.value = "de";
    const { unmount } = render(<OverviewTable {...defaultProps({ groups })} />);
    const deIds = screen.getAllByTestId("group-row")[0]!.querySelectorAll("[data-testid]").length;
    unmount();

    locale.value = "en";
    render(<OverviewTable {...defaultProps({ groups })} />);
    const enIds = screen.getAllByTestId("group-row")[0]!.querySelectorAll("[data-testid]").length;

    expect(enIds).toBe(deIds);
  });

  it("a row's open button calls onOpen with the group key (S16c §4.2)", () => {
    const onOpen = vi.fn();
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups, onOpen })} />);
    screen.getByTestId("group-open").click();

    expect(onOpen).toHaveBeenCalledWith("a");
  });

  it("no row renders a disclosure or a scope control", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups })} />);

    expect(screen.queryByTestId("group-disclosure")).toBeNull();
    expect(screen.queryByTestId("scope-select")).toBeNull();
    expect(screen.queryByTestId("session-table")).toBeNull();
  });

  it("the row's open button carries the row-overlay class", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups })} />);

    expect(screen.getByTestId("group-open").className).toContain("c3p-btn--row");
  });

  it("the open button has no aria-label, so its name comes from its content", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups })} />);

    const button = screen.getByTestId("group-open");
    expect(button.hasAttribute("aria-label")).toBe(false);
    expect(button.textContent).toContain("Alpha");
  });

  it("the header shows the project column (folder grouping is gone from the UI)", () => {
    render(<OverviewTable {...defaultProps()} />);
    const projectHeader = screen.getByTestId("overview-table").querySelector("thead th");
    expect(projectHeader?.textContent).toBe(t("overview.columnProject"));
  });

  it("a group with partial sessions shows the roll-up count", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 7,
        partialSessions: 2,
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups })} />);

    expect(screen.getByTestId("cell-group-sessions").textContent).toBe(
      t("overview.sessionCountWithPartial", { count: "7", partial: "2" }),
    );
  });

  it("a group with no partial sessions shows only the session count", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 7,
        partialSessions: 0,
      }),
    ];

    render(<OverviewTable {...defaultProps({ groups })} />);

    expect(screen.getByTestId("cell-group-sessions").textContent).toBe("7");
  });
});

function recomputation(overrides: Partial<Recomputation> = {}): Recomputation {
  return {
    models: [],
    costMicroUsd: 900_000,
    listCostMicroUsd: 1_000_000,
    scopeListCostMicroUsd: 1_000_000,
    deviationMicroUsd: -100_000,
    deviationRatio: -0.1,
    excluded: { sessions: 0, models: [], listCostMicroUsd: 0 },
    bracket: null,
    bracketUnavailableModels: [],
    webSearchRequests: 0,
    isEmpty: false,
    ...overrides,
  };
}

describe("OverviewTable — dual cost display (S16)", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("shows only the list column when no own price is configured", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
      }),
    ];
    render(<OverviewTable {...defaultProps({ groups, ownPricesConfigured: false })} />);
    expect(screen.queryByTestId("cell-cost-own")).toBeNull();
    expect(screen.queryByTestId("col-cost-own")).toBeNull();
  });

  it("shows both cost columns with the computed marker when an own price is configured", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 1,
      }),
    ];
    const recomputations = new Map([["a", recomputation()]]);
    render(
      <OverviewTable
        {...defaultProps({
          groups,
          ownPricesConfigured: true,
          groupRecomputations: recomputations,
          totalRecomputation: recomputation(),
        })}
      />,
    );
    expect(screen.getByTestId("col-cost-own")).toBeTruthy();
    const cell = screen.getAllByTestId("cell-cost-own")[0]!;
    expect(cell.getAttribute("data-computed")).toBe("true");
    expect(cell.textContent).toContain(formatCurrency("en", 0.9));
  });

  it("renders an excluded row's own-price cell as a marker, never blank and never a zero currency", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 1,
      }),
    ];
    const fullyExcluded = recomputation({
      costMicroUsd: 0,
      excluded: { sessions: 1, models: ["model-x"], listCostMicroUsd: 1_000_000 },
    });
    render(
      <OverviewTable
        {...defaultProps({
          groups,
          ownPricesConfigured: true,
          groupRecomputations: new Map([["a", fullyExcluded]]),
          totalRecomputation: fullyExcluded,
        })}
      />,
    );
    const cell = screen.getAllByTestId("cell-cost-own")[0]!;
    const zeroCurrency = formatCurrency("en", 0);
    expect(cell.textContent).not.toBe("");
    expect(cell.textContent).not.toContain(zeroCurrency);
  });

  it("marks a group that keeps a figure while some of its sessions are excluded", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 4,
      }),
      groupRow({
        key: "b",
        label: { kind: "project", project: { kind: "named", spaceId: "b", name: "Beta" } },
        sessionCount: 4,
      }),
    ];
    const partial = recomputation({
      excluded: { sessions: 1, models: ["model-x"], listCostMicroUsd: 250_000 },
    });
    render(
      <OverviewTable
        {...defaultProps({
          groups,
          ownPricesConfigured: true,
          groupRecomputations: new Map([
            ["a", partial],
            ["b", recomputation()],
          ]),
          totalRecomputation: partial,
        })}
      />,
    );
    const marks = screen.getAllByTestId("cell-cost-own-partial");
    expect(marks).toHaveLength(1);
    expect(marks[0]!.getAttribute("data-excluded-sessions")).toBe("1");
    const cell = screen.getAllByTestId("cell-cost-own")[0]!;
    expect(cell.textContent).toContain(formatCurrency("en", 0.9));
  });

  it("renders the tfoot exclusion row with the excluded session count and list amount", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 2,
      }),
    ];
    const totalRecompute = recomputation({
      excluded: { sessions: 2, models: ["model-x"], listCostMicroUsd: 5_000_000 },
    });
    render(
      <OverviewTable
        {...defaultProps({
          groups,
          ownPricesConfigured: true,
          groupRecomputations: new Map([["a", totalRecompute]]),
          totalRecomputation: totalRecompute,
        })}
      />,
    );
    const excludedRow = screen.getByTestId("excluded-row");
    expect(within(excludedRow).getByTestId("cell-sessions").textContent).toBe("2");
    expect(within(excludedRow).getByTestId("cell-cost").textContent).toContain(
      formatCurrency("en", 5),
    );
    expect(within(excludedRow).getByTestId("cell-cost-own").textContent).toBe("—");
    expect(within(excludedRow).getByTestId("cell-duration").textContent).toBe("—");
  });

  it("sets data-computed in both branches", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 1,
      }),
      groupRow({
        key: "b",
        label: { kind: "project", project: { kind: "named", spaceId: "b", name: "Beta" } },
        sessionCount: 1,
      }),
    ];
    const computed = recomputation();
    const excluded = recomputation({
      excluded: { sessions: 1, models: ["m"], listCostMicroUsd: 1 },
    });
    render(
      <OverviewTable
        {...defaultProps({
          groups,
          ownPricesConfigured: true,
          groupRecomputations: new Map([
            ["a", computed],
            ["b", excluded],
          ]),
          totalRecomputation: computed,
        })}
      />,
    );
    const cells = screen.getAllByTestId("cell-cost-own");
    for (const cell of cells) {
      expect(cell.getAttribute("data-computed")).toBe("true");
    }
  });

  it("counts only the table's own header cells", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 1,
      }),
    ];
    render(
      <OverviewTable
        {...defaultProps({
          groups,
          ownPricesConfigured: true,
          groupRecomputations: new Map([["a", recomputation()]]),
          totalRecomputation: recomputation(),
        })}
      />,
    );
    const headerCells = screen
      .getByTestId("overview-table")
      .querySelectorAll(":scope > thead > tr > th");
    expect(headerCells.length).toBe(6);
  });

  it("gives the own-cost column's ⓘ a text alternative and hides the glyph from assistive technology", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 1,
      }),
    ];
    render(
      <OverviewTable
        {...defaultProps({
          groups,
          ownPricesConfigured: true,
          groupRecomputations: new Map([["a", recomputation()]]),
          totalRecomputation: recomputation(),
        })}
      />,
    );
    const header = screen.getByTestId("col-cost-own");
    const glyph = header.querySelector('[aria-hidden="true"]');
    expect(glyph?.textContent).toBe("ⓘ");
    const hint = screen.getByTestId("col-cost-own-hint");
    expect(hint.textContent).toBe(t("overview.columnCostOwnHint"));
    expect(hint.className).toContain("visually-hidden");
  });

  it("gives the partial-exclusion ⚠ a text alternative carrying both counts", () => {
    const groups: GroupRow[] = [
      groupRow({
        key: "a",
        label: { kind: "project", project: { kind: "named", spaceId: "a", name: "Alpha" } },
        sessionCount: 1234,
      }),
    ];
    const partial = recomputation({
      excluded: { sessions: 1, models: ["model-x"], listCostMicroUsd: 250_000 },
    });
    render(
      <OverviewTable
        {...defaultProps({
          groups,
          ownPricesConfigured: true,
          groupRecomputations: new Map([["a", partial]]),
          totalRecomputation: partial,
        })}
      />,
    );
    const mark = screen.getByTestId("cell-cost-own-partial");
    const glyph = mark.querySelector('[aria-hidden="true"]');
    expect(glyph?.textContent).toContain("⚠");
    const hidden = mark.querySelector(".visually-hidden");
    expect(hidden?.textContent).toBe(
      t("recompute.excluded.one", {
        count: formatNumber("en", 1),
        total: formatNumber("en", 1234),
      }),
    );
    expect(hidden?.textContent).not.toContain("1234");
  });
});
