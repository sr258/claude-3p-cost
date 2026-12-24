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
 * strip over one report — start, a project (with its key), a session (with
 * its id and the project it was opened from), or the price page. There is no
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
import { DEFAULT_PRICES } from "../model/default-prices.js";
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
 * S16c §3.1: `page` is a LOCATION, not a tab strip over one report — start, a
 * project (with its key), a session (with its id and the project it was
 * opened from), or the price page (until S16d). There is no grouping,
 * expansion or per-row scope state at all: the page IS the scope.
 */
export type Page =
  | { readonly kind: "start" }
  | { readonly kind: "project"; readonly projectKey: string }
  | { readonly kind: "session"; readonly sessionId: string; readonly projectKey: string }
  | { readonly kind: "prices" };

export const page = signal<Page>({ kind: "start" });

/** Stable string identity of a location, for the focus effect and for tests. */
export function pageKey(p: Page): string {
  switch (p.kind) {
    case "start":
      return "start";
    case "project":
      return `project:${p.projectKey}`;
    case "session":
      return `session:${p.sessionId}:${p.projectKey}`;
    case "prices":
      return "prices";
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

export function openPrices(): void {
  page.value = { kind: "prices" };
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
  resolvePriceTable(DEFAULT_PRICES, priceOverrides.value),
);

/**
 * S16 Q1: the dual display is on when the user has actually entered at least
 * one own rate — not merely because S15 ships 16 complete default rows. This
 * is what makes US-4.1's "no price table configured" branch real: the
 * first-run screen (no overrides at all) stays at five columns.
 */
export const ownPricesConfigured = computed<boolean>(() => priceOverrides.value.size > 0);

/**
 * S16 §4.4: a SIBLING signal to `report`, never a field on it — `buildReport`
 * stays a pure function of scan input (NFR-2), and a keystroke in the price
 * editor recomputes only this, never rebuilds the report.
 */
export const recomputation = computed<ReportRecomputation | null>(() =>
  report.value === null || !ownPricesConfigured.value
    ? null
    : recomputeReport(report.value, priceTable.value),
);

/** US-4.1's "the app shows the costBasis and provider values found in the data" (Q5). */
export const costBasis = computed<CostBasisSummary | null>(() =>
  report.value === null ? null : summarizeCostBasis(report.value.sessions),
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
 * Builds the export document from the CURRENT report's models (cost order)
 * plus every default-only model, exactly what `<PriceTableEditor>` renders
 * — so what a user exports is what they see, collapsed "other models"
 * section included.
 */
export function exportPrices(): Promise<ExportOutcome> {
  const models = report.value?.models.models ?? [];
  const rows = buildPriceRows(models, DEFAULT_PRICES, priceOverrides.value);
  const contents = encodePriceJson(rows);
  return saveJson("claude3pcost-prices.json", contents);
}

export async function importPricesFromFile(): Promise<ImportOutcome> {
  return loadJson();
}
