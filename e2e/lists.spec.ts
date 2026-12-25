/**
 * S16e plan §8.4: the reduced project/session lists (US-2.1/US-2.2) and the
 * data-gap sentences (US-1.5) below them. `listsTree` (`fixtures/trees.ts`)
 * gives one project nine sessions with cost and recency deliberately
 * inverted, so the eight-row cut, "show all" and the order toggle are all
 * independently observable. Every assertion is on `data-testid`, an
 * attribute, or a value derived from a fixture constant -- never quoted
 * translated text (LEARNINGS).
 */
import { expect, test } from "@playwright/test";
import { gotoApp } from "./support/app.js";
import {
  groupingTree,
  LISTS_COST_DESC_ORDER,
  LISTS_RECENT_DESC_ORDER,
  LISTS_SPACE_ID,
  listsTree,
} from "./fixtures/trees.js";

async function openListsProject(page: import("@playwright/test").Page): Promise<void> {
  const row = page.locator(`[data-testid="group-row"][data-group-key="${LISTS_SPACE_ID}"]`);
  await row.getByTestId("group-open").click();
  await expect(page.getByTestId("session-list")).toBeVisible();
}

/** Reads `data-session-id` off every current `session-row`, in DOM order. */
async function sessionRowIds(page: import("@playwright/test").Page): Promise<string[]> {
  return page
    .getByTestId("session-row")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-session-id")));
}

test("the first eight sessions, then show all", async ({ page }) => {
  await gotoApp(page, { tree: listsTree, locale: "en" });
  await openListsProject(page);

  const rows = page.getByTestId("session-row");
  await expect(rows).toHaveCount(8);
  await expect.poll(() => sessionRowIds(page)).toEqual(LISTS_COST_DESC_ORDER.slice(0, 8));
  await expect(page.getByTestId("session-show-all")).toBeVisible();

  await page.getByTestId("session-show-all").click();

  await expect(rows).toHaveCount(9);
  await expect.poll(() => sessionRowIds(page)).toEqual([...LISTS_COST_DESC_ORDER]);
  await expect(page.getByTestId("session-show-all")).toHaveCount(0);
});

test("show all survives opening a session and coming back", async ({ page }) => {
  await gotoApp(page, { tree: listsTree, locale: "en" });
  await openListsProject(page);

  await page.getByTestId("session-show-all").click();
  await expect(page.getByTestId("session-row")).toHaveCount(9);

  await page.getByTestId("session-open").first().click();
  await expect(page.getByTestId("back-link")).toBeVisible();
  await page.getByTestId("back-link").click();

  await expect(page.getByTestId("session-list")).toBeVisible();
  await expect(page.getByTestId("session-row")).toHaveCount(9);
  await expect(page.getByTestId("session-show-all")).toHaveCount(0);
});

test("focus lands on the ninth row after show all", async ({ page }) => {
  await gotoApp(page, { tree: listsTree, locale: "en" });
  await openListsProject(page);

  await page.getByTestId("session-show-all").click();

  const ninthId = LISTS_COST_DESC_ORDER[8];
  const ninthOpenButton = page
    .locator(`[data-testid="session-row"][data-session-id="${ninthId}"]`)
    .getByTestId("session-open");

  // A retrying assertion: the focus move happens in an effect that runs
  // after the click's own render, not synchronously with it (LEARNINGS).
  await expect(ninthOpenButton).toBeFocused();
});

test("switching to newest first reorders the rows and survives navigation", async ({ page }) => {
  await gotoApp(page, { tree: listsTree, locale: "en" });
  await openListsProject(page);

  await expect.poll(() => sessionRowIds(page)).toEqual(LISTS_COST_DESC_ORDER.slice(0, 8));

  await page.getByTestId("session-order").click();

  await expect.poll(() => sessionRowIds(page)).toEqual(LISTS_RECENT_DESC_ORDER.slice(0, 8));

  await page.getByTestId("session-open").first().click();
  await expect(page.getByTestId("back-link")).toBeVisible();
  await page.getByTestId("back-link").click();

  await expect(page.getByTestId("session-list")).toBeVisible();
  await expect.poll(() => sessionRowIds(page)).toEqual(LISTS_RECENT_DESC_ORDER.slice(0, 8));
});

test("a row's cost is text in the same row as its bar", async ({ page }) => {
  await gotoApp(page, { tree: listsTree, locale: "en" });
  await openListsProject(page);

  const firstRow = page.getByTestId("session-row").first();
  const costCell = firstRow.getByTestId("cell-cost");
  await expect(costCell).toBeVisible();
  await expect(costCell).not.toHaveText("");

  const barCell = firstRow.locator("td").first();
  await expect(barCell).toHaveAttribute("aria-hidden", "true");
});

// US-3.3: "lists carry proportional bars in their rows". A bar whose cell
// collapses to zero width passes every unit test — jsdom has no layout, so
// the percentage width the component sets is a percentage of nothing. Only
// a measured box can see it, and the Models tab is where it actually
// happened (the name and cost cells took the whole table).
test("every list's bar has a real width, in the lists and in the Models tab", async ({ page }) => {
  await gotoApp(page, { tree: groupingTree, locale: "en" });

  async function barWidth(rowTestId: string): Promise<number> {
    return page
      .locator(`[data-testid="${rowTestId}"]`)
      .first()
      .locator(".cost-bar")
      .evaluate((el) => el.getBoundingClientRect().width);
  }

  expect(await barWidth("group-row")).toBeGreaterThan(20);

  await page.getByTestId("tab-models").click();
  await page.getByTestId("model-panel").waitFor();
  expect(await barWidth("model-row")).toBeGreaterThan(20);
});

test("the gap sentences appear below the list", async ({ page }) => {
  await gotoApp(page, { tree: groupingTree, locale: "en" });

  const projectList = page.getByTestId("project-list");
  const gapIndicators = page.getByTestId("gap-indicators");
  await expect(projectList).toBeVisible();
  await expect(gapIndicators).toBeVisible();

  // "Below the list": the gap section's bounding box sits beneath the
  // project list's, not beside or above it.
  const listBox = await projectList.boundingBox();
  const gapsBox = await gapIndicators.boundingBox();
  expect(listBox).not.toBeNull();
  expect(gapsBox).not.toBeNull();
  expect(gapsBox!.y).toBeGreaterThanOrEqual(listBox!.y + listBox!.height - 1);

  await expect(page.getByTestId("gap-open-requests")).toBeVisible();
  await expect(page.getByTestId("gap-sessions-without-manifest")).toBeVisible();
  await expect(page.getByTestId("gap-archived-sessions")).toBeVisible();
});
