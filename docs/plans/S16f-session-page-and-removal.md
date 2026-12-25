# S16f — Session page and removal of cut features

Plan for one roadmap session. Read `CLAUDE.md`, `LEARNINGS.md`, `MAP.md` and
`REQUIREMENTS.md` first; this plan does not restate their contents, it decides
what the roadmap leaves open.

Depends on S16e. Satisfies **US-3.1**, completes the withdrawal of **US-3.2** and
**US-4.3**, and must leave **US-4.1** intact.

---

## §0 — What this session is

**Goal.** One answer to "what did this session's money go on".

The session page gets the US-3.1 cost split, the per-model figures when there is
more than one model, and the request list with bars. The token-category table
built on `RequestRecord.usage`, the tool-usage section and the recomputation
panel with its 5-minute bracket and deviation figures all go, and then every
model-layer symbol they were the last reader of goes with them.

### §0.1 Decisions of record (user, 2026-12-25)

- **D1 — One session, two internal stages.** Stage A is the page, stage B the
  removal. **The full exit set runs at the end of each stage** (§13), so a red
  suite names its own stage instead of hiding inside one large diff. One plan,
  one review, one commit; the review has to cover both a new design and a large
  deletion. The sizing rule (3–6 production files) is knowingly exceeded, as in
  S16e.
- **D2 — Layout: stacked sections.** Cost split, then models (only when the
  session used more than one model, or carries an unattributed remainder), then
  requests. Everything on one page, nothing behind a tab. For a single-model
  session the page is exactly `docs/design/simplified-ui-sketch.html`'s session
  view.
- **D3 — The estimate note is one short sentence with no figures in it.**
  "Aufteilung geschätzt aus Tokenzahlen und Listenpreisen. Die Gesamtkosten der
  Sitzung sind gemessen." / "Split estimated from token counts and list prices.
  The session total is measured." No second total anywhere on the page; a reader
  who adds the rows up sees the gap, and the "≈" on every amount is what warns
  them it is there.
- **D4 — `cacheWrite5m` is deleted outright** (stage B), from `ModelPrice`,
  `PRICE_FIELDS`, `PRICE_FIELD_UNIT`, the shipped defaults and the fallback.
  Stored and exported files that still contain the key keep loading and the
  value is ignored, exactly as today.
- **D5 — The five unread parser value groups are deleted too** (stage B):
  `usage` thinking tokens, the `ephemeral_1h`/`ephemeral_5m` cache split, the
  `usage` web-search and web-fetch counts, and the subagent counts. Reading a
  value nothing uses is the same decoration as pricing a field nothing reads,
  and the next session to add a field copies whatever it finds.
- **D6 — Copy for the unattributed remainder and the no-model-data case** as
  proposed in §6.1.

### §0.2 Decisions taken by the planner, recorded so they can be overridden

- **D7 — The split is a new pure module, `src/model/cost-split.ts`, built on
  `recomputeBreakdown`.** `recompute.ts` stays: it feeds both the own-price total
  (US-4.1) and, with the **shipped** prices, this split. One place computes
  amounts; `cost-split.ts` aggregates across models, sorts, and classifies.
- **D8 — The split always passes `DEFAULT_PRICES`, never `priceTable.value`.**
  US-3.1 defines the split at list prices. With own prices switched on, the
  headline's second line changes and the split does not.
- **D9 — The surviving `detail.*` translation keys are renamed to `session.*`.**
  `detail.*` named a component that no longer exists. Key parity between the two
  catalogues is enforced by `tsc` alone, so the rename cannot go half done.
- **D10 — `src/components/session-detail.tsx` is replaced by a new file,
  `src/components/session-page.tsx`**, rather than rewritten in place, so the
  diff reads as a replacement and the old test file is deleted whole rather than
  gutted.
- **D11 — The session page's model list reuses `ModelPanel`** through a new
  `ModelScope` kind `{kind: "session"}` that renders no scope line, rather than a
  fourth hand-written list.
- **D12 — `CostBarRow` renders its chevron glyph only for a row that has an open
  action.** This also fixes an existing defect on the Models tab (§5.3).

### §0.3 LEARNINGS entries that shaped this plan

1. *"A bar, chart or popover needs one Playwright test that measures its box."*
   → §9.4's E2E-3 measures `getBoundingClientRect()` on the split's bars; §10's
   NC4 proves that test is the only one that catches a constant width.
2. *"Nothing fails when a translation key has no reader."* → §6.3 lists plural
   bases separately, and §10's NC7 is a reader sweep, not a plain grep.
3. *"Amending a test because a fallback changed its inputs can silently delete
   the coverage the test existed for."* → §8 tracks, for every deleted test, the
   property it guarded and where that property lives now.
4. *"A regression pin computed from real data cannot prove a guard-rail that
   happens to be a no-op on that data."* → the reference tree contains **no**
   unpriced model, **no** unattributed cost and **no** result line without
   `modelUsage` (§3.2). Those three branches are synthetic-fixture-only and the
   real-data pin is never cited as coverage for them.
5. *"Two numbers that agree 'to within a rounding error' have not agreed."* →
   §3.3's regression pin is compared **exactly**, and a mismatch is
   stop-and-report.
6. *"Optional props are how a plan's test silently goes unwritten."* →
   `CostBarRow.approximate` is a **required** prop, so the call-site fan-out
   forces every list's test file to be touched.
7. *"A new architecture rule in `CLAUDE.md` is a claim that needs a test."* →
   every `CLAUDE.md` sentence §11 rewrites is paired with a named test in §9.
8. *"A 'shares sum to 1' assertion cannot by itself catch a spurious extra
   category."* → the share assertion is paired with an explicit pin on the
   denominator **and** on each amount (§9.1).
9. *"`String(n)` inside a `t()` placeholder … breaks NFR-7 in German only."* →
   every new count or figure goes through `tNumber`/`tCurrency`; §10's NC7
   includes a `String(` grep under `src/components/`.
10. *"Preact keeps `false` for `data-*` and `aria-*` attributes and drops it for
    every other attribute name."* → the request row's `data-error` is asserted in
    both branches.
11. *"A bundle-marker guard must enumerate every fake."* → `check:no-fake`'s
    negative control is **deliberately not re-run**: no fake module changes shape
    this session.
12. *"Making a shared type's field non-optional fans out into every hand-built
    test object literal."* and *"A trailing `as <TypeName>` on a test helper
    silently opts a whole file out of the compiler fan-out."* → §12's fallout
    list, and the instruction to grep those files for `as Report` /
    `as SessionRow` / `as ModelPrice`.
13. *"Reference tree constants."* → that entry names 26 folder groups, which stop
    existing this session; §11 flags the change for the orchestrator.

---

## §1 — Out of scope

- CSV export of the split (US-7.1) → S19.
- The monthly budget (US-6.1) → S17.
- NFR-3's reachable problem summary and per-session problems → S21.
- The contrast and screen-reader audit of the new page → S21. This session keeps
  the existing global `:focus-visible` and role conventions and adds no new
  interactive control.
- `openRequests` stays a session-wide count, not period-filtered (§5.5).

---

## §2 — Acceptance criteria

### §2.1 Satisfied by this session

**US-3.1**, every bullet:

| Criterion | Where |
|---|---|
| own page, link back to its project; title, measured cost, date, model, duration, session directory ID | §5.2, unchanged from S16c apart from the meta line |
| one breakdown: cache read, cache write, output, input, plus web search when non-zero; plain-language name, technical term beside it, a bar, an amount, sorted by amount | §4, §5.2 |
| computed from the `modelUsage` token counts and the shipped **list** prices; every amount marked "≈"; a sentence states the split is an estimate and the session total measured | D3, D8, §4 |
| split amounts never scaled to the measured total | §4, test *"never scales the lines to a measured total"*, NC2 |
| a model with no shipped list price replaces the breakdown with a sentence; never shown incomplete | §4's `unpriced` kind, §6.1 |
| `RequestRecord.usage` token counts displayed nowhere | §7's removal of the category table, and test *"renders no token-category table and no usage-derived token count"* |
| requests listed individually: time, duration, cost with a bar, error mark in text; requests with no recorded cost counted below the list | §5.2, §5.5 |

**US-3.2 (withdrawn)** and **US-4.3 (withdrawn)** — satisfied by removal (§7).

**US-4.1 must keep holding** and is re-pinned: the headline's second line
`≈ … USD zu eigenen Preisen` on start, project and session pages when own prices
are on, with excluded sessions reported beside it; no second cost column and no
deviation figure anywhere. Tests: *"shows no own-price line for a session whose
own price is unknown"*, *"renders the estimate note from the catalogue and shows
no second total"*, and the amended `e2e/dual-cost.spec.ts`.

Also discharged, left over by S16e: `project.missingPeriod` /
`session.missingPeriod` named the period as a day span while the period menu
named a month (§5.6), and `detail.tokenShareNote` claimed no price table was
configured (deleted with the table it described).

