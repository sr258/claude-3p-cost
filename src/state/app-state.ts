/**
 * All mutable application state, as Preact Signals (architecture rule 1).
 *
 * S2 holds only the locale signal. Dependency direction is i18n → state:
 * the signal-bound barrel `src/i18n/index.ts` reads this module, so this
 * module must never import that barrel (that would be a cycle), and it must
 * store translation keys, never translated strings.
 *
 * Importing the leaf modules `i18n/detect.ts` and `i18n/types.ts` is not a
 * cycle — neither depends on this file — and it is the only way to keep a
 * single, tested definition of the OS-locale rule. Duplicating that rule here
 * would leave the shipped copy untested and free to drift from NFR-7.
 *
 * S16c (plan §3.1, CLAUDE.md rule 9): `page` is now a LOCATION, not a tab
 * strip over one report — start, a project (with its key) or a session (with
 * its id and the project it was opened from), plus S16d's settings page,
 * which carries the location it was opened from. The standalone price page
 * is gone (S16d): prices are a section of settings. There is no
 * grouping, expansion or per-row scope state at all: the page IS the scope.
 * `reportTab` is the one tab signal left (list vs models), reset by
 * `openStart`/`openProject` including the back links. The period, the sort
 * order and the trend granularity survive both navigation and a rescan;
 * `runScan()` still touches none of them.
 */
import { computed, effect, signal } from "@preact/signals";
import { detectLocale } from "../i18n/detect.js";
import type { Locale } from "../i18n/types.js";
import {
  ALL_TIME,
  isValidRange,
  rangeFromDayStrings,
  resolvePreset,
  type DateRange,
  type RangePresetId,
} from "../model/date-range.js";
import type { Problem } from "../model/problems.js";
import type { Report } from "../model/report-types.js";
import { buildReport, type SessionSortField, type SortDirection } from "../model/report.js";
import type { ResolvedSession } from "../model/project-types.js";
import type { Granularity } from "../model/trend.js";
import { DEFAULT_PRICE_FALLBACK, DEFAULT_PRICES } from "../model/default-prices.js";
import {
  buildPriceRows,
  decodePriceJson,
  encodePriceJson,
  resetAll as resetAllOverrides,
  resetRow as resetRowOverrides,
  resolvePriceTable,
  setOverride,
  type PriceDecode,
} from "../model/price-table.js";
import type {
  PriceField,
  PriceMicroUsdPerMtok,
  PriceOverrides,
  PriceTable,
} from "../model/prices.js";
import { recomputeReport, type ReportRecomputation } from "../model/recompute.js";
import { summarizeCostBasis, type CostBasisSummary } from "../model/cost-basis.js";
import { discover, type Discovery } from "../services/discovery.js";
import { createFileSystem, type FileSystem } from "../services/filesystem.js";
import { pickRootFolders, removeRoot } from "../services/folder-picker.js";
import { loadStoredLocale, storeLocale } from "../services/locale-store.js";
import { loadPriceOverrides, storePriceOverrides } from "../services/price-store.js";
import { loadOwnPricesEnabled, storeOwnPricesEnabled } from "../services/own-prices-store.js";
import {
  loadJson,
  saveJson,
  type ExportOutcome,
  type ImportOutcome,
} from "../services/price-export.js";
import { loadManualRoots } from "../services/root-store.js";
import { scanDiscovery } from "../services/scan.js";
import { localZoneOffset } from "../services/zone.js";

function detectInitialLocale(): Locale {
  const stored = loadStoredLocale();
  if (stored) {
    return stored;
  }
  return detectLocale(navigator.languages ?? [navigator.language]);
}

export const locale = signal<Locale>(detectInitialLocale());

export function setLocale(next: Locale): void {
  locale.value = next;
  storeLocale(next);
}

// Keeps `<html lang>` in sync for screen readers (NFR-11). Guarded for a
// missing `document` so unit tests outside jsdom do not break.
effect(() => {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale.value;
  }
});

/**
 * US-1.1/US-1.2/US-1.6 scan state (S7 plan §5.7). `runScan()` is the only
 * caller of `createFileSystem()` -> `discover()` -> `scanDiscovery()`; it
 * never throws (NFR-3) — a failure is recorded as `scanState.value =
 * "failed"`, never an uncaught rejection.
 */
export type ScanState = "idle" | "scanning" | "done" | "failed";

export const scanState = signal<ScanState>("idle");
export const discovery = signal<Discovery | null>(null);
export const report = signal<Report | null>(null);
export const manualRoots = signal<readonly string[]>(loadManualRoots());
export const pickMessage = signal<"none" | "no-session-data" | "failed">("none");
/** Epoch ms of the last SUCCESSFUL scan. Null before the first one. */
export const lastScanAt = signal<number | null>(null);
/** S16d D18: the scan's uncapped problem count — see ScanResult.problemCount. */
export const problemCount = signal<number>(0);

