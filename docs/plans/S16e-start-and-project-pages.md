# S16e — Start and project pages: period menu, chart, lists

Roadmap entry: Phase 6b, S16e. Stories: US-1.5, US-2.1, US-2.2, US-3.3, US-5.1,
US-5.2. Depends on S16d. Sketch: `docs/design/simplified-ui-sketch.html`
(clickable, invented data).

Read `LEARNINGS.md`, `CLAUDE.md`, `MAP.md` and `REQUIREMENTS.md` before this
file. This plan is complete on its own: it merges both planning rounds and the
user's decisions of 2026-12-25, and every statement in it is current — where an
earlier draft said something else, the earlier draft is wrong.

---

## §0 — What this session is

The two list pages come to look like the sketch. One period menu that starts at
"Dieser Monat"; a headline with the session count, the comparison with the same
days of the previous month and the total at own prices; a hand-rolled column
chart with automatic steps that replaces the trend section and its day/month
switch; lists reduced to name, bar and cost, with the two sort orders and the
first eight sessions plus "show all"; data gaps as plain sentences below the
list. The second cost column and the recomputation note go.

### §0.1 Decisions of record (user, 2026-12-25)

- **D1 — Not split.** The planning agent proposed splitting this entry in two
  (chart half, lists half). **The user declined**: everything in one session.
  This plan therefore **knowingly exceeds the sizing rule** of roughly 3–6
  production files — it touches about 14 — with the user's explicit agreement
  and in full knowledge that the review is larger and the risk of a missed
  error higher. The mitigation is §12's two internal stages with a green,
  checked midpoint and **no commit in between**: one session, one commit, two
  verified halves.
- **D2 — The period menu is on the session page too** (sketch deviation). A
  session's cost is period-filtered as well — a session spanning two months
  shows only part of its cost — so the reduced figure must be explained by a
  visible period. The settings page keeps the app title instead.
- **D3 — The start page keeps its visible `<h1>`** ("Kostenübersicht"), which
  the sketch drops. Keyboard focus moves to it when the user returns from a
  project page (NFR-11), so it must be visible where the focus is. Costs one
  line against the sketch.
- **D4 — The period control is the app bar popover** (sketch option A), holding
  the preset list *and* the custom from/to fields.
- **D5 — The comparison with the previous month is on the start page only.**
  US-5.2 says "the start page compares"; a per-project month-over-month figure
  invites over-reading two or three sessions.
- **D6 — ISO calendar weeks, Monday-start**, for the middle chart step. Both
  shipped locales start the week on Monday, so the pure model layer needs no
  locale branch.
- **D7 — The chart's keyboard model is a roving tabindex** over `<button>`
  columns (one tab stop, arrow keys), each announcing its value, **plus** a
  visually hidden equivalent table (US-3.3 asks for both).
- **D8 — The empty current month is accepted in development.** The reference
  tree's last request is 2026-09-14, so `npm run dev` now opens on an empty
  "Dieser Monat" and needs one click on "Alles". No dev-only branch is added to
  production state code to avoid that.
- **D9 — The chart is HTML/CSS columns, not SVG.** US-3.3 permits "hand-rolled
  SVG or CSS"; this is the CSS half. There is no `<svg>`, no `viewBox` and no
  path arithmetic anywhere in this session, and no charting library is added or
  chosen (the roadmap's S18 is absorbed here).
- **D10 — Chart shape A: no value axis.** Bars, thinned x-axis labels and one
  floating value on hover and focus, exactly as the sketch.
- **D11 — Menu order follows US-5.1 and the sketch**: Dieser Monat, Letzter
  Monat, Dieses Quartal, Alles, Eigener Zeitraum. ("Alles" is **not** first.)
- **D12 — The menu button names the actual period**, as the sketch does:
  "September 2026" for this/last month, the preset label for the quarter and
  for all time, the span for a custom range. `rangeLabel()` does not do this —
  see §3.4.
- **D13 — "Dieser Monat" draws the whole month**, days after today included as
  zero columns. Pinned by a test, because clamping the window to the last
  observed bucket is the obvious "optimisation" that would silently break it.
- **D14 — The session sort control is one toggle at the right end of the tab
  row**, visible only on the sessions tab, as the sketch draws it.
- **D15 — The Models tab is aligned with the shared row in this session**
  (the planner's Q9, user's answer (a)). It already shows model, cost and share
  with a bar; only the layout changes. Figures and shares stay exactly as they
  are.

### §0.2 Decisions taken by the planner, recorded so they can be overridden

- **Auto steps:** `dayCount <= 62` -> days, `<= 366` -> weeks, otherwise
  months. Both boundaries inclusive on the lower side.
- **Window when a side is unbounded** ("Alles"): the unbounded side falls back
  to the first/last *observed* bucket, as `buildTrend` already does. Measured:
  the reference tree spans 2026-08-03 to 2026-09-14, 43 days, so "Alles" draws
  43 day columns there.
- **The comparison keys on the preset id `thisMonth`**, not on "the active
  range happens to equal this month". A custom range that coincides with the
  current month shows no comparison.
- **"Same days of the previous month"** = day 1 through today's day of month,
  inclusive of today, clamped to the previous month's length.
- **The comparison is omitted when the previous window has no cost** (US-5.2).
  The inverse — a current month at zero — cannot reach the headline at all,
  because an empty bounded period renders the empty-period sentence instead.
- **The comparison figure is summed from `fullReport.sessions`** (S16d's
  range-independent view) in one pure pass, never by building a second
  `Report`. `fullReport === null` means no comparison line.
- **Bars scale against the largest row of the whole list**, not the visible
  slice, so "show all" never rescales what is already on screen.
- **`clearRange()` stops being dead code**: it becomes the empty-period
  "Alles" button's action (it also drops a stale custom from/to pair, which
  `setRangePreset("all")` would leave behind).
- **`trend.ts` keeps its name** as the cost-over-time series module. Only the
  UI stops being called "trend".
- **The e2e helper defaults to "Alles"** (§8.4), so the existing specs keep
  working unchanged; the specs that must see the real start-up state opt in.

### §0.3 LEARNINGS entries that shaped this plan

- *"`localZoneOffset` in an end-to-end test means the CI machine's zone"* —
  every zone-sensitive claim about weeks, month boundaries and the comparison
  window is a unit test with an injected resolver; the e2e specs assert no
  dates, and their fixture instants sit at noon UTC.
- *"An ISO day string formatted through `Intl` renders the previous day west of
  UTC"* — every bucket-key and comparison-day label goes through
  `timeZone: "UTC"`; the menu button's month name does **not**, because it
  formats a real instant (§3.4).
- *"A zone-format pin builds its boundary instant from local-time components"*
  — the week and month boundary tests use `Date(y, m, d, h)`, not `Date.UTC`.
- *"Build a test so the wrong implementation gives a different answer"* and
  *"A negative control on a denominator needs a non-zero numerator"* — the
  comparison-ratio fixture and the DST week fixture are built to separate the
  candidate implementations; §10 lists the controls to run.
- *"Two numbers that agree to within a rounding error have not agreed"* — the
  chart's money-conservation pin is an exact integer identity.
- *"A regression pin computed from real data cannot prove a guard-rail that is
  a no-op on that data"* — measured: the reference tree has **0** undated
  requests, **0** archived sessions and **0** sessions without a manifest, so
  the chart's undated note and two of the four gap sentences can only ever be
  proven by synthetic fixtures. Said so explicitly rather than citing the
  real-data pin.
- *"Optional props are how a plan's test silently goes unwritten"* — every new
  prop in this session is required, including the ones that force a call-site
  fan-out (`AppBar.period`, `HeadlineTotal.comparison`, `ReportTabs.trailing`).
- *"Amending a test because a fallback changed its inputs can silently delete
  the coverage the test existed for"* and *"before deleting a test, check which
  property it guarded"* — §9 names, for every deleted test, where its property
  now lives or that it was withdrawn on purpose.
- *"A new architecture rule in `CLAUDE.md` is a claim that needs a test"* —
  §11 pairs every rewritten CLAUDE.md sentence with the test that fails if it
  stops being true.
- *"A testid is one app-wide namespace"* — every new testid in §5 was greped
  across `src/` and `e2e/` before being chosen.
- *"`String(n)` inside a `t()` placeholder breaks NFR-7 in German only"* and
  the U+00A0 entries — counts go through `tNumber`, percentages through
  `tPercent`, and expected strings in tests are derived from the formatters,
  never typed out.
- *"Preact keeps `false` for `data-*` and drops it for every other attribute"*
  — the chart's zero marker is the hyphenated `data-zero`.
- *"`hasAttribute("onclick")` is vacuous in Preact"* — the "a row without
  `onOpen` is not clickable" test spies on `addEventListener` and carries a
  positive control.
- *"`querySelectorAll("th")` on an outer table also matches nested tables"* —
  column-count assertions use `:scope > thead > tr > th`.
- *"A shares-sum-to-1 assertion cannot catch a spurious extra category"* — the
  Models tab keeps its explicit denominator pin.
- *"`CostTotals` carries no session count"* — the headline keeps reading
  `report.sessions.length`, never a re-sum of rows.
- *"A literal U+0000 in a CSS attribute selector can never match"* — the
  no-project group key is still `\u0000none`; locate such a row by index and
  pin it with `toHaveAttribute`.

---

## §1 — Out of scope

- CSV export and the period in its header (S19). The export button in the
  sketch's toolbar is **not** added here.
- The monthly budget bar under the headline (S17). The sketch draws it; this
  session leaves the space empty.
