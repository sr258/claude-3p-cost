import { render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { locale } from "../state/app-state.js";
import { formatCurrency, formatNumber, formatPercent } from "../i18n/format.js";
import { translate } from "../i18n/translate.js";
import type { PeriodComparison } from "../model/period-comparison.js";
import { HeadlineTotal, type HeadlineTotalProps } from "./headline-total.js";

function defaultProps(overrides: Partial<HeadlineTotalProps> = {}): HeadlineTotalProps {
  return {
    costMicroUsd: 1_413_590_000,
    sessionCount: 150,
    ownCostMicroUsd: null,
    ownExcludedSessions: 0,
    comparison: null,
    ...overrides,
  };
}

// fromDay/toDay deliberately avoid the digit "1" — a day number embedded in
// the range text must never be mistaken for the percentage figure a test is
// trying to pin (see the rounding-branch tests below, which check for an
// exact "{n}%" substring).
function comparison(overrides: Partial<PeriodComparison> = {}): PeriodComparison {
  return {
    range: { fromMs: 0, toMs: 1 },
    fromDay: "2026-08-02",
    toDay: "2026-08-23",
    previousCostMicroUsd: 100_000_000,
    ratio: 0.78,
    ...overrides,
  };
}

describe("HeadlineTotal", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("renders the scoped cost through tCurrency", () => {
    render(<HeadlineTotal {...defaultProps({ costMicroUsd: 1_413_590_000 })} />);
    expect(screen.getByTestId("headline-cost").textContent).toContain(
      formatCurrency("en", 1413.59),
    );
  });

  it("renders the session count through tNumber, not String", () => {
    locale.value = "de";
    render(<HeadlineTotal {...defaultProps({ sessionCount: 1234 })} />);
    const text = screen.getByTestId("headline-sessions").textContent!;
    expect(text).toContain(formatNumber("de", 1234));
    expect(text).not.toContain(String(1234));
  });

  it("omits the session-count slot when sessionCount is null", () => {
    render(<HeadlineTotal {...defaultProps({ sessionCount: null })} />);
    expect(screen.queryByTestId("headline-sessions")).toBeNull();
  });

  it("omits the comparison line when comparison is null", () => {
    render(<HeadlineTotal {...defaultProps({ comparison: null })} />);
    expect(screen.queryByTestId("headline-comparison")).toBeNull();
  });

  it("renders the comparison sentence with the named day range", () => {
    render(<HeadlineTotal {...defaultProps({ comparison: comparison({ ratio: 0.78 }) })} />);
    const text = screen.getByTestId("headline-comparison").textContent!;
    expect(text).toContain(formatPercent("en", 0.78, { maximumFractionDigits: 0 }));
    expect(text).toContain("2");
    expect(text).toContain("23");
  });

  it("a deviation that rounds to zero reads as unchanged, not as 0% more", () => {
    render(<HeadlineTotal {...defaultProps({ comparison: comparison({ ratio: 0.004 }) })} />);
    const text = screen.getByTestId("headline-comparison").textContent!;
    // "headline.comparisonSame" has no {percent} placeholder at all, so the
    // text can carry no "%" sign; the "more"/"less" branches always do.
    expect(text).not.toContain("%");
  });

  it("a deviation just above the rounding limit reads as more, by exactly 1%", () => {
    render(<HeadlineTotal {...defaultProps({ comparison: comparison({ ratio: 0.005 }) })} />);
    expect(screen.getByTestId("headline-comparison").textContent).toContain(
      formatPercent("en", 0.01, { maximumFractionDigits: 0 }),
    );
  });

  it("the same pair negative: -0.004 rounds to zero and reads as unchanged", () => {
    render(<HeadlineTotal {...defaultProps({ comparison: comparison({ ratio: -0.004 }) })} />);
    const text = screen.getByTestId("headline-comparison").textContent!;
    expect(text).not.toContain("%");
  });

  it("just above the negative rounding limit (-0.005) reads as less, by exactly 1%", () => {
    render(<HeadlineTotal {...defaultProps({ comparison: comparison({ ratio: -0.005 }) })} />);
    expect(screen.getByTestId("headline-comparison").textContent).toContain(
      formatPercent("en", 0.01, { maximumFractionDigits: 0 }),
    );
  });

  it("shows no own-cost line when ownCostMicroUsd is null", () => {
    render(<HeadlineTotal {...defaultProps({ ownCostMicroUsd: null })} />);
    expect(screen.queryByTestId("headline-own-cost")).toBeNull();
  });

  it("marks the own-cost line when sessions were excluded", () => {
    render(
      <HeadlineTotal
        {...defaultProps({
          ownCostMicroUsd: 1_290_440_000,
          ownExcludedSessions: 3,
          sessionCount: 150,
        })}
      />,
    );
    expect(screen.getByTestId("headline-own-cost").textContent).toContain(
      formatCurrency("en", 1290.44),
    );
    const mark = screen.getByTestId("headline-own-excluded");
    expect(mark.textContent).toContain(
      translate("en", "recompute.excluded.other", {
        count: formatNumber("en", 3),
        total: formatNumber("en", 150),
      }),
    );
  });

  it("shows no exclusion marker when nothing was excluded", () => {
    render(<HeadlineTotal {...defaultProps({ ownCostMicroUsd: 1_290_440_000 })} />);
    expect(screen.getByTestId("headline-own-cost")).toBeTruthy();
    expect(screen.queryByTestId("headline-own-excluded")).toBeNull();
  });

  it("renders the same set of data-testids in both locales", () => {
    const props = defaultProps({
      ownCostMicroUsd: 1_290_440_000,
      ownExcludedSessions: 3,
      comparison: comparison(),
    });
    locale.value = "de";
    const { unmount } = render(<HeadlineTotal {...props} />);
    const deIds = screen.getByTestId("headline-total").querySelectorAll("[data-testid]").length;
    unmount();

    locale.value = "en";
    render(<HeadlineTotal {...props} />);
    const enIds = screen.getByTestId("headline-total").querySelectorAll("[data-testid]").length;

    expect(enIds).toBe(deIds);
  });
});