/**
 * S16d §3.4 (D17): a RANGE-INDEPENDENT view of the whole scan. The settings
 * page and the price export read this and never `report`. Written once per
 * successful scan, never per keystroke and never from a `computed` — one
 * extra pure pass over data already in memory, no I/O and no re-parse, so
 * NFR-2 is unaffected. Deliberately NOT written from `onPartial`: a partial
 * scan would pay the cost repeatedly for a table the user is very unlikely
 * to be looking at mid-scan. `null` before the first scan completes.
 */
export const fullReport = signal<Report | null>(null);

/**
 * US-5.1's date range filter (S13 plan §4.1, §4.7). Module scope, deliberately
 * NOT a signal: never rendered, purely the input to a rebuild. A signal would
 * invite a component to read it directly, bypassing `buildReport`.
 */
let scanInput: { sessions: readonly ResolvedSession[]; problems: readonly Problem[] } | null = null;

export const rangePreset = signal<RangePresetId>("all"); // Q13: "Alles" on start
export const customFromDay = signal<string | null>(null);
export const customToDay = signal<string | null>(null);

/**
 * The last range `activeRange` resolved to something valid (Q15). Kept in a
 * plain variable, not a signal — `activeRange` mutates it as a caching side
 * effect on every recomputation, which would be surprising to observe as a
 * signal in its own right.
 */
let lastValidRange: DateRange = ALL_TIME;

function resolveCurrentRange(): DateRange {
  if (rangePreset.value === "custom") {
    return rangeFromDayStrings(customFromDay.value, customToDay.value, localZoneOffset);
  }
  return resolvePreset(rangePreset.value, Date.now(), localZoneOffset);
}

/** True while the custom from/to pair is invalid (Q15) — "from" after "to". */
export const rangeInvalid = computed<boolean>(() => !isValidRange(resolveCurrentRange()));

/** The resolved range, or the last valid one when the custom pair is invalid (Q15). */
export const activeRange = computed<DateRange>(() => {
  const candidate = resolveCurrentRange();
  if (isValidRange(candidate)) {
    lastValidRange = candidate;
    return candidate;
  }
  return lastValidRange;
});

/** Re-runs buildReport from scanInput. No I/O. No-op before the first scan. */
function rebuildReport(): void {
  if (scanInput === null) {
    return;
  }
  report.value = buildReport(scanInput.sessions, scanInput.problems, {
    zone: localZoneOffset,
    range: activeRange.value,
  });
}

export function setRangePreset(id: RangePresetId): void {
  rangePreset.value = id;
  rebuildReport();
}

export function setCustomDays(from: string | null, to: string | null): void {
  customFromDay.value = from;
  customToDay.value = to;
  rebuildReport();
}

/** Back to "all" (Q13's default), discarding any custom from/to pair. */
export function clearRange(): void {
  rangePreset.value = "all";
  customFromDay.value = null;
  customToDay.value = null;
  rebuildReport();
}

let cachedFs: Promise<FileSystem> | null = null;

function getFileSystem(): Promise<FileSystem> {
  if (cachedFs === null) {
    cachedFs = createFileSystem();
  }
  return cachedFs;
}

/**
 * A `FileSystem`'s `manualRoots` are captured once, at construction
 * (`filesystem.ts` reads `loadManualRoots()` there). Adding or removing a
 * root changes what `localStorage` holds but not the cached instance, so
 * the cache must be dropped whenever the persisted set changes — otherwise
 * the next `runScan()` silently rescans with the stale root list.
 */
function invalidateFileSystemCache(): void {
  cachedFs = null;
}

/**
 * Never touches `page`, `reportTab`, `rangePreset` / `customFromDay` /
 * `customToDay` / `sessionSortField` / `sessionSortDirection` /
 * `trendGranularity` — that is what makes the active location, tab, period,
 * sort and trend granularity survive a rescan (S16c plan §3.1).
 */
export async function runScan(): Promise<void> {
  scanState.value = "scanning";
  try {
    const fs = await getFileSystem();
    const foundDiscovery = await discover(fs);
    discovery.value = foundDiscovery;
    const result = await scanDiscovery(fs, foundDiscovery, {
      zone: localZoneOffset,
      range: activeRange.value,
      onPartial: (partial) => {
        report.value = partial;
      },
    });
    scanInput = { sessions: result.sessions, problems: result.problems };
    report.value = result.report;
    problemCount.value = result.problemCount;
    fullReport.value = buildReport(result.sessions, result.problems, {
      zone: localZoneOffset,
      range: ALL_TIME,
    });
    scanState.value = "done";
    lastScanAt.value = Date.now();
  } catch {
    // NFR-3: a scan failure is recorded, never thrown.
    scanState.value = "failed";
  }
}