- Live update, the refresh button and scroll restoration (S20). The sketch's
  "Aktualisiert 12:25 ↻" stays the plain text S16d put there.
- The session page's own content: the estimated split, the recomputation
  **panel**, the token-category table and tool usage (S16f). Only the session
  page's period menu (D2) and its headline are touched here.
- Persisting the period, the sort order or anything else to disk (S21).
- Folder grouping in the model (`folder-grouping.ts`, `Report.folderGroups`),
  tool counting in the parser, and `recompute.ts`'s 5-minute bracket — all
  S16f's deletion pass. Note that `FolderRef` and `sessionFolderParts` are
  **still read** by the session row's folder display, so folder grouping's
  model code cannot be deleted in this session even though nothing groups by
  folder any more.
- Accessibility sweep, problem-list surfacing, performance measurement (S21).

---

## §2 — Acceptance criteria

### §2.1 Satisfied by this session

**US-5.1 (date range)** — quick choices "Dieser Monat", "Letzter Monat",
"Dieses Quartal", "Alles" plus free from/to, all in one menu that shows the
active period, with the from/to fields appearing only for the free selection
(§5.1); the app starts on "Dieser Monat" (§4.1); a period with no cost says so
and offers "Alles" (§5.5); per-request filtering and partial marking are S13's
and continue to hold; every figure on screen honours the filter; the active
period is visible at all times, on all three report pages (D2).

**US-5.2 (trend over time)** — a column chart of the active period on the start
and project pages, with no trend page and no trend table on screen (§5.3); the
chart picks its own steps with no control (§3.2); steps without activity are
zero, not gaps; for "Dieser Monat" the start page compares the total with the
same days of the previous month and names them (§3.3, §5.2); cost without a
timestamp is stated below the chart.

**US-3.3 (charts)** — cost over time is a column chart on the start and project
pages; lists carry proportional bars in their rows; there are no other charts;
hand-rolled, no library (D9); every bar in a list has its value as text in the
same row; the column chart shows the value on hover and on keyboard focus and
has an equivalent table for screen readers (D7); the chart uses the app's CSS
custom properties and stays legible when resized.

**US-2.1 (cost by project)** — the start page leads with the total cost of the
active period and the number of sessions, and the list has no total row; one
row per project sorted by cost descending, showing exactly project, session
count, bar and cost, with no requests, duration or token counts; a click opens
the project page; locale formatting (NFR-7).

**US-2.2 (drill down)** — the project page has the start page's layout, with a
back link; each session row shows title, last-activity date, bar and cost, and
an untitled session shows its directory id; cost-descending by default,
switchable to newest first, with no other order; the first eight sessions with
an action that shows all; archived and partially included sessions marked by
text; a click opens the session page; the period and the sort order survive
moving between pages.

**US-1.5 (visible data gaps)** — open requests, sessions without a manifest
with their total cost, undated requests a period leaves out, and archived
sessions, all as plain sentences below the list on the start page, always
visible there and never behind a dialog; a gap whose count is zero is not
mentioned at all (§5.4).

### §2.2 Explicitly deferred, per criterion

- US-5.1's "the active period … is carried into exports" — S19. Nothing in this
  session writes an export.
- US-2.1's "the first meaningful number is on screen within 2 seconds" (NFR-2)
  — unchanged by this session and not re-measured here; S21 measures it.
- US-1.5's "sessions marked `isArchived` are included but visually marked as
  archived" is satisfied by the session row's text badge; the start page's
  archived **sentence** covers the counting half of the criterion.
- US-3.1/US-3.2/US-4.3 — the session page's own content, S16f.
- US-6.1 — the budget bar, S17.

---

## §3 — The model layer

Everything here is pure: no clock, no DOM, no i18n import, zone and "now"
always parameters.

### §3.1 `src/model/time-buckets.ts` — week keys

```ts
/** The Monday of the ISO week containing the instant, as "YYYY-MM-DD". */
export function weekKey(epochMs: number, zone: ZoneOffsetResolver = utcOffset): string;

/** "2026-10-01" -> "2026-09-28". Pure string arithmetic on a day key. */
export function startOfIsoWeek(dayKeyString: string): string;
```

`weekKey` is `startOfIsoWeek(dayKey(epochMs, zone))` — one bucketing rule, so a
week can never disagree with the day it contains. `startOfIsoWeek` computes the
weekday from `Date.UTC(y, m - 1, d)` (`getUTCDay()`, Sunday = 0 remapped to 7)
and subtracts `weekday - 1` days. `Date` appears here only to normalise a day
one past the end of a month, exactly as `nextKey` already documents; the key is
already expressed in the resolved zone, so `zone` is never applied twice.

### §3.2 `src/model/trend.ts` — weeks and automatic steps

```ts
export type Granularity = "day" | "week" | "month";

/** US-5.2: <=62 days -> day, <=366 -> week, else month. `dayCount` is inclusive. */
export function pickGranularity(dayCount: number): Granularity;

/**
 * The chart's series. The window comes from `range` where it is bounded and
 * from the observed first/last day where it is not; the granularity is
 * chosen by `pickGranularity`; the series is zero-filled, never gapped.
 */
export function buildChartSeries(
  rows: readonly SessionRow[],
  zone: ZoneOffsetResolver,
  range: DateRange,
): TrendSeries;
```

- `buildChartSeries` bucket-counts by day first (to measure the window), picks
  the granularity, then runs the existing fill at that granularity. Two passes
  over requests already in memory; on the reference tree that is 508 requests,
  so NFR-2 is unaffected.