### §2.2 Explicitly deferred, per criterion

- US-3.1's "duration" is the sum of request `durationMs` already on
  `CostTotals`; no wall-clock session duration is introduced.
- The unattributed remainder is **shown** but not explained; what produces it is
  a data question for S21's robustness pass.

---

## §3 — Measurements that this plan rests on

Taken with read-only ad-hoc scripts outside the repository, against the local,
uncommitted reference tree. **Aggregates only** — no name, title, prompt, id or
path from that tree appears in this document or in any test.

### §3.1 Which cache-write price the split assumes

`modelUsage.cacheCreationInputTokens` merges 1-hour and 5-minute cache writes
into one count, so no single multiplier can be right. Measured over the whole
tree:

| | total | deviation from measured |
|---|---|---|
| measured (`total_cost_usd`) | 1,413.5852 USD | — |
| split at `cacheWrite1h` (2.00 × input) | 1,448.4397 USD | **+2.47 %** |
| split at `cacheWrite5m` (1.25 × input) | 1,249.1651 USD | −11.63 % |

Per session (148 with non-zero cost): at the 1-hour rate the **median deviation
is 0.00 %** and 117 of 148 are within ±5 %; at the 5-minute rate the median is
−13.56 % and only 11 of 148 are within ±5 %. Solving for the implied cache-write
multiplier per model variant gives **exactly 2.000** for three variants — which
reconcile to 0.00 % and so also confirm the shipped $0.01-per-request web-search
rate — 1.93–1.95 for the two heaviest, and 1.53–1.55 for two others: the
signature of a merged TTL count whose upper bound is 2.00.

**Decision: the split uses `cacheWrite1h`**, the field `recompute.ts` already
reads for the own-price figure (`CATEGORY_PRICE_FIELD`). The residual is the
reason for the "≈" and is never scaled away.

Rejected: apportioning the cache tokens by the 1h/5m ratio in
`usage.cache_creation`. It would shrink the residual by importing the
non-reconciling `usage` block into a figure US-3.1 defines over `modelUsage`, and
US-3.1 forbids `usage` counts on this page.

Soundness check on the measurement itself: the script reproduces the measured
total as **1,413,585,188 µUSD**, identical to the LEARNINGS constant, and its
5-minute figure as **1,249,165,035 µUSD**, identical to the bracket pin currently
in `reference-distribution.test.ts`.

### §3.2 What the real data never contains

Of 150 audit logs: **8** distinct `modelUsage` keys, **all 8 with a shipped list
price**; **0** sessions where the measured cost exceeds the sum over `modelUsage`
(total unattributed 0 µUSD); **0** sessions with result lines but no `modelUsage`;
**2** sessions with no result line at all; and **1** session of 148 that used more
than one model.

Consequences for this plan, stated rather than left implicit: the `unpriced`,
`unattributed` and `noModelData` branches have **no real-data coverage** and are
tested only by synthetic fixtures (§9.1, E2E-5), and the models section is
near-invisible on the real tree. They exist for correctness, not for what the
user will see.

### §3.3 The replacement regression pin

The bracket pin in `reference-distribution.test.ts` is the only real-data check
on the repricing arithmetic, and `recompute.ts` survives this session — so the
pin is **replaced, not removed**. The new quantity is the sum over all sessions
of the split at shipped list prices:

- independently derived, rounding per result line per model: `1,448,439,740` µUSD;
- independently derived, rounding **per session per model** — the order the
  implementation takes, because `SessionRow.models` is already session-aggregated:
  **`1,448,439,674` µUSD**;
- residual −66 µUSD, fully explained by the rounding order (508 result lines
  collapsed into 150 session-model groups, `Math.round(tokens × price / 1e6)`
  applied once per group rather than once per line) — the same mechanism
  `recompute.ts` already documents as 22 µUSD for the headline figure.

**The pin is `1_448_439_674` and is compared exactly.** If the pipeline produces
anything else, the implementer **stops and reports**; re-pinning the measurement
over the prediction is not an option (LEARNINGS: two numbers that agree to within
a rounding error have not agreed).

---

## §4 — The model layer: `src/model/cost-split.ts` (new)

Pure: no I/O, no clock, no `src/i18n/` import, no `localeCompare`.

```ts
/** Fixed order, used ONLY as the tie-break when two amounts are equal. */
export type SplitCategory = "cacheRead" | "cacheWrite" | "output" | "input" | "webSearch";

export interface SplitLine {
  readonly category: SplitCategory;
  /** Integer micro-USD, summed over every model. Never scaled to the measured total. */
  readonly amountMicroUsd: number;
  /** amountMicroUsd / estimatedTotalMicroUsd; 0 when that total is 0. */
  readonly share: number;
}

export type CostSplit =
  /** Every model has a complete shipped list price. */
  | {
      readonly kind: "ok";
      /** Amount descending, then SplitCategory order. `webSearch` omitted when its request count is 0. */
      readonly lines: readonly SplitLine[];
      /** Σ lines — the share denominator. NOT the measured cost. */
      readonly estimatedTotalMicroUsd: number;
      readonly webSearchRequests: number;
      /**
       * measured − Σ modelUsage, when positive: measured cost no model
       * accounts for. Its own line, never a bar, never a share, never folded
       * into a category. 0 throughout the reference tree (§3.2).
       */
      readonly unattributedCostMicroUsd: number;
    }
  /** At least one model has no shipped list price (distinct names, code-unit order). */
  | { readonly kind: "unpriced"; readonly models: readonly string[] }
  /** Cost was measured but `modelUsage` is empty — there is nothing to split from. */
  | { readonly kind: "noModelData"; readonly unattributedCostMicroUsd: number }
  /** No models AND no measured cost. */
  | { readonly kind: "empty" };

/**
 * `listPrices` is ALWAYS the shipped table (`DEFAULT_PRICES`), never the user's
 * resolved table (D8). Injected as a parameter rather than imported, so a test
 * can supply a table no shipped constant could produce (LEARNINGS: an
 * injectable dependency whose default agrees with the injection on every
 * fixture is untested by construction).
 */
export function buildCostSplit(
  breakdown: ModelBreakdown,
  /** CostTotals.costMicroUsd — the authoritative, measured figure. */
  measuredCostMicroUsd: number,
  listPrices: PriceTable,
): CostSplit;
```

**Implementation.** `recomputeBreakdown(breakdown, listPrices)`, then:

1. `kind: "unpriced"` iff `excluded.sessions > 0`, naming `excluded.models`.
2. otherwise `unattributed = Math.max(0, measuredCostMicroUsd - breakdown.costMicroUsd)`
   (the same arithmetic as `unattributedCostMicroUsd` in `src/model/report.ts`,
   which `ModelPanel` already uses for the identical number).
3. `kind: "noModelData"` iff `breakdown.models.length === 0 && measuredCostMicroUsd > 0`.
4. `kind: "empty"` iff `breakdown.models.length === 0 && measuredCostMicroUsd === 0`.
5. otherwise `kind: "ok"`: sum `RecomputeLine.amountMicroUsd` per category across
   models, drop the `webSearch` line when its unit count is 0, sort by amount
   descending with `SplitCategory` order as the tie-break, and compute each share
   against `estimatedTotalMicroUsd`.

**Why `unpriced` can only mean "no shipped row".** `priceFromInput` in
`src/model/default-prices.ts` returns every field non-null for every `BASE_RATES`
entry, and `buildDefaultPrices` sets the base key and the `[1m]` key from that
same object. The only source of a null field is `DEFAULT_PRICE_FALLBACK`, which
only `resolvePriceTable` consults — and `buildCostSplit` is handed
`DEFAULT_PRICES` directly, so that path is unreachable. `priceOf(DEFAULT_PRICES,
model)` is therefore either `null` or fully populated, which is what makes the
`unpriced` copy ("no list price is shipped for …") true in every reachable case.
The test that keeps it true is `default-prices.test.ts`'s all-fields-non-null
assertion (§7.4), which must be **kept and renamed**, never deleted.

The `[1m]` suffix is never normalised: `priceOf` looks up the exact model string.

---

## §5 — The UI

### §5.1 The page, as it will look

German, invented data. Single model, no remainder — the common case, identical
to the agreed sketch:

