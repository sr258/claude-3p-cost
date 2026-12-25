import { render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { formatCurrency } from "../i18n/format.js";
import { locale } from "../state/app-state.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "../model/totals.js";
import type { CostTotals, ModelBreakdown, ModelTotal } from "../model/report-types.js";
import { ModelPanel } from "./model-panel.js";

function model(overrides: Partial<ModelTotal> & Pick<ModelTotal, "model">): ModelTotal {
  return {
    costMicroUsd: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
    webSearchRequests: 0,
    requests: 0,
    ...overrides,
  };
}

function breakdown(models: readonly ModelTotal[]): ModelBreakdown {
  return {
    models,
    costMicroUsd: models.reduce((sum, m) => sum + m.costMicroUsd, 0),
  };
}

function totalsOf(costMicroUsd: number): CostTotals {
  return { ...EMPTY_TOTALS, costMicroUsd };
}

describe("ModelPanel", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("renders one row per model in the order given and never re-sorts", () => {
    const bd = breakdown([
      model({ model: "claude-opus-5", costMicroUsd: 600_000_000 }),
      model({ model: "claude-sonnet-5", costMicroUsd: 100_000_000 }),
    ]);
    render(
      <ModelPanel breakdown={bd} totals={totalsOf(bd.costMicroUsd)} scope={{ kind: "all" }} />,
    );
    const rows = screen.getAllByTestId("model-row");
    expect(rows.map((r) => r.getAttribute("data-model"))).toEqual([
      "claude-opus-5",
      "claude-sonnet-5",
    ]);
  });

  it("keeps model variants distinct: the [1m] suffix is a separate row", () => {
    const bd = breakdown([
      model({ model: "claude-opus-5", costMicroUsd: 600_000_000 }),
      model({ model: "claude-opus-5[1m]", costMicroUsd: 300_000_000 }),
    ]);
    render(
      <ModelPanel breakdown={bd} totals={totalsOf(bd.costMicroUsd)} scope={{ kind: "all" }} />,
    );
    const rows = screen.getAllByTestId("model-row");
    expect(rows.map((r) => r.getAttribute("data-model"))).toEqual([
      "claude-opus-5",
      "claude-opus-5[1m]",
    ]);
  });

  it("shares are computed against the model-usage sum and add up to 100 percent", () => {
    const bd = breakdown([
      model({ model: "a", costMicroUsd: 300 }),
      model({ model: "b", costMicroUsd: 700 }),
    ]);
    render(
      <ModelPanel breakdown={bd} totals={totalsOf(bd.costMicroUsd)} scope={{ kind: "all" }} />,
    );
    const shares = screen
      .getAllByTestId("model-share-bar")
      .map((el) => Number(el.getAttribute("data-share")));
    expect(shares.reduce((sum, s) => sum + s, 0)).toBeCloseTo(1, 10);
  });

  it("renders a share bar whose data-share matches the rendered share", () => {
    const bd = breakdown([
      model({ model: "a", costMicroUsd: 784 }),
      model({ model: "b", costMicroUsd: 216 }),
    ]);
    render(
      <ModelPanel breakdown={bd} totals={totalsOf(bd.costMicroUsd)} scope={{ kind: "all" }} />,
    );
    const bar = screen.getAllByTestId("model-share-bar")[0]!;
    expect(bar.getAttribute("data-share")).toBe("0.7840");
  });

  it("hides the share bar from assistive technology while the share stays as text", () => {
    const bd = breakdown([model({ model: "a", costMicroUsd: 1 })]);
    render(
      <ModelPanel breakdown={bd} totals={totalsOf(bd.costMicroUsd)} scope={{ kind: "all" }} />,
    );
    const barCell = screen.getByTestId("model-share-bar").closest("td");
    expect(barCell?.getAttribute("aria-hidden")).toBe("true");
    const cell = screen.getByTestId("cell-model-share");
    expect(cell.textContent).not.toBe("");
  });

  it("renders an unattributed row with no share, but still a bar sized by its cost", () => {
    const bd = breakdown([model({ model: "a", costMicroUsd: 100 })]);
    render(<ModelPanel breakdown={bd} totals={totalsOf(140)} scope={{ kind: "all" }} />);
    const row = screen.getByTestId("model-unattributed-row");
    expect(within(row).getByTestId("cell-model-cost")).toBeTruthy();
    expect(within(row).getByTestId("cell-model-share").textContent).toBe("");
    expect(within(row).getByTestId("model-share-bar")).toBeTruthy();
  });

  it("the bar width scales to the largest row while data-share keeps the true share", () => {
    // A fixture where the two deliberately differ (LEARNINGS): the second
    // model has the larger absolute cost but a smaller share once the
    // unattributed remainder is counted, so a width/share mix-up fails.
    const bd = breakdown([
      model({ model: "a", costMicroUsd: 100 }),
      model({ model: "b", costMicroUsd: 300 }),
    ]);
    render(<ModelPanel breakdown={bd} totals={totalsOf(500)} scope={{ kind: "all" }} />);
    const bars = screen.getAllByTestId("model-share-bar");
    // Max cost across the two models plus the 100-µUSD unattributed row is
    // 300 — "b" is the max and renders at full width; "a" at 100/300.
    expect((bars[0] as HTMLElement).style.width).toBe(`${(100 / 300) * 100}%`);
    expect((bars[1] as HTMLElement).style.width).toBe("100%");
    expect(bars[0]!.getAttribute("data-share")).toBe((100 / 400).toFixed(4));
    expect(bars[1]!.getAttribute("data-share")).toBe((300 / 400).toFixed(4));
  });

  it("the unattributed row is included in the bar maximum and carries an empty share cell", () => {
    const bd = breakdown([model({ model: "a", costMicroUsd: 100 })]);
    // Unattributed remainder (400) is larger than the one model's cost, so
    // it, not the model, sets the maximum the model's bar scales against.
    render(<ModelPanel breakdown={bd} totals={totalsOf(500)} scope={{ kind: "all" }} />);
    const bars = screen.getAllByTestId("model-share-bar");
    expect((bars[0] as HTMLElement).style.width).toBe(`${(100 / 400) * 100}%`);
    expect((bars[1] as HTMLElement).style.width).toBe("100%");
    const unattributedRow = screen.getByTestId("model-unattributed-row");
    expect(within(unattributedRow).getByTestId("cell-model-share").textContent).toBe("");
  });

  it("renders no unattributed row when the two totals agree", () => {
    const bd = breakdown([model({ model: "a", costMicroUsd: 100 })]);
    render(<ModelPanel breakdown={bd} totals={totalsOf(100)} scope={{ kind: "all" }} />);
    expect(screen.queryByTestId("model-unattributed-row")).toBeNull();
  });

  it("renders the empty state when the breakdown has no models", () => {
    render(
      <ModelPanel
        breakdown={EMPTY_MODEL_BREAKDOWN}
        totals={EMPTY_TOTALS}
        scope={{ kind: "all" }}
      />,
    );
    expect(screen.getByTestId("model-empty")).toBeTruthy();
  });

  // S16a §7.1 removed `onClose`/`onResetScope`; S16c removed the scope
  // control outright, because the open page IS the scope (the breakdown is
  // a tab of the start or project page, and `app.tsx` chooses which
  // `ModelBreakdown` it gets — covered by `app.test.tsx`'s "the project
  // page's figures come from the group and the start page's from the
  // report" and `navigation.spec.ts`'s Models-tab cases). What ModelPanel
  // keeps is the scope LABEL.
  it("renders the scope label for a group scope", () => {
    render(
      <ModelPanel
        breakdown={EMPTY_MODEL_BREAKDOWN}
        totals={EMPTY_TOTALS}
        scope={{ kind: "group", label: "Nebula Launch" }}
      />,
    );
    expect(screen.getByTestId("model-scope-label").textContent).toContain("Nebula Launch");
  });

  it("renders no reset control — the panel no longer owns one (S16a)", () => {
    render(
      <ModelPanel
        breakdown={EMPTY_MODEL_BREAKDOWN}
        totals={EMPTY_TOTALS}
        scope={{ kind: "all" }}
      />,
    );
    expect(screen.queryByTestId("scope-reset")).toBeNull();
  });

  it("divides micro-USD by 1e6 exactly once, at the cell", () => {
    const bd = breakdown([model({ model: "a", costMicroUsd: 1_413_580_000 })]);
    locale.value = "en";
    render(
      <ModelPanel breakdown={bd} totals={totalsOf(bd.costMicroUsd)} scope={{ kind: "all" }} />,
    );
    expect(screen.getByTestId("cell-model-cost").textContent).toBe(formatCurrency("en", 1413.58));
  });

  it("renders identical data-testids in German and in English", () => {
    const bd = breakdown([model({ model: "a", costMicroUsd: 100 })]);
    locale.value = "de";
    const { unmount } = render(
      <ModelPanel breakdown={bd} totals={totalsOf(140)} scope={{ kind: "group", label: "X" }} />,
    );
    const deIds = screen.getByTestId("model-panel").querySelectorAll("[data-testid]").length;
    unmount();

    locale.value = "en";
    render(
      <ModelPanel breakdown={bd} totals={totalsOf(140)} scope={{ kind: "group", label: "X" }} />,
    );
    const enIds = screen.getByTestId("model-panel").querySelectorAll("[data-testid]").length;

    expect(enIds).toBe(deIds);
  });

  it("renders no scope line under the session scope, and one under the other two", () => {
    const bd = breakdown([model({ model: "claude-opus-5", costMicroUsd: 100 })]);
    const { unmount } = render(
      <ModelPanel breakdown={bd} totals={totalsOf(100)} scope={{ kind: "session" }} />,
    );
    expect(screen.queryByTestId("model-scope-label")).toBeNull();
    unmount();

    render(<ModelPanel breakdown={bd} totals={totalsOf(100)} scope={{ kind: "all" }} />);
    expect(screen.getByTestId("model-scope-label")).toBeTruthy();
  });

  it("renders no chevron glyph on a model row", () => {
    const bd = breakdown([model({ model: "claude-opus-5", costMicroUsd: 100 })]);
    render(<ModelPanel breakdown={bd} totals={totalsOf(100)} scope={{ kind: "all" }} />);
    const row = screen.getByTestId("model-row");
    expect(row.querySelectorAll("td")[2]?.textContent).toBe("");
  });
});
