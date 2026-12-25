/**
 * D7/D8's own-prices switch (S16d plan §7.3). The price table is hidden
 * entirely while the switch is off; switching it on reveals the editor and
 * a dual-cost headline once a price is entered, switching it off again
 * hides both but keeps the entered value for next time. Every assertion is
 * on `data-testid`, an attribute, or a value derived from `formatCurrency`
 * — never a quoted English string.
 */
import { expect, test, type Page } from "@playwright/test";
import { gotoApp } from "./support/app.js";
import { overviewTree } from "./fixtures/trees.js";

async function gotoOverview(page: Page): Promise<void> {
  await gotoApp(page, { tree: overviewTree, locale: "en" });
  await page.getByTestId("overview-table").waitFor();
}

test("switching own prices on, entering a price, and back off again", async ({ page }) => {
  await gotoOverview(page);

  await page.getByTestId("app-bar-settings").click();
  await page.getByTestId("settings-page").waitFor();

  // Off by default for a fixture with no stored overrides: no editor at all.
  await expect(page.getByTestId("price-table-editor")).toHaveCount(0);

  await page.getByTestId("own-prices-switch").check();
  await expect(page.getByTestId("price-table-editor")).toBeVisible();

  const input = page.getByTestId("price-input-claude-opus-5-input");
  await input.fill("10");
  await input.press("Enter");
  await expect(input).toHaveAttribute("data-edited", "true");

  await page.getByTestId("back-link").click();
  await page.getByTestId("overview-table").waitFor();

  await expect(page.getByTestId("headline-own-cost")).toBeVisible();

  // Switch it back off: the dual figure disappears from the headline.
  await page.getByTestId("app-bar-settings").click();
  await page.getByTestId("own-prices-switch").uncheck();
  await expect(page.getByTestId("price-table-editor")).toHaveCount(0);

  await page.getByTestId("back-link").click();
  await page.getByTestId("overview-table").waitFor();
  await expect(page.getByTestId("headline-own-cost")).toHaveCount(0);

  // Switch it on again: the entered value is still there, and so is the
  // own-price headline figure.
  await page.getByTestId("app-bar-settings").click();
  await page.getByTestId("own-prices-switch").check();
  await expect(page.getByTestId("price-input-claude-opus-5-input")).toHaveValue("10");

  await page.getByTestId("back-link").click();
  await page.getByTestId("overview-table").waitFor();
  const ownCost = page.getByTestId("headline-own-cost");
  await expect(ownCost).toBeVisible();
  await expect(ownCost).toContainText("≈"); // the "≈" glyph marks it as computed
});
