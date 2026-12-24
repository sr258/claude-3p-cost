# S16c — Pages instead of scope

Roadmap entry: `ROADMAP.md` → Phase 6b → S16c. Stories: US-2.1, US-2.2, US-2.3,
US-2.4. Depends on S16b. Approved by the user on 2026-12-24.

**Goal.** Where the user is decides what the figures cover.

---

## §0 — What this session is

`page` stops being a tab strip over one report and becomes a **location**:
start, a project (with its key), a session (with its id and the project it was
opened from), plus the existing price page until S16d. Project rows and
session rows open pages instead of expanding; each page links back. The model
breakdown becomes a tab on the start and project pages. The trend section
moves onto both pages unchanged until S16e. The existing session detail moves
onto the session page unchanged until S16f.

Removed: the scope dropdown and the per-row scope buttons, the grouping
toggle, all expansion state, the Models page and the Trend page.

### §0.1 The decisions taken with the user

| # | Question | Decision |
|---|---|---|
| D1 | What an open project/session page shows once a period change or a rescan removes its subject | **It stays.** A named missing state: back link, generic heading, the period control, one sentence, **no figures at all**. A wider period or a later scan fills the page again by itself. |
| D2 | Does the period control stay usable on the project and session pages | **Yes, on all three report pages.** US-5.1 wants the period visible at all times, and D1's state must not be a dead end. S16e may remove it from the session page when it builds the period menu. |
| D3 | Does the session page mark an archived or partially included session | **Yes**, badges beside the session heading, reusing the existing keys. Dropping them would delete information the list row already had. |
| D4 | Which part of a row opens its page | **The whole row, now.** One real `<button>` in the first cell whose hit area is stretched over the row by CSS. No `onClick` on `<tr>`. **No exceptions**: every pixel of the row navigates, including the badges and the folder text (see §4.2). |
| D5 | Tab semantics | **A real tablist**: `role="tablist"` / `role="tab"` / `role="tabpanel"`, `aria-selected`, `aria-controls`, roving `tabIndex`, Arrow-Left/Right and Home/End. S16a's precedent is "if you take the role, honour it", not "never take the role" — and unlike the four-page nav, these two panels genuinely are panels of one page. |
| D6 | Tab state | **One `reportTab` signal, reset to `"list"` by `openStart()` and `openProject()`** — including the back links, which call `openProject`. A project page must open on its session list; that is the whole point of clicking the row. |
| D7 | The `<tfoot>` total row | **Stays until S16e**, with the rest of the list shaping. It also carries the own-price and "excluded" rows that S16e removes in one piece. |
| D8 | Layout | **Option A**: back link above the heading, headline band, period control, tabs, panel, trend below. |
| D9 | Sizing | **One session**, over the 3–6 file guideline. Much of the count is deletion and changed test selectors; a split would mean rewriting five e2e specs twice. The review is larger. |
| D10 | "No data at all" vs "data exists, none in this period" | **Two different states.** The US-1.1 empty state is for genuinely no data; an empty bounded period keeps the page, the heading and the period control and says so in one sentence (§4.3). |

### §0.2 LEARNINGS entries that shaped this plan

- *A testid is one app-wide namespace.* Every new testid in §5 was grepped
  across `src/` and `e2e/` before being chosen.
- *Optional props are how a plan's test silently goes unwritten.* `onOpen` and
  `showFolder` are **required** props, so the call-site fan-out forces the
  component tests to exist.
- *Amending a test because a fallback changed its inputs can silently delete
  the coverage the test existed for.* §7.3 names the property every deleted
  test guarded and where that property now lives.
- *A new architecture rule in `CLAUDE.md` is a claim that needs a test.* Each
  rule written in §8 has a named test in §7.
- *`hasAttribute("onclick")` is vacuous in Preact.* The row's click behaviour
  is asserted behaviourally with a real mouse click in Playwright, never as a
  DOM-shape claim.
- *`@testing-library/preact`'s `render` is `act`-wrapped; a raw DOM `.click()`
  is not.* Focus-after-navigation assertions go through `fireEvent` and
  `waitFor`.
- *A test file that renders the whole app inherits every child's async side
  effects.* `src/app.test.tsx` keeps its never-settling scan mock.
- *When hidden text lands inside an element an exact-equality assertion reads,
  the fix is a `visibleText()` helper, not `toContain`.*
- *A CSS class defined for markup that was never written is invisible to every
  check in the exit set.* Every class added in §4 is grepped back out of the
  components before the session is called done.
- *`String(n)` inside a `t()` placeholder breaks NFR-7 in German only.* Every
  count in a new key goes through `tNumber`.
- *A quoted English string in an end-to-end assertion is the translated-text
  trap in its easiest disguise.* Expected strings are derived from the
  catalogue or from `formatCurrency`.
- *`localZoneOffset` in an end-to-end test means the CI machine's zone.* No new
  date assertions in any spec.
- *Preact keeps `false` for `data-*` and `aria-*` and drops it elsewhere.* Both
  `aria-selected` branches are asserted.
- *`CostTotals` carries no session count, so any "total sessions" figure is
  derived.* The start page's count is `report.sessions.length`, a project
  page's is `group.sessionCount`; neither is ever a re-sum of visible rows.
- *A real-data pin cannot prove a guard that is inert on that data.* The
  session-id uniqueness pin over `reference-material/` is paired with a
  synthetic duplicate fixture.
- *Verify a fixture's "makes the wrong implementation fail" property by
  breaking the implementation.* Applies to the `byGroupKey` collision fixture
  in §3.3.

---

## §1 — Out of scope

Deferred to **S16e**: the period menu; the headline's month-over-month
comparison; the hand-rolled column chart that replaces the trend section and
its day/month switch; lists reduced to name, bar and cost; the two sort orders
(cost / newest first); the first eight sessions with "show all"; the gap
sentences below the list; removal of the second cost column, the recomputation
note and the `<tfoot>` total row; the "Alles" action offered from an empty
period.

