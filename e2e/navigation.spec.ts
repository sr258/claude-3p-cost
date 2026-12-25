/**
 * S16c's navigation shell (plan §7.2, US-2.1/US-2.2/US-2.3/US-2.4/US-5.1/
 * US-5.2, NFR-11). `page` is now a location (start/project/session/prices),
 * not a tab strip over one report — a project/session row opens its own
 * page instead of expanding, and the model breakdown is a tab on the start
 * and project pages, not a fourth nav item. Every assertion is on
 * `data-testid`, an attribute, or a value derived from the catalogue —
 * never a quoted English string (LEARNINGS: the translated-text trap in
 * its easiest disguise). No new date assertions (LEARNINGS: `localZoneOffset`
 * in an e2e test means the CI machine's zone).
 */
import { expect, test } from "@playwright/test";
import { choosePeriodPreset, fillCustomPeriod, gotoApp, openPeriodMenu } from "./support/app.js";
import { AURORA_SPACE_ID, drilldownTree, overviewTree } from "./fixtures/trees.js";

const NEBULA_KEY = "space-nebula";

test("start to project to session and back twice returns to the start page", async ({ page }) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });

  const nebulaRow = page.locator(`[data-testid="group-row"][data-group-key="${NEBULA_KEY}"]`);
  await nebulaRow.getByTestId("group-open").click();
  await expect(page.getByTestId("report-tabs")).toBeVisible();

  await page.getByTestId("session-open").first().click();
  await expect(page.getByTestId("back-link")).toBeVisible();

  await page.getByTestId("back-link").click();
  await expect(page.getByTestId("report-tabs")).toBeVisible();

  await page.getByTestId("back-link").click();
  await expect(page.getByTestId("group-row")).toHaveCount(4);
});

// Nebula's fixture session falls on 2026-01-01 (`trees.ts`'s `NEBULA_AUDIT`);
// a preset like "thisMonth" is relative to the real clock the CI runner
// happens to have, so a custom range pinned to that fixture date is what
// keeps the project visible regardless of when the suite runs (LEARNINGS:
// `localZoneOffset`/a relative preset in an e2e test means the CI machine's
// clock, not the fixture).
async function applyJanuaryCustomRange(page: import("@playwright/test").Page): Promise<void> {
  await choosePeriodPreset(page, "custom");
  await fillCustomPeriod(page, "2026-01-01", "2026-01-31");
}

test("the active period survives every step of that round trip", async ({ page }) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });

  await applyJanuaryCustomRange(page);
  await expect(page.locator('[data-testid="period-option"][data-preset="custom"]')).toHaveAttribute(
    "aria-checked",
    "true",
  );

  const nebulaRow = page.locator(`[data-testid="group-row"][data-group-key="${NEBULA_KEY}"]`);
  await nebulaRow.getByTestId("group-open").click();
  await openPeriodMenu(page);
  await expect(page.locator('[data-testid="period-option"][data-preset="custom"]')).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByTestId("period-button").click();

  await page.getByTestId("back-link").click();
  await openPeriodMenu(page);
  await expect(page.locator('[data-testid="period-option"][data-preset="custom"]')).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByTestId("period-button").click();
});

// US-2.2 withdrew the five-field/two-direction sort in favour of the two
// orders of `SessionOrder` ("cost" / "recent"), toggled by one button
// (`session-order`) rather than per-column `aria-sort` headers — see
// `e2e/lists.spec.ts` for the order toggle's own coverage. This test's
// property is still "the chosen order survives a trip to a session page and
// back", just through the surviving mechanism.
test("the session order survives a trip to a session page and back", async ({ page }) => {
  await gotoApp(page, { tree: drilldownTree, locale: "en" });

  const auroraRow = page.locator(`[data-testid="group-row"][data-group-key="${AURORA_SPACE_ID}"]`);
  await auroraRow.getByTestId("group-open").click();

  // Aurora's "recent" order (by lastActivityAt, falling back to the audit
  // timestamp for the manifest with none): cccc3333 > dddd4444 > bbbb2222 >
  // aaaa1111 — a different permutation from the default cost-desc order.
  const recentOrder = ["cccc3333", "dddd4444", "bbbb2222", "aaaa1111"];

  async function sessionRowIds(): Promise<(string | null)[]> {
    return page
      .getByTestId("session-row")
      .evaluateAll((rows) => rows.map((r) => r.getAttribute("data-session-id")));
  }

  await page.getByTestId("session-order").click();
  await expect.poll(sessionRowIds).toEqual(recentOrder);

  await page.getByTestId("session-open").first().click();
  await page.getByTestId("back-link").click();

  await expect.poll(sessionRowIds).toEqual(recentOrder);
});

