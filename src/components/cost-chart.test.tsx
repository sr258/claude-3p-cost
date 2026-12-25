import { fireEvent, render, screen } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import { t, tCurrency, tDate } from "../i18n/index.js";
import type { TrendSeries } from "../model/trend.js";
import { CostChart } from "./cost-chart.js";

function point(key: string, costMicroUsd: number, isZero = false) {
  return { key, costMicroUsd, requests: costMicroUsd > 0 ? 1 : 0, durationMs: 0, isZero };
}

function series(overrides: Partial<TrendSeries> = {}): TrendSeries {
  return {
    granularity: "day",
    points: [point("2026-09-01", 100), point("2026-09-02", 0, true), point("2026-09-03", 300)],
    costMicroUsd: 400,
    requests: 2,
    undated: { requests: 0, costMicroUsd: 0 },
    filled: true,
    ...overrides,
  };
}

describe("CostChart", () => {
  it("renders one column per point, including zero-cost points", () => {
    render(<CostChart series={series()} label="Cost" />);
    expect(screen.getAllByTestId("chart-column")).toHaveLength(3);
  });

  it("a zero-cost column renders with zero height and is still focusable", () => {
    render(<CostChart series={series()} label="Cost" />);
    const columns = screen.getAllByTestId("chart-column");
    const zeroColumn = columns[1]!;
    expect(zeroColumn.getAttribute("data-zero")).toBe("true");
    const fill = zeroColumn.querySelector(".cost-chart__fill") as HTMLElement;
    expect(fill.style.height).toBe("0%");
    expect(zeroColumn.tagName).toBe("BUTTON");
  });

  it("exactly one column is in the tab order", () => {
    render(<CostChart series={series()} label="Cost" />);
    const columns = screen.getAllByTestId("chart-column");
    const inTabOrder = columns.filter((c) => c.getAttribute("tabindex") === "0");
    expect(inTabOrder).toHaveLength(1);
  });

  it("ArrowRight, ArrowLeft, Home and End move the active column", () => {
    render(<CostChart series={series()} label="Cost" />);
    const columns = screen.getAllByTestId("chart-column");
    columns[0]!.focus();

    fireEvent.keyDown(columns[0]!, { key: "ArrowRight" });
    expect(columns[1]!.getAttribute("tabindex")).toBe("0");

    fireEvent.keyDown(columns[1]!, { key: "End" });
    expect(columns[2]!.getAttribute("tabindex")).toBe("0");

    fireEvent.keyDown(columns[2]!, { key: "Home" });
    expect(columns[0]!.getAttribute("tabindex")).toBe("0");

    fireEvent.keyDown(columns[0]!, { key: "ArrowLeft" });
    expect(columns[0]!.getAttribute("tabindex")).toBe("0"); // clamped at start
  });

  it("the active column's value appears in the tooltip and in its accessible name", () => {
    render(<CostChart series={series()} label="Cost" />);
    const columns = screen.getAllByTestId("chart-column");
    fireEvent.mouseEnter(columns[2]!);
    expect(screen.getByTestId("chart-tooltip").textContent).toContain(tCurrency(300 / 1e6));
    expect(columns[2]!.textContent).toContain(tCurrency(300 / 1e6));
  });

  it("no tooltip is shown before any interaction", () => {
    render(<CostChart series={series()} label="Cost" />);
    expect(screen.queryByTestId("chart-tooltip")).toBeNull();
  });

  it("the tooltip disappears again when the pointer leaves", () => {
    render(<CostChart series={series()} label="Cost" />);
    const columns = screen.getAllByTestId("chart-column");
    fireEvent.mouseEnter(columns[1]!);
    expect(screen.getByTestId("chart-tooltip")).not.toBeNull();
    fireEvent.mouseLeave(columns[1]!);
    expect(screen.queryByTestId("chart-tooltip")).toBeNull();
  });

  it("the tooltip follows keyboard focus and disappears on blur", () => {
    render(<CostChart series={series()} label="Cost" />);
    const columns = screen.getAllByTestId("chart-column");
    fireEvent.focus(columns[2]!);
    expect(screen.getByTestId("chart-tooltip").textContent).toContain(tCurrency(300 / 1e6));
    fireEvent.blur(columns[2]!);
    expect(screen.queryByTestId("chart-tooltip")).toBeNull();
  });

  it("a focused column keeps its value shown after the pointer leaves another one", () => {
    // The shown value is `hovered ?? focused`: losing the hover must not
    // blank a value whose column still has keyboard focus.
    render(<CostChart series={series()} label="Cost" />);
    const columns = screen.getAllByTestId("chart-column");
    fireEvent.focus(columns[0]!);
    fireEvent.mouseEnter(columns[2]!);
    expect(screen.getByTestId("chart-tooltip").textContent).toContain(tCurrency(300 / 1e6));
    fireEvent.mouseLeave(columns[2]!);
    expect(screen.getByTestId("chart-tooltip").textContent).toContain(tCurrency(100 / 1e6));
  });

  it("hovering does not move the roving tab stop", () => {
    render(<CostChart series={series()} label="Cost" />);
    const columns = screen.getAllByTestId("chart-column");
    fireEvent.mouseEnter(columns[2]!);
    expect(columns[0]!.getAttribute("tabindex")).toBe("0");
    expect(columns[2]!.getAttribute("tabindex")).toBe("-1");
  });

  it("the hidden table carries one row per column with the same values", () => {
    render(<CostChart series={series()} label="Cost" />);
    const rows = screen.getAllByTestId("chart-table-row");
    expect(rows).toHaveLength(3);
    expect(rows[2]!.textContent).toContain(tCurrency(300 / 1e6));
  });

  it("an all-zero series renders without dividing by zero", () => {
    const allZero = series({
      points: [point("2026-09-01", 0, true), point("2026-09-02", 0, true)],
      costMicroUsd: 0,
    });
    expect(() => render(<CostChart series={allZero} label="Cost" />)).not.toThrow();
    const columns = screen.getAllByTestId("chart-column");
    for (const column of columns) {
      const fill = column.querySelector(".cost-chart__fill") as HTMLElement;
      expect(fill.style.height).toBe("0%");
    }
  });

  it("the undated note renders only when undated cost is non-zero", () => {
    const { unmount } = render(<CostChart series={series()} label="Cost" />);
    expect(screen.queryByTestId("chart-undated")).toBeNull();
    unmount();

    render(
      <CostChart series={series({ undated: { requests: 2, costMicroUsd: 1234 } })} label="Cost" />,
    );
    expect(screen.getByTestId("chart-undated")).not.toBeNull();
  });

  it("renders the unfilled note when filled is false", () => {
    render(<CostChart series={series({ filled: false })} label="Cost" />);
    expect(screen.getByTestId("chart-unfilled")).not.toBeNull();
  });

  it("a week column is labelled by its Monday", () => {
    const weekSeries = series({
      granularity: "week",
      points: [point("2026-09-14", 100)],
    });
    render(<CostChart series={weekSeries} label="Cost" />);
    const row = screen.getAllByTestId("chart-table-row")[0]!;
    // Derived from the catalogue and the formatter, never typed out
    // (LEARNINGS), and `timeZone: "UTC"` because the key is a bare calendar
    // day — a host-zone format west of UTC would read "13 Sep".
    expect(row.querySelector("td")!.textContent).toBe(
      t("chart.weekOf", {
        day: tDate(Date.UTC(2026, 8, 14), { day: "numeric", month: "short", timeZone: "UTC" }),
      }),
    );
  });

  // CLAUDE.md's "Charting library" section claims this: the chart is
  // hand-rolled HTML/CSS (D9), and no charting library was added. A rule in
  // CLAUDE.md is a claim that needs a test (LEARNINGS).
  it("renders no <svg> at all", () => {
    const { container } = render(<CostChart series={series()} label="Cost" />);
    expect(container.querySelector("svg")).toBeNull();
    expect(container.innerHTML).not.toContain("<svg");
  });
});