export async function chooseFolder(): Promise<void> {
  const fs = await getFileSystem();
  const outcome = await pickRootFolders(fs);
  if (outcome.kind === "cancelled") {
    return;
  }
  if (outcome.kind === "failed") {
    pickMessage.value = "failed";
    return;
  }
  if (outcome.kind === "no-session-data") {
    pickMessage.value = "no-session-data";
    return;
  }
  pickMessage.value = "none";
  manualRoots.value = loadManualRoots();
  invalidateFileSystemCache();
  await runScan();
}

export function removeManualRoot(path: string): void {
  manualRoots.value = removeRoot(path);
  invalidateFileSystemCache();
  void runScan();
}

/** Each field's own default direction when it becomes newly active (plan §2 Q3). */
const DEFAULT_SORT_DIRECTION: Record<SessionSortField, SortDirection> = {
  cost: "desc",
  requests: "desc",
  duration: "desc",
  lastActivity: "desc",
  title: "asc",
};

export const sessionSortField = signal<SessionSortField>("cost");
export const sessionSortDirection = signal<SortDirection>("desc");

/** Same field -> flip direction. New field -> that field's default direction (plan §2 Q3). */
export function setSessionSort(field: SessionSortField): void {
  if (sessionSortField.value === field) {
    sessionSortDirection.value = sessionSortDirection.value === "asc" ? "desc" : "asc";
  } else {
    sessionSortField.value = field;
    sessionSortDirection.value = DEFAULT_SORT_DIRECTION[field];
  }
}

/**
 * US-5.2's trend controls (S14 plan §2 Q3, Q9). Signals only — nothing is
 * written to localStorage; persistence belongs to the settings screen
 * (S15+/S21), exactly as with the date range. Not touched by `runScan()`, so
 * it survives a rescan.
 */
export const trendGranularity = signal<Granularity>("month"); // Q3: month by default

export function setTrendGranularity(next: Granularity): void {
  trendGranularity.value = next;
}

/**
 * S16c §3.1 (S16d §4.3): `page` is a LOCATION, not a tab strip over one
 * report — start, a project (with its key), or a session (with its id and
 * the project it was opened from). There is no grouping, expansion or
 * per-row scope state at all: the page IS the scope. `{kind: "prices"}` is
 * gone (S16d) — settings is now reached from EVERY page (D9) and carries
 * the `ReportLocation` it was opened from, so `closeSettings` can return to
 * it directly.
 */
export type ReportLocation =
  | { readonly kind: "start" }
  | { readonly kind: "project"; readonly projectKey: string }
  | { readonly kind: "session"; readonly sessionId: string; readonly projectKey: string };

export type Page = ReportLocation | { readonly kind: "settings"; readonly from: ReportLocation };

export const page = signal<Page>({ kind: "start" });

/**
 * Stable string identity of a location, for the focus effect and for tests.
 * D15: `pageKey` for settings is the flat string `"settings"` — `from` is
 * deliberately NOT part of it, because settings -> settings is unreachable
 * (there is no way to open settings again from settings), so no two
 * distinct settings states could ever collide under one key.
 */
export function pageKey(p: Page): string {
  switch (p.kind) {
    case "start":
      return "start";
    case "project":
      return `project:${p.projectKey}`;
    case "session":
      return `session:${p.sessionId}:${p.projectKey}`;
    case "settings":
      return "settings";
  }
}

/** S16c §3.1: the two panels of a report page's tab (D5). */
export type ReportTab = "list" | "models";

export const reportTab = signal<ReportTab>("list");

export function setReportTab(next: ReportTab): void {
  reportTab.value = next;
}

/**
 * `openProject` resets the tab whether it is reached forward from a row or
 * backward from a session page (D6) — a session row is only reachable from
 * the list tab, so the tab being reset is the tab the user left anyway.
 */
export function openStart(): void {
  page.value = { kind: "start" };
  reportTab.value = "list";
}

export function openProject(projectKey: string): void {
  page.value = { kind: "project", projectKey };
  reportTab.value = "list";
}

export function openSession(sessionId: string, projectKey: string): void {
  page.value = { kind: "session", sessionId, projectKey };
}

/**
 * S16d D9: reachable from EVERY page. The app bar — and with it the settings
 * button — renders on the settings page too, so "already in settings" IS
 * reachable, contrary to D15's assumption; pressing the button there is a
 * NO-OP that preserves the captured `from`, never a re-capture. Rewriting
 * `from` to `{kind: "start"}` (or to the settings page itself) would silently
 * change where "‹ Zurück" lands, losing the project or session the user came
 * from.
 */
export function openSettings(): void {
  const current = page.value;
  if (current.kind === "settings") {
    return;
  }
  page.value = { kind: "settings", from: current };
}