test("focus lands on the new page's heading at each step", async ({ page }) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });

  const nebulaRow = page.locator(`[data-testid="group-row"][data-group-key="${NEBULA_KEY}"]`);
  await nebulaRow.getByTestId("group-open").click();
  await expect(page.getByTestId("page-heading")).toBeFocused();

  await page.getByTestId("session-open").first().click();
  await expect(page.getByTestId("page-heading")).toBeFocused();

  await page.getByTestId("back-link").click();
  await expect(page.getByTestId("page-heading")).toBeFocused();
});

test("switching to the Models tab scopes the breakdown to the open project", async ({ page }) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });

  const nebulaRow = page.locator(`[data-testid="group-row"][data-group-key="${NEBULA_KEY}"]`);
  await nebulaRow.getByTestId("group-open").click();

  await page.getByTestId("tab-models").click();
  await expect(page.getByTestId("model-panel")).toHaveAttribute("data-scope", "group");
});

test("the tab returns to the list when another project is opened", async ({ page }) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });

  const nebulaRow = page.locator(`[data-testid="group-row"][data-group-key="${NEBULA_KEY}"]`);
  await nebulaRow.getByTestId("group-open").click();
  await page.getByTestId("tab-models").click();
  await expect(page.getByTestId("tab-models")).toHaveAttribute("aria-selected", "true");

  await page.getByTestId("back-link").click();
  await nebulaRow.getByTestId("group-open").click();

  await expect(page.getByTestId("tab-list")).toHaveAttribute("aria-selected", "true");
});

test("a language switch keeps the open project page, the selected tab and the period", async ({
  page,
}) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });

  await applyJanuaryCustomRange(page);
  const nebulaRow = page.locator(`[data-testid="group-row"][data-group-key="${NEBULA_KEY}"]`);
  await nebulaRow.getByTestId("group-open").click();
  await page.getByTestId("tab-models").click();

  // S16d: the language switch moved into settings (D13), reached via the
  // app bar's settings button on every page, and `closeSettings` restores
  // the page it was opened from (D9) — so switching language now means a
  // round trip through settings rather than a switcher in the chrome.
  await page.getByTestId("app-bar-settings").click();
  await page.getByTestId("settings-page").waitFor();

  // Positional, not by accessible name: the German button is always first in
  // DOM order regardless of the active locale (never click by translated
  // text — the trap ROADMAP.md names for this session).
  await page.getByTestId("language-switcher").locator("button").first().click();

  await page.getByTestId("back-link").click();

  await expect(page.getByTestId("model-panel")).toHaveAttribute("data-scope", "group");
  await expect(page.getByTestId("tab-models")).toHaveAttribute("aria-selected", "true");
  await openPeriodMenu(page);
  await expect(page.locator('[data-testid="period-option"][data-preset="custom"]')).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("settings returns to the project page it was opened from, with the Models tab still selected", async ({
  page,
}) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });

  const nebulaRow = page.locator(`[data-testid="group-row"][data-group-key="${NEBULA_KEY}"]`);
  await nebulaRow.getByTestId("group-open").click();
  await page.getByTestId("tab-models").click();

  await page.getByTestId("app-bar-settings").click();
  await page.getByTestId("settings-page").waitFor();
  await page.getByTestId("back-link").click();

  await expect(page.getByTestId("report-tabs")).toBeVisible();
  await expect(page.getByTestId("tab-models")).toHaveAttribute("aria-selected", "true");
});

test("an empty period on a project page shows the message, and restoring the period shows the project again", async ({
  page,
}) => {
  await gotoApp(page, { tree: overviewTree, locale: "en" });

  const nebulaRow = page.locator(`[data-testid="group-row"][data-group-key="${NEBULA_KEY}"]`);
  await nebulaRow.getByTestId("group-open").click();

  await choosePeriodPreset(page, "custom");
  await fillCustomPeriod(page, "1999-01-01", "1999-01-31");

  await expect(page.getByTestId("page-missing")).toBeVisible();
  await expect(page.getByTestId("report-tabs")).toHaveCount(0);

  await choosePeriodPreset(page, "all");

  await expect(page.getByTestId("page-missing")).toHaveCount(0);
  await expect(page.getByTestId("report-tabs")).toBeVisible();
});
