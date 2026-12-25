# S16d — Settings page

Roadmap entry: `ROADMAP.md` → Phase 6b → S16d. Stories: US-1.1, US-4.1,
US-4.2, NFR-3 (display), NFR-7. Depends on S16c. Approved by the user on
2026-12-25.

**Goal.** Everything set once and rarely looked at moves out of the way.

---

## §0 — What this session is

A settings page holding language, own prices, data and the version. The
navigation bar, the app-bar language switcher and the status bar go away; the
time of the last successful scan moves into the app bar, where S20's refresh
action will sit beside it. Own prices get an on/off switch that replaces
"any override exists" as the condition for US-4.1's second total. The price
table drops to four columns — input, output, cache write, cache read — and
stops listing models that are not in the data.

### §0.1 Decisions

The user decided D5 (edited rows for unused models stay, marked), D16 (one
session) and the layout (§4.1, §4.2), and approved the plan as a whole. The
rest are the planner's and orchestrator's readings of the criteria.

| # | Question | Decision |
|---|---|---|
| D1 | Should the price model lose two fields? | **No.** `ModelPrice` keeps all six; a new `EDITABLE_PRICE_FIELDS` names the four the user may edit. `recompute.ts` stays and still prices `cacheWrite5m` (its bracket, until S16f) and `webSearch` (always at the list price, no column). |
| D2 | A 5-minute or web-search value in a stored or imported file | **Ignored, never rejected.** Both readers iterate `EDITABLE_PRICE_FIELDS`, so such a key is never read and never validated — even a malformed one cannot invalidate the row. This is the roadmap's stated trap. |
| D3 | Which cache-write price is "the" cache write price | **`cacheWrite1h`**, relabelled "Cache-Write" / "Cache write". US-4.2: prefilled with the 1-hour list price. |
| D4 | The export format | **Version 3, the four editable fields only.** `decodePriceJson` stays version-agnostic. An older build reading a v3 file is safe: the two absent fields fall through `Object.hasOwn` to the shipped defaults, the only value they could ever have had. |
| D5 | A stored override for a model no longer in the data | **Stays visible, marked, exported and resettable.** Rows = models in the data ∪ models with an override. Untouched shipped-default rows for unused models disappear. A one-line US-4.2 amendment records the exception (§8). |
| D6 | Where the switch is persisted | Its own `localStorage` key, `claude3pcost.ownPrices`, behind `src/services/own-prices-store.ts`. One key per preference is the existing convention (`claude3pcost.locale`, `.roots`, `.prices`); a shared settings blob would need a schema version the moment S17 adds the budget. |
| D7 | The migration rule | Stored value present → that value. Absent → `priceOverrides.size > 0` **after** D2's filter, and that derived `true` is **written back immediately** (§3.3). First launch → off. |
| D8 | Is the price table visible while the switch is off | **No, hidden.** US-4.2: "behind a switch". It also makes the exit spec's third step a real assertion. Nothing therefore auto-flips the switch, because no price can be entered or imported while it is off. |
| D9 | Reaching and leaving settings | An app-bar button on **every** page; **return to the page it was opened from**. `closeSettings()` assigns `page.value = from` directly, bypassing `openProject`, so `reportTab` survives — visiting settings is not a project navigation. |
| D10 | The S16c handover gap | `notReadyPage()` takes the back link; a project or session page whose rescan finds nothing renders it above `EmptyState`. |
| D11 | Where the last scan sits, and what it says | In the app bar. Three states: no scan yet and scanning → `scan.running`; no scan yet → `status.neverScanned`; otherwise → `status.lastScanAt` with the last **successful** time, which is kept during a rescan (US-8.2's own wording). |
| D12 | `costBasis` / `provider` | Moves from `RecomputeNote` to settings → Data (US-4.1), reusing the existing `recompute.costBasis*` keys — one component consumes them either way, and key churn buys nothing. |
| D13 | The language control | `language-switcher.tsx` unchanged, rendered inside settings. Its own docstring anticipated this; the sketch's `<select>` would need a new label and a new test for no gain. |
| D14 | US-1.2's folder management | Extracted into `folder-settings.tsx` and shared by `EmptyState` and settings. Today a user who *has* data can neither add nor remove a folder. |
| D15 | Focus after navigating to settings | The same as every page: `heading()` with the ref, `pageKey` = the flat string `"settings"` (`from` is deliberately not part of it — settings → settings is unreachable). |
| D16 | Sizing | **One session**, over the 3–6 file guideline: 6 files created, 11 changed, 4 deleted, 6 e2e specs amended, 1 added. Taken deliberately so a layout change and a change to the saved price format are reviewed together and no interim six-column table ever ships. §9 orders the work so the tree is green at a defined midpoint. |
| D17 | Everything in settings is **period-independent** | §3.4. A bounded period must not remove a model from the price table, mislabel it "not in the data", make an unpriced model unfillable, or drop rows from the export. |
| D18 | The problem count is the **true** count | §4.5. `ScanResult` carries the collector's uncapped `count`, so the UI never presents 20 as the total. |

### §0.2 LEARNINGS entries that shaped this plan

- *`Object.hasOwn` is the only predicate that keeps a versioned JSON import
  backward-compatible once `null` carries meaning.* The whole of §3.2 rests
  on it: absent `cacheWrite1h` = use the shipped default, explicit `null` =
  the user cleared it to unknown. §7.1 tests both halves separately.
- *Amending a test because a fallback changed its inputs can silently delete
  the coverage the test existed for.* §7.4 is a destination table for every
  deleted test.
- *A new architecture rule in `CLAUDE.md` is a claim that needs a test.* Each
  edit in §8 names its test in §7.
- *Per-audit problems never reach the UI* (`MAX_PROBLEMS_PER_SCOPE`'s flat
  global cap of 20). §4.5's summary therefore covers `report.problems` only,
  and says which seven of the ten kinds actually occur in it.
- *Optional props are how a plan's test silently goes unwritten.*
  `resolvePriceTable`'s new fallback parameter (§3.5) and `AppBar`'s props are
  **required**, so the call-site fan-out forces the tests to exist.
- *Making a shared type's field non-optional fans out into every hand-built
  test object literal.* `ScanResult.problemCount` (§4.5) and
  `resolvePriceTable`'s third parameter will fan out into files this plan does
  not name. That is expected fallout, not scope creep.
- *A testid is one app-wide namespace.* Every testid in §6 was grepped across
  `src/` and `e2e/` first.
- *`querySelectorAll("th")` on an outer table also matches nested tables'
  headers.* The four-column test uses `:scope > thead > tr > th`.
- *When hidden text lands inside an element an exact-equality assertion
  reads, the fix is a `visibleText()` helper.* §7.2's NFR-6 assertion on the
  root list.
- *A `title` whose content is an absolute path never gets a `visually-hidden`
  copy.* The Data section's root and manual-folder lists repeat the empty
  state's pattern exactly.
- *`String(n)` inside a `t()` placeholder breaks NFR-7 in German only.* Every
  new count goes through `tNumber`/`tPlural`; grep `String(` under
  `src/components/` before calling the session done.
- *A quoted English string in an e2e assertion is the translated-text trap in
  its easiest disguise.* Every new and amended spec derives expected text from
  `translate()` / `formatCurrency()`.
- *A bundle-marker guard must enumerate every fake, and is only as good as its
  last negative control.* No fake changes shape here — no new aliased module,
  no new `invoke` branch — so that control is **not** re-run. Stated so the
  omission is a decision.
- *Verify a fixture's "makes the wrong implementation fail" property by
  breaking the implementation.* §7.5 lists six controls to run, not reason
  about.
- *An injectable dependency whose default agrees with the injection on every
  fixture is untested by construction.* §3.5's fallback is injected, and its
  test injects a value no shipped constant could produce.

---

## §1 — Out of scope

Deferred to **S16e**: the period menu; the headline's comparison; the column
chart; the reduced lists; removal of the second cost column, the recomputation
note and the `<tfoot>` total row; US-1.5's gap sentences.

Deferred to **S16f**: the real session page; removal of the recomputation
panel with its 5-minute bracket and deviation figures, and then the bracket in
`recompute.ts` itself.

Deferred to **S17**: the monthly budget section.

Deferred to **S20**: US-8.2's refresh *action* and its progress display. This
session places the time only.

Deferred to **S21**: per-line problems (`malformed-line`, `non-object-line`,
`missing-cost`) reaching the UI at all, which needs `MAX_PROBLEMS_PER_SCOPE`
replaced by a per-scope cap first; persisting the period, the sort order and
`trendGranularity`; the wider accessibility pass.

**Not fixed here:** `SessionRow` still has no unique row key (S16c §1).

---

## §2 — Acceptance criteria

### §2.1 Satisfied by this session

**US-1.1** — the set of roots actually used is visible in the settings under
"Daten"; the number of accounts and profiles found is displayed alongside
them; **there is no status bar**.

**US-1.2** — chosen folders can be added and removed from the settings as well
as from the empty state (D14); a folder with no `audit.jsonl` still gives the
US-1.2 message.

**US-4.1** — when own prices are switched on, the headline of the start,
project and session pages shows the second line; when switched off, only the
logged cost is shown and nothing is blank or zero; the recomputed figure is
marked as computed (`≈` plus `headline.ownCostLabel`); sessions left out
because a price is unknown are reported in the same place as the figure; the
settings show the `costBasis` and `provider` values found in the data (D12).

**US-4.2** — the prices are a section of the settings behind the switch, and
switching it off keeps them; one row per model with four columns in USD per
million tokens; one cache write price, prefilled with the 1-hour list price;
web search carries no column and is always computed at its list price (§3.5);
prices saved or exported by an earlier version still load, with the 1-hour
price becoming the cache write price and the 5-minute and web-search prices
ignored; shipped defaults with an "as of" date and the no-runtime-fetch note;
edited rows distinguishable from default ones; per-row and whole-table reset;
only models found in the data are listed, plus edited rows for models that are
not (D5); empty fields mean unknown and the exclusion is reported; the table
persists and exports/imports as JSON; nothing is ever fetched.

**NFR-3 (display)** — problems are collected and shown as a summary the user
can open from the settings (§4.5).

**NFR-7** — the language is switchable in the settings without a restart, and
both catalogues are complete.

**US-8.2 (partial)** — the time of the last successful scan is displayed at
the top of every page.

**S16c handover** — a project or session page whose rescan finds no data has a
back link (D10).

### §2.2 Explicitly deferred, per criterion

| Criterion | Deferred to |
|---|---|
| US-8.2 "a 'Aktualisieren' action rescans all roots", "shows progress for long scans" | S20 |
| US-4.1 "there is no second cost column and no deviation figure" | S16e / S16f |
| NFR-3's per-line problems reaching the UI | S21 |
| US-1.2 "the app config directory" rather than `localStorage` | S21 |
| US-1.5 gaps | S16e |

---

## §3 — Model and services

### §3.1 `src/model/prices.ts`

```ts
/**
 * The four columns US-4.2 names, in column order. A SUBSET of
 * `PRICE_FIELDS`, which keeps all six: `recompute.ts` still prices
 * `cacheWrite5m` (its 5-minute bracket, until S16f) and `webSearch`
 * (always at the list price, no column — US-4.2). Only these four are ever
 * read from a stored or imported file, rendered as a column, or recorded as
 * an override.
 */
export const EDITABLE_PRICE_FIELDS: readonly PriceField[] = [
  "input",
  "output",
  "cacheWrite1h",
  "cacheRead",
];
```

`ModelPrice`, `PriceField`, `PRICE_FIELDS`, `PRICE_FIELD_UNIT`,
`parsePriceInput` and `formatPriceInput` are unchanged.

### §3.2 `src/model/price-table.ts` — the format migration

- `decodePriceJson` iterates `EDITABLE_PRICE_FIELDS`. A key outside that set
  is never read, so it is never validated and can never produce
  `reason: "value"`. The `Object.hasOwn` rule for the four it does read is
  unchanged: absent → no override (use the shipped default); explicit `null`
  → an override to `null` (deliberately unknown); a value equal to the shipped
  default → **not** recorded as an override, so edited-vs-default marking
  survives an import (S15's Q4, kept).
- `encodePriceJson` emits only the four editable fields, at
  `PRICE_JSON_VERSION = 3`. The document's `unit` line is now true of every
  field it contains. `decodePriceJson` still does not range-check `version`.
- `buildPriceRows`' tail comes from `overrides.keys()` minus the in-data set,
  code-unit sorted, rather than from `defaults.keys()` (D5). Those rows carry
  `inData: false` and are rendered marked.
- `isComplete` and `isEdited` range over `EDITABLE_PRICE_FIELDS` (§3.5). The
  `cells` record still covers all six fields — the type is unchanged, the
  editor simply renders four of them.

### §3.3 The switch

```ts
// src/services/own-prices-store.ts — locale-store.ts's defensive shape
const STORAGE_KEY = "claude3pcost.ownPrices";
export function loadOwnPricesEnabled(): boolean | null;  // null = never stored
export function storeOwnPricesEnabled(enabled: boolean): void;  // swallows failures
```

```ts
// src/state/app-state.ts
/**
 * D7. A stored value always wins. With none, the switch is derived from the
 * presence of an editable override — and that derived `true` is WRITTEN BACK
 * at once, so the migration happens exactly once. Without the write-back the
 * rule would be re-derived at every start, and a migrated user who resets all
 * their prices would find the switch off after the next restart. `false` is
 * not written back: there is nothing to remember, and a fresh install should
 * not touch storage on a read path.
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

export const ownPricesEnabled = signal<boolean>(initialOwnPricesEnabled(priceOverrides.value));

export function setOwnPricesEnabled(next: boolean): void {
  ownPricesEnabled.value = next;
  storeOwnPricesEnabled(next);
}
```

`ownPricesConfigured` is deleted; `recomputation` guards on
`ownPricesEnabled` instead.

**Ignored fields left in `localStorage`.** `loadPriceOverrides` filters
`cacheWrite5m` and `webSearch` out on every read, but
`storePriceOverrides` only writes on a mutation, so a user who never edits
again keeps dead keys in storage indefinitely. They are inert — never read,
never exported, never counted towards D7's `overrides.size` (the filter runs
before the count) — and the first edit overwrites the whole document. No
migration write on load: a store that mutates on read is worse than a few
dead bytes.

### §3.4 `fullReport` — closing the period leak (D17)

Everything in settings, and the price export, reads the whole scan regardless
of the active period. Today `exportPrices()` and `app.tsx`'s
`buildPriceRows(currentReport?.models.models …)` both read the
range-filtered `report`, and `costBasis` is computed over
`report.value.sessions`. Under a bounded period — which becomes the default in
S16e — an in-data model would vanish from the price table or be mislabelled
"not in the current data", an unpriced model could not be filled in at all,
and `exportPrices()` would silently omit rows.

```ts
/**
 * D17: a RANGE-INDEPENDENT view of the whole scan. The settings page and the
 * price export read this and never `report`. Written once per successful
 * scan, never per keystroke and never from a `computed` — one extra pure
 * pass over data already in memory, no I/O and no re-parse, so NFR-2 is
 * unaffected. Deliberately NOT written from `onPartial`: a partial scan
 * would pay the cost repeatedly for a table the user is very unlikely to be
 * looking at mid-scan.
 */
export const fullReport = signal<Report | null>(null);
```

Set in `runScan()` immediately after `scanInput` is assigned:

```ts
fullReport.value = buildReport(result.sessions, result.problems, {
  zone: localZoneOffset,
  range: ALL_TIME,
});
```

It is built unconditionally rather than aliased to `result.report` when the
range happens to be all-time: the branch would save one pure pass and
introduce an object-identity subtlety worth more than it saves.

Consequences:

- `app.tsx`'s settings branch passes `fullReport.value?.models.models ?? []`.
- `exportPrices()` reads `fullReport.value?.models.models ?? []`.
- `costBasis` becomes `summarizeCostBasis(fullReport.value.sessions)`.
- The scan-wide session count in Data is
  `fullReport.value?.sessions.length ?? discovery.value?.sessions.length ?? 0`.
- During the **first** scan `fullReport` is `null`: settings renders its
  sections with `scan.running`, and the price table shows only override rows
  until the scan completes. Stated, and tested.
- An **empty bounded period** leaves `fullReport` fully populated, so the
  price table, the export and `costBasis` are unaffected. That is the whole
  point, and §7.1 tests it.

### §3.5 Web search, no-default models, and `isComplete` (D1 consequence)

`resolvePriceTable` currently yields `webSearch: null` for any model absent
from `DEFAULT_PRICES`, and `recompute.ts` pushes `webSearch` into
`missingFields` whenever its units are non-zero — excluding the session.
With the column gone the user could never fix that, which contradicts
US-4.2's "Web search is always computed at its list price".

```ts
// src/model/default-prices.ts
/** US-4.2: web search has no column, so it must resolve for EVERY model —
 *  including one with no shipped default row. */
export const WEB_SEARCH_LIST_PRICE: PriceMicroUsdPerRequest = 10_000;

/** The field-wise fallback for a model with no shipped default row: every
 *  editable field unknown, every non-editable field at its list price. */
export const DEFAULT_PRICE_FALLBACK: ModelPrice = Object.freeze({
  input: null, output: null, cacheWrite5m: null,
  cacheWrite1h: null, cacheRead: null,
  webSearch: WEB_SEARCH_LIST_PRICE,
});
```

```ts
// src/model/price-table.ts — a REQUIRED third parameter, not an optional one
export function resolvePriceTable(
  defaults: PriceTable,
  fallback: ModelPrice,
  overrides: PriceOverrides,
): PriceTable;
```

Resolution order per field: an override, if present (editable fields only) →
`defaults.get(model)?.[field]` → `fallback[field]`. For a model with a
shipped row the fallback is never consulted. The parameter is required so the
call-site fan-out forces the tests to exist, and its test injects a synthetic
fallback no shipped constant could produce.

**`cacheWrite5m` needs no equivalent fix**, and deliberately gets none:
`recompute.ts`'s Q3b makes a missing 5-minute price a *bracket* predicate,
never an exclusion predicate, so a no-default model simply reports no
bracket and appears in `bracketUnavailableModels`. `recompute-panel` (the
session page, until S16f) renders that case already and is otherwise
untouched — it reads `PRICE_FIELD_UNIT` and `CATEGORY_PRICE_FIELD`, neither
of which changes, and its per-request price label is its own
`detail.recompute.perRequestPrice`.

**`isComplete`** must range over `EDITABLE_PRICE_FIELDS` only. Otherwise a
no-default model with all four editable prices filled stays "incomplete"
forever, because its `cacheWrite5m` is still `null` — and the
`prices.incomplete` sentence would accuse the user of not having finished a
row they cannot finish.

### §3.6 Importing rows for models not in the data

`decodePriceJson` records an override for any editable field whose value
differs from the shipped default, for **every** model in the file including
ones the current data has never seen. `buildPriceRows`' D5 tail then lists
them as `inData: false`, marked. A row whose values all equal the shipped
defaults records no override and is therefore not listed — correct, and the
same rule that keeps edited-vs-default marking meaningful after an import.

---

## §4 — The UI

### §4.1 Layout — the app bar (option 3.1 A)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Claude3PCost                       Letzter Scan 12:25   [ Einstellungen ] │
└──────────────────────────────────────────────────────────────────────────┘

  ‹ Alle Projekte
  Mein Projekt
  ┌────────────────────────────────────────────────────────────────────┐
  │  412,07 USD                                                        │
  │  1. – 31. Dezember 2026 · 23 Sitzungen                             │
  │  ≈ 354,18 USD zu eigenen Preisen                                   │
  └────────────────────────────────────────────────────────────────────┘
```

S20 grows this to `… Letzter Scan 12:25 [↻] [ Einstellungen ]` and S19 adds
`[ Export ]`; nothing moves. The bar renders on every page, including the
empty state and during the first scan.

### §4.2 Layout — the settings page (option 3.2 A, one column)

```
  ‹ Zurück
  Einstellungen
  ──────────────────────────────────────────────────────────────────────
  Sprache
    [ Deutsch ]  [ Englisch ]

  Eigene Preise
    Kosten werden zu öffentlichen Listenpreisen protokolliert. Zahlt
    Ihre Organisation etwas anderes, tragen Sie es hier ein.
    [x] Zweite Summe zu eigenen Preisen zeigen
    ┌────────────────────┬─────────┬─────────┬─────────────┬───────────┐
    │ Modell             │ Input   │ Output  │ Cache-Write │ Cache-Read│
    ├────────────────────┼─────────┼─────────┼─────────────┼───────────┤
    │ claude-opus-5      │[ 4.30 ]▊│[21.50 ]▊│[   8.60   ]▊│[  0.43 ]▊ │↺
    │                    │ geändert · Standard 5,00                    │
    │ claude-opus-5[1m]  │[ 5.00 ] │[25.00 ] │[  10.00   ] │[  0.50 ]  │
    │ claude-sonnet-5    │[ 3.00 ] │[15.00 ] │[   6.00   ] │[  0.30 ]  │
    │ claude-opus-4-9    │[      ] │[      ] │[         ]  │[       ]  │
    │   Kein Standardpreis — bitte ausfüllen                           │
    │ claude-opus-4-7    │[ 4.00 ]▊│[20.00 ]▊│[   8.00   ]▊│[  0.40 ]▊ │↺
    │   nicht in den aktuellen Daten                                   │
    └────────────────────┴─────────┴─────────┴─────────────┴───────────┘
    USD je 1 Mio. Tokens. Mit ▊ markierte Preise sind Ihre; die übrigen
    sind Listenpreise, Stand 21. September 2026. Veröffentlichte Preise
    ändern sich; es wird nichts abgerufen oder geprüft.
    1 Modell ohne vollständigen Preis
    [ Import… ]  [ Export… ]  [ Alles zurücksetzen ]

  Daten
    Gefundene Orte                                                    2
      %APPDATA%\Claude\local-agent-mode-sessions
      %LOCALAPPDATA%\Claude-3p\claude-code-sessions
    Konten                                                            1
    Profile                                                           2
    Sitzungen gefunden                                              150
    Eigene Ordner
      Archiv-2025                                       [ Entfernen ]
    [ Ordner wählen… ]
    Protokollierte Preisbasis: list · Anbieter: foundry
      (205 Einträge ohne Angabe)
    Probleme beim Lesen                            2   [ Anzeigen ]

  Über
    Claude3PCost 0.1.0 — arbeitet offline und verändert Ihre
    Sitzungsdaten nicht.
```

The table is only rendered while the switch is on (D8). The two visible root
lines are `candidate.label` — pattern strings the empty state already shows
as visible text — with the real absolute path in `title` only and **no**
`visually-hidden` copy (CLAUDE.md's documented NFR-6 exception).
`Archiv-2025` is `pathBasename(path)` under the same rule.

### §4.3 Navigation (D9, D15)

```ts
export type ReportLocation =
  | { readonly kind: "start" }
  | { readonly kind: "project"; readonly projectKey: string }
  | { readonly kind: "session"; readonly sessionId: string; readonly projectKey: string };

export type Page = ReportLocation | { readonly kind: "settings"; readonly from: ReportLocation };

export function openSettings(): void;   // captures the current ReportLocation; start as fallback
export function closeSettings(): void;  // page.value = from, DIRECTLY — never via openProject
```

`{ kind: "prices" }` and `openPrices()` are deleted. `pageKey` returns
`"settings"`. The back label is one generic `settings.back` ("‹ Zurück" /
"‹ Back") rather than naming the destination, because the destination may be
a project, a session or the start page.

### §4.4 The no-data back link (D10)

`notReadyPage(back: ComponentChildren | null)` renders `back` above
`EmptyState`. `startPage()` passes `null`; `projectPage()` and
`sessionPage()` pass the back link they already build. This closes the gap
the S16c handover names.

### §4.5 The problem summary (NFR-3, D18)

The collector counts past its cap but `scanDiscovery` currently discards that
count, so the UI could only ever show `report.problems.length` — presenting
20 as the total whenever the cap bites, and ambiguously true at exactly 20.
Fixed at the source:

```ts
// src/services/scan.ts
export interface ScanResult {
  readonly report: Report;
  readonly sessions: readonly ResolvedSession[];
  readonly problems: readonly Problem[];   // at most MAX_PROBLEMS_PER_SCOPE
  readonly problemCount: number;           // D18: the collector's uncapped count
}
```

`app-state.ts` gains `export const problemCount = signal<number>(0)`, written
in `runScan()`. The settings row shows `problemCount`; the opened list shows
`report.problems`; and when `problems.length < problemCount` one sentence
states that the first N of M are shown. At exactly 20 of 20 no sentence
appears and 20 is the truth — the ambiguity is resolved by construction
rather than by wording.

```ts
export interface ProblemListProps {
  readonly problems: readonly Problem[];
  readonly totalCount: number;   // required: the fan-out forces the test
}
```

**Which kinds actually reach `report.problems`** — audited against the code:
`unreadable-directory`, `unreadable-file`, `malformed-manifest`,
`malformed-spaces`, `unknown-space`, `duplicate-session-key` and
`decode-replacement` (added to the shared collector in `scan.ts`). The three
per-line kinds — `malformed-line`, `non-object-line`, `missing-cost` — stay
on `AuditSession.problems` and never reach the report (S21). All ten get a
translation key anyway: the union-loop test in §7.2 is the guard, and S21
should not have to add keys as well as plumbing.

**Is `scope` ever a path or user-entered text?** Audited, by kind:

| Kind | `scope` | Verdict |
|---|---|---|
| `unreadable-directory` | `pathBasename(dirPath)` / `pathBasename(candidate.path)` | A basename — for a manual root, a folder name the user chose. CLAUDE.md explicitly sanctions displaying basenames; the empty state and the session rows already do. Never the full path. |
| `unreadable-file` | `pathBasename(path)` or the session directory name | Same. |
| `malformed-manifest` | the manifest's UUID, `local_`/`.json` stripped | Not sensitive. |
| `malformed-spaces` | the literal `"spaces"` | Not sensitive. |
| `unknown-space` | `meta.sessionId` | Not sensitive; the `spaceId`'s *value* is deliberately not carried — `hint` is the bare string `"spaceId"`. |
| `duplicate-session-key` | `meta.sessionId` | Not sensitive. |
| `decode-replacement` | the session directory name | Not sensitive. |

No kind can carry file content, a prompt, or an absolute path. The `hint`
field is a field name or an error class name in every producing site. The
list therefore needs no `title`/basename dance of its own.

### §4.6 Settings during a rescan, after an empty rescan, and across a language switch

- `chooseFolder()` and `removeManualRoot()` call `runScan()`, which touches
  neither `page` nor `reportTab` — **settings stays open**. While the scan
  runs, the Data section shows `scan.running`; `fullReport` keeps its previous
  value, so the price table does not flicker empty.
- **A rescan that finds nothing** sets `report` to an empty report and
  `fullReport` likewise: Data shows zero roots and zero sessions, and the
  price table shows only override rows (D5). Settings does **not** fall into
  `EmptyState` — it is not a report page, and `notReadyPage` is reached only
  from the three report locations. Leaving via "‹ Zurück" then lands on a
  report page which *does* render `EmptyState`, with the D10 back link if it
  is a project or session page.
- **A language switch** writes only `locale`, so `page` survives, and the
  focus effect keys on `pageKey`, which has not changed — so focus stays on
  the switcher button the user just pressed rather than jumping to the
  heading. That is the desired behaviour and is asserted, not assumed.

---

## §5 — Files

### Create
| Path | Content |
|---|---|
| `src/components/app-bar.tsx` + `.test.tsx` | D11. Props required, no signal reads. |
| `src/components/settings-page.tsx` + `.test.tsx` | §4.2. Reads signals directly (the `EmptyState` precedent); composes `LanguageSwitcher`, `PriceTableEditor`, `FolderSettings`, `ProblemList`. |
| `src/components/folder-settings.tsx` + `.test.tsx` | D14. |
| `src/components/problem-list.tsx` + `.test.tsx` | §4.5. |
| `src/services/own-prices-store.ts` + `.test.ts` | D6. |
| `e2e/own-prices.spec.ts` | The roadmap's exit spec. |

### Change
| Path | Change |
|---|---|
| `src/state/app-state.ts` | §4.3's union and navigators; `ownPricesEnabled` + `setOwnPricesEnabled` + `initialOwnPricesEnabled` (§3.3); `ownPricesConfigured` deleted; `fullReport` (§3.4); `problemCount` (§4.5); `costBasis` and `exportPrices` re-pointed at `fullReport`; `resolvePriceTable` and `buildPriceRows` call sites pass `DEFAULT_PRICE_FALLBACK`. |
| `src/app.tsx` | `AppBar` replaces the header and the app-bar `LanguageSwitcher`; `AppNav` and `StatusBar` removed; the `prices` branch becomes the `settings` branch; `notReadyPage(back)` (§4.4); the price rows come from `fullReport`. |
| `src/model/prices.ts` + test | §3.1. |
| `src/model/default-prices.ts` + test | §3.5's two exports. |
| `src/model/price-table.ts` + test | §3.2, §3.5. |
| `src/services/price-store.ts` + test | §3.2's filter (`isPriceField` → `isEditablePriceField`). |
| `src/services/scan.ts` + test | `ScanResult.problemCount` (§4.5). |
| `src/components/price-table-editor.tsx` + test | Four columns; one table-wide `prices.unitPerMtok` line replacing the per-column unit rows; the "other models" disclosure removed; a not-in-data row marked. |
| `src/components/headline-total.tsx` + test | `data-testid="headline-period"` on the period span (the destination for the dropped `status-range` assertion). |
| `src/components/recompute-note.tsx` + test | The `costBasis` prop and paragraph removed (D12). |
| `src/components/empty-state.tsx` + test | The manual-root block becomes `<FolderSettings/>` (D14). |
| `src/i18n/de.ts`, `src/i18n/en.ts` | §6. |
| `src/styles/index.css` | `.app-nav`, `.status-bar`, `.price-table__column-unit` deleted; `.app-bar` gains the meta slot; `.settings`, `.settings__section`, `.settings__row`, `.price-table__row-note`, `.problem-list` added. Every new class is grepped back out of the components before the session is called done. |
| 6 e2e specs | §7.3. |

Expected unlisted fallout, per LEARNINGS: hand-built `ScanResult` literals
and `resolvePriceTable` call sites in test files this plan does not name.

### Delete
`src/components/status-bar.tsx` + `.test.tsx`,
`src/components/app-nav.tsx` + `.test.tsx`.

---

## §6 — Translation keys

**Added (DE + EN):** `nav.settings`, `settings.back`, `settings.heading`,
`settings.language`, `settings.ownPrices`, `settings.ownPricesIntro`,
`settings.ownPricesSwitch`, `settings.data`, `settings.roots`,
`settings.rootsNone`, `settings.sessionsFound`, `settings.manualRoots`,
`settings.problems`, `settings.problemsShow`, `settings.problemsHide`,
`settings.problemsShown`, `settings.about`, `settings.aboutText`,
`prices.columnCacheWrite`, `prices.notInData`, and `problem.kind.<kind>` for
all ten `ProblemKind` values (the `` t(`problem.kind.${kind}`) `` pattern
`price-table-editor.tsx` already uses for `prices.json.invalid.*`).

**Removed:** `nav.label`, `nav.overview`, `nav.prices`, `status.range`,
`status.sessionsInRange`, `prices.columnCacheWrite1h` (→
`prices.columnCacheWrite`), `prices.columnCacheWrite5m`,
`prices.columnWebSearch`, `prices.unitPerRequest` (verified: the recompute
panel uses its own `detail.recompute.perRequestPrice`, so this key is
genuinely orphaned), `prices.otherModels`.

**Also removed — review correction.** The list above was written before the
Data section existed. Three further keys ended the session with no reader
and were deleted in review: `prices.heading` (the standalone price page's
heading; settings uses `settings.ownPrices`), `scan.rootCount.one|other`
(the Data section states the roots as a LIST, not as a count — the §4.2
sketch's "Gefundene Orte … 2" line is not implemented) and
`status.problemCount.one|other` (the Data section uses
`settings.problems` plus `tNumber`). Checked for template-literal and
`tPlural` base-key use before removal.

**Reworded — review correction.** `detail.recompute.notConfigured` said "No
own prices are configured", which stopped being true the moment D8 made the
switch, not the override set, the condition: a user with saved prices and the
switch off was told they had configured none. Both catalogues now say own
prices are switched off and can be switched on in the settings.

**Deliberately kept:** `status.rangeAll` (still read by `range-label.ts`'s
total fallback — *not* orphaned by the status bar's removal),
`status.lastScanAt`, `status.neverScanned`,
`scan.accountCount|profileCount` (now the Data section's),
`scan.sessionCount` (the headline's), `prices.unitPerMtok`,
`recompute.costBasis*` (D12), `nav.backToProject(s)`.

**Orphaned BEFORE this session, left alone:** `card.lastScan`,
`card.sessions` and `range.clear` have no reader and did not acquire or lose
one here; removing them is a different session's tidy-up.

New testids: `app-bar`, `app-bar-last-scan`, `app-bar-settings`,
`settings-page`, `settings-back`, `settings-section-language`,
`settings-section-own-prices`, `settings-section-data`,
`settings-section-about`, `own-prices-switch`, `settings-roots`,
`settings-root`, `settings-accounts`, `settings-profiles`,
`settings-sessions`, `settings-cost-basis`, `settings-version`,
`problem-count`, `problem-toggle`, `problem-list`, `problem-entry`,
`problem-shown`, `price-row-not-in-data`, `headline-period`. All grepped
across `src/` and `e2e/` first.

---

## §7 — Tests

### §7.1 Model and services

| Test | Property guarded |
|---|---|
| `prices.test.ts` → "EDITABLE_PRICE_FIELDS is the four US-4.2 columns in column order" | the column set and its order |
| `prices.test.ts` → "PRICE_FIELDS still carries cacheWrite5m and webSearch" | D1 — recompute.ts's inputs survive the reduction |
| `default-prices.test.ts` → "the fallback prices web search at the list rate and leaves every editable field unknown" | §3.5's shape |
| `price-table.test.ts` → "a model with no shipped default resolves web search from the fallback" | §3.5 — the exclusion bug |
| `price-table.test.ts` → "a model with a shipped default never consults the fallback" | injection correctness, with a synthetic fallback no shipped constant could produce |
| `price-table.test.ts` → "a no-default row with all four editable prices filled is complete" | §3.5's `isComplete` fix |
| `price-table.test.ts` → "a v1 document's 1h cache price becomes the cache-write override" | US-4.2 verbatim |
| `price-table.test.ts` → "a v1 document's cacheWrite5m and webSearch values are ignored and the row's other prices survive" | the roadmap trap |
| `price-table.test.ts` → "a document with a malformed cacheWrite5m value imports cleanly" | "must not drop a whole row because of an unknown field" |
| `price-table.test.ts` → "an explicitly null cacheWrite1h records an unknown override" | `Object.hasOwn`, the `null` half |
| `price-table.test.ts` → "an absent cacheWrite1h records no override" | `Object.hasOwn`, the absent half |
| `price-table.test.ts` → "encodePriceJson emits exactly the four editable fields at version 3" | D4 |
| `price-table.test.ts` → "encode → decode preserves every editable override" | round trip |
| `price-table.test.ts` → "buildPriceRows lists an override-only model, marked not-in-data" | D5 |
| `price-table.test.ts` → "buildPriceRows no longer lists shipped-default-only models" | the roadmap's removal |
| `price-table.test.ts` → "an imported row for a model not in the data, differing from the defaults, becomes a marked row" | §3.6 |
| `price-table.test.ts` → "an imported row equal to the shipped defaults records no override and is not listed" | §3.6's other half |
| `recompute.test.ts` → "a model with no shipped default, four editable prices filled and web-search requests used, is included and priced at the list rate" | §3.5's composite — the test the gap asks for |
| `price-store.test.ts` → "a stored row holding only cacheWrite5m loads as no override at all" | D2 × D7 |
| `price-store.test.ts` → "a stored row holding cacheWrite5m and input keeps input" | the row is not dropped |
| `own-prices-store.test.ts` → "absent key / throwing localStorage / round trip" | D6 |
| `app-state.test.ts` → "no stored switch + an editable override → on" | the roadmap's migration sentence |
| `app-state.test.ts` → "the migration writes the derived value back, so a restart with the overrides cleared still finds the switch on" | D7's persistence — a simulated restart via `vi.resetModules()` + dynamic re-import |
| `app-state.test.ts` → "no stored switch + no override → off, and nothing is written to storage" | first-launch default, and no write on a read path |
| `app-state.test.ts` → "no stored switch + only an ignored-field override → off" | D7's corner |
| `app-state.test.ts` → "a stored off wins over existing overrides" | the switch is the authority |
| `app-state.test.ts` → "switching off keeps priceOverrides and switching on restores the recomputation" | the exit criterion at state level |
| `app-state.test.ts` → "fullReport covers every model under a bounded range that excludes one" | D17 — the price table's rows |
| `app-state.test.ts` → "exportPrices builds its rows from fullReport, not from the filtered report" | D17 — the silent export omission |
| `app-state.test.ts` → "costBasis is computed over the whole scan, not the active period" | D17 |
| `app-state.test.ts` → "an empty bounded period leaves fullReport fully populated" | D17's empty-period case |
| `app-state.test.ts` → "fullReport is null during the first scan and is not written from onPartial" | §3.4's stated behaviour and its NFR-2 reason |
| `app-state.test.ts` → "openSettings from a project page, closeSettings returns to it with reportTab intact" | D9's bypass of `openProject` |
| `app-state.test.ts` → "closeSettings from a session page returns to that session" | D9 |
| `scan.test.ts` → "problemCount counts past the cap while problems stops at it" | D18 |

### §7.2 Components

**`app-bar.test.tsx`** — "never scanned before the first scan" / "the running
indicator while the first scan runs" / "the last successful time, and still
the same time once a rescan starts" (D11's three branches) / "renders in both
locales" / "the settings button carries `c3p-btn`".

**`settings-page.test.tsx`** — "the price table is hidden while own prices are
off and returns with the entered value" (D8, the component mirror of the exit
spec) / "the data section lists every root actually used and no absolute path
reaches textContent" (NFR-6, via a `visibleText()` helper) / "accounts and
profiles are stated" (US-1.1) / "costBasis and provider are stated" (US-4.1,
D12) / "the price table is populated under a bounded range that excludes a
model" (D17 at the component boundary) / "a rescan in progress shows the
running indicator and keeps the price table" (§4.6) / "a language switch
keeps the page and does not move focus to the heading" (§4.6) / "renders in
both locales".

**`problem-list.test.tsx`** — "every ProblemKind renders a translated label"
(a loop over the union; catches a missing key, which `tsc` cannot here) / "an
entry renders kind, scope and line and nothing else" / "the first-N-of-M
sentence appears only when the list is shorter than the count, and not at
exactly 20 of 20" (D18).

**`folder-settings.test.tsx`** — "an added folder is listed by basename with
the full path in `title` only" / "remove calls `removeManualRoot`" /
"no-session-data shows the US-1.2 message".

**`price-table-editor.test.tsx`** (amended) — "renders exactly four price
columns" (`:scope > thead > tr > th`) / "a not-in-data row is marked" / "the
incomplete sentence is absent for a filled-in no-default row" (§3.5).

**`app.test.tsx`** (amended) — "a project page with no data at all still has a
back link" (D10). Keeps its never-settling scan mock.

### §7.3 End-to-end

- **`own-prices.spec.ts` (new, the roadmap's exit).** Open settings → switch
  on → enter a price → back → `headline-own-cost` present with the expected
  `formatCurrency` value → settings → switch off → back →
  `headline-own-cost` absent → settings → switch on → the input still holds
  the entered value, and the second total is back.
- `prices.spec.ts` — `nav-prices` → `app-bar-settings` plus switching the
  switch on; the hand-written v1 import documents keep their `cacheWrite5m`
  keys, now proof that they are ignored rather than rejected, and assert only
  the four editable values; the DE case asserts `settings.heading`.
- `dual-cost.spec.ts` — `nav-prices` / `nav-report` → `app-bar-settings` /
  `settings-back`, plus switching the switch on.
- `date-range.spec.ts` — `status-sessions` → `headline-sessions`;
  `status-range` → `headline-period`.
- `harness.spec.ts` — `status-sessions` → `headline-sessions`.
- `navigation.spec.ts`, `overview.spec.ts` — the language switch goes through
  settings; `navigation.spec.ts` gains "settings returns to the project page
  it was opened from, with the Models tab still selected".

### §7.4 Deleted tests — where each property now lives

| Deleted | Property it guarded | Where it lives now |
|---|---|---|
| `status-bar.test.tsx` "roots / accounts / profiles / sessions" | the scan's extent is stated | `settings-page.test.tsx`, Data section |
| `status-bar.test.tsx` "last scan / never scanned" | the last-scan text has three states | `app-bar.test.tsx` |
| `status-bar.test.tsx` "problems suppressed at zero" | zero problems show nothing | `problem-list.test.tsx` |
| `status-bar.test.tsx` "range / sessionsInRange" | the active period and the included session count are stated | `headline-total.test.tsx` and `date-range.spec.ts`, on `headline-period` / `headline-sessions`. The **composite** "N of M" sentence is deliberately dropped: the period-scoped count is the headline's and the scan-wide count is Data's, and a period-dependent figure on a page with no period control is the stale-number surface S16 exists to remove. Stated, not quietly lost. |
| `app-nav.test.tsx` (all) | two destinations, `aria-current` on exactly one | gone with the bar; the navigational property is now `app-bar.test.tsx` plus `navigation.spec.ts`'s settings round trip |
| `price-table-editor.test.tsx` "per-request column unit" | the one non-per-Mtok column is labelled as such | gone — there is no such column; all four are per Mtok under one table-wide line |
| `price-table-editor.test.tsx` "other models toggle" | shipped-default-only models are reachable | deliberately removed by the roadmap; D5's marked override-only row replaces the part that was user data |
| `recompute-note.test.tsx` "costBasis paragraph" | `costBasis` and `provider` are shown | `settings-page.test.tsx` (D12) |

### §7.5 Negative controls to run, not reason about

1. Make `decodePriceJson` iterate `PRICE_FIELDS` again → expect "a malformed
   cacheWrite5m imports cleanly" **and** "5m/webSearch ignored" to fail.
2. Remove the fallback from `resolvePriceTable` (back to `null`) → expect the
   no-default web-search recompute test to fail, and the `isComplete` test with
   it.
3. Make `isComplete` loop `PRICE_FIELDS` again → expect "a no-default row
   with all four filled is complete" to fail.
4. Drop the write-back in `initialOwnPricesEnabled` → expect the simulated
   restart test to fail.
5. Point the settings price rows and `exportPrices` back at `report` → expect
   all three D17 tests to fail under the bounded-range fixture.
6. Make `closeSettings` call `openProject(from.projectKey)` → expect the
   `reportTab`-intact test to fail.

Restore each patched file byte-for-byte afterwards.

**Not run:** the `check:no-fake` marker control. Neither fake changes shape
this session — no new aliased module, no new `invoke` branch — and LEARNINGS
scopes that control to "whenever a fake changes shape". Recorded so the
omission is a decision rather than an oversight.

---

## §8 — Documents that become untrue

### `CLAUDE.md`

1. **Architecture rule 9** — the `page` union: drop `{kind: "prices"}`, add
   `{kind: "settings", from}`; record that `closeSettings` restores `from`
   directly so `reportTab` survives a settings visit. Test:
   `app-state.test.ts`, §7.1.
2. **"Visual system"** — `--c3p-content-max` is "the single width authority
   for `.app-bar`, `.app-nav`, `.status-bar` and `.page`": the latter two no
   longer exist. Test: the class-grep in §5's styles row.
3. **"Localization"** — "The DE/EN switcher … lives in a placeholder app bar
   for now; its final home is a settings screen (S15+ / S21)": it is now the
   settings page (D13). Test: `settings-page.test.tsx`.
4. **"Data Model Essentials"** — add: `ModelPrice` keeps six fields but only
   `EDITABLE_PRICE_FIELDS` are user-editable; `cacheWrite5m` and `webSearch`
   resolve from the shipped defaults, and `webSearch` from
   `DEFAULT_PRICE_FALLBACK` for a model with no shipped row, because US-4.2
   prices web search at the list price with no column; a 5-minute or
   web-search value in a stored or imported file is **ignored, never
   rejected**; the export is version 3 with four fields, and an older build
   reading it falls back to the defaults through `Object.hasOwn`; an edited
   override for a model not in the data stays visible and exported; and
   **everything in the settings, and the price export, reads `fullReport`
   rather than the range-filtered `report`** (D17). Tests: §7.1.
5. **"Testing"** — no structural change; no fake changes shape.

`REQUIREMENTS.md` NFR-8's deviation list needs **no** edit (no new
dependency) — checked, per LEARNINGS' two-file bookkeeping entry.

### `REQUIREMENTS.md` — US-4.2, D5's one-line amendment

Append to the bullet beginning "Only models found in the data are listed…":

> A model that is no longer in the data keeps its row if, and only if, the
> user has edited it — marked as not in the current data, so the entered
> price stays visible, exportable and resettable rather than disappearing
> into storage. An untouched list-price row for an unused model is not shown.

---

## §9 — Order of work, and the green midpoint

Taken as one session (D16), the work is ordered so the tree is green at a
defined midpoint and so no stage leaves a user-visible half-state.

**Stage A — model and services only.** `EDITABLE_PRICE_FIELDS`;
`WEB_SEARCH_LIST_PRICE` and `DEFAULT_PRICE_FALLBACK`; `resolvePriceTable`'s
third parameter and its call-site fan-out; `buildPriceRows`' row selection,
`isComplete` and `isEdited`; `encodePriceJson` v3; `decodePriceJson`'s
filter; `price-store`'s filter; `own-prices-store`; `ScanResult.problemCount`;
`fullReport`, `problemCount`, `ownPricesEnabled` and the re-pointed
`costBasis` / `exportPrices` in `app-state.ts`; every unit test in §7.1.
Existing readers of what this stage renames or reshapes (`app.tsx`'s
`ownPricesConfigured`, the editor's six columns) get the minimal edit that
keeps `tsc` and the unit tests green here; Stages B and C then replace them.

**→ The green midpoint.** `npm test`, `npm run build`, `npm run lint`,
`npm run format:check` and `npm run regression` all pass here. `npm run
test:e2e` does **not**, and is not expected to: the editor now renders four
columns and the switch now gates the second total, both of which existing
specs assert against. An e2e suite cannot be green at a midpoint that changes
the UI it drives, so the honest contract for this midpoint is the five
non-e2e commands, and the full set is required only at the end. This is
stated rather than papered over.

**Stage B — the chrome.** `AppBar`; `Page`'s settings member and its
navigators; `AppNav` and `StatusBar` deleted; `notReadyPage(back)`;
`headline-period`; the styles. Component tests for `app-bar` and the amended
`app.test.tsx`.

**Stage C — the settings page and the specs.** `settings-page.tsx`,
`folder-settings.tsx`, `problem-list.tsx`; `price-table-editor.tsx`'s four
columns and marked rows; `recompute-note.tsx`'s and `empty-state.tsx`'s
amendments; both catalogues; the new and six amended e2e specs; the §8
document edits. The full exit set runs here.

---

## §10 — Exit commands

Two calls. Everything independent runs concurrently; `check:no-fake` still
runs strictly after `build`; `build` writes `dist/` and `test:e2e` writes
`dist-e2e/`, so the two chains cannot collide. Each call **exits non-zero** if
any part failed and prints each log's tail as pasteable evidence.

```bash
# Call 1 — four independent checks at once
cd /Users/sebastianrettig/orca/workspaces/claude-3p-cost/featherduster
test -e reference-material && echo "reference-material: present" \
                          || echo "reference-material: ABSENT (regression will skip)"
npm test             > /tmp/s16d-test.log       2>&1 & p1=$!
npm run lint         > /tmp/s16d-lint.log       2>&1 & p2=$!
npm run format:check > /tmp/s16d-format.log     2>&1 & p3=$!
npm run regression   > /tmp/s16d-regression.log 2>&1 & p4=$!
wait $p1; e1=$?; wait $p2; e2=$?; wait $p3; e3=$?; wait $p4; e4=$?
for f in test lint format regression; do
  echo "----- $f -----"; tail -n 15 "/tmp/s16d-$f.log"
done
# The regression test is `describe.skipIf(!existsSync(dir))`: a green run over a
# skipped suite proves nothing, so the skip is surfaced explicitly.
grep -qi "skipped" /tmp/s16d-regression.log \
  && echo "WARNING: regression SKIPPED — the reference pin was not checked" \
  || echo "regression really ran"
echo "test=$e1 lint=$e2 format=$e3 regression=$e4"
[ $((e1 + e2 + e3 + e4)) -eq 0 ] || { echo "FAILED"; exit 1; }
echo "call 1 OK"
```

```bash
# Call 2 — the build chain and the e2e suite at once
cd /Users/sebastianrettig/orca/workspaces/claude-3p-cost/featherduster
( npm run build && npm run check:no-fake ) > /tmp/s16d-build.log 2>&1 & p1=$!
npm run test:e2e                           > /tmp/s16d-e2e.log   2>&1 & p2=$!
wait $p1; e1=$?; wait $p2; e2=$?
for f in build e2e; do echo "----- $f -----"; tail -n 20 "/tmp/s16d-$f.log"; done
echo "build+no-fake=$e1 e2e=$e2"
[ $((e1 + e2)) -eq 0 ] || { echo "FAILED"; exit 1; }
echo "call 2 OK"
```

Both calls must print their `OK` line. `wait` alone would report only the
last job's status, which is exactly how a failing `npm test` quietly passes
for a session — hence the per-job capture.