```
┌────────────────────────────────────────────────────────────────────────┐
│ Dezember 2026 ▾             Aktualisiert 12:25 ↻  Export  Einstellungen │
├────────────────────────────────────────────────────────────────────────┤
│ ‹ Website-Relaunch                                                     │
│                                                                        │
│ Preisseiten neu texten                                      Teilweise  │
│                                                                        │
│    12,47 USD                                                           │
│    ≈ 9,80 USD zu eigenen Preisen                                       │
│                                                                        │
│ 18. Dezember 2026 · Opus 5 (1 Mio.) · 42 Min. · Ordner-ID 023dbcc7     │
│                                                                        │
│ Wofür das Geld ausgegeben wurde                                        │
│  Gespräch erneut lesen  Cache-Read   ████████████████████  ≈ 7,12 USD  │
│  Gespräch speichern     Cache-Write  ████████              ≈ 3,05 USD  │
│  Antworten schreiben    Output       █████                 ≈ 1,88 USD  │
│  Neue Eingaben lesen    Input        ▏                     ≈ 0,09 USD  │
│  Websuche                            ▏                     ≈ 0,04 USD  │
│                                                                        │
│  Aufteilung geschätzt aus Tokenzahlen und Listenpreisen. Die           │
│  Gesamtkosten der Sitzung sind gemessen.                               │
│                                                                        │
│ 14 Anfragen                                                            │
│  09:14   3 Min.                      ████████████████████    2,41 USD  │
│  09:22   1 Min. · Fehler             ███████                 1,12 USD  │
│  09:40   6 Min.                      ██████                  0,98 USD  │
│  …                                                                     │
│                                                                        │
│  2 Anfragen ohne Ergebniszeile — Kosten nicht erfasst                  │
└────────────────────────────────────────────────────────────────────────┘
```

With more than one model, one section appears between the note and the requests:

```
│ Modelle                                                                │
│  claude-opus-5[1m]       71 %        ████████████████████    8,85 USD  │
│  claude-sonnet-5         29 %        ████████                3,62 USD  │
```

**No chevron on any row of this page** (D12): the split rows, the request rows
and the model rows open nothing, so none of them is a button and none shows a
`›`. Only the project list's and the session list's rows keep theirs.

The web-search row carries **no** technical term (its plain name already is the
technical term; §6.1), which is why its second column is empty above.

### §5.2 `src/components/session-page.tsx` (new)

Props only, no signal reads — the `ModelPanel` contract.

```ts
export interface SessionPageProps {
  readonly session: SessionRow;
  /** Null unless own prices are on AND this session was not excluded from its own recomputation. */
  readonly ownCostMicroUsd: number | null;
  /** Whether a bounded period is active — drives the open-request note's marker (§5.5). */
  readonly rangeActive: boolean;
}
```

Sections, in order:

1. **Headline** — `HeadlineTotal` with `sessionCount={null}`,
   `costMicroUsd={session.totals.costMicroUsd}`, `ownCostMicroUsd`,
   `ownExcludedSessions={0}`, `comparison={null}`. Unchanged from S16e; it is
   the only unmarked currency figure on the page.
2. **Meta line** — `session.meta`: date, model, duration, folder ID.
   `session.meta.noDate` / `session.meta.noModel` fill the gaps rather than
   rendering an empty slot. With several models, `{model}` is all their names in
   `session.models.models` order, joined with ", ".
3. **Split** — `session.split.heading`, then one `CostBarRow` per `SplitLine`
   with `approximate={true}`, name = `session.split.name.<category>`, secondary =
   `session.split.term.<category>` (null for `webSearch`), bar share =
   `amountMicroUsd / Math.max(...allAmounts, 1)` over the **whole** list, and the
   note below. When `unattributedCostMicroUsd > 0`, one plain line
   (`session.split.unattributed`) below the note — no bar, no share, no row in
   the table. For `unpriced` / `noModelData` / `empty`, one sentence replaces the
   whole section, table and note included.
4. **Models** — `ModelPanel` with `scope={{kind: "session"}}`, rendered iff the
   split is `kind: "ok"` or `kind: "unpriced"` **and**
   (`session.models.models.length > 1 || unattributed > 0`), where `unattributed`
   comes from `unattributedCostMicroUsd(session.totals, session.models)` so that
   it is available for both kinds.
   **Not rendered for `noModelData` or for `empty`**: in `noModelData` the list
   would hold nothing but an unattributed row, which adds nothing the sentence
   has not already said, and in `empty` there is nothing at all. For `unpriced`
   it is rendered, because the per-model *logged* costs are measured facts and
   remain true even when no list price exists to split them.
5. **Requests** — `session.requestsHeading` (plural), then one `CostBarRow` per
   `RequestRecord` with `approximate={false}`, name = the time (or
   `session.noTimestamp`): time of day alone when all the listed requests fall on
   one local calendar day, date **and** time (`tDateTime`) as soon as they span
   two, because "09:14" twice in one list would be ambiguous. Extend the existing
   formatter through its options, no sibling (LEARNINGS). Then secondary = duration, with
   `· session.requestError` appended when `isError`, bar share over the whole
   list, `data-error="true"` on the row when `isError` and the attribute
   **absent** otherwise.
6. **Open requests** — §5.5.

The partial and archived badges stay exactly as `app.tsx` renders them today,
including the partial badge's `title` plus its `visually-hidden` copy (two
counts, never a path, so the hidden copy is allowed).

### §5.3 `src/components/cost-bar-row.tsx`

Two changes.

```ts
export interface CostBarRowProps {
  // …unchanged…
  readonly rowTestId:
    | "group-row" | "session-row" | "model-row" | "model-unattributed-row"
    | "split-row" | "request-row";
  readonly nameTestId: "cell-project" | "cell-title" | "cell-model" | "cell-split" | "cell-time";
  readonly costTestId: "cell-cost" | "cell-model-cost" | "cell-split-cost" | "cell-request-cost";
  /**
   * true renders the cost cell as `≈ <amount>`. REQUIRED, never optional, so
   * every call site and its test file must choose (LEARNINGS: optional props
   * are how a plan's test silently goes unwritten).
   */
  readonly approximate: boolean;
}
```

**The chevron.** Today lines 110–112 render the fourth cell unconditionally:

```tsx
<td aria-hidden="true">
  <span aria-hidden="true">›</span>
</td>
```

`onOpen` only switches the *name* cell between a `<button>` and bare text, so
every model row on the Models tab already shows a `›` that promises an action it
does not have. The fix keeps the empty fourth `<td>` — the four-column
`visually-hidden` `<thead>` in all three lists and every
`querySelectorAll("td")[n]` index depend on it — and gates only the glyph:

```tsx
<td aria-hidden="true">{onOpen !== null && <span aria-hidden="true">›</span>}</td>
```

The existing test *"the bar cell and the chevron cell are hidden from assistive
technology"* reads `querySelectorAll("td")[2]` and checks only `aria-hidden`, so
it stays green either way — which is why the defect survived. §9.3 adds the
tests that would not.

### §5.4 `src/components/model-panel.tsx`

```ts
export type ModelScope =
  | { readonly kind: "all" }
  | { readonly kind: "group"; readonly label: string }
  | { readonly kind: "session" }; // renders no `models.scopeLabel` line
```

Plus `approximate={false}` on both of its `CostBarRow` call sites. `ProjectList`
and `SessionList` likewise.

### §5.5 Open requests, and the one figure the period does not filter

The session page **is** period-scoped: `buildReport` filters at its single
request-level filtering point, so `totals`, `models` and `requests` on a
`SessionRow` are all scoped to the active period, and a session with nothing in
the period is not in `report.sessions` at all. That is deliberate — the page is
reached from a project page whose figures are period-scoped, and a different
total here would be the worse surprise.

`openRequests` is the exception: it is a session-wide count from the parser.
`GapIndicators` already has the house pattern for exactly this, so the session
page copies it verbatim and introduces no new key:

```tsx
{tPlural("session.openRequests", session.openRequests)}
{rangeActive && <> ({t("gaps.openRequestsUnfiltered")})</>}
```

Both branches are tested, because a single-branch test cannot tell a hardcoded
marker from a conditional one.

### §5.6 `src/app.tsx`

`SessionPage` replaces `SessionDetail`, and the two missing-subject sentences
stop disagreeing with the period menu. At the project site:

```ts
const message = isAllTime(currentReport.range)
  ? t("project.missingAll")
  : t("project.missingPeriod", {
      period: periodButtonLabel(currentPreset, currentReport.range),
    });
```

and the identical change for `session.missingPeriod` / `session.missingAll`.

Two notes for the implementer. `isAllTime` is **not** the fix: `rangeLabel`
returns `null` iff `range === null || isAllTime(range)` and `app.tsx` passes
`currentReport.range`, which is never null, so the two predicates are exactly
equivalent — `isAllTime` is simply the honest predicate once `rangeLabel`'s last
direct call site goes. The fix is the `{period}` **value**: `periodButtonLabel`
instead of `rangeLabel`, so the sentence and the menu button cannot disagree, as
`start.emptyPeriod` already does. `rangeLabel` itself stays — `periodButtonLabel`
calls it — but drops out of `app.tsx`'s import.

---

## §6 — Translation keys

### §6.1 Added

