import { fireEvent, render, screen } from "@testing-library/preact";
import { describe, expect, it, vi } from "vitest";
import { formatCurrency } from "../i18n/format.js";
import { CostBarRow, type CostBarRowProps } from "./cost-bar-row.js";

function renderRow(overrides: Partial<CostBarRowProps> = {}) {
  const props: CostBarRowProps = {
    rowTestId: "group-row",
    rowAttributes: null,
    name: "Aurora Team",
    nameTestId: "cell-project",
    secondary: "3 sessions",
    secondaryTestId: "cell-group-sessions",
    secondaryBlock: false,
    costMicroUsd: 1_500_000,
    costTestId: "cell-cost",
    barShare: 0.5,
    barTestId: null,
    barData: null,
    onOpen: null,
    openTestId: null,
    approximate: false,
    ...overrides,
  };
  return render(
    <table>
      <tbody>
        <CostBarRow {...props} />
      </tbody>
    </table>,
  );
}

describe("CostBarRow", () => {
  it("renders name, secondary text, bar and cost in one row", () => {
    renderRow();
    expect(screen.getByTestId("cell-project").textContent).toContain("Aurora Team");
    expect(screen.getByTestId("cell-group-sessions").textContent).toBe("3 sessions");
    expect(screen.getByTestId("cell-cost").textContent).toBe(formatCurrency("en", 1.5));
  });

  it("the bar width is the share it is given and the bar carries no readable text", () => {
    renderRow({ barShare: 0.4211, barTestId: "model-share-bar" });
    const bar = screen.getByTestId("model-share-bar");
    expect(bar.getAttribute("style")).toContain("42.11%");
    expect(bar.textContent).toBe("");
  });

  it("the bar cell and the chevron cell are hidden from assistive technology", () => {
    renderRow({ barTestId: "model-share-bar" });
    const barCell = screen.getByTestId("model-share-bar").closest("td");
    expect(barCell?.getAttribute("aria-hidden")).toBe("true");
    const row = screen.getByTestId("group-row");
    const chevronCell = row.querySelectorAll("td")[2];
    expect(chevronCell.getAttribute("aria-hidden")).toBe("true");
  });

  it("a row with onOpen renders exactly one button whose name comes from its content", () => {
    const onOpen = vi.fn();
    renderRow({ onOpen, openTestId: "group-open", name: "Nebula" });
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0].hasAttribute("aria-label")).toBe(false);
    expect(buttons[0].textContent).toContain("Nebula");
    fireEvent.click(buttons[0]);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("a row without onOpen attaches no click handler", () => {
    const addSpy = vi.spyOn(HTMLElement.prototype, "addEventListener");

    // Positive control: a row that IS wired attaches a "click" listener, so
    // the spy itself is proven capable of catching one before the real case
    // is asserted on a clean call count.
    const wired = renderRow({ onOpen: vi.fn(), openTestId: "group-open" });
    expect(addSpy.mock.calls.some(([type]) => type === "click")).toBe(true);
    wired.unmount();
    addSpy.mockClear();

    const unwired = renderRow({ onOpen: null, openTestId: null });
    expect(unwired.queryAllByRole("button")).toHaveLength(0);
    expect(addSpy.mock.calls.some(([type]) => type === "click")).toBe(false);
    addSpy.mockRestore();
  });

  it("a zero-cost row still renders a bar element with zero width", () => {
    renderRow({ costMicroUsd: 0, barShare: 0, barTestId: "model-share-bar" });
    const bar = screen.getByTestId("model-share-bar");
    expect(bar.getAttribute("style")).toContain("0%");
    expect(screen.getByTestId("cell-cost").textContent).toBe(formatCurrency("en", 0));
  });

  it("rowAttributes and barData reach the DOM unchanged", () => {
    renderRow({
      rowAttributes: { "data-group-key": "space-nebula" },
      barData: { "data-share": "0.4211" },
      barTestId: "model-share-bar",
    });
    expect(screen.getByTestId("group-row").getAttribute("data-group-key")).toBe("space-nebula");
    expect(screen.getByTestId("model-share-bar").getAttribute("data-share")).toBe("0.4211");
  });

  it("prefixes the cost with ≈ when approximate is true", () => {
    renderRow({ approximate: true, costMicroUsd: 1_500_000 });
    expect(screen.getByTestId("cell-cost").textContent).toBe(`≈\u00a0${formatCurrency("en", 1.5)}`);
  });

  it("renders no prefix when approximate is false", () => {
    renderRow({ approximate: false, costMicroUsd: 1_500_000 });
    expect(screen.getByTestId("cell-cost").textContent).toBe(formatCurrency("en", 1.5));
  });

  it("renders the chevron glyph only for a row with an open action", () => {
    const { unmount } = renderRow({ onOpen: vi.fn(), openTestId: "group-open" });
    const wiredRow = screen.getByTestId("group-row");
    expect(wiredRow.querySelectorAll("td")[2]?.textContent).toBe("›");
    unmount();

    renderRow({ onOpen: null, openTestId: null });
    const staticRow = screen.getByTestId("group-row");
    expect(staticRow.querySelectorAll("td")[2]?.textContent).toBe("");
  });
});
