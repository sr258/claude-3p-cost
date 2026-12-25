/**
 * US-3.1's session page (S16f plan §9.4), replacing `e2e/session-detail.spec.ts`
 * and `e2e/tool-usage.spec.ts`. Every assertion is on an accessible role,
 * `data-testid`, an attribute, or a value derived from the catalogue — never
 * a quoted English string (LEARNINGS: a quoted English string in an
 * end-to-end assertion is the translated-text trap in its easiest disguise).
 */
import { expect, test, type Page } from "@playwright/test";
import { translate } from "../src/i18n/translate.js";
import { gotoApp } from "./support/app.js";
import {
  COST_DRIVERS_QUIET_SESSION_ID,
  COST_DRIVERS_SESSION_ID,
  COST_DRIVERS_SPACE_ID,
  costDriversTree,
  overviewTree,
} from "./fixtures/trees.js";

async function openCostDriversSession(page: Page, sessionId: string): Promise<void> {
  const groupRow = page.locator(
    `[data-testid="group-row"][data-group-key="${COST_DRIVERS_SPACE_ID}"]`,
  );
  await groupRow.getByTestId("group-open").click();

  const sessionRow = page.locator(`[data-testid="session-row"][data-session-id="${sessionId}"]`);
  await sessionRow.getByTestId("session-open").click();
}

async function openNebulaSession(page: Page): Promise<void> {
  const groupRow = page.locator('[data-testid="group-row"][data-group-key="space-nebula"]');
  await groupRow.getByTestId("group-open").click();
  const sessionRow = page.getByTestId("session-row").first();
  await sessionRow.getByTestId("session-open").click();
}

test("project to session shows the split, the request list and a back link", async ({ page }) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });
  await page.getByTestId("project-list").waitFor();
  await openNebulaSession(page);

  await expect(page.getByTestId("session-page")).toBeVisible();
  await expect(page.getByTestId("split-table")).toBeVisible();
  await expect(page.getByTestId("request-list")).toBeVisible();
  await expect(page.getByTestId("back-link")).toBeVisible();
});

test("every split amount carries ≈ and the note comes from the catalogue in both locales", async ({
  page,
}) => {
  for (const locale of ["de", "en"] as const) {
    await gotoApp(page, { tree: overviewTree, locale });
    await page.getByTestId("project-list").waitFor();
    await openNebulaSession(page);

    const costCells = page.getByTestId("cell-split-cost");
    const count = await costCells.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      await expect(costCells.nth(i)).toContainText("≈");
    }
    await expect(page.getByTestId("split-note")).toHaveText(
      translate(locale, "session.split.note"),
    );
  }
});

test("the split bars have non-zero width and the widest bar belongs to the largest amount", async ({
  page,
}) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });
  await page.getByTestId("project-list").waitFor();
  await openNebulaSession(page);

  const rows = page.getByTestId("split-row");
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);

  const widths: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const width = await rows
      .nth(i)
      .getByTestId("split-bar")
      .evaluate((el) => el.getBoundingClientRect().width);
    widths.push(width);
  }
  // The widest line (the largest amount) must have a non-zero fill.
  expect(widths[0]).toBeGreaterThan(0);
  for (let i = 1; i < widths.length; i += 1) {
    expect(widths[i]).toBeLessThanOrEqual(widths[i - 1]!);
  }
  // A constant-width bar (every row at 100%) would pass every assertion
  // above — non-increasing holds trivially when every value is equal. The
  // fixture's categories have genuinely different amounts, so the widest
  // and narrowest non-zero bars must differ in a real layout; this is what
  // a same-width regression actually fails on.
  expect(widths[widths.length - 1]!).toBeLessThan(widths[0]!);

  await page.screenshot({ path: "test-results/session-page-split-bars.png" });
});

test("an error request is flagged by text and attribute, not by colour", async ({ page }) => {
  await gotoApp(page, { tree: costDriversTree, locale: "en" });
  await page.getByTestId("project-list").waitFor();
  await openCostDriversSession(page, COST_DRIVERS_SESSION_ID);

  const sessionPage = page.getByTestId("session-page");
  const errorRow = sessionPage.locator('[data-testid="request-row"][data-error="true"]');
  await expect(errorRow).toHaveCount(1);
  await expect(errorRow.getByTestId("request-error-badge")).toHaveText(
    translate("en", "session.requestError"),
  );

  const okRows = sessionPage.locator('[data-testid="request-row"]:not([data-error])');
  await expect(okRows).toHaveCount(1);
});

test("a session whose model has no shipped list price shows the sentence and no split rows", async ({
  page,
}) => {
  await gotoApp(page, { tree: costDriversTree, locale: "en" });
  await page.getByTestId("project-list").waitFor();
  await openCostDriversSession(page, COST_DRIVERS_QUIET_SESSION_ID);

  await expect(page.getByTestId("split-unpriced")).toBeVisible();
  await expect(page.getByTestId("split-row")).toHaveCount(0);
});

test("no token-category table and no recomputation panel exist anywhere on the session page", async ({
  page,
}) => {
  await gotoApp(page, { tree: costDriversTree, locale: "en" });
  await page.getByTestId("project-list").waitFor();
  await openCostDriversSession(page, COST_DRIVERS_SESSION_ID);

  await expect(page.getByTestId("category-table")).toHaveCount(0);
  await expect(page.getByTestId("recompute-panel")).toHaveCount(0);
  await expect(page.getByTestId("tool-usage")).toHaveCount(0);
  await expect(page.getByTestId("tool-chip")).toHaveCount(0);
});

test("going back from the session page returns to the project it was opened from", async ({
  page,
}) => {
  await gotoApp(page, { tree: costDriversTree, locale: "en" });
  await page.getByTestId("project-list").waitFor();
  await openCostDriversSession(page, COST_DRIVERS_SESSION_ID);
  await expect(page.getByTestId("session-page")).toHaveCount(1);

  await page.getByTestId("back-link").click();

  await expect(page.getByTestId("session-page")).toHaveCount(0);
  await expect(page.getByTestId("session-list")).toBeVisible();
});
