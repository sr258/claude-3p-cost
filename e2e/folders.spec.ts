/**
 * The no-project page's folder display (S16c plan §7.2, US-2.4, NFR-6).
 * `grouping.spec.ts` is gone — folder grouping no longer exists — but the
 * NFR-6 hover property it guarded survives here, on the one page that still
 * shows a folder at all: the no-project page's session rows
 * (`showFolder = group.key === NO_PROJECT_KEY`, `app.tsx`). Every assertion
 * is on `data-testid`, an attribute, an accessible name built from the
 * catalogue, or a fixture constant — never a quoted English string
 * (LEARNINGS: the translated-text trap in its easiest disguise).
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { gotoApp } from "./support/app.js";
import {
  FOLDERS_APP_FOLDER_BASENAME,
  FOLDERS_APP_FOLDER_TITLE,
  FOLDERS_APP_SESSION_ID,
  FOLDERS_MARCH_FROM,
  FOLDERS_MARCH_TO,
  FOLDERS_NAS_SESSION_ID,
  foldersTree,
} from "./fixtures/trees.js";

// Mirrors `date-range.spec.ts`'s `applyMarchCustomRange`: a custom range
// bounded to March excludes fapp0001's April request, marking the session
// partial without touching `excludedRequests`' actual meaning (date-range
// exclusion, not an aborted lifecycle).
/**
 * True when `locator`'s own box is the topmost hit target at its centre.
 *
 * The row-open button's `::after` overlay (plan §4.2) covers every pixel of
 * the row, so a descendant carrying hover text only shows its `title` if it
 * is raised above that overlay. Playwright's own actionability check does
 * NOT settle this: a click on a covered descendant still resolves — the
 * overlay belongs to an ANCESTOR of the target, which Playwright accepts —
 * and it was verified that the click tests below pass identically with the
 * raise removed. `document.elementFromPoint` is the only assertion that
 * separates the two, because a generated `::after` box is returned as its
 * originating element (the button).
 */
async function isTopmostAtCentre(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return hit === el || el.contains(hit);
  });
}

async function applyMarchCustomRange(page: Page): Promise<void> {
  await page.locator('[data-testid="range-preset"][data-preset="custom"]').click();
  await page.getByTestId("range-from").fill(FOLDERS_MARCH_FROM);
  await page.getByTestId("range-to").fill(FOLDERS_MARCH_TO);
  await page.getByTestId("range-to").press("Tab");
}

test("a session on the no-project page names its folder as a basename", async ({ page }) => {
  await gotoApp(page, { tree: foldersTree, locale: "en" });

  // One group only (the no-project bucket) -> open it directly.
  await page.getByTestId("group-open").click();

  const row = page.locator(
    `[data-testid="session-row"][data-session-id="${FOLDERS_APP_SESSION_ID}"]`,
  );
  const folder = row.getByTestId("session-folder");
  await expect(folder).toContainText(FOLDERS_APP_FOLDER_BASENAME);
});

test("the full folder path is a title attribute and never visible row text", async ({ page }) => {
  await gotoApp(page, { tree: foldersTree, locale: "en" });
  await page.getByTestId("group-open").click();

  const row = page.locator(
    `[data-testid="session-row"][data-session-id="${FOLDERS_APP_SESSION_ID}"]`,
  );
  const part = row.getByTestId("session-folder").locator("span[title]").first();
  await expect(part).toHaveAttribute("title", FOLDERS_APP_FOLDER_TITLE);
  expect(await part.textContent()).not.toBe(FOLDERS_APP_FOLDER_TITLE);
});

test("the folder path is not part of the row button's accessible name", async ({ page }) => {
  await gotoApp(page, { tree: foldersTree, locale: "en" });
  await page.getByTestId("group-open").click();

  const row = page.locator(
    `[data-testid="session-row"][data-session-id="${FOLDERS_APP_SESSION_ID}"]`,
  );
  const button = row.getByTestId("session-open");

  // The button has no `aria-label`, so its accessible name is computed from
  // its text content alone — nothing inside it is `display: none` or
  // `aria-hidden` (only visually hidden). The accname algorithm joins each
  // child node's own text with a single space, which a raw `textContent()`
  // read does not reproduce (adjacent inline elements with no literal
  // whitespace between them in the markup), so the expectation is built the
  // same way: one child's text at a time. Deriving it from the live DOM,
  // rather than hand-typing it, is what proves the absence of the full path
  // by EXACTNESS: the path only ever appears on a `title` attribute, which
  // contributes to neither this text nor the accessible name.
  const normalizedText = await button.evaluate((el) => {
    const parts: string[] = [];
    for (const child of Array.from(el.childNodes)) {
      const text = (child.textContent ?? "").replace(/\s+/g, " ").trim();
      if (text !== "") {
        parts.push(text);
      }
    }
    return parts.join(" ");
  });
  expect(normalizedText).not.toContain(FOLDERS_APP_FOLDER_TITLE);
  await expect(button).toHaveAccessibleName(normalizedText);
});

test("a click on the folder text opens the session page, and the title is still there", async ({
  page,
}) => {
  await gotoApp(page, { tree: foldersTree, locale: "en" });
  await page.getByTestId("group-open").click();

  const row = page.locator(
    `[data-testid="session-row"][data-session-id="${FOLDERS_APP_SESSION_ID}"]`,
  );
  const folderText = row.getByTestId("session-folder").locator("span[title]").first();
  // The hover text is only reachable if this span is above the row overlay.
  expect(await isTopmostAtCentre(folderText)).toBe(true);
  await folderText.click();

  await expect(page.getByTestId("page-heading")).toBeVisible();
  await expect(page.getByTestId("back-link")).toBeVisible();
});

test("a click on the partial badge opens the session page, and the title is still there", async ({
  page,
}) => {
  await gotoApp(page, { tree: foldersTree, locale: "en" });
  await page.getByTestId("group-open").click();
  await applyMarchCustomRange(page);

  const row = page.locator(
    `[data-testid="session-row"][data-session-id="${FOLDERS_APP_SESSION_ID}"]`,
  );
  const badge = row.getByTestId("partial-badge");
  await expect(badge).toHaveAttribute("title");
  expect(await isTopmostAtCentre(badge)).toBe(true);
  await badge.click();

  await expect(page.getByTestId("page-heading")).toBeVisible();
  await expect(page.getByTestId("page-badges").getByTestId("partial-badge")).toHaveAttribute(
    "title",
  );
});

test("a network-drive folder carries the badge", async ({ page }) => {
  await gotoApp(page, { tree: foldersTree, locale: "en" });
  await page.getByTestId("group-open").click();

  const row = page.locator(
    `[data-testid="session-row"][data-session-id="${FOLDERS_NAS_SESSION_ID}"]`,
  );
  await expect(row.getByTestId("network-drive-badge")).toHaveCount(1);

  const appRow = page.locator(
    `[data-testid="session-row"][data-session-id="${FOLDERS_APP_SESSION_ID}"]`,
  );
  await expect(appRow.getByTestId("network-drive-badge")).toHaveCount(0);
});
