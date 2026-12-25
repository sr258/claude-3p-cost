import { render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { formatCurrency } from "../i18n/format.js";
import { locale } from "../state/app-state.js";
import type { ScanGaps } from "../model/project-types.js";
import { GapIndicators } from "./gap-indicators.js";

function gaps(partial: Partial<ScanGaps> = {}): ScanGaps {
  return {
    openRequests: 0,
    sessionsWithoutManifest: 0,
    costMicroUsdWithoutManifest: 0,
    archivedSessions: 0,
    ...partial,
  };
}

describe("GapIndicators", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("renders one sentence per non-zero gap", () => {
    render(
      <GapIndicators
        gaps={gaps({ openRequests: 14, sessionsWithoutManifest: 2, archivedSessions: 3 })}
        rangeActive={true}
        undatedExcluded={4}
      />,
    );
    expect(screen.getByTestId("gap-open-requests")).toBeTruthy();
    expect(screen.getByTestId("gap-sessions-without-manifest")).toBeTruthy();
    expect(screen.getByTestId("gap-archived-sessions")).toBeTruthy();
    expect(screen.getByTestId("gap-undated-excluded")).toBeTruthy();
  });

  it("renders nothing at all when every count is zero", () => {
    const { container } = render(
      <GapIndicators gaps={gaps()} rangeActive={false} undatedExcluded={0} />,
    );
    expect(container.textContent).toBe("");
    expect(screen.queryByTestId("gap-indicators")).toBeNull();
  });

  it("the open-request sentence carries the not-recorded explanation and, while a range is active, the unfiltered qualifier", () => {
    const { unmount } = render(
      <GapIndicators gaps={gaps({ openRequests: 14 })} rangeActive={false} undatedExcluded={0} />,
    );
    const inactive = screen.getByTestId("gap-open-requests").textContent ?? "";
    expect(inactive).toContain("14");
    expect(inactive).not.toContain("(");
    unmount();

    render(
      <GapIndicators gaps={gaps({ openRequests: 14 })} rangeActive={true} undatedExcluded={0} />,
    );
    const active = screen.getByTestId("gap-open-requests").textContent ?? "";
    expect(active).toContain("14");
    expect(active.length).toBeGreaterThan(inactive.length);
  });

  it("the missing-manifest sentence carries the cost through the currency formatter", () => {
    locale.value = "de";
    render(
      <GapIndicators
        gaps={gaps({ sessionsWithoutManifest: 1, costMicroUsdWithoutManifest: 1_413_580_000 })}
        rangeActive={false}
        undatedExcluded={0}
      />,
    );
    expect(screen.getByTestId("gap-sessions-without-manifest").textContent).toContain(
      formatCurrency("de", 1413.58),
    );
  });

  it("the undated-excluded sentence appears only while a range is active", () => {
    const { unmount } = render(
      <GapIndicators gaps={gaps()} rangeActive={true} undatedExcluded={4} />,
    );
    expect(screen.getByTestId("gap-undated-excluded").textContent).toContain("4");
    unmount();

    render(<GapIndicators gaps={gaps()} rangeActive={false} undatedExcluded={4} />);
    expect(screen.queryByTestId("gap-undated-excluded")).toBeNull();
  });

  it("the archived-session sentence appears on its own", () => {
    render(
      <GapIndicators
        gaps={gaps({ archivedSessions: 3 })}
        rangeActive={false}
        undatedExcluded={0}
      />,
    );
    expect(screen.getByTestId("gap-archived-sessions").textContent).toContain("3");
    expect(screen.queryByTestId("gap-open-requests")).toBeNull();
    expect(screen.queryByTestId("gap-sessions-without-manifest")).toBeNull();
    expect(screen.queryByTestId("gap-undated-excluded")).toBeNull();
  });

  it("omits an indicator whose own count is zero while another gap is present", () => {
    render(
      <GapIndicators gaps={gaps({ openRequests: 5 })} rangeActive={false} undatedExcluded={0} />,
    );
    expect(screen.queryByTestId("gap-sessions-without-manifest")).toBeNull();
    expect(screen.queryByTestId("gap-archived-sessions")).toBeNull();
  });
});