- A **week** window is snapped with `startOfIsoWeek` on both ends, so the first
  column may begin before the period does (D6, §5.3's label rule). Week
  counting is `(dayCount between the two Mondays) / 7 + 1`; `nextKey(key,
  "week")` is "+7 days" through the same `Date.UTC` normalisation the day case
  uses — no DST case can exist in it, because the key carries no zone.
- `buildTrend(rows, granularity, zone, range)` stays exported with its current
  signature: `report-privacy.test.ts` calls it, and `buildChartSeries`
  delegates the fill to it.
- `TrendPoint.deltaRatio` and `TrendPoint.share` are **deleted**, with
  `attachDerived`'s derivation of them. Their only reader was the trend table.
  `TrendSeries.costMicroUsd`, `.requests`, `.undated` and `.filled` all stay.
- `MAX_TREND_POINTS` and the `filled: false` path stay (NFR-3). With automatic
  steps the only way to exceed 1,100 points is months, i.e. 91 years, which a
  malformed-but-parseable far-future timestamp can still produce. A comment
  says exactly that, so nobody deletes the guard as unreachable.

### §3.3 `src/model/period-comparison.ts` (new)

```ts
export interface ComparisonWindow {
  /** Half-open, local days. */
  readonly range: DateRange;
  /** "YYYY-MM-DD", first included day (always day 1). */
  readonly fromDay: string;
  /** "YYYY-MM-DD", last included day, clamped to the month's length. */
  readonly toDay: string;
}

/** Day 1 through today's day of month, in the previous calendar month. */
export function sameDaysOfPreviousMonth(
  nowMs: number,
  zone: ZoneOffsetResolver,
): ComparisonWindow;

/** Sum of request cost whose timestamp lies in `range`. Undated requests count for ALL_TIME only. */
export function sumCostInRange(
  sessions: readonly SessionRow[],
  range: DateRange,
): number;

export interface PeriodComparison extends ComparisonWindow {
  /** > 0 by construction — a zero previous window yields null below. */
  readonly previousCostMicroUsd: number;
  /** (current - previous) / previous. */
  readonly ratio: number;
}

/** null when the comparison window carries no cost at all (US-5.2). */
export function buildPeriodComparison(
  currentCostMicroUsd: number,
  allSessions: readonly SessionRow[],
  nowMs: number,
  zone: ZoneOffsetResolver,
): PeriodComparison | null;
```

Implementation notes that are load-bearing:

1. **Month-end clamping.** `toDay`'s day number is
   `Math.min(todayDayOfMonth, daysInPreviousMonth)`. 31 March compares against
   1–28 February and **names** 1–28 February. The exclusive `toMs` is
   `startOfLocalDay(y, m, clampedDay + 1, zone)`, and `startOfLocalDay`
   tolerates a day one past the end of its month — but the clamp happens
   **before** that, or the window leaks into the current month. This is the
   single most likely defect in this file.
2. `sumCostInRange` iterates `session.requests` and uses
   `containsInstant(parseTimestamp(request.timestamp), range)`. Undated
   requests are therefore excluded for every bounded range, which is right:
   they cannot be attributed to a month.
3. Nothing here reads a clock. `nowMs` comes from §4.1's single signal.

### §3.4 `src/components/range-label.ts` — the menu button's text (D12)

`rangeLabel()` returns `null` for all time and otherwise the span
"1.9.2026–30.9.2026". The sketch's button says "September 2026", so a second
function joins it in the same file (which already has its own test file):

```ts
/** The period-menu button's visible text (US-5.1: "shows the active period"). */
export function periodButtonLabel(preset: RangePresetId, range: DateRange): string;
```

- `all` -> `t("range.all")`.
- `thisMonth` / `lastMonth` -> `tDate(range.fromMs!, { month: "long", year: "numeric" })`.
- `thisQuarter` -> `t("range.thisQuarter")`.
- `custom` -> `rangeLabel(range) ?? t("range.custom")`.

`range.fromMs` is a real instant produced by `startOfLocalDay`, so host-zone
formatting is correct and `timeZone: "UTC"` would be wrong here. That is the
opposite of the rule for bare day-key strings, and the file's comment must say
which case it is in.

---

## §4 — State (`src/state/app-state.ts`)

### §4.1 One clock reading

```ts
/** The one clock reading the whole app resolves "now" against. */
export const nowMs = signal<number>(Date.now());
export function refreshNow(): void { nowMs.value = Date.now(); }
```

- `resolveCurrentRange()` reads `nowMs.value` instead of `Date.now()`.
- `periodComparison` (below) reads the same signal.
- Refreshed in exactly three places: module init, the top of `runScan()`, and
  `setRangePreset()` (re-picking a preset is the user asking what this month is
  *now*). Not on a render, not on `setCustomDays`, not on a timer.
- **This also fixes a latent bug.** `activeRange` is a `computed` whose
  dependencies are the three range signals; `Date.now()` inside it is not a
  dependency, so the resolved "this month" is frozen at whatever the first read
  saw and never refreshes at all. Making the clock an explicit signal is what
  makes the refresh points real.
- **Recorded limit:** an app left open past the end of a month keeps the old
  month until the next scan or the next preset choice. That is deliberate — a
  ticking clock would rebuild the report under the user's eyes at midnight.

### §4.2 The period default and the comparison

```ts
export const rangePreset = signal<RangePresetId>("thisMonth"); // US-5.1
export const periodComparison = computed<PeriodComparison | null>(() =>
  rangePreset.value !== "thisMonth" || fullReport.value === null || report.value === null
    ? null
    : buildPeriodComparison(
        report.value.totals.costMicroUsd,
        fullReport.value.sessions,
        nowMs.value,
        localZoneOffset,
      ),
);
```

`fullReport` keeps its S16d contract untouched: it is range-independent, it is
written once per successful scan, and the settings page and the price export
keep reading it rather than `report`. Making the default period bounded is
exactly why that invariant exists, and this session must not weaken it.

### §4.3 Deleted, added and changed signals

- Deleted: `trendGranularity`, `setTrendGranularity`, `sessionSortField`,
  `sessionSortDirection`, `setSessionSort`, `DEFAULT_SORT_DIRECTION`.
- Added:

```ts
export type SessionOrder = "cost" | "recent";
export const sessionOrder = signal<SessionOrder>("cost");
export function setSessionOrder(next: SessionOrder): void;
export const showAllSessions = signal<boolean>(false);
```

- `clearRange()` keeps resetting to `"all"` and clearing the custom days; it is
  now the empty-period button's action.
- **"Show all" on return from a session page.** `app.tsx`'s session back link
  calls `openProject(backKeyValue)`, so an unconditional reset there would
  collapse the list after opening the twentieth session and coming back. The
  rule:

```ts
export function openProject(key: string): void {
  if (projectKeyOfPage(page.value) !== key) {
    showAllSessions.value = false;
  }
  page.value = { kind: "project", projectKey: key };
  reportTab.value = "list";
}
```

  where `projectKeyOfPage` returns the project key of a **project or session**
  page and `null` for start and settings. `openStart()` resets it
  unconditionally. Net behaviour: expand, open a session, come back — the list
  is still expanded; go out to the start page and back in — eight again.
  `reportTab` still resets, which is right: a session row only exists on the
  list tab. Scroll position is **not** restored; that is S20's job, and the
  plan says so rather than leaving it to be discovered.
- `runScan()` still touches none of: `page`, `reportTab`, the range signals,
  `sessionOrder`, `showAllSessions`. It gains exactly one line, `refreshNow()`.

---

## §5 — The UI

### §5.1 The period menu (D4, D11, D12)

```
┌───────────────────────────────────────────────────────────────────────┐
│ [ September 2026 ▾ ]                    Aktualisiert 12:25  [ Einst. ]│
├───────────────────────────────────────────────────────────────────────┤
│ ┌─ Zeitraum ───────────────────────┐                                  │
│ │ (•) Dieser Monat                 │   role=radiogroup inside a       │
│ │ ( ) Letzter Monat                │   disclosure popover; Escape     │
│ │ ( ) Dieses Quartal               │   closes and returns focus to    │
│ │ ( ) Alles                        │   the button                     │
│ │ ( ) Eigener Zeitraum             │                                  │
│ │     von [2026-08-01] bis [2026-08-24]   ← only while "Eigener"      │
│ └──────────────────────────────────┘                                  │
│                                                                       │
│  Kostenübersicht                                                      │
│  1.413,58 USD                                                         │
│  ≈ 1.210,04 USD zu Ihren Preisen                                      │
│  150 Sitzungen · 78 % mehr als 1.–24. August                          │
└───────────────────────────────────────────────────────────────────────┘
```

```tsx
// src/components/period-menu.tsx — props only, no signal reads
export interface PeriodMenuProps {
  readonly preset: RangePresetId;
  /** periodButtonLabel(...) — the component does no date maths. */
  readonly activeLabel: string;
  readonly fromDay: string | null;
  readonly toDay: string | null;
  readonly invalid: boolean;
  readonly onPreset: (id: RangePresetId) => void;
  readonly onCustomDays: (from: string | null, to: string | null) => void;
}
```

- A **disclosure**, not `role="menu"`: a `role="menu"` may not contain text
  inputs, and US-5.1 wants the from/to fields inside the same menu. The button
  carries `aria-expanded` and `data-testid="period-button"`; the popover is a
  plain container holding the S13 `role="radiogroup"` of five
  `data-testid="period-option"` radios (`data-preset` unchanged: `thisMonth`,
  `lastMonth`, `thisQuarter`, `all`, `custom`) and, only while `custom` is the
  preset, the two `type="date"` inputs (`period-from`, `period-to`) and the
  `range.invalid` alert.
- Escape closes and returns focus to the button; a click outside closes;
  choosing a preset closes, except `custom`, which keeps the popover open so
  the user can reach the fields that have just appeared.
- Rendered on start, project and session pages (D2). On the settings page
  `AppBar` falls back to the app title.
- Local transient state (open/closed) only; everything else is props.

`AppBar` gains one **required** prop:

```tsx
export interface AppBarProps {
  readonly scanning: boolean;
  readonly lastScanAt: number | null;
  readonly onOpenSettings: () => void;
  /** null renders the app title instead (settings page). */
  readonly period: PeriodMenuProps | null;
}
```

The app-bar title element also stops being an `<h1>` and becomes a
`<p class="app-bar__title">`: the page's own `<h1 data-testid="page-heading">`
is the document's heading and the focus target, and two `<h1>`s on one page was
already wrong.

### §5.2 The headline

```tsx
export interface HeadlineTotalProps {
  readonly costMicroUsd: number;
  readonly sessionCount: number | null;
  readonly ownCostMicroUsd: number | null;
  readonly ownExcludedSessions: number;
  /** null = no comparison line (not "Dieser Monat", no previous cost, no fullReport). */
  readonly comparison: PeriodComparison | null;
}
```

`scopeLabel` and `periodLabel` are **removed**: the page is the scope and the
menu button carries the period. The meta line becomes session count ·
comparison. The own-price line and its ⚠ exclusion marker are unchanged from
S16.

**The comparison sentence.** The displayed magnitude and the chosen key come
from one integer, so they cannot disagree:

```ts
const points = Math.round(Math.abs(ratio) * 100);   // whole percentage points
const key = points === 0 ? "headline.comparisonSame"
          : ratio > 0   ? "headline.comparisonMore"
                        : "headline.comparisonLess";
const percent = tPercent(points / 100, { maximumFractionDigits: 0 });
```

`formatPercent`'s default is `maximumFractionDigits: 1`, so the explicit `0` is
required or "78 %" renders as "78,3 %" while the branch used another number.
`Math.abs` **before** rounding avoids the `Math.round(-0.5) === -0` versus
`Intl` half-expand disagreement, the one input where text and branch could
contradict each other. The day range is
`t("headline.comparisonRange", { from, to })`, with `from` the bare day number
through `tNumber` and `to` the day and month name through `tDate(..., { day:
"numeric", month: "long", timeZone: "UTC" })` over the day key's parts. The
German template carries the ordinal dot (`"{from}.–{to}"`), the English one does
not (`"{from}–{to}"`) — that asymmetry is the catalogue's job and is called out
here so it is not "fixed" into one shared template.

### §5.3 The chart (D7, D9, D10)

```
│                       ╭──────────────────────╮                        │
│                       │ 7. Aug · 205,52 USD  │  ← hover AND focus     │
│                       ╰───────────┬──────────╯                        │
│        ▁   ▃   █      ▆   ▂       ▄   ▁       ▃   ▅   ▁   ▂           │
│    ▁ ▃ █ ▅ █ ▂ █ ▁ ▂  █ ▄ █ ▁ ▃ ▁ █ ▂ █ ▃ ▁ ▄ █ ▂ █ ▃ █ ▅ █ ▁         │
│  ──┴─┴─┴─┴─┴─┴─┴─┴─┴──┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴──       │
│    3 Aug        10 Aug        17 Aug        24 Aug        31 Aug      │
│                                                                       │
│  12,40 USD ohne Zeitstempel sind hier nicht dargestellt.              │
```

```tsx
// src/components/cost-chart.tsx — props only, no signal reads
export interface CostChartProps {
  /** Ascending. The component never re-buckets, never sorts, never sums. */
  readonly series: TrendSeries;
  /** The figure's accessible name. */
  readonly label: string;
}
```

- Markup: `<figure class="cost-chart" aria-label={label}>` containing a
  `<div class="cost-chart__bars">` of
  `<button type="button" class="cost-chart__column" data-testid="chart-column"
  data-key data-zero>` elements, each holding a
  `<span class="cost-chart__fill" style="height: N%">` and a
  `<span class="visually-hidden">` carrying
  `t("chart.columnValue", { period, cost })` — which is the button's accessible
  name. No `<svg>` anywhere (D9).
- Heights are `cost / Math.max(...costs, 1)`. The `, 1)` guard is what keeps an
  all-zero window from dividing by zero; it must render a flat axis, not
  full-height bars.
- **Roving tabindex**: exactly one column has `tabIndex={0}`, the rest `-1`;
  ArrowLeft/ArrowRight/Home/End move the active index, the same idiom as
  `ReportTabs`. Hovering a column also sets the active index.
- One `<span class="cost-chart__tip" data-testid="chart-tooltip">`, positioned
  from the active index and **clamped to the chart box** at both ends.
- Visible x-axis labels are thinned so they never overlap: every seventh day
  column, every fourth week, every month. Every column keeps its full label in
  its accessible name regardless.
- A `<table class="visually-hidden">` with a caption and one row per column
  (period, cost) follows the bars — US-3.3's "equivalent table for screen
  readers" (D7). The duplication with the buttons is deliberate and documented:
  the buttons are for exploring, the table for reading straight through.
- `series.undated.requests > 0` renders `chart.undated` below the figure;
  `!series.filled` renders `chart.unfilled`. Under a bounded range undated cost
  is excluded instead and is reported by the gap sentence — the two can never
  both be non-zero, because `containsInstant(null, range)` is true only for
  `ALL_TIME`.
- **Period labels** come from the bucket key through
  `tDate(Date.UTC(...), { ..., timeZone: "UTC" })`, as `TrendSection` already
  did. A week column's label is `t("chart.weekOf", { day })` over its Monday —
  **including when that Monday precedes the period** (a quarter starting on a
  Wednesday has its first column keyed to the Monday before). Clamping the
  label to the period's first day would name a week that is not the week the
  bar aggregates, and two adjacent periods would then disagree about the same
  calendar week. The column still contains only in-range requests, because
  out-of-range requests are not in the rows the chart is given.

### §5.4 The lists and the shared row

The project list, the session list and the Models tab all become the same
shape — name · secondary · bar · value — which is the sketch's `row()` helper.
Writing it three times is how they drift apart, so one presentational row is
introduced and the three lists become thin.

```tsx
// src/components/cost-bar-row.tsx — props only, no signal reads
export interface CostBarRowProps {
  readonly rowTestId: "group-row" | "session-row" | "model-row" | "model-unattributed-row";
  /** data-group-key / data-session-id / data-model / data-archived / data-partial. */
  readonly rowAttributes: Readonly<Record<string, string | undefined>> | null;
  readonly name: ComponentChildren;
  readonly nameTestId: "cell-project" | "cell-title" | "cell-model";
  /** The dimmed second line / suffix: session count, date, share. null omits it. */
  readonly secondary: ComponentChildren | null;
  /** A testid on the secondary element, e.g. "cell-model-share". null = none. */
  readonly secondaryTestId: string | null;
  /** true renders `secondary` on its own line (sessions), false inline (projects, models). */
  readonly secondaryBlock: boolean;
  readonly costMicroUsd: number;
  readonly costTestId: "cell-cost" | "cell-model-cost";
  /** 0..1, the bar's width. The CALLER divides by the list's largest cost. */
  readonly barShare: number;
  /** e.g. "model-share-bar". null = no testid on the bar. */
  readonly barTestId: string | null;
  /** e.g. { "data-share": "0.4211" }. Never the width. */
  readonly barData: Readonly<Record<string, string>> | null;
  /** null renders a static row with no button at all (models). */
  readonly onOpen: (() => void) | null;
  readonly openTestId: "group-open" | "session-open" | null;
}
```

`rowAttributes` and `barData` are the two deliberate escape hatches: they keep
the three callers' existing data attributes without the row component knowing
what any of them mean.

**Markup and accessibility, common to all three lists.**

- A `<table>` with four cells per row: name, bar, cost, chevron. These are
  tabular figures; every existing spec and the `c3p-btn--row` overlay depend on
  a `position: relative` `<tr>`; and a table keeps the column alignment the
  sketch's CSS grid fakes. The sketch's visual result is reproduced in CSS, not
  by abandoning table semantics.
- **The visible column headers go, the header cells stay.** Each table carries
  a `<thead class="visually-hidden">` with four `<th scope="col">`: the name
  header (`overview.columnProject` / `session.columnTitle` /
  `models.columnModel`), an **empty** `<th aria-hidden="true">` for the bar
  column, the cost header (`overview.columnCost` / `session.columnCost` /
  `models.columnCost`), and an **empty** `<th aria-hidden="true">` for the
  chevron. Those six keys therefore **stay** (see §7); the rest of the column
  keys go.
- **The bar cell** contains only `<span class="cost-bar"><span
  class="cost-bar__fill" style="width: N%">` and is `aria-hidden="true"`: the
  same number is already text in the cost cell beside it, so a screen reader
  would otherwise hear it twice, and nothing is conveyed by bar length alone
  (NFR-11). This is the same reasoning `ModelPanel` already documents for its
  share bar.
- **The chevron cell** is decorative: a `<span aria-hidden="true">›</span>` in
  an `aria-hidden="true"` cell. It is not a second control; the whole row is one
  button.
- `barShare` is `cost / Math.max(...allRowCosts, 1)` **over the whole list, not
  the visible slice**, so pressing "show all" never rescales the rows already on
  screen, and an all-zero list renders zero-width bars instead of dividing by
  zero.

```tsx
// src/components/project-list.tsx   (replaces overview-table.tsx)
export interface ProjectListProps {
  /** Rendered in the order given; the component never sorts or re-sums. */
  readonly groups: readonly GroupRow[];
  readonly onOpen: (projectKey: string) => void;
}

// src/components/session-list.tsx   (replaces session-table.tsx)
export interface SessionListProps {
  readonly groupKey: string;
  /** The visually hidden caption, `session.tableCaption`. */
  readonly groupLabel: string;
  /** Already sorted by the caller. */
  readonly sessions: readonly SessionRow[];
  /* Corrected in review: `order` / `onOrder` are NOT props of this
     component. The order toggle is `SessionOrderToggle`, rendered as
     `ReportTabs.trailing` (D14); `SessionList` renders no control and
     reads no order, so the two props were dead on arrival. */
  readonly showAll: boolean;
  readonly onShowAll: () => void;
  readonly onOpen: (sessionId: string) => void;
  /** US-2.4: true only on the "(no project)" page. */
  readonly showFolder: boolean;
}
```

- `ProjectList` **drops** the requests column, the duration column, the
  own-cost column with its ⓘ header and hint, the `<tfoot>` total row and the
  `<tfoot>` exclusion row (US-2.1: "the list has no total row"). It **keeps**
  `group-row`, `data-group-key`, `group-open`, `cell-cost`, the folder parts
  with their hover-only `title`, the network-drive badge, and
  `overview.sessionCountWithPartial` (or the new plain count key) as the
  secondary text.
- `SessionList` **drops** the requests, output-token, cache-read, duration and
  last-activity columns, all five sort headers with their `aria-sort`, and the
  per-session own-cost line. It **keeps** `session-row`, `data-session-id`,
  `data-archived`, `data-partial`, `session-open`, the archived and partial
  badges inside the open button (the partial badge keeps both its `title` and
  its `.visually-hidden` copy; the archived badge has neither), and the folder
  display with the NFR-6 rule verbatim: basenames visible, the absolute path on
  a descendant `title` only, never in `textContent`, and no hidden copy. The
  last-activity date moves into the secondary line, or
  `t("session.noActivity")` when there is none.
- The eight-row cut is `showAll ? sessions : sessions.slice(0,
  VISIBLE_SESSION_LIMIT)` with `VISIBLE_SESSION_LIMIT = 8` exported from the
  component. The action renders only when `sessions.length > 8` (not `>=`) and
  is labelled `t("session.showAll", { count })`.
- **The order toggle** (D14) sits at the right end of the tab row, which
  `ReportTabs` renders through one new **required** prop:

```tsx
  /** The sort toggle on a project page's list tab; null elsewhere. */
  readonly trailing: ComponentChildren | null;
```

  It is one `<button data-testid="session-order">` whose visible text is the
  active order (`session.order.cost` / `session.order.recent`) plus a "⇅"
  glyph, with `aria-label={t("session.orderChange", { order: <the other
  one> })}` so the *action*, not only the state, is announced. Pressing it calls
  `onOrder` with the other value. It renders only while the list tab is
  selected.
- **Focus after "show all"**: focus moves to the open button of the **first
  newly revealed row** (the ninth session), not to the heading — the list did
  not change identity, it grew, and the user's place is at the bottom of the
  eight they were reading. Implemented with the same pending-focus mechanism as
  §5.5 and asserted with a retrying assertion.

**The Models tab (D15).** `ModelPanel` keeps its props, its section wrapper,
its scope label, its `models.empty` branch and — unchanged — its share
semantics: shares are computed with `costShare` against
`breakdown.costMicroUsd` (the sum over `modelUsage`), never against
`totals.costMicroUsd`, which is what makes them sum to 100 %. Only the
`<tbody>` changes:

- One `CostBarRow` per model: `name` = the exact model string (the `[1m]`
  suffix is never normalised), `nameTestId: "cell-model"`, `secondary` =
  `tPercent(share)` with `secondaryTestId: "cell-model-share"`,
  `secondaryBlock: false`, `costTestId: "cell-model-cost"`,
  `barTestId: "model-share-bar"`, `barData: { "data-share": share.toFixed(4) }`,
  `rowTestId: "model-row"`, `rowAttributes: { "data-model": model.model }`,
  `onOpen: null`.
- **The bar's width is now scaled to the largest row**, like the other two
  lists (and like the sketch), **including the unattributed row in the
  maximum**. `data-share` keeps the true share, so the attribute and the width
  deliberately differ and both are asserted.
- **The unattributed row stays its own row** with its cost and **no share**
  (US-2.3: shown, never absorbed, never given a share):
  `rowTestId: "model-unattributed-row"`, `name` =
  `t("models.unattributed")`, `costTestId: "cell-model-cost"`, a bar sized by
  its cost, and `secondary` = an **empty** element still carrying
  `data-testid="cell-model-share"`, so the existing "the unattributed row has
  no share" assertion keeps a node to find and keeps meaning the same thing.
- Nothing about the figures changes. The existing explicit denominator pin
  stays (LEARNINGS: a shares-sum-to-1 assertion cannot catch a spurious extra
  category on its own).

### §5.5 Data gaps as sentences, and the empty period

```tsx
// src/components/gap-indicators.tsx — rewritten, same file, same props
export interface GapIndicatorsProps {
  readonly gaps: ScanGaps;
  readonly rangeActive: boolean;
  readonly undatedExcluded: number;
}
```

- A `<section class="gap-notes" aria-label={t("gaps.heading")}>` of `<p>`
  sentences, rendered **below the tab panel on the start page only**, and
  **nothing at all** — not an empty section — when every count is zero
  (US-1.5: "a gap whose count is zero is not mentioned"). `gaps.heading` stays
  as the section's accessible name.
- Order: open requests (one sentence carrying the "cost not recorded"
  explanation, plus the "not filtered by period" qualifier while a range is
  active), sessions without a manifest with their total cost, undated requests
  the period left out, archived sessions included.
- `data-testid`s `gap-open-requests`, `gap-sessions-without-manifest`,
  `gap-undated-excluded` and `gap-archived-sessions` are kept so the existing
  specs keep working. `gap-none` is deleted.
- Measured on the reference tree: only the open-requests sentence ever appears
  there (14 open requests; archived = 0, missing manifests = 0, undated = 0).
  The other three are synthetic-fixture-only properties, and the plan says so
  rather than implying the regression pin covers them.

**The empty period.** `app.tsx`'s existing `emptyPeriod` branch (report present,
no project groups, range bounded, `excluded.sessions > 0`) keeps its sentence
and gains a button:

