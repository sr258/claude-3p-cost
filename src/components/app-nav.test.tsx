import { render, screen } from "@testing-library/preact";
import { describe, expect, it, vi } from "vitest";
import { translate } from "../i18n/translate.js";
import { AppNav } from "./app-nav.js";

describe("AppNav", () => {
  it("renders one nav item per section, in the declared order", () => {
    render(<AppNav section="report" onNavigate={() => {}} />);
    const nav = screen.getByTestId("app-nav");
    const buttons = nav.querySelectorAll("button");
    expect([...buttons].map((b) => b.getAttribute("data-testid"))).toEqual([
      "nav-report",
      "nav-prices",
    ]);
  });

  it("the Costs item is current on the start, project and session pages (S16c §5.2)", () => {
    render(<AppNav section="report" onNavigate={() => {}} />);
    expect(screen.getByTestId("nav-report").getAttribute("aria-current")).toBe("page");
    // Preact drops a non-data-*/aria-* attribute entirely when falsy — the
    // attribute must be ABSENT, never the string "false" (LEARNINGS).
    expect(screen.getByTestId("nav-prices").hasAttribute("aria-current")).toBe(false);
  });

  it("marks only the active section with aria-current", () => {
    render(<AppNav section="prices" onNavigate={() => {}} />);
    expect(screen.getByTestId("nav-prices").getAttribute("aria-current")).toBe("page");
    expect(screen.getByTestId("nav-report").hasAttribute("aria-current")).toBe(false);
  });

  it("calls onNavigate with the clicked section key", () => {
    const onNavigate = vi.fn();
    render(<AppNav section="report" onNavigate={onNavigate} />);
    screen.getByTestId("nav-prices").click();
    expect(onNavigate).toHaveBeenCalledWith("prices");
  });

  it("labels each item from the catalogue", () => {
    render(<AppNav section="report" onNavigate={() => {}} />);
    expect(screen.getByTestId("nav-report").textContent).toBe(translate("en", "nav.overview"));
    expect(screen.getByTestId("nav-prices").textContent).toBe(translate("en", "nav.prices"));
  });
});