Deferred to **S16d**: the settings page; removal of the navigation bar, the
language switcher in the app bar and the status bar; the price table's own
rework.

Deferred to **S16f**: the real session page (the estimated cost split, the
request list with bars); removal of the token-category table, tool usage and
the recomputation panel; deletion of the now-unused folder-grouping model
code, tool counting in the parser and the bracket in `recompute.ts`.

**Note, not scheduled anywhere:** US-2.3's optional *"A readable name such as
'Opus 5 (1M context)' may be shown if the exact model string is available on
hover"*. It is a `MAY`, no session owns it, and this plan does not build it.
Flagged here so the roadmap can place it or drop it deliberately.

**Not fixed here:** `SessionRow` has no unique row key (§3.4). This session
contains the consequences; giving the type a real key belongs to S16f or S19.
A failed scan still has no user-visible explanation beyond the empty state;
that surface belongs to S16d's problem list and S21.

---

## §2 — Acceptance criteria

### §2.1 Satisfied by this session

**US-2.1** — the start page leads with the total cost of the active period and
the number of sessions, and the headline is that total (the `<tfoot>` total
row is a duplicate that S16e removes, D7); projects are listed cost-descending;
**clicking a row opens the project page** — the whole row, D4; amounts are
formatted for the active locale; the first meaningful number is on screen
within two seconds.

**US-2.2** — the project page has the start page's layout (headline, list,
trend section as the stand-in chart until S16e); **a link leads back to all
projects**; an untitled session shows its directory id as its title; archived
and partially included sessions are marked by text, on the list row *and* on
the session page (D3); **clicking a row opens the session page**; the active
period and the sort order survive moving between pages.

**US-2.3** — the model breakdown is **a tab beside the project list on the
start page and beside the session list on the project page, covering exactly
what that page covers, and is not a page of its own**; cost and share come
from `modelUsage`; variants stay distinct; unattributed cost has its own row;
the session page lists cost per model when the session used more than one.

**US-2.4** — on the "(no project)" page every session row **names its
connected folder**, from `resolvedFolderKinds[].display` with the
`userSelectedFolders` fallback that `FolderRef` already encodes; folder names
are basenames with the full path on hover only; a session with no connected
folder shows no folder text; network drives are marked; there is no grouping
by folder anywhere in the UI.

**US-5.1** (carried, not re-opened) — the period remains visible at all times
and now also on the project and session pages (D2); an empty bounded period
says so instead of showing a bare zero or an empty-data screen (D10, §4.3).

### §2.2 Explicitly deferred, per criterion