```
│  Kostenübersicht                                                      │
│                                                                       │
│  Für September 2026 sind keine Kosten erfasst.                        │
│  [ Alle Zeiträume anzeigen ]                                          │
```

- The button calls `clearRange()` and then moves focus to the page `<h1>`,
  because the button itself disappears with the branch. Mechanism: a
  `pendingHeadingFocusRef` flag in `app.tsx` honoured by the existing
  post-render focus effect, beside the `pageKey` comparison it already does.
  Asserted with a retrying assertion, never a same-tick read (LEARNINGS:
  `render` is `act`-wrapped, a click is not).
- With the default period now bounded, this is the **common** first-run state
  against older data rather than a rarity. It stays distinct from US-1.1's
  genuine no-data `EmptyState`, which is still what a scan with no sessions at
  all produces (`excluded.sessions === 0`).

### §5.6 Page composition after this session

Start page, in order: scan indicator, `<h1>` (D3), `HeadlineTotal` (cost, own
cost, session count · comparison), `CostChart`, `ReportTabs` (Projekte /
Modelle, no trailing control), the tab panel (`ProjectList` or `ModelPanel`),
`GapIndicators`. Project page: scan indicator, back link, `<h1>` (the project
name), `HeadlineTotal` (no comparison, D5), `CostChart`, `ReportTabs`
(Sitzungen / Modelle, trailing = the order toggle on the list tab), the tab
panel (`SessionList` or `ModelPanel`). Session page: unchanged except that the
context bar is gone and the period menu is in the app bar (D2). The period menu
is in `AppBar` on all three; `ContextBar` no longer exists.

