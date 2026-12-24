/**
 * The project → session drill-down path (S16c plan §7.2, US-2.2, NFR-9,
 * NFR-11). A project row opens its own page instead of expanding (D4), so
 * "two projects open at once" and "collapsing" no longer exist — one
 * project is one page. Every assertion is on `data-testid`,
 * `data-session-id`, `data-group-key`, `aria-sort`, or a value derived from
 * the catalogue — never on a quoted English string (LEARNINGS: a quoted
 * English string in an end-to-end assertion is the translated-text trap in
 * its easiest disguise).
 */
import { expect, test, type Locator } from "@playwright/test";
import { gotoApp } from "./support/app.js";
import {
  AURORA_ARCHIVED_SESSION_ID,
  AURORA_COST_DESC_ORDER,
  AURORA_SPACE_ID,
  AURORA_TITLE_ASC_ORDER,
  drilldownTree,
} from "./fixtures/trees.js";

/**
 * Clicks the real mouse at `locator`'s centre, and first asserts that the
 * row-open button's `::after` overlay (plan §4.2) is what sits there — so
 * the test proves what a user's click on a plain data cell does, rather
 * than what Playwright's actionability machinery is willing to retarget.
 * jsdom cannot see the overlay at all, which is why this claim can only
 * live in an end-to-end spec. `page.mouse.click` is used instead of
 * `locator.click({ force: true })` because only a coordinate click is
 * routed by the browser's own hit testing.
 */
async function clickCentre(locator: Locator): Promise<void> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  const hitTestId = await locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return hit?.getAttribute("data-testid") ?? null;
  });
  expect(hitTestId === "group-open" || hitTestId === "session-open").toBe(true);
  await locator.page().mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
}

test("opening a project shows its sessions in cost-descending order", async ({ page }) => {
  await gotoApp(page, { tree: drilldownTree, locale: "en" });

  const groupRow = page.locator(`[data-testid="group-row"][data-group-key="${AURORA_SPACE_ID}"]`);
  await groupRow.getByTestId("group-open").click();

  await expect(page.getByTestId("session-row")).toHaveCount(4);
  const ids = await page
    .getByTestId("session-row")
    .evaluateAll((rows) => rows.map((r) => r.getAttribute("data-session-id")));
  expect(ids).toEqual(AURORA_COST_DESC_ORDER);
});

test("a mouse click on a row's cost cell opens the page", async ({ page }) => {
  await gotoApp(page, { tree: drilldownTree, locale: "en" });

  const groupRow = page.locator(`[data-testid="group-row"][data-group-key="${AURORA_SPACE_ID}"]`);
  await clickCentre(groupRow.getByTestId("cell-cost"));
  await expect(page.getByTestId("session-row")).toHaveCount(4);

  const firstRow = page.getByTestId("session-row").first();
  await clickCentre(firstRow.getByTestId("cell-cost"));
  await expect(page.getByTestId("back-link")).toBeVisible();
  await expect(page.getByTestId("page-heading")).toBeVisible();
});

test("sorting by title ascending reorders the session rows", async ({ page }) => {
  await gotoApp(page, { tree: drilldownTree, locale: "en" });

  const groupRow = page.locator(`[data-testid="group-row"][data-group-key="${AURORA_SPACE_ID}"]`);
  await groupRow.getByTestId("group-open").click();

  await page.getByTestId("sort-title").first().click();

  const ids = await page
    .getByTestId("session-row")
    .evaluateAll((rows) => rows.map((r) => r.getAttribute("data-session-id")));
  expect(ids).toEqual(AURORA_TITLE_ASC_ORDER);

  const titleHeader = page.getByTestId("sort-title").first().locator("xpath=ancestor::th[1]");
  await expect(titleHeader).toHaveAttribute("aria-sort", "ascending");
});

test("an archived session carries the archived badge", async ({ page }) => {
  await gotoApp(page, { tree: drilldownTree, locale: "en" });

  const groupRow = page.locator(`[data-testid="group-row"][data-group-key="${AURORA_SPACE_ID}"]`);
  await groupRow.getByTestId("group-open").click();

  const archivedRow = page.locator(
    `[data-testid="session-row"][data-session-id="${AURORA_ARCHIVED_SESSION_ID}"]`,
  );
  await expect(archivedRow).toHaveAttribute("data-archived", "true");
  await expect(archivedRow.getByTestId("archived-badge")).toHaveCount(1);
});

test("the row's open button is reachable and operable by keyboard", async ({ page }) => {
  await gotoApp(page, { tree: drilldownTree, locale: "en" });

  const groupRow = page.locator(`[data-testid="group-row"][data-group-key="${AURORA_SPACE_ID}"]`);
  const groupOpen = groupRow.getByTestId("group-open");
  await groupOpen.focus();
  await expect(groupOpen).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("session-row")).toHaveCount(4);

  const sessionOpen = page.getByTestId("session-open").first();
  await sessionOpen.focus();
  await expect(sessionOpen).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("back-link")).toBeVisible();
});
