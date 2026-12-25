import { render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { formatCurrency, formatPercent } from "../i18n/format.js";
import { locale } from "../state/app-state.js";
import { RecomputeNote } from "./recompute-note.js";
import type { Recomputation } from "../model/recompute.js";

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

describe("RecomputeNote", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("names the models that cost the scope its bracket", () => {
    render(
      <RecomputeNote
        recomputation={recomputation({ bracketUnavailableModels: ["claude-fable-5[1m]"] })}
        totalSessions={1}
      />,
    );
    expect(screen.getByTestId("recompute-bracket-unavailable").textContent).toContain(
      "claude-fable-5[1m]",
    );
  });

  it("reports the exclusion count and the affected models", () => {
    render(
      <RecomputeNote
        recomputation={recomputation({
          excluded: { sessions: 2, models: ["model-x"], listCostMicroUsd: 500_000 },
        })}
        totalSessions={27}
      />,
    );
    const exclusion = screen.getByTestId("recompute-exclusion").textContent!;
    expect(exclusion).toContain("2");
    expect(exclusion).toContain("27");
    expect(screen.getByTestId("recompute-excluded-models").textContent).toContain("model-x");
  });

  it("renders the deviation with a signed percentage and amount derived from the formatters", () => {
    locale.value = "de";
    render(<RecomputeNote recomputation={recomputation()} totalSessions={1} />);
    const expectedRatio = formatPercent("de", -0.1, { signDisplay: "exceptZero" });
    const expectedAmount = formatCurrency("de", -0.1, "USD", { signDisplay: "exceptZero" });
    const text = screen.getByTestId("recompute-deviation").textContent!;
    expect(text).toContain(expectedRatio);
    expect(text).toContain(expectedAmount);
  });

  it("renders no exclusion, deviation or bracket note when nothing is configured", () => {
    render(<RecomputeNote recomputation={null} totalSessions={0} />);
    expect(screen.queryByTestId("recompute-exclusion")).toBeNull();
    expect(screen.queryByTestId("recompute-deviation")).toBeNull();
    expect(screen.queryByTestId("recompute-bracket")).toBeNull();
  });
});