---

## §6 — Files

### Create

- `src/model/period-comparison.ts` + `period-comparison.test.ts`
- `src/components/period-menu.tsx` + `period-menu.test.tsx`
- `src/components/cost-chart.tsx` + `cost-chart.test.tsx`
- `src/components/cost-bar-row.tsx` + `cost-bar-row.test.tsx`
- `src/components/project-list.tsx` + `project-list.test.tsx`
- `src/components/session-list.tsx` + `session-list.test.tsx`
- `e2e/period.spec.ts`, `e2e/chart.spec.ts`, `e2e/lists.spec.ts`

### Change

- `src/model/time-buckets.ts` (+ test) — week keys
- `src/model/trend.ts` (+ test) — weeks, `pickGranularity`, `buildChartSeries`,
  `deltaRatio`/`share` removed
- `src/components/range-label.ts` (+ test) — `periodButtonLabel`
- `src/components/headline-total.tsx` (+ test) — comparison in, scope/period out
- `src/components/app-bar.tsx` (+ test) — `period` prop, title demoted
- `src/components/report-tabs.tsx` (+ test) — `trailing` prop
- `src/components/model-panel.tsx` (+ test) — shared row (D15)
- `src/components/gap-indicators.tsx` (+ test) — sentences
- `src/state/app-state.ts` (+ test) — §4
- `src/app.tsx` — §5.6
- `src/styles/index.css` — `.period-menu*`, `.cost-chart*`, `.cost-bar*`,
  `.gap-notes`, `.app-bar__title`; removed: `.context-bar`, `.range-filter*`,
  `.trend-section*`, `.trend-table*`, `.trend-granularity`,
  `.overview-table__excluded-row`, `.session-table__cost-own`,
  `.model-bar-track`/`.model-bar` (folded into `.cost-bar`)
- `src/i18n/de.ts`, `src/i18n/en.ts` — §7
- `e2e/support/app.ts` — the `period` option (§8.4)
- `e2e/fixtures/trees.ts` — two new exported constants for the comparison spec
- `e2e/overview.spec.ts`, `e2e/drilldown.spec.ts`, `e2e/date-range.spec.ts`,
  `e2e/navigation.spec.ts`, `e2e/dual-cost.spec.ts`, `e2e/harness.spec.ts`,
  `e2e/folders.spec.ts`, `e2e/own-prices.spec.ts`, `e2e/prices.spec.ts` —
  §8.4's table-level testid renames and removed-column assertions
- `src/model/reference-distribution.test.ts` — the "Alles" chart pin (§8.5)
- `CLAUDE.md`, `ROADMAP.md` — §11

### Delete

- `src/components/trend-section.tsx` + `trend-section.test.tsx`
- `src/components/date-range-filter.tsx` + `date-range-filter.test.tsx`
- `src/components/context-bar.tsx` + `context-bar.test.tsx`
- `src/components/recompute-note.tsx` + `recompute-note.test.tsx`
- `src/components/overview-table.tsx` + `overview-table.test.tsx`
- `src/components/session-table.tsx` + `session-table.test.tsx`
- `e2e/trend.spec.ts` (replaced by `e2e/chart.spec.ts`)

### May change only as type fallout, and that is expected

These files are not in the lists above, but `tsc` may require touching them
because a shared type narrowed (`SessionSortField`), a field was removed
(`TrendPoint.deltaRatio`/`.share`) or a prop became required. Touching them is
not scope creep (LEARNINGS: making a shared type's field non-optional fans out
into every hand-built literal, including files a plan does not name):
`src/model/report.test.ts`, `src/model/report-privacy.test.ts`,
`src/model/trend.test.ts`, `src/components/session-detail.test.tsx`,
`src/components/recompute-panel.test.tsx`, `src/state/app-state.test.ts`, and
any test file containing `as SessionRow` / `as TrendPoint` (grep for
`as <TypeName>` as well as for the literals).

---

## §7 — Translation keys

Every key below was checked with `rg -F '"<key>"' src e2e` against **all** of
`src/` and `e2e/`, excluding only the two catalogues, including keys reached
through a `labelKey` constant or a ternary. The plural keys were checked by
their base name, which is how `tPlural` builds `.one`/`.other`.

### Added