| Key | DE | EN |
|---|---|---|
| `session.split.heading` | Wofür das Geld ausgegeben wurde | What the money went on |
| `session.split.name.cacheRead` | Gespräch erneut lesen | Re-reading the conversation |
| `session.split.name.cacheWrite` | Gespräch speichern | Storing the conversation |
| `session.split.name.output` | Antworten schreiben | Writing answers |
| `session.split.name.input` | Neue Eingaben lesen | Reading new input |
| `session.split.name.webSearch` | Websuche | Web search |
| `session.split.term.cacheRead` | Cache-Read | Cache read |
| `session.split.term.cacheWrite` | Cache-Write | Cache write |
| `session.split.term.output` | Output | Output |
| `session.split.term.input` | Input | Input |
| `session.split.note` | Aufteilung geschätzt aus Tokenzahlen und Listenpreisen. Die Gesamtkosten der Sitzung sind gemessen. | Split estimated from token counts and list prices. The session total is measured. |
| `session.split.unpriced` | Für {models} ist kein Listenpreis hinterlegt, deshalb lässt sich die Aufteilung nicht berechnen. | No list price is shipped for {models}, so the split cannot be computed. |
| `session.split.unattributed` | Keinem Modell zugeordnet: {cost} | Not attributed to any model: {cost} |
| `session.split.noModelData` | Für diese Sitzung sind Kosten erfasst, aber keine Modellnutzung. Eine Aufteilung ist daher nicht möglich. | Cost is recorded for this session, but no model usage, so no split can be computed. |
| `session.split.empty` | In diesem Zeitraum sind für diese Sitzung keine Kosten erfasst, also gibt es nichts aufzuteilen. | No cost is recorded for this session in this period, so there is nothing to split. |
| `session.split.tableCaption` | Geschätzte Kostenaufteilung der Sitzung | Estimated cost split for this session |
| `session.models.heading` | Modelle | Models |
| `session.meta` | {date} · {model} · {duration} · Ordner-ID {id} | {date} · {model} · {duration} · Folder ID {id} |
| `session.meta.noModel` | Modell unbekannt | Model unknown |
| `session.meta.noDate` | Datum unbekannt | Date unknown |
| `session.requestsHeading.one` | {count} Anfrage | {count} request |
| `session.requestsHeading.other` | {count} Anfragen | {count} requests |
| `session.requestList.caption` | Anfragen dieser Sitzung | Requests in this session |
| `session.columnTime` | Zeitpunkt | Time |
| `session.requestError` | Fehler | Error |
| `session.noTimestamp` | unbekannt | unknown |
| `session.openRequests.one` | {count} Anfrage ohne Ergebniszeile — Kosten nicht erfasst | {count} request with no result line — cost not recorded |
| `session.openRequests.other` | {count} Anfragen ohne Ergebniszeile — Kosten nicht erfasst | {count} requests with no result line — cost not recorded |

Notes on the copy, so a later session does not "improve" it back:

- **No trailing self-justification.** US-3.1's "it is never shown incomplete" is a
  requirement on us, not a sentence for the user; `session.split.unpriced` states
  the fact and stops.
- **No figures in `session.split.note`** (D3): the page carries exactly one
  unmarked total, the headline's.
- **The technical terms are the price table's own words**, verbatim:
  `prices.columnCacheRead`, `prices.columnCacheWrite`, `prices.columnInput`,
  `prices.columnOutput` already read "Cache-Read" / "Cache-Write" / "Input" /
  "Output" in German and "Cache read" / "Cache write" / "Input" / "Output" in
  English. The two key families are the same words on two screens and must be
  edited together.
- **There is no `session.split.term.webSearch`.** Web search has no price column
  since S16d, so there is no house term to match, and "Websuche / Web Search"
  side by side is a redundant pair. The row passes `secondary: null`, which
  `CostBarRow` already supports.
- **"Ordner-ID" / "Folder ID", not "ID".** US-3.1's own words are "session
  directory ID"; the value is the eight-hex **directory** name, which `MAP.md` §4
  and `CLAUDE.md` both distinguish from the manifest's `local_…` id and from
  `result.session_id` (`AuditSession.cliSessionId`). The deleted key
  `detail.sessionId` ("Sitzungs-ID: {id}") mislabelled it, and a bare "ID" on a
  page showing nothing else called an ID is ambiguous rather than short. The
  sketch's "ID" is invented data and not binding on copy.
- `session.requestsHeading.*` and `session.openRequests.*` are plural bases with
  no second placeholder, so `tPlural` is correct for both (LEARNINGS:
  `translatePlural` substitutes only `{count}`).

### §6.2 Changed

| Key | DE | EN |
|---|---|---|
| `project.missingPeriod` | Für den Zeitraum „{period}" sind für dieses Projekt keine Kosten erfasst. Wählen Sie einen anderen Zeitraum, oder kehren Sie zu allen Projekten zurück. | No cost is recorded for this project in the period "{period}". Choose a different period, or go back to all projects. |
| `session.missingPeriod` | Für den Zeitraum „{period}" sind für diese Sitzung keine Kosten erfasst. Wählen Sie einen anderen Zeitraum, oder kehren Sie zum Projekt zurück. | No cost is recorded for this session in the period "{period}". Choose a different period, or go back to the project. |

The quotation marks are the typographic German and English pairs
`start.emptyPeriod` already uses, not ASCII quotes.

### §6.3 Deleted — each verified to have no remaining reader