| Criterion | Deferred to |
|---|---|
| US-2.1 "each row shows exactly the project, its number of sessions, a bar proportional to its cost, and its cost" | S16e |
| US-2.1 "the list has no total row" | S16e (D7) |
| US-2.2 "the project page has … chart" — as the sketch's column chart | S16e (the trend section stands in) |
| US-2.2 "each session row shows the title, the date of its last activity, a bar …, and its cost" — the bar, and the column reduction | S16e |
| US-2.2 "sorted by cost, switchable to newest first; there is no other sort order" | S16e (today's five-column sort stays) |
| US-2.2 "the first eight sessions are shown, with an action that shows all of them" | S16e |
| US-2.3 "a readable name … on hover" | unscheduled (§1) |
| US-3.1 the session page's own content | S16f |

---

## §3 — Model and state

### §3.1 `src/state/app-state.ts`

```ts
export type Page =
  | { readonly kind: "start" }
  | { readonly kind: "project"; readonly projectKey: string }
  | { readonly kind: "session"; readonly sessionId: string; readonly projectKey: string }
  | { readonly kind: "prices" };

export const page: Signal<Page>;

/** Stable string identity of a location, for the focus effect and for tests. */
export function pageKey(p: Page): string;

export function openStart(): void;                      // resets reportTab to "list"
export function openProject(projectKey: string): void;  // resets reportTab to "list"
export function openSession(sessionId: string, projectKey: string): void;
export function openPrices(): void;

export type ReportTab = "list" | "models";
export const reportTab: Signal<ReportTab>;
export function setReportTab(next: ReportTab): void;
```

`projectKey` is carried on the session location so that "back" is a structural
up-link rather than a history stack: it is always known (we navigated from
that project page), it is still available when the session itself has
vanished, and it keeps `page` free of translated text. The back link does not
*blindly* use it — see §3.4.

`openProject` resets the tab whether it is reached forward from a row or
backward from a session page (D6, §1 of the resolutions). That is
observationally harmless — a session row is only reachable from the list tab,
so the tab being reset is the tab the user left — and it keeps one code path
for "open a project page".

**Deleted from this module**: `Grouping`, `grouping`, `setGrouping`,
`expandedGroups`, `toggleGroup`, `expandedKeysFor`, `expandedSessions`,
`toggleSession`, `expandedSessionKeysFor`, `selectedGroups`,
`selectedGroupKey`, `toggleGroupScope`, `clearGroupScope`, `setGroupScope`,
`setPage`, the private `prefixedKey`.

**Deliberately untouched**, so they survive both navigation and a rescan:
`rangePreset`, `customFromDay`, `customToDay`, `sessionSortField`,
`sessionSortDirection`, `trendGranularity`, every price signal, and `locale`.
`runScan()` still writes none of them, and `setLocale` still writes only
`locale` and its store (§7.1's language-switch tests).

### §3.2 `src/model/report.ts` — `findSession`

```ts
export type SessionLookup =
  | { readonly kind: "one"; readonly session: SessionRow }
  | { readonly kind: "none" }
  | { readonly kind: "ambiguous"; readonly count: number };

export function findSession(
  sessions: readonly SessionRow[],
  sessionId: string,
): SessionLookup;
```

Pure, no clock, no i18n. Three-way rather than `SessionRow | null` because
`sessionId` is **not** a unique key — see §3.4.

### §3.3 `src/model/recompute.ts` — the `byGroupKey` collision (a live bug)

`recomputeReport` fills `byGroupKey` from `report.projectGroups` and then from
`report.folderGroups` (`recompute.ts:450-456`). `projectKey({kind:"none"})`
and `NO_FOLDER_KEY` are **the same string** `"\u0000none"`
(`project-assignment.ts:42`, `folder-grouping.ts:12`), so the folder loop
overwrites the no-project bucket. Today that means the overview's "(no
project)" row already shows the *no-folder* group's own-price figure whenever
the two differ; `recompute.test.ts:424-425` uses two distinct keys and cannot
catch it. The project page reads exactly this map for its headline.

**Fix:** delete the `folderGroups` loop. Nothing reads folder group keys after
this session, and S16f deletes folder grouping outright. Pinned by a fixture
in which the no-project and no-folder buckets hold different sessions, so the
two figures differ — verified by breaking the implementation (restoring the
loop) and watching the test fail, per LEARNINGS.

`folderGroups` itself, `folder-grouping.ts` and the folder branch of
`groupLabelText` all stay; only the recompute keying goes.

### §3.4 `sessionId` is not unique — evidence

- `src/services/discovery.ts:118-131` pushes one entry per directory
  containing `audit.jsonl`, with `sessionId: pathBasename(dirPath)` — the bare
  directory name, across every root, account and profile. No de-duplication:
  the only `Set`s in the file are `SKIP_NAMES` (line 56) and the account-count
  set (line 208).
- `src/model/audit-parser.ts:203` — `sessionId: sessionIdFromCwd(cwd) ??
  sourceId`. `sessionIdFromCwd` strips `local_` and takes the first hyphen
  segment, so two *different* directories whose manifests point into the same
  session folder also collapse onto one id. `CLAUDE.md` already records two
  real collisions of this shape in the reference data, handled at the manifest
  index with first-wins plus a `duplicate-session-key` problem; the session
  rows have no such guard.
- `src/services/scan.ts:111` — `resolved.push(...)` unconditionally, once per
  discovered directory.
- `src/model/report.ts:195-280` — rows are sorted by `(cost desc, sessionId
  asc)` and grouped by project key; nothing collapses or flags a repeated id.
  Two rows sharing an id both appear in `report.sessions` and in their group.
- Same class of defect as §3.3: `recomputeReport`'s `bySessionId`
  (`recompute.ts:444-447`) silently keeps only the last of two rows sharing an
  id.

A page keyed on an id could therefore show one session's figures under
another's title — the worst class of bug this app can have. The containment is
`findSession`'s `"ambiguous"` result and its own page state (§4.4), which
never shows the wrong session's money. No `SessionRow` field is added, nothing
from `discovery` is plumbed into the report (`rootPath` is an absolute path and
must not reach `SessionRow` — NFR-6), and no identity is introduced that a
rescan or a period change can shift.

This is reported upward for `LEARNINGS.md` at the end of the session.

---

## §4 — Behaviour at the page boundaries

### §4.1 Layout (D8)

```
┌──────────────────────────────────────────────────────────┐
│ Claude3PCost            [DE] [EN]              v0.1.0    │
├──────────────────────────────────────────────────────────┤
│  Costs   Prices                              (nav bar)   │
├──────────────────────────────────────────────────────────┤
│  ‹ All projects                            [back-link]   │
│  Website relaunch                   <h1 tabindex=-1>     │
│                                                          │
│    1,413.58 USD                                          │
│    Website relaunch · September 2026 · 12 sessions        │
│    ≈ 1,201.40 USD at your own prices                     │
│                                                          │
│  Period [ This month ▾ ]  from [      ] to [      ]      │
│                                                          │
│  ┌──────────┬────────┐                                   │
│  │ Sessions │ Models │            (role=tablist)         │
│  ├──────────┴────────┴──────────────────────────────┐    │
│  │ Title            Req   Cost     Dur   Last act.  │    │
│  │   Rewrite copy    14   412.90   1h02  21 Sep     │    │
│  │   Migrate blog     9   301.22   0h44  19 Sep     │    │
│  └──────────────────────────────────────────────────┘    │
│                                                          │
│  Trend          ( Day | Month )                          │
│  …existing trend table, unchanged…                       │
└──────────────────────────────────────────────────────────┘
```

The start page is the same, with `overview.heading` as its `<h1>`, no back
link, the `GapIndicators` strip (start-page-only, as today) and the
`Projects | Models` tab pair.

The trend section sits **below** the tab panel on both report pages and is
rendered under both tabs: it covers the page, not the tab. Below rather than
above because it is a wide table until S16e turns it into the compact chart;
above the list it would push the list off-screen.

### §4.2 The whole row navigates (D4), and what that costs

One real `<button>` in the first cell. Its hit area is stretched over the row
by a pseudo-element, and **everything that was in the first cell moves inside
the button** — the title or directory id, the archived badge, the partial
badge, and (on the no-project page) the folder text:

```css
.overview-table tbody tr,
.session-table tbody tr { position: relative; }

/* The button itself must NOT be positioned: `inset: 0` has to resolve
   against the <tr>, not against the button's own box. */
.c3p-btn--row::after { content: ""; position: absolute; inset: 0; }

/* The ring must trace the hit area, not the label box. */
.c3p-btn--row:focus-visible { outline: none; }
.c3p-btn--row:focus-visible::after {
  /* The tokens of the global rule (index.css:174). There is no combined
     focus-ring token; an undefined one would silently remove the ring. */
  outline: var(--c3p-focus-width) solid var(--c3p-focus);
  outline-offset: -2px;
}

/* Descendants that carry hover text must be raised above the overlay, or the
   overlay wins hit-testing and the title never appears. Because they are
   INSIDE the button, a click on them still bubbles to it and still
   navigates. */
.session-table__partial,
.session-table__folder { position: relative; z-index: 1; }

/* Above those raised spans: at an equal z-index the later tbody would paint
   its badges over the sticky header while scrolling. */
.overview-table thead th,
.session-table thead th { z-index: 2; }
```

`.c3p-btn--row` **replaces** `.c3p-btn--disclosure` in the variant set: with a
row-wide overlay the old name would be actively misleading. `CLAUDE.md`'s
variant list and S16b plan §7's named test move with it — three call sites.

Two consequences to be explicit about.

1. **The accessible name comes from content, not from an `aria-label`.** The
   button contains the title (or the directory id), then the badges, then the
   folder text, which reads sensibly as a name. `overview.openGroup` and
   `session.open` from the earlier draft are therefore **not added**. The
   folder's absolute path stays in a `title=` attribute on a descendant
   `<span>`: a descendant's `title` does not contribute to an ancestor's name
   from content, and attribute values are not part of `textContent`, so the
   path reaches neither — asserted on both surfaces in §7.2.
2. **Two tooltips outside the first cell are lost for one session.** The
   own-price cell's `overview.costNotComputableTitle` and
   `cell-cost-own-partial`'s excluded-sessions `title` sit in a later `<td>`,
   under the overlay. Raising them would mean a click on them does not
   navigate, which contradicts "no exceptions"; moving them into the button is
   impossible, they belong to another column. Accepted knowingly:
   `cell-cost-own-partial` already carries the same sentence in a
   `visually-hidden` span, so assistive technology keeps it, and the
   `col-cost-own` header carries a visually-hidden explanation of the column.
   S16e removes that whole column. No other `<td>` in either list carries a
   `title` (checked across `overview-table.tsx` and `session-table.tsx`); the
   only remaining ones are in `<thead>`, outside any row.

The project list's label cell has no titled content once the folder grouping
leaves the UI: `groupLabelText` only produces part titles for a *folder*
label, and the project list now only ever receives project labels.

Four checks no unit test can see, to be run and recorded by the implementer
(§9.2).

### §4.3 Scan states, and the two kinds of "nothing here" (D10)

The branch order on every report page, outermost first. (1) and the fallback
of (2) are today's branches, unchanged.

1. **`report === null`** → the scanning indicator (when `scanState ===
   "scanning"`) plus `EmptyState`. Covers first mount, the window before the
   first partial report, and a failed scan with no report. No heading, no
   back link, no figures.

2. **`report !== null && report.projectGroups.length === 0`** — split in two:

   ```ts
   const emptyPeriod =
     report.projectGroups.length === 0 &&
     !isAllTime(report.range) &&
     report.excluded.sessions > 0;
   ```

   - `emptyPeriod && scanState !== "scanning"` → the **empty-period state**.
     The start page keeps `overview.heading`, the period control and the gap
     strip, and shows one sentence (`start.emptyPeriod`) in place of the
     headline, the tabs and the list — **no headline figure**. A project or
     session page shows its back link, its generic heading, the period control
     and its normal missing message (§4.4).
   - `emptyPeriod && scanState === "scanning"` → heading, back link where
     applicable, the period control and the `scan.running` line. No message,
     no figures.
   - otherwise → `EmptyState` (plus the scanning indicator) — US-1.1's
     no-data, no-roots and error surface, untouched.

3. **`report.projectGroups.length > 0`** → the page body. Only inside this
   branch does the subject lookup happen (§4.4).

**Why `report.excluded.sessions > 0` is the predicate.** It is computed in
`buildReport` from the *unfiltered* rows — `report.ts:231-242` counts every row
the range dropped — so it does not depend on filtered rows at all. It is `0`
under `ALL_TIME` by construction, so all-time-with-no-groups stays
`EmptyState`, as required. It is `0` when there is genuinely no data, and it
is `0` when every discovered session failed to parse, so neither case can
produce the misleading "no cost in this period". And because a row is only
dropped when it has zero in-range requests, "no groups at all" plus
"`excluded.sessions > 0`" is exactly "rows existed and the period removed every
one of them".

*Rejected alternative:* `discovery.value.sessions.length > 0`. It is also
unfiltered, but it fires when every discovered directory was unreadable — the
truth there is "unreadable", not "not in this period" — and it drags the
`discovery` signal into a branch that is otherwise a pure function of the
report.

**Failed scans.** `scanState === "failed"` with no report falls into branch
(1), exactly as today. A failure *after* a successful scan leaves the previous
report in the signal, and the pages render normally from it; neither the
missing state nor the empty-period state can be reached by a failure alone,
because both require a report. No new failure surface is added here (§1).

### §4.4 The missing state (D1) and the ambiguous state

Inside branch (3), a project or session page looks its subject up:

- project: `findGroup(report.projectGroups, page.projectKey)`
- session: `findSession(report.sessions, page.sessionId)`

The **heading** of a page whose subject has no name available is the neutral
`project.heading` / `session.heading`, never the missing message. That is what
keeps the mid-scan window quiet: with the generic heading in place, nothing
alarming can flash and then vanish — only the sentence below it appears, and
only once the scan has finished.

The **missing state** (`subject absent && scanState !== "scanning"`) renders
the back link, the generic heading, the period control and one sentence — and
nothing else. No headline band, no tabs, no list, no trend. Which sentence
depends on whether `rangeLabel(report.range)` is `null`, so that the wording is
true whether the cause was the period, a rescan, or both, and under all-time
as well:

- bounded period → `project.missingPeriod` / `session.missingPeriod`
- all time → `project.missingAll` / `session.missingAll`

While `scanState === "scanning"` and the subject is absent, the page shows the
back link, the generic heading, the period control and the `scan.running`
line — the partial reports `onPartial` emits are prefix views, so a project
the scan has not reached yet is legitimately absent for a moment.

The **ambiguous state** (`findSession` → `"ambiguous"`) replaces the missing
sentence with `session.ambiguous`, carrying the count through `tNumber`. It is
shown whatever the scan state, because an ambiguous id is a property of the
data, not of scan progress.

**Zero cost is not absence.** The lookups key on membership in
`report.projectGroups` / `report.sessions`, never on a figure. Under a bounded
range `buildReport` drops only rows with `totals.requests === 0`, and under
`ALL_TIME` nothing is dropped at all — so a project whose cost is zero but
which has sessions, and a session whose cost is zero but which has requests,
both get real pages showing `0.00 USD`. Pinned in §7.1.

### §4.5 The back link after a rescan moved the session

The live session wins; the carried key is the fallback:

```ts
const backKey = live.kind === "one" ? projectKey(live.session.project) : openPage.projectKey;
```

The link must lead to a page that actually contains the row being looked at; a
carried key pointing at the project that *used* to own the session would land
on a list the session is not in — worse than a wrong name. The carried key is
still needed when the live session is gone, so that the missing state offers a
way back.

The link text is `nav.backToProject` with `{name}` = `groupLabelText(group
.label).text` when that group is in the report, and the generic
`project.heading` (`‹ Project` / `‹ Projekt`) when it is not. Never a stale or
invented name, and no translated name is stored in `page`.

### §4.6 US-2.4 — the folder on a project-less session's row

```
│ Title                                      Req    Cost   │
│   Rename photo archive   Folder: Documents   3   12.40   │
│   0a7f3c91               Folder: notes [Network drive]   │
│   Travel plan                                1    4.10   │
     ^ untitled → directory id     ^ no connected folder → no folder text
     "Documents"/"notes" are basenames; the absolute path is the span's
     title= attribute ONLY — never a visually-hidden copy (NFR-6).
```

The folder text is rendered only when `showFolder` is true, which `app.tsx`
sets when the open project's key is `projectKey({ kind: "none" })` — US-2.4
scopes this to the "(no project)" page. A session whose `folder.kind` is
`"none"` renders nothing at all, not a "No folder" label.

---

## §5 — Files

### §5.1 Created

| File | What |
|---|---|
| `src/components/report-tabs.tsx` | The APG tablist (D5). |
| `src/components/report-tabs.test.tsx` | Its tests. |
| `e2e/folders.spec.ts` | US-2.4's folder display, inheriting `grouping.spec.ts`'s NFR-6 hover property. |

### §5.2 Changed — production

| File | Change |
|---|---|
| `src/state/app-state.ts` | §3.1. |
| `src/app.tsx` | Routing over the four locations, back links, §4.3's branch order, §4.4's states, the tabs, the trend on both report pages, focus keyed on `pageKey`. |
| `src/components/overview-table.tsx` | The project list. Props lose `grouping`, `expandedKeys`, `onToggle`, `selectedKey`, `onSelect`, `expandedSessionKeys`, `onToggleSession`, `sortField`, `sortDirection`, `onSort`; gain **required** `onOpen: (projectKey: string) => void`. The first-cell disclosure becomes the row-open button (§4.2); the scope button, the nested `SessionTable` row and the folder column header go. `<tfoot>` stays (D7). |
| `src/components/session-table.tsx` | The session list. Loses `expandedSessionKeys`, `onToggleSession` and the disclosure column; gains **required** `onOpen: (sessionId: string) => void` and **required** `showFolder: boolean`. Title, archived badge, partial badge and folder text all move inside the row-open button (§4.2). Keeps the sort headers and the untitled→id rule. |
| `src/components/group-label.ts` | New pure export `sessionFolderParts(folder: FolderRef): readonly GroupLabelPart[]`, returning `[]` for `kind: "none"`. |
| `src/components/headline-total.tsx` | `grouping` prop removed; `sessionCount: number \| null` (null omits the slot, for the session page). |
| `src/components/context-bar.tsx` | Reduced to `{ range }` (D2). Kept rather than deleted: it owns `.context-bar`'s layout, which S16e replaces wholesale with the period menu. |
| `src/components/app-nav.tsx` | Two items (`overview` → start, `prices`); the `page` prop becomes `section: "report" \| "prices"`, so start, project and session all mark "Costs" current. The bar itself goes in S16d. |
| `src/model/report.ts` | §3.2's `findSession`. |
| `src/model/recompute.ts` | §3.3's deletion. |
| `src/styles/index.css` | §4.2's rules; `.grouping-toggle*`, `.context-bar__scope`, `.scope-select` and `.session-table__scroll` removed; `.page-back`, `.report-tabs*`, `.session-table__folder`, `.page-missing` added. The comment at `index.css:435-441` calling `.session-table`'s sticky header "inert" becomes false — with the nested panel gone the table is a top-level block and the header sticks to the page viewport. Update it. |
| `src/i18n/de.ts`, `src/i18n/en.ts` | §6. |
| `CLAUDE.md` | §8. |

Unchanged on purpose: `ModelPanel` (its existing `scope` prop already
expresses "all" vs "this group"), `TrendSection`, `SessionDetail`,
`GapIndicators`, `DateRangeFilter`, `PriceTableEditor`, `EmptyState`,
`StatusBar`, `range-label.ts`.

### §5.3 Changed — tests

`src/app.test.tsx`, `src/state/app-state.test.ts`,
`src/components/overview-table.test.tsx`, `session-table.test.tsx`,
`context-bar.test.tsx`, `headline-total.test.tsx`, `app-nav.test.tsx`,
`group-label.test.ts`, `src/model/report.test.ts`, `recompute.test.ts`,
`reference-distribution.test.ts`, `e2e/navigation.spec.ts` (rewritten),
`e2e/drilldown.spec.ts` (rewritten), `e2e/overview.spec.ts`,
`e2e/session-detail.spec.ts`, plus selector-only edits in
`e2e/date-range.spec.ts`, `e2e/dual-cost.spec.ts`, `e2e/tool-usage.spec.ts`,
`e2e/trend.spec.ts`.

Expect fallout in test files this plan does not name: making `onOpen` and
`showFolder` required fans out into every hand-built props literal
(LEARNINGS — expected, not scope creep).

### §5.4 Deleted

| File | |
|---|---|
| `src/components/grouping-toggle.tsx`, `grouping-toggle.test.tsx` | The grouping radio group. |
| `src/components/scope-select.tsx`, `scope-select.test.tsx` | The context bar's scope `<select>`. |
| `e2e/grouping.spec.ts` | §7.3 re-homes its surviving properties. |

### §5.5 New testids

Grepped across `src/` and `e2e/` first: `group-open`, `session-open`,
`back-link`, `report-tabs`, `tab-list`, `tab-models`, `tabpanel`,
`page-missing`, `page-empty-period`, `session-folder`, `page-badges`.
Retained: `group-row`, `session-row`, `page-heading`, `headline-*`,
`context-bar`, `scan-running`.

---

## §6 — Translation keys

Both catalogues complete; `de.ts` is the source of truth, `en.ts` is
`as const satisfies Record<TranslationKey, string>`; key parity is enforced by
`tsc` alone. Keys go in alphabetical position, as in the existing files.

### §6.1 Added

| Key | EN | DE |
|---|---|---|
| `nav.backToProjects` | `‹ All projects` | `‹ Alle Projekte` |
| `nav.backToProject` | `‹ {name}` | `‹ {name}` |
| `tabs.label` | `View` | `Ansicht` |
| `tabs.projects` | `Projects` | `Projekte` |
| `tabs.sessions` | `Sessions` | `Sitzungen` |
| `tabs.models` | `Models` | `Modelle` |
| `project.heading` | `Project` | `Projekt` |
| `session.heading` | `Session` | `Sitzung` |
| `project.missingPeriod` | `This project has no recorded cost in {period}. Choose a different period, or go back to all projects.` | `Für dieses Projekt sind in {period} keine Kosten erfasst. Wählen Sie einen anderen Zeitraum, oder kehren Sie zu allen Projekten zurück.` |
| `project.missingAll` | `This project is not in the current data. Go back to all projects.` | `Dieses Projekt ist in den aktuellen Daten nicht enthalten. Kehren Sie zu allen Projekten zurück.` |
| `session.missingPeriod` | `This session has no recorded cost in {period}. Choose a different period, or go back to the project.` | `Für diese Sitzung sind in {period} keine Kosten erfasst. Wählen Sie einen anderen Zeitraum, oder kehren Sie zum Projekt zurück.` |
| `session.missingAll` | `This session is not in the current data. Go back to the project.` | `Diese Sitzung ist in den aktuellen Daten nicht enthalten. Kehren Sie zum Projekt zurück.` |
| `session.ambiguous` | `{count} session folders share this ID, so the app cannot tell them apart. Go back to the project and check the list.` | `{count} Sitzungsordner haben dieselbe ID; die App kann sie nicht unterscheiden. Kehren Sie zum Projekt zurück und sehen Sie in der Liste nach.` |
| `start.emptyPeriod` | `No cost is recorded in {period}. Choose a different period to see your costs.` | `Für {period} sind keine Kosten erfasst. Wählen Sie einen anderen Zeitraum, um Ihre Kosten zu sehen.` |
| `session.folderLabel` | `Folder:` | `Ordner:` |

`{period}` is always `rangeLabel(report.range)` — the same string the headline
shows, never hand-built. `{count}` always goes through `tNumber`.

No `overview.openGroup` / `session.open`: the row button's accessible name
comes from its content (§4.2).

### §6.2 Removed

`nav.models`, `nav.trend`, `models.heading`, `models.clearScope`,
`models.selectScope`, `trend.clearScope`, `overview.expandGroup`,
`overview.collapseGroup`, `overview.groupByProject`, `overview.groupByFolder`,
`overview.groupingLabel`, `overview.columnFolder`, `scope.label`,
`scope.rowButton`, `scope.allFolders`, `session.columnDisclosure`,
`detail.expandSession`, `detail.collapseSession`.

Kept: `overview.heading`, `overview.noProject`, `overview.noFolder`,
`overview.networkDrive`, `scope.allProjects`, `models.scopeLabel`,
`trend.heading`, `trend.scopeLabel`, `session.archived`, `session.partial`,
`session.partialTitle`.

---

## §7 — Tests, by name

### §7.1 Unit

`src/state/app-state.test.ts`
- "openProject stores the project key and resets the report tab to list"
- "openProject resets the report tab whether it is a forward navigation or a back link"
- "openSession stores the session id and the project it was opened from"
- "openStart resets the report tab but leaves the period, the sort and the trend granularity alone"
- "runScan does not touch the page, the period or the sort" *(extends the existing rescan test)*
- "setLocale leaves the page, the report tab and the period untouched"
- "pageKey distinguishes two projects and two sessions"

`src/model/report.test.ts`
- "findSession returns one for a unique id"
- "findSession returns none for an unknown id"
- "findSession reports the count when two rows share an id" *(synthetic duplicate fixture — a real-data pin cannot prove a guard that is inert on the real data)*

`src/model/recompute.test.ts`
- "byGroupKey's no-project entry is the no-project group's recomputation, not the no-folder group's" *(fixture engineered so the two figures differ; verified by restoring the deleted loop and watching it fail)*

`src/model/reference-distribution.test.ts`
- "every session id in the reference tree is distinct" *(the real-data companion to the synthetic duplicate above)*

`src/components/report-tabs.test.tsx`
- "renders the list tab selected by default"
- "aria-selected is 'false' on the inactive tab and 'true' on the active one" *(both branches — Preact keeps `false` for `aria-*`)*
- "ArrowRight moves selection to the next tab and ArrowLeft back"
- "Home and End select the first and last tab"
- "the selected tab is the only one in the tab order"
- "the panel is referenced by aria-controls and labelled by its tab"

`src/components/overview-table.test.tsx`
- "a row's open button calls onOpen with the group key"
- "no row renders a disclosure or a scope control"
- "the row's open button carries the row-overlay class" *(the grep-level half of §4.2; the visual half is §9.2)*
- "the open button has no aria-label, so its name comes from its content"

`src/components/session-table.test.tsx`
- "a row's open button calls onOpen with the session id"
- "an untitled session's button is named by its directory id"
- "the archived and partial badges are inside the row's open button"
- "showFolder false renders no folder text even for a session that has one"
- "showFolder true renders the folder basename and keeps the absolute path out of the button's textContent" *(uses `visibleText()`, not `toContain`)*
- "the folder path is on a title attribute and is not part of the button's accessible name" *(no `aria-label` on the button, and the path appears in no descendant's text — the DOM-level half; Playwright checks the computed name in §7.2)*
- "a network-drive folder carries the badge"
- "a session with no connected folder renders no folder element"

`src/components/group-label.test.ts`
- "sessionFolderParts returns no parts for a session with no folder"
- "sessionFolderParts exposes the full path as a title and the basename as text"

`src/components/headline-total.test.tsx`
- "omits the session-count slot when sessionCount is null"

`src/components/app-nav.test.tsx`
- "the Costs item is current on the start, project and session pages"

`src/app.test.tsx`
- "clicking a project row opens that project's page"
- "clicking a session row opens that session's page"
- "the project page's back link returns to the start page"
- "the session page's back link returns to the project it was opened from"
- "back from a session opens its project page on the list tab" *(tab set to `models` first, so the reset is observable)*
- "focus moves to the new page's heading on navigation and not on first mount" *(extends the existing pair; `fireEvent` + `waitFor`)*
- "a project page whose group is absent from the report shows the missing state and no cost figure"
- "a session page whose session is absent shows the missing state and no cost figure"
- "an ambiguous session id shows the ambiguous state and no figures"
- "the missing message is the all-time wording under ALL_TIME and the period wording under a bounded range"
- "the session page's back link follows the session's current project, not the one it was opened from"
- "the back link falls back to the carried project key when the session is gone"
- "the back link is named generically when its target project is absent from the report"
- "a project page shows the empty state, not the missing state, before the first report exists"
- "a project page shows the empty state, not the missing state, when the scan finished with no groups and nothing was excluded"
- "a rescan does not show the missing state for an open project the partial report has not reached yet" *(partial report lacking the group with `scanState = "scanning"`, then the full report; the missing text must never have been rendered)*
- "an empty bounded period keeps the start page's heading and period control and shows one sentence instead of a figure"
- "an empty bounded period shows the missing state on a project page and on a session page"
- "a bounded period over genuinely empty data shows the empty state, not the empty-period sentence"
- "a project with zero cost but a session shows its page, not the missing state"
- "a session with zero cost shows its page, not the missing state"
- "the project page's figures come from the group and the start page's from the report"

### §7.2 End-to-end

Every assertion on a role, a `data-testid`, an attribute, or a value derived
from the catalogue or `formatCurrency`. No new date assertions.

`e2e/navigation.spec.ts` (rewritten — the roadmap's exit)
- "start to project to session and back twice returns to the start page"
- "the active period survives every step of that round trip"
- "the session sort order survives a trip to a session page and back"
- "focus lands on the new page's heading at each step"
- "switching to the Models tab scopes the breakdown to the open project"
- "the tab returns to the list when another project is opened"
- "a language switch keeps the open project page, the selected tab and the period" *(a **named** project — the no-project bucket's label is translated; the language switcher clicked positionally; the period asserted by the range control's preset **id**, not its label)*
- "an empty period on a project page shows the message, and restoring the period shows the project again"

`e2e/drilldown.spec.ts` (rewritten)
- "opening a project shows its sessions in cost-descending order"
- "a mouse click on a row's cost cell opens the page" *(a real click at the cell's centre — jsdom cannot see the overlay, so this claim can only live here)*
- "sorting by title ascending reorders the session rows"
- "an archived session carries the archived badge"
- "the row's open button is reachable and operable by keyboard"

`e2e/folders.spec.ts` (new)
- "a session on the no-project page names its folder as a basename"
- "the full folder path is a title attribute and never visible row text"
- "the folder path is not part of the row button's accessible name" *(`toHaveAccessibleName` against a string built from the catalogue, which proves the path's absence by exactness)*
- "a click on the folder text opens the session page, and the title is still there"
- "a click on the partial badge opens the session page, and the title is still there"
- "a network-drive folder carries the badge"

`e2e/overview.spec.ts` — unchanged assertions plus the gap-indicator test
inherited from `grouping.spec.ts`.

`e2e/session-detail.spec.ts`, `tool-usage.spec.ts`, `date-range.spec.ts`,
`dual-cost.spec.ts`, `trend.spec.ts` — same claims, reached by opening pages
instead of expanding rows, and without `nav-trend`.

**Not written:** a spec asserting that the missing state does not appear
*while* a rescan is in flight. The harness cannot hold a scan open
deterministically, and a timing-dependent spec is worse than none; the unit
test in §7.1 is the one that holds.

### §7.3 Deleted tests, and where each property now lives

| Deleted / rewritten | Property it guarded | Where it lives now |
|---|---|---|
| `e2e/grouping.spec.ts` — folder grouping replaces project buckets; first column header follows the grouping; expansion independent per grouping | project/folder grouping | **Gone by requirement**: US-2.4, "There is no grouping by folder" |
| same — "the full folder path is available as hover text and never as visible row text" | NFR-6 on folder display | `e2e/folders.spec.ts`, on the no-project page's session rows |
| same — network-drive badge | US-2.4 marking | `e2e/folders.spec.ts` |
| same — model-panel scope tests | the breakdown follows the chosen scope | `navigation.spec.ts`'s Models-tab tests — the scope is now the page |
| same — gap indicators with the fixture counts | US-1.5's strip on the main view | `e2e/overview.spec.ts` |
| `e2e/drilldown.spec.ts` — "two projects can be expanded at once", "collapsing removes the session table" | multi-expansion | **Gone by design**: one project per page |
| `e2e/drilldown.spec.ts` — order, title sort + `aria-sort`, archived badge, keyboard operability | US-2.2 | same file, via the project page |
| `src/components/grouping-toggle.test.tsx` | the grouping radio group's `aria-checked` | control removed by requirement; no property survives |
| `src/components/scope-select.test.tsx` | the scope `<select>`, its all-option and its unknown-key fallback | control removed; the page is the scope, and the unknown-subject fallback is now §4.4's missing state, tested in `app.test.tsx` |
| `src/components/app-nav.test.tsx` — the models/trend cases | four-item navigation | two items; routing itself is covered in `app.test.tsx` |
| `src/components/overview-table.test.tsx` — disclosure and scope-button cases | expansion and per-row scope | replaced by the open-button cases; expansion and scope no longer exist |

---

## §8 — `CLAUDE.md` amendments

1. **"Navigation is a signal, pages are components"** — rewritten end to end:
   `Page` is a location union (`start`; `project` with its key; `session` with
   its id *and* the project it was opened from; `prices` until S16d); the page
   *is* the scope, so there is no grouping, expansion or scope state at all;
   `reportTab` is one signal reset by `openStart`/`openProject`, including the
   back links; the period, the sort order and the trend granularity survive
   both navigation and a rescan, and `runScan()` still touches none of them;
   an open page whose subject the report no longer contains shows a named
   missing state with no figures, never a zero; an empty bounded period is a
   state of its own, distinct from the US-1.1 empty state.
2. **The visual-system bullet on hover-only `title`s** — extend the documented
   NFR-6 exception to the session row's folder display, with the same
   reasoning: a `visually-hidden` copy would put the absolute path into
   `textContent`. Note also that a descendant's `title` does not enter its
   ancestor button's accessible name.
3. **The `.c3p-btn` variant sentence** — `--disclosure` becomes `--row`, the
   row-wide open button whose `::after` carries both the hit area and the
   focus ring; the button itself must stay unpositioned so `inset: 0` resolves
   against the `<tr>`.
4. **Data Model Essentials, the `Report` bullet** — `folderGroups` is no longer
   read by the UI (deleted in S16f), and `recomputeReport` no longer keys
   folder groups, which removes the `"\u0000none"` collision between
   `projectKey({kind:"none"})` and `NO_FOLDER_KEY`.
5. **Data Model Essentials, new bullet** — `SessionRow.sessionId` is **not** a
   unique key across merged roots, accounts and profiles;
   `recomputeReport().bySessionId` collapses duplicates; anything keyed on a
   session id must go through `findSession`'s three-way result.
6. **Testing section** — "expand project → expand session" becomes "project
   page → session page".

Each new rule above has a named test in §7 (LEARNINGS: a rule nothing goes red
for is not a rule).

---

## §9 — Exit

### §9.1 Commands

```bash
npm test
npm run build
npm run lint
npm run format:check
npm run check:no-fake     # only AFTER the build above
npm run test:e2e
npm run regression
```

`npm test`, `npm run lint`, `npm run format:check` and `npm run build` are
independent and may run concurrently. Two orderings are not negotiable:
`npm run check:no-fake` greps `dist/`, so it runs only after `npm run build`
has finished writing it; and `npm run test:e2e` builds `dist-e2e/` through
`playwright.config.ts`'s `webServer.command`, so it must not run concurrently
with another command writing the same output directory. `npm run regression`
is independent and must still print the pinned reference constants unchanged —
nothing here touches aggregation, and §3.3's change does not enter that path.

### §9.2 Browser checks the exit commands cannot make

The row overlay (§4.2) is invisible to jsdom and only partly visible to one
browser engine. Four checks, each to be **recorded** in the session notes:

1. **Chromium** — covered by `npm run test:e2e`: the real mouse clicks on the
   cost cell, the folder text and the partial badge in
   `drilldown.spec.ts`/`folders.spec.ts` only pass if the overlay covers the
   row. Automated; no manual step.
2. **WebKit** — the macOS Tauri WebView. `playwright.config.ts` defines only a
   `chromium` project and this session does not add one, so verification is
   manual: run `npm run dev` and open `http://localhost:5173` in Safari, then
   confirm that a click anywhere in a row opens its page, that the folder and
   partial tooltips still appear on hover, and that the focus ring traces the
   whole row. Whoever cannot run Safari must record **"WebKit: NOT
   VERIFIED"** — never assume it behaves like Chromium. `position: relative`
   on `<tr>` is the specific risk; if WebKit ignores it, report the finding
   upward rather than improvising a fix, because the alternative markup is
   S16e's.
3. **Focus ring** — tab to a row in both engines and confirm the ring traces
   the hit area, not the label box.
4. **Sticky headers and overflow** — `.overview-table thead th` and
   `.session-table thead th` are `position: sticky; z-index: 1` today
   (`index.css:338-347`, `443-449`) and go to `z-index: 2` (§4.2), above the
   raised badge and folder spans; the overlay is an unpositioned child of a
   `relative` `<tr>` with no `z-index`, so the header stays above it. Confirm
   by scrolling a long list, and remember that removing
   `.session-table__scroll` makes `.session-table`'s header live against the
   page viewport for the first time.

### §9.3 Definition of done

All of §9.1 green; §9.2 recorded, with any unverified engine named as
unverified; every class added in §4 grepped back out of the components; the
`CLAUDE.md` amendments in §8 written; `LEARNINGS.md` candidates (§3.3's
collision, §3.4's non-unique session id) reported upward to the orchestrator
rather than written by the implementer.
