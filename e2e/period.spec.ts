/**
 * US-5.1/US-5.2's period menu and headline comparison (S16e plan §3, §4.1,
 * §4.2, §5.2, §8.4). The only specs that run with `period: "default"` —
 * every other spec opts the app back onto "Alles" via `gotoApp`'s default,
 * since S16e changes the real start-up period to "Dieser Monat" (US-5.1).
 * Every assertion is on `data-testid`, an attribute, or a string derived
 * from `translate()` / `formatCurrency` / `formatDate` / `formatPercent` —
 * never a quoted English string (LEARNINGS: the translated-text trap in its
 * easiest disguise). No new date assertions beyond what the plan names as
 * zone-robust (LEARNINGS: `localZoneOffset` in an e2e test means the CI
 * machine's zone) — every fixture instant is noon UTC.
 */
import { expect, test } from "@playwright/test";
import { formatCurrency, formatDate } from "../src/i18n/format.js";
import { translate } from "../src/i18n/translate.js";
import { choosePeriodPreset, fillCustomPeriod, gotoApp, openPeriodMenu } from "./support/app.js";
import {
  DATE_RANGE_SPACE_ID,
  DATE_RANGE_TOTAL_ALL_USD,
  DATE_RANGE_TOTAL_APRIL_USD,
  dateRangeTree,
} from "./fixtures/trees.js";

const APRIL_CLOCK = "2026-04-15T12:00:00.000Z";
// Noon UTC on an April day: within one calendar day of local midnight under
// any realistic host offset, so the month name the period button resolves is
// robust regardless of the CI runner's timezone.
const APRIL_DISPLAY_INSTANT = Date.UTC(2026, 3, 15, 12);

test("the app starts on the current month and shows its figures", async ({ page }) => {
  await gotoApp(page, {
    tree: dateRangeTree,
    locale: "en",
    now: APRIL_CLOCK,
    period: "default",
  });

  await expect(page.getByTestId("headline-cost")).toContainText(
    formatCurrency("en", DATE_RANGE_TOTAL_APRIL_USD),
  );
  await expect(page.getByTestId("period-button")).toHaveText(
    formatDate("en", APRIL_DISPLAY_INSTANT, { month: "long", year: "numeric" }),
  );
});

test("the start page compares the current month with the same days of the previous month", async ({
  page,
}) => {
  await gotoApp(page, {
    tree: dateRangeTree,
    locale: "en",
    now: APRIL_CLOCK,
    period: "default",
  });

  // 1-15 March contains only the 03-10 request (100.00) and excludes 03-20,
  // so both months sum to 100.00 -- a fixed, zone-robust "unchanged" result
  // regardless of the CI runner's offset. The day-range label itself is NOT
  // asserted (plan §8.4 test 2): it is zone-sensitive and belongs to the
  // unit tests. Only the surrounding "comparisonSame" sentence is pinned,
  // via a marker substituted for `{range}` and then stripped -- derived
  // from the catalogue, never typed out, and it still distinguishes
  // "comparisonSame" from "comparisonMore"/"comparisonLess": a wrongly
  // non-zero ratio renders a different prefix entirely.
  const marker = "\u0000RANGE\u0000";
  const prefix = translate("en", "headline.comparisonSame", { range: marker }).replace(marker, "");
  await expect(page.getByTestId("headline-comparison")).toContainText(prefix);
});

test("an empty current month shows the sentence and the Alles button, which fills the page", async ({
  page,
}) => {
  // May has no activity at all in `dateRangeTree` (March and April only),
  // so "Dieser Monat" under a clock fixed to May excludes every session --
  // `emptyPeriod`, not the US-1.1 empty state (the report itself is fine,
  // the chosen range just has nothing in it).
  await gotoApp(page, {
    tree: dateRangeTree,
    locale: "en",
    now: "2026-05-15T12:00:00.000Z",
    period: "default",
  });

  await expect(page.getByTestId("page-empty-period")).toBeVisible();
  const clearButton = page.getByTestId("empty-period-clear");
  await expect(clearButton).toBeVisible();

  await clearButton.click();

  // "Fills the page": the button's own branch stops applying once the
  // range is cleared, so the project list -- not the empty-period
  // sentence -- is what's there afterwards.
  await expect(page.getByTestId("page-empty-period")).toHaveCount(0);
  await expect(page.getByTestId("project-list")).toBeVisible();
  await expect(page.getByTestId("headline-cost")).toContainText(
    formatCurrency("en", DATE_RANGE_TOTAL_ALL_USD),
  );

  // Focus moves to the heading, the same mechanism a page change uses
  // (LEARNINGS: a click's effect is not synchronous with the click itself
  // -- a retrying assertion, not a plain one, confirms it).
  await expect(page.getByTestId("page-heading")).toBeFocused();
});

test("the period survives navigation to a project and back", async ({ page }) => {
  await gotoApp(page, { tree: dateRangeTree, locale: "en" });

  await choosePeriodPreset(page, "custom");
  await fillCustomPeriod(page, "2026-03-01", "2026-03-31");
  await expect(page.getByTestId("headline-cost")).toContainText(formatCurrency("en", 150.0));

  await page
    .locator(`[data-testid="group-row"][data-group-key="${DATE_RANGE_SPACE_ID}"]`)
    .getByTestId("group-open")
    .click();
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
});

test("the custom fields appear only for the free selection and apply on change", async ({
  page,
}) => {
  await gotoApp(page, { tree: dateRangeTree, locale: "en" });

  await openPeriodMenu(page);
  await expect(page.getByTestId("period-from")).toHaveCount(0);
  await expect(page.getByTestId("period-to")).toHaveCount(0);

  await page.locator('[data-testid="period-option"][data-preset="custom"]').click();
  await expect(page.getByTestId("period-from")).toBeVisible();
  await expect(page.getByTestId("period-to")).toBeVisible();

  await fillCustomPeriod(page, "2026-03-01", "2026-03-31");
  await expect(page.getByTestId("headline-cost")).toContainText(formatCurrency("en", 150.0));

  await choosePeriodPreset(page, "all");
  await expect(page.getByTestId("headline-cost")).toContainText(
    formatCurrency("en", DATE_RANGE_TOTAL_ALL_USD),
  );
  await expect(page.getByTestId("period-button")).toHaveText(translate("en", "range.all"));
});