| Key | German |
|---|---|
| `headline.comparisonMore` | `{percent} mehr als {range}` |
| `headline.comparisonLess` | `{percent} weniger als {range}` |
| `headline.comparisonSame` | `genauso viel wie {range}` |
| `headline.comparisonRange` | `{from}.–{to}` (EN: `{from}–{to}`) |
| `chart.label` | `Kosten im Zeitverlauf` |
| `chart.columnValue` | `{period} · {cost}` |
| `chart.weekOf` | `Woche ab {day}` |
| `chart.tableCaption` | `Kosten je Zeitschritt` |
| `chart.columnPeriod` | `Zeitschritt` |
| `chart.columnCost` | `Kosten` |
| `chart.undated` | `{cost} ohne Zeitstempel sind hier nicht dargestellt ({count} Anfragen).` |
| `chart.unfilled` | `Lücken nicht aufgefüllt: Zeitraum zu groß (mehr als {max} Punkte).` |
| `period.label` | `Zeitraum` (the popover's `aria-label`) |
| `period.button` | `Zeitraum: {period}` (the button's `aria-label`) |
| `start.emptyPeriodAction` | `Alle Zeiträume anzeigen` |
| `session.showAll` | `Alle {count} Sitzungen anzeigen` |
| `session.order.cost` | `Teuerste zuerst` |
| `session.order.recent` | `Neueste zuerst` |
| `session.orderChange` | `Sortierung ändern: {order}` |
| `overview.sessionCount.one` / `.other` | `{count} Sitzung` / `{count} Sitzungen` |
| `gaps.openRequestsSentence` | one sentence replacing the three chip fragments |
| `gaps.sessionsWithoutManifestSentence` | with `{count}` and `{cost}` |
| `gaps.undatedExcludedSentence` | with `{count}` |
| `gaps.archivedSessionsSentence` | with `{count}` |

German is the source of truth (`as const`); English is
`as const satisfies Record<TranslationKey, string>` — never a `: Record<…>`
annotation. `tsc` alone enforces parity (`TS1360` / `TS2353`).

### Deleted — each verified to have no remaining reader

| Key | Last reader, deleted in this session |
|---|---|
| `overview.columnSessions`, `overview.columnRequests`, `overview.columnCostList`, `overview.columnCostOwn`, `overview.columnCostOwnHint`, `overview.columnDuration`, `overview.totalRow`, `overview.excludedRow`, `overview.costNotComputable`, `overview.costNotComputableTitle` | `overview-table.tsx` only |
| `session.columnRequests`, `session.columnOutputTokens`, `session.columnCacheRead`, `session.columnLastActivity`, `session.sortBy`, `session.costOwn`, `session.costOwnNoBase`, `session.costOwnNotComputable` | `session-table.tsx` only |
| `gaps.none`, `gaps.openRequests.*`, `gaps.openRequestsExplanation`, `gaps.openRequestsUnfiltered`, `gaps.sessionsWithoutManifest.*`, `gaps.sessionsWithoutManifestCost`, `gaps.undatedExcluded.*`, `gaps.archivedSessions.*` | `gap-indicators.tsx` only — replaced by the four sentence keys |
| `recompute.deviation`, `recompute.deviationZeroBase`, `recompute.bracket`, `recompute.bracketUnavailable`, `recompute.excludedModels` | `recompute-note.tsx` only |
| `trend.heading`, `trend.empty`, `trend.undated`, `trend.unfilled`, `trend.columnPeriod`, `trend.columnCost`, `trend.columnRequests`, `trend.columnShare`, `trend.columnDeltaDay`, `trend.columnDeltaMonth`, `trend.day`, `trend.month`, `trend.granularity`, `trend.deltaNone`, `trend.scopeAll`, `trend.scopeLabel` | `trend-section.tsx` only |
| `range.clear` | **nothing** — already dead before this session |

### Explicitly kept, against an earlier draft that had them on the delete list

- **`session.columnCost` and `session.columnDuration` stay**:
  `src/components/session-detail.tsx` lines 201 and 203 use them for the
  request table's headers, and that table is S16f's business, not this
  session's. `session.columnCost` is additionally the session list's hidden
  cost header.
- **`overview.columnProject`, `overview.columnCost`, `session.columnTitle`,
  `models.columnModel`, `models.columnCost` stay**: they are the visually
  hidden `<th>` labels of the three reduced lists (§5.4).
- **`session.tableCaption`** stays — the session list keeps its hidden caption.
- **`gaps.heading`** stays — the sentence section's `aria-label`.
- **`recompute.excluded.one` / `.other`** and **`headline.ownCostLabel`** stay
  — the headline's ⚠ exclusion marker still uses them, and
  `translatePlural` cannot be used for them because they carry a second
  placeholder (LEARNINGS).
- **`models.scopeAll`, `models.scopeLabel`, `models.heading`,
  `models.empty`, `models.unattributed`** stay — `ModelPanel` keeps its wrapper.
- **`status.rangeAll`, `range.span`, `range.spanFrom`, `range.spanTo`** stay —
  `range-label.ts`. **`range.all`, `range.thisMonth`, `range.lastMonth`,
  `range.thisQuarter`, `range.custom`, `range.from`, `range.to`,
  `range.invalid`** stay — the period menu and `periodButtonLabel`.
  **Corrected in review: `range.label` does NOT stay.** Its only reader was
  `date-range-filter.tsx`'s radiogroup, deleted in this session; the period
  menu labels its own radiogroup with the new `period.label`, so
  `range.label` is deleted too.
- **Corrected in review: `models.columnShare` does NOT go.** The table above
  listed it as deleted with `model-panel.tsx` as its last reader, but
  `src/components/session-detail.tsx` (line 170) also uses it, for the
  request table's share header — S16f's business, not this session's. It
  stays.
- **`overview.sessionCountWithPartial`** stays — the project row's secondary
  text when a group has partial sessions.

A leftover key fails nothing (only a *missing* key fails `tsc`), so the
implementer runs `rg -F '"<key>"' src e2e` for each key before removing it, and
again after, rather than trusting this table.

---

## §8 — Tests

### §8.1 Model

**`src/model/time-buckets.test.ts`**
- "weekKey returns the Monday of the week containing the instant"
- "weekKey puts a Sunday into the week that began the previous Monday"
- "weekKey respects the injected zone at a local-midnight boundary" — instants
  straddling *local* midnight, built from `Date(y, m, d, h)` components, not
  `Date.UTC` and not 00:30 UTC
- "startOfIsoWeek is idempotent on a Monday"
- "startOfIsoWeek crosses a month and a year boundary"

**`src/model/trend.test.ts`**
- "pickGranularity returns day at exactly 62 days and week at 63"
- "pickGranularity returns week at exactly 366 days and month at 367"
- "buildChartSeries derives the window from a bounded range on both sides"
- "buildChartSeries falls back to the observed first and last bucket when the
  range is unbounded"
- "buildChartSeries snaps a week window to Mondays and keeps the first partial
  week's full cost"
- "a window starting mid-week keys its first column to the preceding Monday"
- "buildChartSeries zero-fills a week with no activity rather than omitting it"
- "a this-month window draws every day of the month, including days after the
  last request" (D13) — last request on the 3rd, a 31-day month, 31 points,
  `isZero` on 4..31
- "the sum of points plus undated equals the sum of the input requests' cost" —
  at each of day, week and month granularity, as an exact integer identity
- "a window spanning a DST change keeps seven days in every week bucket" — an
  injected resolver with a real offset jump
- Deleted: the `deltaRatio` and `share` cases — see §9.

**`src/model/period-comparison.test.ts`**
- "the window ends on today's day of month"
- "31 March compares against 1 to 28 February"
- "29 February is reachable in a leap year"
- "the window never leaks into the current month" — the clamp-before-normalise
  trap, stated as its own test
- "sumCostInRange includes a request on the from boundary and excludes one on
  the to boundary"
- "sumCostInRange ignores undated requests"
- "buildPeriodComparison returns null when the previous window has no cost"
- "the ratio is computed against the previous window, not the current one" —
  a fixture on which swapping the denominator changes the answer **and the
  numerator is non-zero** (LEARNINGS)

**`src/components/range-label.test.ts`**
- "names this month as its month and year"
- "names last month as the previous month's name"
- "names a custom range as its span"
- "names all time"
- "a month-boundary instant is labelled with its own month in a negative-offset
  zone"

**`src/model/report.test.ts`** (amended)
- "newest first puts a session with no date last in both directions" — kept;
  this is the nulls-last × direction-sign trap LEARNINGS names
- "a cost tie falls back to sessionId ascending" — kept
- The comparator cases for `requests`, `duration` and `title` go with those
  sort fields (§9).

### §8.2 State

**`src/state/app-state.test.ts`**
- "the app starts on thisMonth"
- "activeRange and periodComparison resolve against the same nowMs" — move
  `nowMs` from a January instant to a February one and assert **both** move; a
  test where only one moves is the failure this prevents
- "runScan refreshes nowMs and touches no UI signal"
- "clearRange returns to all time and drops the custom days"
- "openProject keeps showAllSessions when returning to the same project"
- "openProject resets showAllSessions for a different project"
- "openStart resets showAllSessions"
- "sessionOrder survives a rescan and a navigation"
- "periodComparison is null for every preset but thisMonth"
- "periodComparison is null while fullReport is null"

### §8.3 Components

**`src/components/period-menu.test.tsx`**
- "the button names the active period"
- "the popover opens on click and closes on Escape, returning focus to the
  button"
- "the five presets render in US-5.1's order with the active one checked"
- "the from/to inputs appear only for the custom preset"
- "an invalid from/to pair renders the alert"
- "renders identical data-testids in German and in English"

**`src/components/cost-chart.test.tsx`**
- "renders one column per point, including zero-cost points"
- "a zero-cost column renders with zero height and is still focusable"
- "exactly one column is in the tab order"
- "ArrowRight, ArrowLeft, Home and End move the active column"
- "the active column's value appears in the tooltip and in its accessible name"
- "the hidden table carries one row per column with the same values" — expected
  strings derived from `formatCurrency`, never typed out
- "an all-zero series renders without dividing by zero"
- "the undated note renders only when undated cost is non-zero"
- "a week column is labelled by its Monday"

**`src/components/cost-bar-row.test.tsx`**
- "renders name, secondary text, bar and cost in one row"
- "the bar width is the share it is given and the bar carries no readable text"
- "the bar cell and the chevron cell are hidden from assistive technology"
- "a row with onOpen renders exactly one button whose name comes from its
  content"
- "a row without onOpen attaches no click handler" — spying on
  `addEventListener`, with a positive control on a row that *is* wired
- "a zero-cost row still renders a bar element with zero width"
- "rowAttributes and barData reach the DOM unchanged"

**`src/components/project-list.test.tsx`**
- "renders one row per group in the order given, and never re-sorts"
- "renders exactly four columns" — `:scope > thead > tr > th`
- "the column headers are present but visually hidden"
- "renders no total row and no exclusion row"
- "a row's open button calls onOpen with the group key"
- "the open button has no aria-label, so its name comes from its content"
- "a group with partial sessions shows the roll-up count"
- "a group with no partial sessions shows the plain session count"
- "the folder parts keep the absolute path out of the button's textContent"
- "formats cost for the active locale in German and in English" — with a
  four-digit value, so the thousands separator is observable
- "renders identical data-testids in both locales"
- "bars scale against the largest row, which renders at full width"
- "a group with zero sessions renders without crashing"

**`src/components/session-list.test.tsx`**
- "shows the first eight sessions and the show-all action"
- "shows no show-all action for exactly eight sessions"
- "shows nine rows and no action after show-all"
- "a row shows title, last-activity date, bar and cost, and nothing else"
- "an untitled session's button is named by its directory id"
- "a session with neither manifest activity nor a timestamp shows the
  no-activity text"
- "archived and partial markings are both text and both inside the open
  button" — one row carrying both
- "showFolder false renders no folder text even for a session that has one"
- "showFolder true renders the folder basename and keeps the absolute path out
  of the button's textContent"
- "the folder path is on a title attribute and is not part of the accessible
  name"
- "a network-drive folder carries the badge"
- "the order toggle names the inactive order and calls onOrder with it"
- "renders identical data-testids in both locales"

**`src/components/model-panel.test.tsx`** (amended)
- Kept: the share-against-`breakdown.costMicroUsd` cases, the explicit
  denominator pin, the `[1m]` exact-string case, the `models.empty` case, the
  unattributed-row cases.
- Amended: the column-shape cases become "renders one bar row per model with
  its share as the secondary text".
- New: "the bar width scales to the largest row while data-share keeps the true
  share" — one fixture where the two differ, so a width/share mix-up fails
- New: "the unattributed row is included in the bar maximum and carries an
  empty share cell"

**`src/components/headline-total.test.tsx`** (amended)
- "renders the comparison sentence with the named day range"
- "omits the comparison line when comparison is null"
- "a deviation that rounds to zero reads as unchanged, not as 0 % more"
  (ratio 0.004)
- "a deviation just above the rounding limit reads as more" (0.005 -> "1 %")
- the same pair negative
- Kept: the own-cost line, the ⚠ exclusion marker, the session-count slot.

**`src/components/app-bar.test.tsx`** (amended)
- "renders the period menu when a period is given"
- "renders the app title when period is null"
- "the app title is not a level-one heading"
- Kept: the three last-scan states, the settings button.

**`src/components/report-tabs.test.tsx`** (amended)
- "renders the trailing control when one is given, and nothing when null"
- Kept: the roving tabindex, the arrow keys, `aria-selected`,
  `aria-controls`.

**`src/components/gap-indicators.test.tsx`** (rewritten)
- "renders one sentence per non-zero gap"
- "renders nothing at all when every count is zero"
- "the open-request sentence carries the not-recorded explanation and, while a
  range is active, the unfiltered qualifier"
- "the missing-manifest sentence carries the cost through the currency
  formatter"
- "the undated-excluded sentence appears only while a range is active"
- "the archived-session sentence appears on its own"

**`src/app.tsx`**'s branches are covered through the existing app-level test
file; add "the empty-period button clears the range and moves focus to the
heading" with a retrying assertion.

### §8.4 End-to-end

`e2e/support/app.ts` gains:

```ts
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
```

**New `e2e/period.spec.ts`** — the only specs that run with `period: "default"`:
1. "the app starts on the current month and shows its figures" —
   `now: "2026-04-15T12:00:00.000Z"` with `dateRangeTree`, whose requests sit
   on 2026-03-10, 03-20, 04-05 and 04-10 at noon UTC, so no plausible CI offset
   moves any of them across a day or month boundary. Asserts figures rather
   than the empty-period sentence, the headline cost against a new April
   fixture constant, and the period button's text against
   `formatDate(locale, <an April instant>, { month: "long", year: "numeric" })`.
2. "the start page compares the current month with the same days of the
   previous month" — same clock and tree. The window 1–15 March contains the
   03-10 request and excludes 03-20, so the ratio is fixed and zone-robust. The
   **percentage** is asserted through `formatPercent`; the **day-range label is
   not asserted**, because it is zone-sensitive and belongs to the unit tests.
3. "an empty current month shows the sentence and the Alles button, which fills
   the page" — any existing fixture under the real clock is an empty month, so
   this needs no clock at all.
4. "the period survives navigation to a project and back" — replaces
   `navigation.spec.ts`'s `aria-checked` chip assertion.
5. "the custom fields appear only for the free selection and apply on change"
   (with `period: "all"`).

**New `e2e/chart.spec.ts`** (replaces `e2e/trend.spec.ts`)
- "the chart renders one column per step for the active period"
- "the chart's values are reachable by keyboard" — Tab to the chart,
  ArrowRight twice, assert the tooltip text equals a value derived from
  `formatCurrency`
- "the chart appears on the project page scoped to that project"
- "a step with no activity renders as a zero column, not a gap"

**New `e2e/lists.spec.ts`**
- "the first eight sessions, then show all"
- "show all survives opening a session and coming back"
- "focus lands on the ninth row after show all"
- "switching to newest first reorders the rows and survives navigation"
- "a row's cost is text in the same row as its bar"
- "the gap sentences appear below the list"

**Amended specs.** The table-level testids change — `overview-table` ->
`project-list`, `session-table` -> `session-list` — while every row-level
testid (`group-row`, `group-open`, `session-row`, `session-open`, `cell-cost`,
`model-row`, `cell-model*`) stays, which is why the churn is small:
- `overview.spec.ts`, `date-range.spec.ts`, `harness.spec.ts`: `total-row`
  assertions move to `headline-cost`, which pins the same figure.
- `drilldown.spec.ts`: the `cell-requests` / `cell-duration` assertions go.
- `dual-cost.spec.ts`: the `col-cost-own`, `cell-cost-own`, `excluded-row` and
  `recompute-deviation` / `recompute-exclusion` / `recompute-excluded-models`
  assertions go; the headline own-cost line and the session-detail
  recomputation panel (S16f) stay, and those are what the spec now proves.
- `folders.spec.ts`, `own-prices.spec.ts`, `prices.spec.ts`,
  `navigation.spec.ts`: the table-level testid rename only.
- `e2e/trend.spec.ts` is deleted.

Every assertion stays on an accessible role, a `data-testid`, or a string
derived from `translate()` / `formatCurrency` / `formatDate` / `formatPercent`
— never a quoted English word (LEARNINGS: the translated-text trap in its
easiest disguise; grep new specs for quoted English, not only for obvious
labels).

### §8.5 Proving "Alles shows 1,413.59 USD"

Two pins inside `npm run regression`
(`src/model/reference-distribution.test.ts`):

1. The existing `expect(report.totals.costMicroUsd).toBe(1_413_585_188)`,
   unchanged.
2. A new assertion that
   `buildChartSeries(report.sessions, utcOffset, ALL_TIME)` picks `"day"`
   (43-day span), yields 43 points, and that **the sum of its points plus its
   undated total is exactly `1_413_585_188`** — the chart neither invents nor
   loses money under "Alles". An exact integer identity, never "within a
   rounding error".

The user-visible "1.413,59 USD" remains a two-second look at `npm run dev` ->
"Alles"; the plan names it as a manual step, not a command.

---

## §9 — Deleted tests: what each guarded, and where that property lives now

| Deleted test | Property it guarded | Where it lives now |
|---|---|---|
| `trend-section.test.tsx` — zero-fill `data-zero` rows | a gapless series renders every step | `cost-chart.test.tsx` "a zero-cost column renders with zero height", `trend.test.ts` zero-fill cases |
| — newest-first row order | display order of the series | withdrawn: the chart is ascending left-to-right by design (US-5.2's linear axis) |
| — `data-delta` direction and sign | delta never conveyed by colour alone | withdrawn with `deltaRatio`; no UI shows a per-step delta any more |
| — share column | per-step share | withdrawn; no UI shows it |
| — undated note | undated cost is stated, not hidden | `cost-chart.test.tsx` "the undated note renders only when undated cost is non-zero" |
| — unfilled note | an over-large window is declared | `cost-chart.test.tsx` renders `chart.unfilled`; `trend.test.ts` keeps the `MAX_TREND_POINTS` case |
| — granularity radiogroup | the switch worked | withdrawn: US-5.2 says "there is no control for it"; replaced by `pickGranularity`'s boundary tests |
| `date-range-filter.test.tsx` — preset order, `aria-checked`, fields gated on custom, invalid message | the period control's behaviour | `period-menu.test.tsx`, cases 3–5 |
| `context-bar.test.tsx` | the filter is rendered on report pages | `app-bar.test.tsx` "renders the period menu when a period is given" |
| `recompute-note.test.tsx` — deviation, exclusion, bracket, nothing-configured | the own-price deviation was explained in prose | US-4.3 is withdrawn (roadmap S16f); the remaining explanation is the headline's ⚠ marker, covered by `headline-total.test.tsx` |
| `overview-table.test.tsx` — five columns, total row, footer session count, own-cost column, exclusion row, ⓘ alternative, `data-computed` | the wide table's shape | the shape is withdrawn by US-2.1; the surviving properties (row order, no re-sum, open button naming, folder privacy, locale formatting, partial roll-up) are re-asserted in `project-list.test.tsx` under the same names |
| `session-table.test.tsx` — `aria-sort`, five sort headers, per-session own-cost line | the five-way sort and the dual figure | the sort is reduced to two orders by US-2.2 (`session-list.test.tsx` order-toggle case); the per-session own figure is withdrawn with the second column. Archived/partial badges, untitled-id naming, folder privacy and the both-locales case are re-asserted verbatim in `session-list.test.tsx` |
| `report.test.ts` — comparators for `requests`, `duration`, `title` | sorting by those fields | withdrawn with the fields (US-2.2: "there is no other sort order"). The nulls-last × direction case is **kept** |
| `gap-indicators.test.tsx` — "renders the no-gaps state when every count is zero" | the container is always present | withdrawn by US-1.5 ("a gap whose count is zero is not mentioned"); replaced by "renders nothing at all when every count is zero" |

---

## §10 — Negative controls to run, not reason about

Each is a one-line patch, a test run, and a byte-for-byte restore of the
patched file. Record the failure counts in the hand-back.

1. **Comparison denominator.** Swap `previous` for `current` in
   `buildPeriodComparison`'s ratio. Expect the "computed against the previous
   window" test to fail. If it passes, the fixture's numerator is zero or the
   two windows carry the same cost — fix the fixture, not the test
   (LEARNINGS).
2. **Future days of the month (D13).** Clamp `buildChartSeries`'s window to the
   last observed bucket. Expect "a this-month window draws every day of the
   month" to fail, and nothing else. If other tests also fail, the window logic
   is doing more than one job.
3. **"Show all" on return.** Make `openProject` reset `showAllSessions`
   unconditionally. Expect "openProject keeps showAllSessions when returning to
   the same project" and the e2e "show all survives opening a session and
   coming back" to fail — two failures, from two layers.
4. **Bar maximum.** Scale `ModelPanel`'s bar width by the share instead of by
   `cost / max`. Expect "the bar width scales to the largest row while
   data-share keeps the true share" to fail.
5. **Week snapping.** Remove the `startOfIsoWeek` snap on the window's start.
   Expect "a window starting mid-week keys its first column to the preceding
   Monday" to fail.
6. **Rounding branch.** Replace `Math.round(Math.abs(ratio) * 100)` with
   `Math.abs(Math.round(ratio * 100))`. Expect the negative
   rounds-to-zero case to fail.

---

## §11 — Documents that become untrue

### `CLAUDE.md`

1. Stack table, **Charts** row ("A lightweight, maintained SVG/Canvas library —
   see 'Charting library' below") -> hand-rolled CSS columns and CSS bars; no
   charting library was chosen or added (US-3.3's permission went unused).
   *Test that fails if this stops being true:* `npm run build`'s dependency set
   plus `cost-chart.test.tsx`, which asserts markup containing no `<svg>`.
2. The whole **"Charting library"** subsection -> two sentences recording the
   decision and that the chart is HTML/CSS, not SVG.
3. **Rule 9** mentions `trendGranularity` twice (the survives-a-rescan sentence
   and the persistence-belongs-to-the-settings-screen sentence). Both are
   rewritten: the period, the **session order** and `reportTab` survive a
   navigation and a rescan, and `showAllSessions` survives a return from a
   session page but not a trip through the start page. *Tests:* the four
   app-state cases in §8.2.
4. **Rule 9**'s sentence about an empty bounded period being a state of its own
   gains the "Alles" offer. *Test:* the e2e empty-month case.
5. **Rule 9**'s "The model breakdown and the session list are tabs" stays true;
   add that the tab row also carries the session order toggle on a project
   page. *Test:* `report-tabs.test.tsx`'s trailing case.
6. **Visual system**: the `--row` sentence now also covers the session list; the
   `title`-without-hidden-copy exception's hook is renamed to
   `.session-list__folder`. *Tests:* the two folder-privacy cases in
   `session-list.test.tsx`.
7. **Data Model Essentials**: add that `Report.byDay` and `Report.byMonth` now
   have no UI reader at all (the chart buckets from `sessions`), which S16f's
   deletion pass will want to know.
8. **Testing**: the end-to-end main-path list — "date range" becomes "period
   menu", and the chart-keyboard and list paths are added.
9. The `npm run dev` paragraph gains one sentence recording D8: against the
   reference tree the dev server now opens on an empty current month.
10. No NFR-8 deviation is added or removed (no dependency changes), so the
    two-file deviation bookkeeping in `CLAUDE.md` and `REQUIREMENTS.md`
    (LEARNINGS) needs no edit.

### `REQUIREMENTS.md`

No criterion changes. US-3.3's "no charting library is added" becomes a settled
fact rather than a constraint; the plan notes it without rewording the
criterion.

### `ROADMAP.md`

Only the S16e entry's **Trap/Left-for** prose is touched where it is now
answered. **The entry is not marked done here** — the orchestrator does that in
Phase 4. S16f and S17 already depend on S16e, so no dependency column changes.
The Phase 7 S18 row (absorbed) stays as it is.

---

## §12 — Order of work, and the green midpoint

### Stage A — period menu, headline, chart

1. `time-buckets.ts` week keys + tests.
2. `trend.ts`: `Granularity` gains `"week"`, `pickGranularity`,
   `buildChartSeries`, week arithmetic; `deltaRatio`/`share` removed + tests.
3. `period-comparison.ts` + tests.
4. `range-label.ts`: `periodButtonLabel` + tests.
5. `app-state.ts`: `nowMs`/`refreshNow`, the `thisMonth` default,
   `periodComparison`, `trendGranularity` removed + tests.
6. `period-menu.tsx`, `cost-chart.tsx` + tests; `app-bar.tsx`,
   `headline-total.tsx` + tests.
7. `app.tsx` wiring; delete `trend-section.tsx`, `date-range-filter.tsx`,
   `context-bar.tsx` and their tests; CSS; catalogues.
8. `e2e/support/app.ts`'s `period`/`now` options; `e2e/period.spec.ts`,
   `e2e/chart.spec.ts`; delete `e2e/trend.spec.ts`; amend
   `date-range.spec.ts` and `navigation.spec.ts`.
9. The regression pin of §8.5.

**Checkpoint — run and record, no commit:**

```bash
set -u
npm test                                  >/tmp/c3p-unit.log  2>&1 & U=$!
npm run lint                              >/tmp/c3p-lint.log  2>&1 & L=$!
npm run format:check                      >/tmp/c3p-fmt.log   2>&1 & F=$!
npm run regression -- --reporter=verbose  >/tmp/c3p-reg.log   2>&1 & R=$!
wait $U; echo "unit=$?"
wait $L; echo "lint=$?"
wait $F; echo "format=$?"
wait $R; echo "regression=$?"
```

A plain `a & b & wait` reports 0 even when one job failed, so each exit code is
waited for and printed by name. `--reporter=verbose` is required because the
regression suite is `describe.skipIf(...)`: a green run over a skipped suite
proves nothing (LEARNINGS), so the skip must be visible in the log.

Then, alone, because both write build output:

```bash
npm run build && npm run check:no-fake && npm run test:e2e; echo "chain=$?"
```

All green with the **old** lists still in place is the midpoint. Stage B does
not start before it is.

### Stage B — lists, bars, gap sentences, removals

10. `cost-bar-row.tsx` + tests.
11. `project-list.tsx`, `session-list.tsx` + tests; delete
    `overview-table.tsx`, `session-table.tsx` and their tests.
12. `model-panel.tsx` onto the shared row (D15) + amended tests.
13. `gap-indicators.tsx` as sentences + rewritten tests.
14. `app-state.ts`: `sessionOrder`, `showAllSessions`, `openProject`'s rule;
    `report.ts`'s sort fields narrowed + tests.
15. `app.tsx` wiring; delete `recompute-note.tsx` and its test; CSS;
    catalogues.
16. `e2e/lists.spec.ts`; amend `overview`, `drilldown`, `dual-cost`,
    `harness`, `folders`, `own-prices`, `prices`, `navigation`.
17. `CLAUDE.md` and `ROADMAP.md` (§11).
18. The six negative controls of §10.

---

## §13 — Exit commands

```bash
# Call 1 — four independent checks at once, each exit code printed by name
set -u
npm test                                  >/tmp/c3p-unit.log  2>&1 & U=$!
npm run lint                              >/tmp/c3p-lint.log  2>&1 & L=$!
npm run format:check                      >/tmp/c3p-fmt.log   2>&1 & F=$!
npm run regression -- --reporter=verbose  >/tmp/c3p-reg.log   2>&1 & R=$!
wait $U; echo "unit=$?"
wait $L; echo "lint=$?"
wait $F; echo "format=$?"
wait $R; echo "regression=$?"
# The regression suite is describe.skipIf(!existsSync(dir)): confirm in
# /tmp/c3p-reg.log that it RAN rather than skipped.
```

```bash
# Call 2 — the build chain, alone (build and test:e2e both write build output)
npm run build && npm run check:no-fake && npm run test:e2e; echo "chain=$?"
```

```bash
# Call 3 — the standing NUL-byte scan
rg -l --text --no-ignore --hidden --encoding none -e '\x00' src plugins scripts e2e test
# Expected output: exactly `test/fixtures/utf16le-lines.bin`, nothing else.
```

Baseline before this session: 733 unit tests in 65 files, 62 Playwright tests,
build, lint, format:check and regression all green. Expect roughly 800–830 unit
tests in about 68 files (9 test files added, 6 deleted) and about 70 Playwright
tests.

The session is done when all three calls are clean, the six negative controls
in §10 have been run and their patched files restored byte-for-byte, and
`CLAUDE.md` no longer contains a sentence §11 lists as untrue.