/**
 * D9: restores `from` DIRECTLY, bypassing `openProject`/`openSession`/
 * `openStart` — so `reportTab` (and every other per-page UI signal) survives
 * a settings visit. Visiting settings is not a project/session navigation.
 */
export function closeSettings(): void {
  if (page.value.kind === "settings") {
    page.value = page.value.from;
  }
}

/**
 * `priceOverrides` is loaded once at module init and never re-read from
 * storage afterward; every mutator below updates BOTH the signal and the
 * store together, so they can never drift. `priceTable` is a `computed`
 * over `DEFAULT_PRICES` (baked in, never fetched — NFR-5) and
 * `priceOverrides` — S16 reads `priceTable`, never `priceOverrides`
 * directly (plan §4). `runScan()` never touches either signal, so prices
 * survive a rescan exactly like every other preference signal here.
 */
export const priceOverrides = signal<PriceOverrides>(loadPriceOverrides());

export const priceTable = computed<PriceTable>(() =>
  resolvePriceTable(DEFAULT_PRICES, DEFAULT_PRICE_FALLBACK, priceOverrides.value),
);

/**
 * S16d D7. A stored value always wins. With none, the switch is derived from
 * the presence of an editable override — and that derived `true` is WRITTEN
 * BACK at once, so the migration happens exactly once. Without the
 * write-back the rule would be re-derived at every start, and a migrated
 * user who resets all their prices would find the switch off after the next
 * restart. `false` is not written back: there is nothing to remember, and a
 * fresh install should not touch storage on a read path.
 */
function initialOwnPricesEnabled(overrides: PriceOverrides): boolean {
  const stored = loadOwnPricesEnabled();
  if (stored !== null) {
    return stored;
  }
  const derived = overrides.size > 0;
  if (derived) {
    storeOwnPricesEnabled(true);
  }
  return derived;
}

/**
 * S16d §3.3: replaces `ownPricesConfigured`. The dual display, and the price
 * table's visibility (D8), are gated on this EXPLICIT switch rather than on
 * "an override exists" — a user who entered prices and then switched them
 * off keeps the data (US-4.2) but sees only the logged cost.
 */
export const ownPricesEnabled = signal<boolean>(initialOwnPricesEnabled(priceOverrides.value));

export function setOwnPricesEnabled(next: boolean): void {
  ownPricesEnabled.value = next;
  storeOwnPricesEnabled(next);
}

/**
 * S16 §4.4: a SIBLING signal to `report`, never a field on it — `buildReport`
 * stays a pure function of scan input (NFR-2), and a keystroke in the price
 * editor recomputes only this, never rebuilds the report.
 */
export const recomputation = computed<ReportRecomputation | null>(() =>
  report.value === null || !ownPricesEnabled.value
    ? null
    : recomputeReport(report.value, priceTable.value),
);

/**
 * US-4.1's "the app shows the costBasis and provider values found in the
 * data" (Q5). S16d D17: reads `fullReport`, never the range-filtered
 * `report` — costBasis is a property of the whole scan, not of the active
 * period.
 */
export const costBasis = computed<CostBasisSummary | null>(() =>
  fullReport.value === null ? null : summarizeCostBasis(fullReport.value.sessions),
);

function commitOverrides(next: PriceOverrides): void {
  priceOverrides.value = next;
  storePriceOverrides(next);
}

export function setPrice(
  model: string,
  field: PriceField,
  value: PriceMicroUsdPerMtok | null,
): void {
  commitOverrides(setOverride(priceOverrides.value, model, field, value));
}

export function resetPriceRow(model: string): void {
  commitOverrides(resetRowOverrides(priceOverrides.value, model));
}

export function resetAllPrices(): void {
  commitOverrides(resetAllOverrides());
}

/**
 * The pure entry point `importPricesFromFile` feeds (Q4: import REPLACES
 * the whole override set, never merges) — kept separate from the file I/O
 * so the replace-semantics logic is testable without any I/O.
 */
export function importPrices(text: string): PriceDecode {
  const decoded = decodePriceJson(text, DEFAULT_PRICES);
  if (decoded.kind === "ok") {
    commitOverrides(decoded.overrides);
  }
  return decoded;
}

/**
 * Builds the export document from `fullReport`'s models (cost order), never
 * `report`'s (S16d D17) — otherwise a bounded period would silently omit
 * rows for a model the period happens to exclude.
 */
export function exportPrices(): Promise<ExportOutcome> {
  const models = fullReport.value?.models.models ?? [];
  const rows = buildPriceRows(models, DEFAULT_PRICES, priceOverrides.value);
  const contents = encodePriceJson(rows);
  return saveJson("claude3pcost-prices.json", contents);
}

export async function importPricesFromFile(): Promise<ImportOutcome> {
  return loadJson();
}
