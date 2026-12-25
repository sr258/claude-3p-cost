/**
 * Navigation helper shared by every spec (S8 plan §6.9; S16e plan §8.4
 * extends it with `period`/`now`). Installs the fake Tauri surface's tree,
 * a dummy `__TAURI_INTERNALS__` so `createFileSystem()` takes its Tauri
 * branch (`src/services/filesystem.ts`), and an optional locale override —
 * all via `addInitScript`, before the page ever runs application code.
 *
 * S16e changes the app's start-up period from "Alles" to "Dieser Monat"
 * (US-5.1). `period: "all"` (the default here) keeps every spec written
 * before S16e working unchanged: once the app shell is up, this helper
 * opens the period menu and chooses "Alles" for the caller. `period:
 * "default"` opts OUT of that and leaves the app on its real start-up
 * period — only `e2e/period.spec.ts` needs that.
 */
import type { Page } from "@playwright/test";
import type { FakeTree } from "./fake-tauri-plugin.js";
import type { Locale } from "../../src/i18n/types.js";

export interface GotoAppOptions {
  readonly tree: FakeTree;
  readonly locale?: Locale;
  /**
   * "all" (default) opens the period menu and chooses "Alles" after load, so
   * every spec written before S16e keeps seeing its whole fixture. "default"
   * leaves the app on its real start-up period, "Dieser Monat".
   */
  readonly period?: "all" | "default";
  /** Installs page.clock before navigation. ISO instant. */
  readonly now?: string;
}

/** The key `src/services/locale-store.ts` owns. Duplicated here deliberately:
 * that module imports from `src/state/app-state.ts`, which this harness must
 * never import (it would pull the whole app into the Playwright/node
 * context instead of the browser page). */
const LOCALE_STORAGE_KEY = "claude3pcost.locale";

export async function gotoApp(page: Page, options: GotoAppOptions): Promise<void> {
  if (options.now !== undefined) {
    await page.clock.install({ time: new Date(options.now) });
  }

  await page.addInitScript(
    ({ tree, locale, localeKey }) => {
      if (locale) {
        window.localStorage.setItem(localeKey, locale);
      }
      (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
      (window as unknown as Record<string, unknown>).__C3P_E2E_TREE__ = tree;
    },
    { tree: options.tree, locale: options.locale, localeKey: LOCALE_STORAGE_KEY },
  );

  await page.goto("/");
  await page.getByTestId("app-shell").waitFor();

  if (options.period !== "default") {
    await choosePeriodPreset(page, "all");
  }
}

/** Opens the app bar's period popover, unless it is already open. */
export async function openPeriodMenu(page: Page): Promise<void> {
  const button = page.getByTestId("period-button");
  const isOpen = (await button.getAttribute("aria-expanded")) === "true";
  if (!isOpen) {
    await button.click();
  }
  await page.getByTestId("period-popover").waitFor();
}

/**
 * Opens the period popover and chooses `id`. Every preset but "custom"
 * closes the popover again on its own (`period-menu.tsx`); "custom" leaves
 * it open so `fillCustomPeriod` can reach the fields that just appeared.
 */
export async function choosePeriodPreset(
  page: Page,
  id: "thisMonth" | "lastMonth" | "thisQuarter" | "all" | "custom",
): Promise<void> {
  await openPeriodMenu(page);
  await page.locator(`[data-testid="period-option"][data-preset="${id}"]`).click();
}

/** Fills the custom from/to fields. Assumes the popover is already open on "custom". */
export async function fillCustomPeriod(page: Page, from: string, to: string): Promise<void> {
  await page.getByTestId("period-from").fill(from);
  await page.getByTestId("period-to").fill(to);
  // Blurring forces a "change" event on browsers that only fire it on
  // blur — the component applies on change, not on input.
  await page.getByTestId("period-to").press("Tab");
}