`detail.category.input`, `.output`, `.cacheWrite1h`, `.cacheWrite5m`,
`.cacheWriteOther`, `.cacheRead`; `detail.columnCategory`, `detail.columnTokens`,
`detail.columnTokenShare`, `detail.columnTurns`, `detail.columnStatus`,
`detail.columnTimestamp`; `detail.tableCaption`; `detail.heading`;
`detail.measuredCost`; `detail.sessionId`; `detail.noTimestamp`;
`detail.requestError`; `detail.requestsHeading`; `detail.thinking`,
`detail.thinkingOfOutput`; `detail.tokenShareNote`; `detail.tools.heading`,
`.note`, `.empty`, `.unfiltered`; the plural bases `detail.openRequests.one/.other`,
`detail.webSearch.one/.other`, `detail.webFetch.one/.other`,
`detail.subagents.one/.other`; the whole `detail.recompute.*` block including its
plural bases `detail.recompute.requestsUnit.one/.other`; and `overview.noFolder`
(whose only reader was `groupLabelText`'s folder branch).

Several of these are **renamed, not dropped** — `detail.requestError` →
`session.requestError`, `detail.noTimestamp` → `session.noTimestamp`,
`detail.openRequests.*` → `session.openRequests.*` (D9) — and the §6.1 strings are
the ones that ship.

### §6.4 Explicitly kept, against an obvious delete list

`models.columnModel`, `models.columnCost`, `models.heading`, `models.empty`,
`models.unattributed`, `models.scopeAll`, `models.scopeLabel` (the Models tab
still exists on start and project pages); `recompute.excluded.one/.other` (read
by `HeadlineTotal`, and only through `t()` with the branch chosen explicitly);
`recompute.costBasis*`, `recompute.truncated` (settings page);
`gaps.openRequestsUnfiltered` (now read from two places); `session.partial`,
`session.partialTitle`, `session.archived`, `session.ambiguous`,
`session.missingAll`, `session.heading`, `session.columnCost`,
`session.columnDuration`, `session.columnTitle`, `session.noActivity`,
`session.folderLabel`, `session.showAll`, `session.tableCaption`,
`session.order.*`, `session.orderChange`.

---

## §7 — Deletion inventory (stage B)

Every reader search below was run with `rg` across `src`, `e2e`, `test`,
`scripts` and `plugins`.

### §7.1 Components and specs

| Thing | Readers found |
|---|---|
| `src/components/session-detail.tsx` + `.test.tsx` | only `src/app.tsx`; replaced by `session-page.tsx` |
| `src/components/recompute-panel.tsx` + `.test.tsx` | only `session-detail.tsx` |
| `e2e/tool-usage.spec.ts` | US-3.2 withdrawn |
| `e2e/session-detail.spec.ts` | replaced by `e2e/session-page.spec.ts` |

### §7.2 Model layer

| Thing | Readers found |
|---|---|
| `src/model/token-categories.ts` + `.test.ts` | only `session-detail.tsx` |
| `src/model/tool-usage.ts` + `.test.ts`, `ToolUseCount`, `ToolUseRef`, `toolUsesFromAssistantLine`, `rankToolUses`, `createToolUseCounter`, `ToolUseCounter`, `SessionRow.toolUses`, `AuditSession.toolUses`, the parser's tool counting | `audit-parser.ts`, `audit-types.ts`, `report-types.ts`, `report.ts`, `session-detail.tsx`, `reference-distribution.test.ts`, `report-privacy.test.ts` — all handled this session |
| `Report.folderGroups` and its build in `report.ts` | no production reader since S16c; the rest are test literals plus one `reference-distribution.test.ts` pin |
| `Report.byDay` / `Report.byMonth` and the two `bucketRows` calls that fill them | no production reader (the chart buckets from `Report.sessions` via `buildChartSeries`); every remaining hit is a hand-built `Report` literal in a test. **`scripts/` holds only `check-no-fake.js` and `make-icon.mjs`, and `npm run regression` is `reference-distribution.test.ts`: neither reads them.** |
| `GroupLabel`'s `{kind:"folder"}` member and `groupLabelText`'s folder branch; `NO_FOLDER_KEY` | after `folderGroups` goes, the sentinel's only remaining non-test reader is `folderKey`'s own `kind:"none"` branch and a stale comment in `recompute.ts` |
| `CacheBracket`, `ModelRecompute.bracket`, `Recomputation.bracket`, `bracketUnavailableModels`, `bracketUnavailableModelsOf`, `scopeBracketOf`, the 5-minute half of `buildModelRecompute`, the bracket half of `sumModelRecomputes` | `recompute-panel.tsx` (deleted), `reference-distribution.test.ts` (pin replaced, §3.3), `recompute.test.ts` |
| `Recomputation.deviationMicroUsd`, `deviationRatio`, `listCostMicroUsd`, `scopeListCostMicroUsd`, `excluded.listCostMicroUsd`, `ModelRecompute.listCostMicroUsd` | after the panel goes, **only `recompute.ts` itself**, computing them for each other. `HeadlineTotal` reads `costMicroUsd` and `excluded.sessions` only, and `recompute.excluded.*`'s `{total}` placeholder is fed a session count, not a cost. No `REQUIREMENTS.md` or `ROADMAP.md` line cites a list base: US-7.1 cites "cost", and S19's entry names no own-price column |
| `ModelPrice.cacheWrite5m` and its entries in `PRICE_FIELDS`, `PRICE_FIELD_UNIT`, `priceFromInput`, `DEFAULT_PRICE_FALLBACK`, `buildRow`'s cells (D4) | no column since S16d, no export (format v3 carries four fields), and `decodePriceJson` / `price-store.ts` iterate `EDITABLE_PRICE_FIELDS` only — so a stored or imported file containing the key keeps loading and the value stays ignored, exactly as today |

### §7.3 The five unread parser value groups (D5)

Production readers, excluding test files, after the two components go:

| Field | Readers left | Citation or trap test | Verdict |
|---|---|---|---|
| `TokenUsage.thinkingTokens`, `TokenTotals.thinkingTokens`, the parser's `output_tokens_details.thinking_tokens` | parser writes it, `totals.ts` accumulates it, nothing reads it | none. `MAP.md`'s trap is `output_tokens` on *assistant* lines, guarded by `output-tokens-trap.test.ts`, which does not touch this field | delete |
| `cacheCreation1hInputTokens`, `cacheCreation5mInputTokens` on both types, and the parser's `ephemeral_1h` / `ephemeral_5m` reads | `token-categories.ts` only, which is itself deleted | none | delete |
| `TokenUsage.webSearchRequests` / `webFetchRequests` and `TokenTotals`' copies, from `server_tool_use` | only `session-detail.tsx` | none. The split's web-search units come from **`ModelTotal.webSearchRequests`, a different field on a different type**, which stays | delete |
| `CostTotals.subagentsSpawned`, `RequestRecord.subagents`, `SubagentStats`, the parser's `subagent_stats` read | only `session-detail.tsx` and `totals.ts`'s accumulation | none: `rg -i subagent` finds nothing in `REQUIREMENTS.md` or `ROADMAP.md` | delete |
| `TokenTotals.inputTokens`, `outputTokens`, `cacheCreationInputTokens`, `cacheReadInputTokens` | `totals.ts` accumulation only — **no display reader after this session** | **cited**: US-7.1, "Exports contain aggregates and session metadata (ID, title, project, cost, **tokens**, duration, timestamps) only" | **keep**, and record in `CLAUDE.md` that they are computed for S19's export and displayed nowhere (US-3.1) |
| `ModelTotal.inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`, `webSearchRequests` | `recompute.ts` | the split and the own-price total | **keep** — same field *names* as `TokenTotals` fields being deleted; the `report-types.ts` declarations differ by interface and must not be confused |

**MAP.md needs no edit.** Its §4 sentence listing `output_tokens_details.
thinking_tokens`, the `ephemeral_1h` / `ephemeral_5m` split, `server_tool_use`
and `subagent_stats` describes **what the log contains**, which stays true. Only
`CLAUDE.md`, which describes what *we* do, changes (§11).

### §7.4 Looks dead but stays

- `src/model/folder-grouping.ts` as a module: `folderRefOf`, `folderKey` and
  `isNetworkDrive` still feed `SessionRow.folder` and the session row's folder
  display (US-2.4, `session-list.tsx`, `group-label.ts`'s `sessionFolderParts`).
  Only the NUL-prefixed no-folder sentinel goes. `e2e/fixtures/trees.ts` keeps
  `folderKey` / `folderRefOf`.
- `FolderRef`, `ConnectedFolder.path` — hover-only path display; S19 must strip
  it from exports.
- `src/model/trend.ts`'s `buildTrend`, `bucketRows`, `pickGranularity`,
  `MAX_TREND_POINTS` — all reached through `buildChartSeries` and
  `cost-chart.tsx`.
- `src/model/time-buckets.ts`'s `dayKey`, `monthKey`, `weekKey`,
  `startOfIsoWeek`, `parseTimestamp` — `date-range.ts`, `period-comparison.ts`,
  `trend.ts`, and the session page's own timestamp parsing.
- `recompute.ts` itself with `recomputeBreakdown`, `recomputeSession`,
  `recomputeSessions`, `recomputeReport`, `RecomputeLine`,
  `CATEGORY_PRICE_FIELD`, `PRICE_FIELD_UNIT`, `webSearch` — the own-price figure
  **and** the new split both depend on them. This is the roadmap's stated trap.
- `ModelBreakdown`, `ModelTotal`, `costShare`, `unattributedCostMicroUsd` —
  `ModelPanel` on three pages.
- `range-label.ts`'s `rangeLabel` — called by `periodButtonLabel`.
- **`test/fixtures/audit/tool-usage.jsonl` and `TOOL_USAGE_JSONL`** — kept
  solely as a privacy fixture (§8's `report-privacy.test.ts` row). A log full of
  `tool_use` blocks and tool inputs is exactly the fixture NFR-6 needs to be
  tested against; the alternative would be re-pointing the assertion at a log
  that contains none of it, which is the vacuous version.
- `default-prices.test.ts`'s all-fields-non-null assertion — **kept and renamed**
  (§8), because it is what keeps §4's `unpriced` copy true.
- `scripts/check-no-fake.js`, `src/services/read-only-guarantee.test.ts`,
  `e2e/support/fake-tauri-plugin.test.ts` — untouched; no fake changes shape.

### §7.5 Styles and testids

CSS blocks whose class names `rg` finds **only** in the two deleted components
and the stylesheet: `.session-table__id`, `.session-detail`,
`.session-detail__header`, `.session-detail__indented`,
`.session-detail__server-tools`, `.session-detail__tools`,
`.session-detail__models`, `.session-detail__requests`,
`.session-detail [data-testid="request-error-badge"]`, `.category-table` and its
descendants, `.request-table` and its descendants, `.tool-chips`, `.tool-chip`,
`.tool-chip__name`, `.tool-chip__calls`, `.model-bar-track`, `.model-bar`,
`.recompute-table`, `.recompute-table--totals`, `.recompute-panel__cache-note`.

Added: `.session-page__meta`, `.split-table`, `.request-list`,
`.session-page__unattributed`.

Testids removed: `session-detail`, `detail-session-id`, `detail-measured-cost`,
`token-share-note`, `category-table`, `category-row`, `category-tokens`,
`category-share`, `thinking-row`, `thinking-tokens`, `thinking-share`,
`server-tool-summary`, `server-tool-web-search`, `server-tool-web-fetch`,
`server-tool-subagents`, `tool-usage`, `tool-usage-unfiltered`,
`tool-usage-empty`, `tool-usage-note`, `tool-chip-list`, `tool-chip`,
`session-model-breakdown`, `session-model-row`,
`session-model-unattributed-row`, and the whole `recompute-*` set.

Testids added: `session-page`, `split-table`, `split-row`, `cell-split`,
`cell-split-cost`, `split-bar`, `split-note`, `split-unpriced`,
`split-no-model-data`, `split-empty`, `split-unattributed`, `session-meta`,
`session-models`, `request-list`, `request-row`, `cell-time`,
`cell-request-cost`, `request-bar`, `request-error-badge`, `open-request-note`.
**Before choosing any of them, grep the whole of `src/` and `e2e/`** — a testid
is one app-wide namespace, not a per-component one (LEARNINGS). `request-row`,
`request-error-badge` and `open-request-note` exist today in the file being
deleted and are free to reuse only once that file is gone.

### §7.6 Fixtures

`e2e/fixtures/trees.ts`: delete `GROUPING_FOLDER_GROUP_KEYS` and
`GROUPING_NO_FOLDER_KEY` (no reader; `grouping.spec.ts` is already gone, as
`folders.spec.ts`'s header records). Add one session whose `modelUsage` carries a
model key with no shipped default, for E2E-5.

---

## §8 — Deleted tests: what each guarded, and where that property lives now

| Deleted | Property guarded | Where it lives now |
|---|---|---|
| `token-categories.test.ts`, all 14 tests | the six `usage`-derived buckets, the thinking sub-share, the `cacheWriteOther` remainder, the share denominator | **nowhere, deliberately**: US-3.1 forbids displaying `usage` token counts and the buckets have no consumer. The underlying trap (`usage` ≠ `modelUsage`) stays guarded by `output-tokens-trap.test.ts` and by `cost-split.test.ts` reading `ModelTotal` only |
| …its *"shares sum to 1 and exclude thinking tokens from the denominator"* | the shares-sum pairing | re-established, stronger, in `cost-split.test.ts` *"pins each category's amount and the estimated total for known token counts"* — exact amounts **and** an explicit denominator pin, not a normalised-share assertion alone |
| …its `cacheWriteOther` tests | that `ephemeral_1h + ephemeral_5m` can fall short of the total, i.e. that the log's TTL split is not exhaustive | this is the data fact behind the split's "≈"; it is now carried by §3.1's measurement in this plan and by `cost-split.test.ts`'s exact-amount pin, which fixes what the 1-hour rate produces for given token counts |
| `tool-usage.test.ts`, all 13 tests | per-request `tool_use` id dedup, ranking, code-unit tie-break, never reading `tool_use.input` (NFR-6) | the feature is withdrawn. The **code-unit ordering** rule stays guarded by `report.ts`'s comparator tests and `price-table.test.ts`. The **NFR-6** half is preserved explicitly — see the next row |
| `report-privacy.test.ts`'s two `toolUses` tests | that no `tool_use` id, name-plus-input object or tool input text reaches `SessionRow` | **kept, re-pointed, with a positive control.** One test remains: *"no tool_use id and no tool input reaches SessionRow from a log full of them"*, built over the retained `tool-usage.jsonl` fixture, asserting `JSON.stringify(session)` matches neither the fixture's `tool_use` id prefix nor its tool input strings, **and** asserting as a precondition that the raw fixture text does contain both — so the test cannot go hollow once the parser stops reading those blocks. A second test, *"an assistant line carrying tool_use blocks is parsed with no problem recorded and contributes no cost"*, keeps the tolerance property the parser still owes |
| `session-detail.test.tsx`'s category, thinking, server-tool and tool blocks (≈ 18 tests) | rendering of the above | gone with the features |
| `session-detail.test.tsx`'s *"lists each request with timestamp, cost, turns and duration"*, *"flags an error request…"*, *"leaves a non-error request with no data-error attribute at all"*, *"renders a placeholder for a request with no timestamp"*, *"reports requests started without a result instead of inventing rows"*, *"omits the open-request note when every request completed"*, *"renders the session-scoped model breakdown"* | **properties that survive** | **carried over**, renamed, into `session-page.test.tsx` (§9.2). These must not be dropped |
| `recompute-panel.test.tsx`'s *"renders the deviation with an explicit sign in both directions"*, *"renders no percentage and a reason when the list base is zero"*, *"renders the 5-minute bracket line, or a reason for its absence"*, *"states the modelUsage-versus-usage difference"* | US-4.3's line-by-line transparency | **nowhere**: US-4.3 is withdrawn and `REQUIREMENTS.md` already records the accepted consequence — the own-price total can no longer be checked line by line in the app |
| `recompute-panel.test.tsx`'s *"renders a not-computable message for an excluded session"* | that an excluded session never shows a fabricated own-price figure | at headline scope: `app.tsx` already omits the own-cost line for an excluded session and `headline-total.test.tsx`'s *"shows no own-cost line when ownCostMicroUsd is null"* pins it. `session-page.test.tsx` *"shows no own-price line for a session whose own price is unknown"* gives the session page its own |
| `recompute.test.ts`'s bracket tests, including the Q3b "no 5-minute price → null bracket" case | the bracket | gone. **The web-search per-request arithmetic control (C6, the ×1e6 factor) is carried into `cost-split.test.ts`** — it is the piece of that arithmetic the split still depends on |
| `reference-distribution.test.ts`'s `folderGroups === 26` and its two `toolUses` pins | real-data shape of features being removed | gone with the features. **This changes the LEARNINGS "Reference tree constants" entry** (§11) |
| `reference-distribution.test.ts`'s `recomputation.bracket` pin | the only real-data check on the repricing arithmetic | **replaced, not removed**, by §3.3's split pin — `recompute.ts` survives, so it must stay pinned to real data |
| `default-prices.test.ts`'s *"every default has all five fields non-null"* | that every shipped row prices every field, which is what makes §4's `unpriced` copy true | **kept and renamed.** The existing name is already stale: the body iterates `PRICE_FIELDS`, which has held **six** fields since `webSearch` was added in S16, and nobody renamed it. After `cacheWrite5m` goes, `PRICE_FIELDS` is back to five — so the name would read correctly again *by coincidence*, hiding the change. Rename it to spell the fields out: **_"every shipped default has a non-null input, output, cacheWrite1h, cacheRead and webSearch"_** |
| `default-prices.test.ts`'s *"cache columns are exactly 1.25x, 2.0x and 0.1x the input price"* | the shipped multipliers | kept, with the 1.25× assertion removed and renamed **_"cacheWrite1h and cacheRead are exactly 2.0x and 0.1x the input price"_** |
| `e2e/session-detail.spec.ts`, all 5 tests | the detail path end to end | rewritten as `e2e/session-page.spec.ts` (§9.4) |
| `e2e/dual-cost.spec.ts`'s `recompute-table` / `recompute-session-deviation` assertions | that own prices reach the session detail | replaced in the same test by asserting the session page's own-price headline line, which is where US-4.1 now lives |

---

## §9 — Tests, by name, and what each fails on

No test is written against CSS. Every expected currency, percent or count string
is derived from `formatCurrency` / `formatPercent` / `formatNumber`, never typed
out, because `Intl` emits U+00A0 (LEARNINGS).

### §9.1 `src/model/cost-split.test.ts` (new)

The arithmetic pin uses one `claude-opus-5` `ModelTotal` against the shipped
table (input 5 000 000, output 25 000 000, cacheWrite1h 10 000 000, cacheRead
500 000 µUSD per Mtok; web search 10 000 µUSD per request) with token counts
chosen so that every amount is a distinct round number:

| category | units | expected amount (µUSD) |
|---|---|---|
| cacheWrite | 1 200 000 | 12 000 000 |
| cacheRead | 14 000 000 | 7 000 000 |
| output | 200 000 | 5 000 000 |
| input | 400 000 | 2 000 000 |
| webSearch | 3 requests | 30 000 |

`estimatedTotalMicroUsd` = 26 030 000; the fixture's logged
`ModelBreakdown.costMicroUsd` and measured cost are deliberately set to
25 000 000, so the two never coincide.

- *"pins each category's amount and the estimated total for known token counts"*
  — the five amounts and the total, exactly. Fails on any wrong price field, any
  wrong unit, and any rounding change.
- *"orders the lines by amount descending, tie-broken by category order"* — the
  fixture's amount order differs from `SplitCategory` order, so a missing sort
  is visible.
- *"shares are computed against the estimated total, and the total is pinned"* —
  shares plus the denominator, paired, because a shares-sum assertion alone
  cannot catch a spurious category.
- *"omits the web-search line when no request used web search, and includes it
  when one did"*.
- *"keeps a token category whose amount is zero rather than dropping the row"*.
- *"prices cache write at the 1-hour rate, never the 5-minute rate"* — injected
  table where the two differ by a factor the fixture makes visible. In stage B
  `cacheWrite5m` leaves `ModelPrice`; rename the test to *"prices cache write from
  the cacheWrite1h field"* and give every other field in the table a different
  price, so that it can still fail.
- *"prices web search per request, never per million requests"* — the ×1e6
  control carried over from `recompute.test.ts`.
- *"never normalises a [1m] suffix"* — injected table pricing `x[1m]`
  differently from `x`.
- *"never scales the lines to a measured total"* — asserts Σ lines equals the
  pinned estimate **and** differs from the measured figure.
- *"returns kind unpriced naming every model with no shipped list price"* —
  synthetic; §3.2.
- *"returns kind unpriced when a price field is null and that category's token
  count is non-zero"* — injected table only, since no shipped table can reach it.
- *"returns kind ok when a null price field's category has zero usage"* — the
  `recompute.ts` boundary.
- *"reports the unattributed remainder beside a complete split rather than
  folding it into a category"* — amounts unchanged, remainder reported.
- *"returns kind noModelData when cost was measured but no model usage was
  recorded"*.
- *"returns kind empty only when there is neither a model nor a measured cost"*.
- *"the sum of the lines equals recomputeBreakdown's own total"* — ties the two
  code paths together so they cannot drift.

### §9.2 `src/components/session-page.test.tsx` (new)

- *"marks every split amount with ≈ and leaves the headline figure unmarked"*
- *"renders the technical term beside the plain-language name, and none for web
  search"*
- *"renders the estimate note from the catalogue and shows no second total"* —
  pins D3: the note equals the catalogue string, and the formatted estimated
  total (Σ lines) appears nowhere in the page's `textContent`. Choose the fixture
  so that this total equals no single amount on the page
- *"shows the time alone when all requests fall on one day, and date and time when
  they span two"* — both branches; the day is the host zone's, so build the
  instants from local `Date(y, m, d, h)` components (LEARNINGS)
- *"names every model in the meta line of a session that used several"*
- *"shows the model list for a two-model session with an unpriced model"*
- *"replaces the whole split with one sentence when a model has no shipped list
  price, and renders no split row"*
- *"renders the no-model-data sentence, and no model list, when cost was measured
  without model usage"*
- *"renders the empty-period sentence, and no model list, for a session with no
  cost"*
- *"renders the unattributed remainder as a line with no bar and no share"*
- *"shows the model list for a single model with an unattributed remainder"*
- *"shows no model list for a single model with no remainder"*
- *"shows the model list for a session that used more than one model"*
- *"renders the session directory ID, date, model and duration in the meta line"*
- *"falls back to the unknown-model and unknown-date strings rather than an empty
  slot"*
- *"lists each request with time, duration, cost and an error mark in text"*
  (carried over)
- *"flags an error request with data-error=\"true\" and visible text, never
  colour alone"* (carried over)
- *"leaves a non-error request with no data-error attribute at all"* (carried
  over — `data-error` is a `data-*` name, so Preact would render `"false"` rather
  than drop it, and only asserting both branches tells absent from `"false"`)
- *"renders a placeholder for a request with no timestamp"* (carried over)
- *"counts requests with no recorded cost below the list"* (carried over)
- *"omits the open-request note when every request completed"* (carried over)
- *"appends the unfiltered marker to the open-request note while a range is
  active"* and *"renders the open-request note without the marker under all
  time"* — both branches
- *"renders no chevron glyph on a split row or a request row"*
- *"renders no token-category table and no usage-derived token count"* — fixture
  whose `usage` input count is a value no `modelUsage` figure equals, asserted
  absent from `textContent`; the US-3.1 negative criterion
- *"shows no own-price line for a session whose own price is unknown"*
- *"renders the same set of data-testids in both locales"* — the house pattern

### §9.3 Additions to existing component tests

**`src/components/cost-bar-row.test.tsx`**
- *"prefixes the cost with ≈ when approximate is true"*
- *"renders no prefix when approximate is false"* — the negative half, so a
  hardcoded prefix fails
- *"renders the chevron glyph only for a row with an open action"* — both
  branches

**`src/components/model-panel.test.tsx`**
- *"renders no scope line under the session scope, and one under the other two"*
- *"renders no chevron glyph on a model row"* — the regression D12 fixes

**`src/app.test.tsx`**
- *"names the period in the missing-project sentence exactly as the period menu's
  button does"* — mount with `rangePreset = "thisMonth"` and a report whose
  `projectGroups` omit the opened key; expect
  `translate(locale, "project.missingPeriod", { period: periodButtonLabel("thisMonth", range) })`.
  Against today's code the rendered text carries `rangeLabel`'s day span where the
  expectation carries the month name, so it fails on exactly the leftover S16e
  recorded
- *"names the period in the missing-session sentence exactly as the period menu's
  button does"*
- *"uses the all-time sentence when the range is all time"* — the other branch
- *"renders the session page on a session location and no session detail
  anywhere"*

### §9.4 End-to-end: `e2e/session-page.spec.ts` (new)

Assertions on accessible roles, `data-testid`, attributes, or values derived from
the catalogue — never a quoted English string (LEARNINGS). Fixture timestamps sit
at noon UTC, since `localZoneOffset` in an e2e run is the CI machine's zone.

- **E2E-1** *"project → session shows the split, the request list and a back
  link"*
- **E2E-2** *"every split amount carries ≈ and the note comes from the catalogue
  in both locales"*
- **E2E-3** *"the split bars have non-zero width and the widest bar belongs to
  the largest amount"* — reads `getBoundingClientRect().width` on every
  `split-bar` and asserts each `> 0` and the sequence non-increasing down the
  list, following the `lists.spec.ts` idiom, with a screenshot attached. jsdom
  has no layout, so this is the only test in the suite that can see a bar sized
  to 42 % of a zero-width cell
- **E2E-4** *"an error request is flagged by text and attribute, not by colour"*
  (carried over)
- **E2E-5** *"a session whose model has no shipped list price shows the sentence
  and no split rows"* — the new fixture session of §7.6
- **E2E-6** *"no token-category table and no recomputation panel exist anywhere
  on the session page"*
- **E2E-7** *"going back from the session page returns to the project it was
  opened from"* (carried over)

---

## §10 — Negative controls to run, not reason about

Each is a deliberate one-line breakage, the suite run, the predicted failures
checked, and the file **restored by the reverse edit or from a copy taken before
the edit**. Never `git checkout`, never `git stash`: the work is uncommitted and
the stash stack is shared with other worktrees.

- **NC1** — in `buildCostSplit`, price cache write at 1.25 × input instead of the
  `cacheWrite1h` field. Predict: *"pins each category's amount…"*, *"prices cache
  write at the 1-hour rate…"* and the regression pin fail.
- **NC2** — scale the lines so Σ equals the measured cost. Predict: *"never
  scales the lines to a measured total"* and *"pins each category's amount…"*
  fail. The shares-sum assertion alone would pass, which is the point.
- **NC3** — drop the `≈` prefix in `CostBarRow`. Predict: both
  `cost-bar-row.test.tsx` prefix tests, *"marks every split amount with ≈…"* and
  E2E-2 fail.
- **NC4** — set the split bar's width to a constant `100%`. Predict: **only**
  E2E-3 fails; every jsdom test stays green. This is the proof the box test is
  load-bearing.
- **NC5** — make `buildCostSplit` return `kind: "ok"` for a model with no shipped
  row. Predict: the unpriced unit test and E2E-5 fail. Run it, because the real
  data cannot exercise this path at all (§3.2).
- **NC6** — remove the `onOpen !== null` guard on the chevron glyph. Predict:
  *"renders the chevron glyph only for a row with an open action"*, *"renders no
  chevron glyph on a model row"* and *"renders no chevron glyph on a split row or
  a request row"* fail.
- **NC7** — in `report-privacy.test.ts`'s retained tool-use test, delete the
  precondition assertion on the raw fixture text. Predict: the test still passes,
  demonstrating why the precondition is there; restore it. (This control proves
  the test cannot go hollow once the parser stops reading those blocks.)
- **NC8** — the NUL-byte scan:
  `rg -l --text --no-ignore --hidden --encoding none -e '\x00' src plugins scripts e2e test`,
  expecting **exactly** `test/fixtures/utf16le-lines.bin` and nothing else — that
  file is UTF-16LE and is the permanent, legitimate hit. Run it over this plan
  document too; it must print nothing for `docs/`.
- **NC9** — the translation-key reader sweep after stage B: for every remaining
  key, search `src/` and `e2e/` including plural bases and keys built inside
  template strings; and grep `String(` under `src/components/`, since a `String()`
  inside a `t()` placeholder type-checks, lints and breaks NFR-7 in German only.

**`check:no-fake`'s negative control is deliberately not re-run**: no fake module
changes shape this session, and the guard's shape is unchanged.

---

## §11 — Documents that become untrue

### `CLAUDE.md`

1. The `RequestRecord.usage` bullet: "S11's token-category table (which does read
   `usage`) and S16's recomputation table show DIFFERENT numbers for the same
   session on purpose" — both tables are gone. Replace with: `usage` token counts
   are computed into `CostTotals.tokens` for S19's export (US-7.1) and are
   **displayed nowhere** (US-3.1); the split and the own-price total read
   `ModelBreakdown` / `ModelTotal` only.
2. The `ModelPrice` bullet: "`ModelPrice` keeps six fields" and "`recompute.ts`
   still prices `cacheWrite5m` (its 5-minute bracket, until S16f)" — five fields
   now, no bracket. Keep and restate the rule that a `cacheWrite5m` value in a
   stored or imported file is ignored, never rejected.
3. The `Report` bullet: `folderGroups` and `byDay` / `byMonth` move from "no
   reader, deleted in S16f" to deleted, and the `bucketRows` sentence with them.
4. Architecture rule 9: the session page's contents, and the removal of the
   token-category, tool-usage and recomputation sections.
5. The testing section's references to `e2e/tool-usage.spec.ts` and
   `e2e/session-detail.spec.ts`.
6. The visual-system section: `CostBarRow` is now the row for five lists, and the
   chevron is rendered only for a row with an open action.

The same stale comments inside `src/model/prices.ts`, `src/model/recompute.ts`
and `src/model/default-prices.ts` must be rewritten in the same stage, not left
describing a bracket that no longer exists.

### `REQUIREMENTS.md`

US-3.2 and US-4.3 already carry their withdrawal notes. Check NFR-8's deviation
list **and** `CLAUDE.md`'s stack table together — that bookkeeping lives in two
files and updating only one leaves them disagreeing — although this session adds
and removes no dependency, so the expected outcome is "no change, verified".

### `MAP.md`

No change: its §4 describes what the log contains, not what we read from it
(§7.3).

### `ROADMAP.md`

S16f gets its status, its plan link, and the leftovers it discharges
(`project.missingPeriod` / `session.missingPeriod`, `detail.tokenShareNote`,
`byDay` / `byMonth`, `folderGroups`).

### `LEARNINGS.md` — one entry becomes wrong

The *"Reference tree constants"* entry reads "1,413,585,188 integer micro-USD,
150 sessions, 508 requests, 7 projects, **26 folder groups**". After this session
there are no folder groups to count. Suggested replacement for that clause: drop
"26 folder groups" and add "and 1,448,439,674 µUSD as the split at shipped list
prices with the 1-hour cache-write rate, i.e. +2.47 % over the measured total".
**Only the session orchestrator edits that file**, with the user's approval; the
implementer reports it upward instead.

Candidate new entry, for the orchestrator's judgement at the end of the session:
*"A regression pin deleted with its feature should be replaced, not just
removed."* The 5-minute bracket pin was the only real-data check on the whole
repricing arithmetic, and `recompute.ts` survives the feature it was written for;
deleting the pin silently would have left the module with no reference-data
coverage at all.

---

## §12 — Files

### Stage A — the session page

**Create**
- `src/model/cost-split.ts`
- `src/model/cost-split.test.ts`
- `src/components/session-page.tsx`
- `src/components/session-page.test.tsx`
- `e2e/session-page.spec.ts`

**Change**
- `src/components/cost-bar-row.tsx` — required `approximate`, widened testid
  unions, conditional chevron glyph
- `src/components/model-panel.tsx` — `{kind:"session"}` scope, `approximate={false}`
- `src/components/project-list.tsx`, `src/components/session-list.tsx` —
  `approximate={false}`
- `src/app.tsx` — render `SessionPage`; the §5.6 period-naming fix
- `src/i18n/de.ts`, `src/i18n/en.ts` — §6.1 and §6.2
- `src/styles/index.css` — the four new blocks of §7.5
- `src/components/cost-bar-row.test.tsx`, `project-list.test.tsx`,
  `session-list.test.tsx`, `model-panel.test.tsx`, `src/app.test.tsx`
- `e2e/fixtures/trees.ts` — the unpriced-model session (§7.6)
- `e2e/dual-cost.spec.ts` — the two assertions of §8's last row

**Delete already in stage A** — `e2e/session-detail.spec.ts` and
`e2e/tool-usage.spec.ts`. Both drive the old detail through the UI, which stage A
makes unreachable, so stage A could not end green with them. Carry the surviving
properties into `e2e/session-page.spec.ts` first (§8). Any `src/app.test.tsx` test
that reads the old detail moves in the same stage.

At the end of stage A the old `session-detail.tsx`, `recompute-panel.tsx`,
`tool-usage.ts`, `token-categories.ts`, `folderGroups`, `byDay` / `byMonth`, the
bracket and `cacheWrite5m` all still exist and are unreachable from the UI. Phase
6b sanctions that explicitly: the app stays usable and green after each session,
so some old parts live on for a stage or two.

### Stage B — the removal pass

**Delete** — §7.1, §7.2's modules, §7.3's fields, §7.5's styles and testids,
§6.3's keys. (The two old e2e specs already went in stage A.)

**Change**
- `src/model/report-types.ts` — `Report.folderGroups`, `byDay`, `byMonth`;
  `GroupLabel`'s folder member; `SessionRow.toolUses`; the five `TokenTotals`
  fields of §7.3; `CostTotals.subagentsSpawned`. Leave every `ModelTotal` field
  alone
- `src/model/report.ts` — folder grouping, the two `bucketRows` calls, `toolUses`
- `src/model/recompute.ts` — the bracket, the deviation and list-base fields, the
  stale header and the sentinel-key comment
- `src/model/prices.ts`, `src/model/default-prices.ts`,
  `src/model/price-table.ts` — `cacheWrite5m` (D4)
- `src/model/audit-types.ts`, `src/model/audit-parser.ts`, `src/model/totals.ts`
  — the tool counter and the five value groups of §7.3 (D5)
- `src/model/folder-grouping.ts` — the no-folder sentinel only
- `src/components/group-label.ts` — `groupLabelText`'s folder branch;
  `sessionFolderParts` untouched
- `src/model/report-privacy.test.ts` — §8's retained tool-use test with its
  precondition, and the new parser-tolerance test
- `src/model/default-prices.test.ts` — the two renames of §8
- `src/model/reference-distribution.test.ts` — drop the `folderGroups`,
  `toolUses` and bracket pins; add the split pin of §3.3
- `e2e/fixtures/trees.ts` — §7.6's deletions
- `CLAUDE.md`, `ROADMAP.md` — §11

**Type fallout, expected and licensed to touch unlisted files** —
`report.test.ts`, `recompute.test.ts`, `trend.test.ts`,
`period-comparison.test.ts`, `cost-basis.test.ts`, `audit-parser.test.ts`,
`totals.test.ts`, `output-tokens-trap.test.ts`, `state/app-state.test.ts`,
`settings-page.test.tsx`, `price-table-editor.test.tsx`, `prices.test.ts`,
`price-table.test.ts`, `price-store.test.ts`,
`services/tauri-empty-state.test.ts`, `services/reference-fs.test.ts`,
`e2e/prices.spec.ts`. Every hand-built `Report`, `SessionRow`, `AuditSession`,
`TokenUsage` and `ModelPrice` literal loses fields, and `tsc` will not pass
otherwise. **Grep each of those files for a trailing `as Report` / `as SessionRow`
/ `as ModelPrice`** — one such assertion opts a whole file out of the compiler
fan-out that catches incomplete literals.

---

## §13 — Exit

The same six checks as S16b §8, **run in full at the end of each stage**. They
divide into three groups that write to disjoint places, so the groups run
concurrently:

```bash
# group 1 — writes nothing
# (collect each exit status: a bare `wait` returns 0 even when one of them failed)
npm test > /tmp/s16f-test.log 2>&1 & a=$!
npm run lint > /tmp/s16f-lint.log 2>&1 & b=$!
npm run format:check > /tmp/s16f-format.log 2>&1 & c=$!
wait $a; echo "test $?"; wait $b; echo "lint $?"; wait $c; echo "format $?"
tail -n 15 /tmp/s16f-test.log /tmp/s16f-lint.log /tmp/s16f-format.log

# group 2 — writes dist/
npm run build && npm run check:no-fake

# group 3 — writes dist-e2e/ and playwright-report/
npm run test:e2e
```

Group 2 and group 3 may also run at the same time: `npm run build` emits `dist/`
and `check:no-fake` greps `dist/`, while `playwright.config.ts`'s
`webServer.command` is `npm run build:e2e && vite preview --outDir dist-e2e`,
which emits `dist-e2e/` and nothing else — the two output directories are
disjoint by design, precisely so that the `dist/` grep stays meaningful. Group 1
is safe beside both: `eslint.config.js` ignores `dist/**` and `dist-e2e/**`.

One caveat worth knowing rather than discovering: `.prettierignore` lists `dist`
but **not** `dist-e2e`. `prettier --check` passes over the current `dist-e2e/`
output, so the parallel form above is safe today; if `format:check` ever fails on
a `dist-e2e` path, the fix is the two-file edit (`.gitignore` **and**
`.prettierignore`), not reordering the commands.

All six must pass at the end of stage A and again at the end of stage B.

**Manual checks, not in CI**, against the local uncommitted reference data, at the
end of stage B:

- `npm run regression` — must pass with the **new** split pin of `1_448_439_674`
  µUSD, compared exactly. A mismatch is stop-and-report, not a re-pin.
- `npm run dev` with the period switched to "Alles": open a project, then a
  session, in both locales. Confirm the split's bars are visible and that the
  rows add up to a little more than the measured headline rather than to it
  exactly — that gap is the feature.
- Tab through the session page: the back link takes focus with a visible ring,
  and the split, model and request rows take none, because none of them is a
  control.
- Confirm no `›` appears on the Models tab of a project page.
