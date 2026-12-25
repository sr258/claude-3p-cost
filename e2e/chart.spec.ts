/**
 * US-5.2/US-3.3's column chart (S16e plan §5.3, §8.4). Replaces
 * `e2e/trend.spec.ts` — the trend table is gone, the chart is a hand-rolled
 * column figure (D9) with a roving tabindex and a visually-hidden table
 * twin (D7). Every assertion is on `data-testid`, a `data-*` attribute, or a
 * string derived from `formatCurrency` — never a quoted English string
 * (LEARNINGS: the translated-text trap in its easiest disguise). No new date
 * assertions (LEARNINGS: `localZoneOffset` in an e2e test means the CI
 * machine's zone) — every fixture instant here is noon UTC and keys are
 * asserted as `data-key` strings, never formatted.
 */
import { expect, test } from "@playwright/test";
import { formatCurrency, formatDate } from "../src/i18n/format.js";
import { gotoApp } from "./support/app.js";
import { TREND_GAP_DAY_KEY, TREND_SPACE_ID, trendTree } from "./fixtures/trees.js";

function chartColumn(page: import("@playwright/test").Page, key: string) {
  return page.locator(`[data-testid="chart-column"][data-key="${key}"]`);
}

test("the chart renders one column per step for the active period", async ({ page }) => {
  await gotoApp(page, { tree: trendTree, locale: "en" });

  // 2026-04-01 through 2026-05-01 inclusive, the observed span across both
  // projects under "Alles" -- 31 day columns, the gap zero-filled rather
  // than omitted.
  await expect(page.getByTestId("chart-column")).toHaveCount(31);
  await expect(chartColumn(page, "2026-04-01")).toHaveCount(1);
  await expect(chartColumn(page, "2026-05-01")).toHaveCount(1);
});

test("the chart's values are reachable by keyboard", async ({ page }) => {
  await gotoApp(page, { tree: trendTree, locale: "en" });

  // Tab onto the chart's first (and only initially tabbable) column, then
  // move with ArrowRight -- the roving tabindex keeps exactly one column
  // reachable at a time.
  await page.getByTestId("chart-column").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  // 2026-04-01, 04-02, then 04-03 -- the deliberate gap day, cost 0.
  const gapDayText = formatDate("en", Date.UTC(2026, 3, 3), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  await expect(page.getByTestId("chart-tooltip")).toHaveText(
    `${gapDayText} · ${formatCurrency("en", 0)}`,
  );
});

test("the chart appears on the project page scoped to that project", async ({ page }) => {
  await gotoApp(page, { tree: trendTree, locale: "en" });

  await page
    .locator(`[data-testid="group-row"][data-group-key="${TREND_SPACE_ID}"]`)
    .getByTestId("group-open")
    .click();

  await expect(page.getByTestId("cost-chart")).toBeVisible();
  // 2026-04-10 is project B's request only -- scoped to project A, that
  // column is zero, unlike the global chart where it carries B's 5.00.
  await expect(chartColumn(page, "2026-04-10")).toHaveAttribute("data-zero", "true");
});

test("the tooltip is shown only on interaction, over its column and inside the chart", async ({
  page,
}) => {
  await gotoApp(page, { tree: trendTree, locale: "en" });

  const tooltip = page.getByTestId("chart-tooltip");
  const bars = page.locator(".cost-chart__bars");
  const columns = page.getByTestId("chart-column");
  const count = await columns.count();

  // Nothing before any interaction.
  await expect(tooltip).toHaveCount(0);

  // Middle: the tooltip's centre sits over its own column.
  const middle = columns.nth(Math.floor(count / 2));
  await middle.hover();
  await expect(tooltip).toHaveCount(1);
  const middleBox = (await middle.boundingBox())!;
  const tipMiddle = (await tooltip.boundingBox())!;
  const tipCentre = tipMiddle.x + tipMiddle.width / 2;
  expect(tipCentre).toBeGreaterThanOrEqual(middleBox.x - 1);
  expect(tipCentre).toBeLessThanOrEqual(middleBox.x + middleBox.width + 1);

  // Both ends: fully inside the chart box, not half outside it.
  const chartBox = (await bars.boundingBox())!;
  for (const index of [0, count - 1]) {
    await columns.nth(index).hover();
    const tip = (await tooltip.boundingBox())!;
    expect(tip.x).toBeGreaterThanOrEqual(chartBox.x - 1);
    expect(tip.x + tip.width).toBeLessThanOrEqual(chartBox.x + chartBox.width + 1);
  }

  // Gone again once the pointer leaves the chart entirely.
  await page.getByTestId("page-heading").hover();
  await expect(tooltip).toHaveCount(0);
});

test("a step with no activity renders as a zero column, not a gap", async ({ page }) => {
  await gotoApp(page, { tree: trendTree, locale: "en" });

  const gapColumn = chartColumn(page, TREND_GAP_DAY_KEY);
  await expect(gapColumn).toHaveCount(1);
  await expect(gapColumn).toHaveAttribute("data-zero", "true");

  // Still 31 columns -- the gap is a column, not a hole in the sequence.
  await expect(page.getByTestId("chart-column")).toHaveCount(31);
});
