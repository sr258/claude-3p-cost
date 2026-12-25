import { fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { locale } from "../state/app-state.js";
import { PeriodMenu, type PeriodMenuProps } from "./period-menu.js";

function defaultProps(overrides: Partial<PeriodMenuProps> = {}): PeriodMenuProps {
  return {
    preset: "thisMonth",
    activeLabel: "September 2026",
    fromDay: null,
    toDay: null,
    invalid: false,
    onPreset: () => {},
    onCustomDays: () => {},
    ...overrides,
  };
}

describe("PeriodMenu", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("the button names the active period", () => {
    render(<PeriodMenu {...defaultProps({ activeLabel: "September 2026" })} />);
    expect(screen.getByTestId("period-button").textContent).toBe("September 2026");
  });

  it("the popover opens on click and closes on Escape, returning focus to the button", () => {
    render(<PeriodMenu {...defaultProps()} />);
    const button = screen.getByTestId("period-button");
    expect(screen.queryByTestId("period-popover")).toBeNull();

    fireEvent.click(button);
    expect(screen.getByTestId("period-popover")).not.toBeNull();

    fireEvent.keyDown(screen.getByTestId("period-popover"), { key: "Escape" });
    expect(screen.queryByTestId("period-popover")).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("the five presets render in US-5.1's order with the active one checked", () => {
    render(<PeriodMenu {...defaultProps({ preset: "thisQuarter" })} />);
    fireEvent.click(screen.getByTestId("period-button"));
    const radios = screen.getAllByTestId("period-option");
    expect(radios.map((r) => r.getAttribute("data-preset"))).toEqual([
      "thisMonth",
      "lastMonth",
      "thisQuarter",
      "all",
      "custom",
    ]);
    const checked = radios.filter((r) => r.getAttribute("aria-checked") === "true");
    expect(checked).toHaveLength(1);
    expect(checked[0]!.getAttribute("data-preset")).toBe("thisQuarter");
  });

  it("the from/to inputs appear only for the custom preset", () => {
    const { rerender } = render(<PeriodMenu {...defaultProps({ preset: "thisMonth" })} />);
    fireEvent.click(screen.getByTestId("period-button"));
    expect(screen.queryByTestId("period-from")).toBeNull();

    rerender(<PeriodMenu {...defaultProps({ preset: "custom" })} />);
    expect(screen.getByTestId("period-from")).not.toBeNull();
    expect(screen.getByTestId("period-to")).not.toBeNull();
  });

  it("choosing a preset calls onPreset and closes the popover, except for custom", () => {
    const onPreset = vi.fn();
    render(<PeriodMenu {...defaultProps({ onPreset })} />);
    fireEvent.click(screen.getByTestId("period-button"));
    const radios = screen.getAllByTestId("period-option");
    const lastMonth = radios.find((r) => r.getAttribute("data-preset") === "lastMonth")!;
    fireEvent.click(lastMonth);
    expect(onPreset).toHaveBeenCalledWith("lastMonth");
    expect(screen.queryByTestId("period-popover")).toBeNull();
  });

  it("choosing custom keeps the popover open", () => {
    const onPreset = vi.fn();
    render(<PeriodMenu {...defaultProps({ onPreset })} />);
    fireEvent.click(screen.getByTestId("period-button"));
    const custom = screen
      .getAllByTestId("period-option")
      .find((r) => r.getAttribute("data-preset") === "custom")!;
    fireEvent.click(custom);
    expect(onPreset).toHaveBeenCalledWith("custom");
    expect(screen.getByTestId("period-popover")).not.toBeNull();
  });

  it("an invalid from/to pair renders the alert", () => {
    render(<PeriodMenu {...defaultProps({ preset: "custom", invalid: true })} />);
    fireEvent.click(screen.getByTestId("period-button"));
    expect(screen.getByTestId("period-invalid")).not.toBeNull();
  });

  it("renders identical data-testids in German and in English", () => {
    const { unmount } = render(<PeriodMenu {...defaultProps({ preset: "custom" })} />);
    fireEvent.click(screen.getByTestId("period-button"));
    const enIds = screen
      .getAllByTestId(/period-/)
      .map((el) => el.getAttribute("data-testid"))
      .sort();
    unmount();

    locale.value = "de";
    render(<PeriodMenu {...defaultProps({ preset: "custom" })} />);
    fireEvent.click(screen.getByTestId("period-button"));
    const deIds = screen
      .getAllByTestId(/period-/)
      .map((el) => el.getAttribute("data-testid"))
      .sort();
    expect(deIds).toEqual(enIds);
  });
});
