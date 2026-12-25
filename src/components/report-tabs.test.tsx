import { fireEvent, render, screen } from "@testing-library/preact";
import { describe, expect, it, vi } from "vitest";
import { t } from "../i18n/index.js";
import { ReportTabs } from "./report-tabs.js";
import type { ReportTab } from "../state/app-state.js";

describe("ReportTabs (S16c §0.1 D5)", () => {
  it("renders the list tab selected by default", () => {
    render(
      <ReportTabs
        value="list"
        onChange={() => {}}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );
    expect(screen.getByTestId("tab-list").getAttribute("aria-selected")).toBe("true");
  });

  it("aria-selected is 'false' on the inactive tab and 'true' on the active one", () => {
    render(
      <ReportTabs
        value="list"
        onChange={() => {}}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );
    expect(screen.getByTestId("tab-list").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("tab-models").getAttribute("aria-selected")).toBe("false");
  });

  it("the selected tab is the only one in the tab order", () => {
    render(
      <ReportTabs
        value="list"
        onChange={() => {}}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );
    expect(screen.getByTestId("tab-list").getAttribute("tabindex")).toBe("0");
    expect(screen.getByTestId("tab-models").getAttribute("tabindex")).toBe("-1");
  });

  it("the panel is referenced by aria-controls and labelled by its tab", () => {
    render(
      <ReportTabs
        value="list"
        onChange={() => {}}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );
    const tab = screen.getByTestId("tab-list");
    expect(tab.getAttribute("aria-controls")).toBe("x-panel-list");
    expect(tab.id).toBe("x-tab-list");
  });

  it("clicking a tab calls onChange with its key", () => {
    const onChange = vi.fn();
    render(
      <ReportTabs
        value="list"
        onChange={onChange}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );
    screen.getByTestId("tab-models").click();
    expect(onChange).toHaveBeenCalledWith("models");
  });

  it("labels the list tab from the given key", () => {
    render(
      <ReportTabs
        value="list"
        onChange={() => {}}
        listLabelKey="tabs.sessions"
        idPrefix="x"
        trailing={null}
      />,
    );
    expect(screen.getByTestId("tab-list").textContent).toBe(t("tabs.sessions"));
  });

  it("ArrowRight moves selection to the next tab and ArrowLeft back", async () => {
    let current: ReportTab = "list";
    const onChange = vi.fn((next: ReportTab) => {
      current = next;
    });
    const { rerender } = render(
      <ReportTabs
        value={current}
        onChange={onChange}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );

    fireEvent.keyDown(screen.getByTestId("tab-list"), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("models");
    rerender(
      <ReportTabs
        value="models"
        onChange={onChange}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );

    fireEvent.keyDown(screen.getByTestId("tab-models"), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("list");
  });

  it("Home and End select the first and last tab", () => {
    const onChange = vi.fn();
    render(
      <ReportTabs
        value="models"
        onChange={onChange}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );
    fireEvent.keyDown(screen.getByTestId("tab-models"), { key: "Home" });
    expect(onChange).toHaveBeenLastCalledWith("list");
    fireEvent.keyDown(screen.getByTestId("tab-models"), { key: "End" });
    expect(onChange).toHaveBeenLastCalledWith("models");
  });

  it("renders the trailing control when one is given, and nothing when null", () => {
    const { rerender } = render(
      <ReportTabs
        value="list"
        onChange={() => {}}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={<button data-testid="order-toggle">order</button>}
      />,
    );
    expect(screen.getByTestId("order-toggle")).not.toBeNull();

    rerender(
      <ReportTabs
        value="list"
        onChange={() => {}}
        listLabelKey="tabs.projects"
        idPrefix="x"
        trailing={null}
      />,
    );
    expect(screen.queryByTestId("order-toggle")).toBeNull();
  });
});
