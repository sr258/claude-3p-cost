import { render, screen } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import { ContextBar } from "./context-bar.js";
import type { DateRangeFilterProps } from "./date-range-filter.js";

const RANGE: DateRangeFilterProps = {
  preset: "all",
  fromDay: null,
  toDay: null,
  invalid: false,
  onPreset: () => {},
  onCustomDays: () => {},
};

describe("ContextBar (S16c §5.2: reduced to the period control alone)", () => {
  it("renders the period control", () => {
    render(<ContextBar range={RANGE} />);
    expect(screen.getByTestId("context-bar")).toBeTruthy();
    expect(screen.getByTestId("range-filter")).toBeTruthy();
  });

  it("no longer renders a grouping toggle or a scope select", () => {
    render(<ContextBar range={RANGE} />);
    expect(screen.queryByTestId("grouping-toggle")).toBeNull();
    expect(screen.queryByTestId("context-scope-select")).toBeNull();
  });
});
