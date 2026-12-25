# Requirements — Claude3PCost

User stories grouped by use case. Every story has acceptance criteria that are
checkable against the reference data in `reference-material/`.

**Role.** There is one role, **the user**: a person who uses Claude Desktop in
the third-party configuration on their own Windows workstation and wants to know
what it costs. No administrator, no team lead, no second role.

**Conventions.** Documents and code are English. The app itself ships in German
and English (NFR-7); where a German UI label is quoted below it is an
illustrative example of the German string, not a statement that the text is
German-only. Priority is `MUST` (v1.0), `SHOULD` (v1.0 if it fits),
`MAY` (later). `WITHDRAWN` means the story was cut on purpose; its number stays
so that older plans and commits still resolve, and it is not to be rebuilt.

**Simplified UI (2026-12-24).** The interface was redesigned to have fewer
controls, and features were cut to match. The stories below already state the
result. The rule behind it: **the user clicks into things instead of filtering
them.** There are four pages: start, project, session, settings. The page the
user is on is the scope of every figure on it, so there is no scope control.
`docs/design/simplified-ui-sketch.html` is a clickable sketch with invented
data; where the sketch and an acceptance criterion disagree, the criterion wins.
Sessions S16c to S16f in `ROADMAP.md` bring the existing app in line.

---

## UC-1 — Getting at the data

*The app must find and read the Claude Desktop session data without the user
knowing where it lives.*

### US-1.1 Automatic discovery `MUST`

**As the user, I want the app to find my Claude Desktop session data by itself,
so that I see my costs immediately after starting it without configuring
anything.**

Acceptance criteria:
- On start, the app searches the known roots in order:
  `%LOCALAPPDATA%\Claude-3p\local-agent-mode-sessions`,
  `%LOCALAPPDATA%\Claude-3p\claude-code-sessions`,
  `%APPDATA%\Claude\local-agent-mode-sessions`,
  `%APPDATA%\Claude\claude-code-sessions`, and on macOS
  `~/Library/Application Support/Claude/local-agent-mode-sessions`.
- Every root that exists is scanned; multiple roots are merged into one result.
- The set of roots actually used is visible in the settings under "Daten", so
  the user can tell what the numbers cover. There is no status bar.
- Several account and profile directories under one root are **merged** into a
  single report. The number of accounts and profiles found is displayed
  alongside the roots, so a user with more than one can see that the total spans
  them.
- If no root exists, the app shows an explanatory empty state naming the paths
  it looked in and offering "Ordner wählen…" — it does not show an error dialog
  and does not show a zero total as if it were a real result.

### US-1.2 Choosing a folder manually `MUST`

**As the user, I want to point the app at a folder myself, so that it also works
with a non-standard installation path or with data I copied from elsewhere.**

Acceptance criteria:
- The user can select one or more root directories via a folder picker.
- Chosen folders persist across restarts.
- A chosen folder can be removed again.
- Selecting a folder that contains no `audit.jsonl` produces a clear message
  ("Keine Sitzungsdaten in diesem Ordner gefunden"), not an empty table.

### US-1.3 Correct cost extraction `MUST`

**As the user, I want the displayed cost to be the real cost from the log rather
than an estimate, so that I can rely on the numbers.**

Acceptance criteria:
- Cost comes exclusively from `type == "result"` lines
  (`total_cost_usd`, `usage`, `modelUsage`, `num_turns`, `duration_ms`).
- `output_tokens` from `assistant` lines is never used for cost or for token
  totals. (Verified trap: these carry the `message_start` snapshot of 1–3
  tokens; measured 1,661 instead of 152,004 in one session.)
- Malformed JSONL lines are counted and skipped, never abort the scan.
- JSON files are read as UTF-8, UTF-8-with-BOM, or UTF-16, in that order.
- Regression test: the full `reference-material/` tree yields **1,413.59 USD**
  across **150 sessions**, **508 requests** and **7 projects**.
  The Python POC prints **1,413.58** for the same data, and the app is *not*
  expected to reproduce that: `summarize()` rounds each session to four decimals
  before summing (1413.5848), while the exact sum of `total_cost_usd` is
  1413.5852. The app accumulates in integer micro-USD and reports the exact
  figure. The POC is the specification for parsing, not for rounding.

### US-1.4 Project assignment `MUST`

**As the user, I want my sessions grouped by the Cowork projects (Spaces) I
actually created, so that the breakdown matches what I see in Claude Desktop.**

Acceptance criteria:
- `spaces.json` maps `spaceId` → project name; the tolerant schema handling of
  the POC is preserved (list or map form; id from `id`/`uuid`/`spaceId`; name
  from `name`/`title`/`label`/`displayName`).
- Sessions are matched to manifests across all ID spellings, including the
  verified trap that the manifest says `local_023dbcc7-5727-…` while the session
  directory is named `023dbcc7`.
- Sessions with no `spaceId` are grouped under "(ohne Projekt)".
- A `spaceId` with no matching entry in `spaces.json` falls back to displaying
  the raw ID rather than being dropped.
- Against the reference data this produces exactly: Projekt A, Projekt B,
  Projekt C, Projekt D, Projekt E, Projekt F, (ohne Projekt).

### US-1.5 Visible data gaps `MUST`

**As the user, I want to be told what the report cannot account for, so that I
do not mistake an incomplete total for a complete one.**

Acceptance criteria:
- Requests that were started but never completed (`command_lifecycle` `started`
  minus `completed`) are counted and reported as "offene Anfragen" with the
  explanation that their cost is not recorded. Reference data: 14.
- Sessions with an `audit.jsonl` but no manifest are counted separately, with
  their total cost shown.
- Requests without a timestamp that a period leaves out are counted and reported.
- Sessions marked `isArchived` are included but visually marked as archived.
- The gaps are stated as plain sentences below the list on the start page,
  always visible there and not hidden behind a detail dialog. A gap whose count
  is zero is not mentioned.

### US-1.6 Read-only guarantee `MUST`

**As the user, I want to be certain the app cannot damage my Claude Desktop
sessions, so that I can run it while I am working.**

Acceptance criteria:
- The app opens every file under a session root read-only. No write, rename,
  move, or delete operation exists anywhere in the code path that touches those
  directories.
- Tauri filesystem capabilities grant read scope only for discovered/selected
  roots; the app's own settings are written to the app config directory.
- A test asserts that no write API is reachable from the scanner module.

---

## UC-2 — Seeing what it cost

*The start page that answers "where did the money go" in one screen, and the
project page one click below it.*

### US-2.1 Cost by project `MUST`

**As the user, I want the total cost per project at a glance, so that I know
which work is expensive.**

Acceptance criteria:
- The start page leads with the total cost of the active period and the number
  of sessions. This headline is the total; the list has no total row.
- Below it, a list of projects sorted by cost descending. Each row shows exactly
  the project, its number of sessions, a bar proportional to its cost, and its
  cost. Requests, duration and token counts are not shown in lists.
- Clicking a row opens the project page (US-2.2).
- Amounts are formatted for the active locale (NFR-7): `1.413,58` in German,
  `1,413.58` in English.
- The first meaningful number is on screen within 2 seconds of app start for a
  dataset the size of the reference data (see NFR-2).

### US-2.2 Drill down to sessions `MUST`

**As the user, I want to open a project and see its sessions, so that I can
find the expensive ones.**

Acceptance criteria:
- The project page has the same layout as the start page: headline cost, chart,
  list. A link leads back to all projects.
- Each session row shows the title, the date of its last activity, a bar
  proportional to its cost, and its cost. An untitled session shows its
  directory ID as its title, so it can be correlated with its directory on disk.
- Sessions are sorted by cost, most expensive first, and can be switched to
  newest first. There is no other sort order.
- The first eight sessions are shown, with an action that shows all of them.
- Archived and partially included sessions (US-5.1) are marked by text.
- Clicking a row opens the session page (US-3.1).
- The active period and the sort order survive moving between pages.

### US-2.3 Cost by model `MUST`

**As the user, I want cost broken down by model, so that I can see what the
expensive models and the long-context variants cost me.**

Acceptance criteria:
- Model breakdown with cost and share of total, derived from `modelUsage`.
- It is a tab beside the project list on the start page and beside the session
  list on the project page, covering exactly what that page covers. It is not a
  page of its own.
- The session page names the model, and lists cost per model when the session
  used more than one.
- Model variants are kept distinct: `claude-opus-5` and `claude-opus-5[1m]` are
  separate rows, never merged. A readable name such as "Opus 5 (1M context)" may
  be shown if the exact model string is available on hover; a string the app
  does not recognise is shown unchanged.
- Cost that cannot be attributed to a model is shown as its own row.

### US-2.4 Connected folder of sessions without a project `SHOULD`

**As the user, I want to see the connected working folder of sessions that have
no project, so that I can attribute cost when I did not use Spaces.**

Acceptance criteria:
- On the "(ohne Projekt)" page, each session row also names its connected
  folder, using `resolvedFolderKinds[].display` with fallback to
  `userSelectedFolders`.
- Folder names are shown as basenames; the full path is available on hover.
- A session with no connected folder shows no folder text.
- Network drives (`kind: "network-drive"`) are marked as such.
- There is no grouping by folder. *(Cut 2026-12-24: comparing folders across
  projects is no longer possible.)*

---

## UC-3 — Understanding a single session

*Where the money went inside one session.*

### US-3.1 Cost drivers per session `MUST`

**As the user, I want to see what drove the cost of a session, so that I can
work more cheaply next time.**

Acceptance criteria:
- The session has a page of its own, with a link back to its project. It shows
  title, measured cost, date, model, duration and session directory ID.
- One breakdown shows where the money went: cache read, cache write, output and
  input, plus web search when non-zero. Each has a plain-language name, the
  technical term beside it, a bar and an amount in USD, sorted by amount.
- The breakdown is computed from the `modelUsage` token counts and the shipped
  **list** prices. Every amount is marked "≈", and a sentence states that the
  split is an estimate while the session total is measured.
- The split amounts are never scaled to match the measured total.
- If a model in the session has no shipped list price, the breakdown is replaced
  by a sentence saying so. It is never shown incomplete.
- `RequestRecord.usage` token counts are not displayed anywhere: they do not
  reconcile with the cost and would contradict this breakdown.
- The session's requests are listed individually: time, duration, cost with a
  bar, and an error mark in text. Requests without a recorded cost are counted
  below the list.

### US-3.2 Tool usage in a session `WITHDRAWN`

Withdrawn 2026-12-24. Call counts are not a cost attribution, so the view had to
explain that it did not answer the question the app exists for. Built in S12,
removed in S16f.

### US-3.3 Charts `SHOULD`

**As the user, I want the breakdowns as charts, so that I grasp the
distribution without reading a table.**

Acceptance criteria:
- Cost over time is a column chart on the start and project pages (US-5.2).
  Lists carry proportional bars in their rows. There are no other charts.
- Charts are hand-rolled SVG or CSS. No charting library is added.
- Every bar in a list has its value as text in the same row. The column chart
  shows the value on hover and on keyboard focus, and has an equivalent table
  for screen readers.
- Charts follow the app's CSS custom properties and stay legible when the window
  is resized.

---

## UC-4 — Valuing cost at the organisation's own rates

*`costBasis` is `list` in all observed records: the logged cost is Anthropic's
public list price, not necessarily what the organisation pays its 3P provider.*

### US-4.1 Total at the organisation's own prices `MUST`

**As the user, I want to see both the logged list price and a recomputation at
my own rates, so that I can judge the real cost without losing the reference.**

Acceptance criteria:
- When own prices are switched on, the headline of the start, project and
  session pages shows a second line under the logged cost: "≈ … USD zu eigenen
  Preisen".
- Lists, bars and charts always show the logged cost. There is no second cost
  column and no deviation figure.
- When own prices are switched off, only the logged cost is shown; nothing in
  the UI is blank or zero.
- The recomputed figure is always marked as a computed value.
- Sessions left out because a price is unknown (US-4.2) are reported in the same
  place as the recomputed figure.
- The settings show the `costBasis` and `provider` values found in the data, so
  the user can see what the logged price actually is.

### US-4.2 Maintaining the price table `MUST`

**As the user, I want to enter my own prices per model, so that the figures
match what my organisation is billed.**

Acceptance criteria:
- The prices are a section of the settings, behind a switch that turns the
  second total (US-4.1) on. Switching it off keeps the entered prices.
- An editable table with one row per model and columns for input, output, cache
  write and cache read, in USD per million tokens.
- There is one cache write price, prefilled with the 1-hour list price, because
  the log does not separate 5-minute from 1-hour cache per model.
- Web search is always computed at its list price and has no column.
- Prices saved or exported by an earlier version still load: the 1-hour cache
  price becomes the cache write price, and the 5-minute and web search prices
  are ignored.
- The table ships pre-filled with Anthropic's **public list prices**, so the
  recomputation works out of the box and the user only has to change the models
  whose negotiated rate differs.
- The shipped defaults carry an "as of" date, shown next to the table with a
  note that published prices change and the values are not fetched or verified
  at runtime (NFR-5). A row still holding its shipped default is marked as such
  and distinguishable from one the user has edited.
- A "Standardwerte wiederherstellen" action resets a row, or the whole table, to
  the shipped defaults.
- Only models found in the data are listed, including the exact variant string
  (`claude-opus-5[1m]` separate from `claude-opus-5`). A model in the data with
  no shipped default appears as an empty row that the user must fill in.
  A model that is no longer in the data keeps its row if, and only if, the
  user has edited it — marked as not in the current data, so the entered
  price stays visible, exportable and resettable rather than disappearing
  into storage. An untouched list-price row for an unused model is not shown.
- Empty fields mean "unknown": affected sessions are excluded from the
  recomputed total and the exclusion is reported, rather than counted as zero.
- The table persists across restarts and can be exported and imported as JSON.
- Prices are only ever shipped defaults or user input; the app never fetches or
  updates a price list over the network (NFR-5).

### US-4.3 Recomputation is transparent `WITHDRAWN`

Withdrawn 2026-12-24. The line-by-line calculation and the deviation figures
doubled every number on the session page. Consequence, accepted: the total at
own prices can no longer be checked line by line in the app. Built in S16,
removed in S16f.

---

## UC-5 — Restricting the period

### US-5.1 Date range `MUST`

**As the user, I want to restrict the report to a period, so that I can
determine the cost of a month or a quarter.**

Acceptance criteria:
- Quick choices: "Dieser Monat", "Letzter Monat", "Dieses Quartal", "Alles",
  plus a free from/to selection. All of them sit in one menu that shows the
  active period; the from/to fields appear only for the free selection.
- The app starts with "Dieser Monat". If the period contains no cost, the page
  says so and offers "Alles" instead of showing a bare zero.
- The filter applies to individual requests by `result` timestamp, not to whole
  sessions — a session spanning a month boundary contributes only its requests
  within the range, and is marked as partially included.
- Every figure in the app (projects, sessions, models, charts, export) honours
  the active filter.
- The active period is visible at all times and is carried into exports.

### US-5.2 Trend over time `SHOULD`

**As the user, I want to see how cost develops over time, so that I notice
unusual increases.**

Acceptance criteria:
- The start and project pages show cost over time for the active period as a
  column chart. There is no trend page and no trend table on screen.
- The chart picks its own steps: days for a period of up to 62 days, weeks up to
  one year, months beyond that. There is no control for it.
- Steps without activity appear as zero, not as gaps, so the axis stays linear.
- For "Dieser Monat", the start page compares the total with the same days of
  the previous month and names them, e.g. "78 % mehr als 1.–24. August". The
  comparison is left out when those days have no cost.
- Cost without a timestamp cannot be drawn; its amount is stated below the chart.

---

## UC-6 — Watching the budget

### US-6.1 Monthly budget `SHOULD`

**As the user, I want to define a budget and be warned when I approach or exceed
it, so that costs do not surprise me.**

Acceptance criteria:
- One monthly budget in USD can be set in the settings. There are no budgets per
  project.
- The start page shows consumption against the budget as a bar with a
  percentage, only while the period is "Dieser Monat". It uses the logged cost.
- Warning state ("Warnung") from 80%, which is fixed; exceeded state ("Budget
  überschritten") above 100%; both use the app's warning and error colours and
  are additionally marked by text, never by colour alone.
- The budget persists across restarts.
- Without a budget, neither bar nor warning is shown.

### US-6.2 Projection `WITHDRAWN`

Withdrawn 2026-12-24, before it was built. The comparison with the same days of
the previous month (US-5.2) gives the early signal without an estimate.

---

## UC-7 — Getting the numbers out

### US-7.1 Export `MUST`

**As the user, I want to export the current view, so that I can pass the figures
on or work with them in a spreadsheet.**

Acceptance criteria:
- Export as CSV. There is no JSON export of the report.
- CSV in the German locale is semicolon-separated with a UTF-8 BOM and a decimal
  comma, so Excel on a German Windows opens it correctly; in the English locale
  it is comma-separated with a decimal point. The BOM is written in both cases.
- The export contains what the current page covers (all projects, one project or
  one session) for the active period, and states both in a header.
- Exports contain aggregates and session metadata (ID, title, project, cost,
  tokens, duration, timestamps) **only**.
- Exports never contain `systemPrompt`, `initialMessage`, `instructions`, prompt
  or response text, or absolute file paths (NFR-6).
- The user chooses the target location through a save dialog.

### US-7.2 Copy a figure `WITHDRAWN`

Withdrawn 2026-12-24, before it was built. Figures are ordinary selectable text.

---

## UC-8 — Following along live

### US-8.1 Live update `SHOULD`

**As the user, I want the display to update while I work in Claude Desktop, so
that I can see the cost of a running session.**

Acceptance criteria:
- The app watches the discovered roots for changes and updates within about 5
  seconds of a new `result` line being appended.
- Only changed files are re-parsed; a change does not trigger a full rescan.
- The update preserves the UI state — open page, selected tab, sort order,
  scroll position, active period.
- Live update is always on; there is no switch. The manual refresh (US-8.2)
  exists alongside it.
- A rapid burst of file changes is coalesced (debounced) into one update.
- A partially written last line is tolerated and picked up on the next update
  rather than counted as a malformed line.

### US-8.2 Manual refresh `MUST`

**As the user, I want to trigger a rescan myself, so that I can be sure I am
looking at current data.**

Acceptance criteria:
- A "Aktualisieren" action rescans all roots.
- Time of the last successful scan is displayed beside the action, at the top of
  every page.
- The UI stays responsive during the scan and shows progress for long scans.

---

## UC-9 — Running and installing the app

*Non-functional requirements. Numbered NFR, all `MUST` unless stated.*

- **NFR-1 — Installation without admin rights.** Windows NSIS installer in
  `installMode: currentUser`, plus a portable `.exe` that runs from a copied
  folder. Both are produced by the release workflow and attached to the GitHub
  release. Target: Windows 10 1803+ / Windows 11 with WebView2 (present by
  default).
- **NFR-2 — Performance.** Initial scan of a dataset the size of the reference
  data (150 sessions, ~37,000 JSONL lines, 3,941 files) completes in under 3
  seconds on a typical work laptop; the UI renders the first aggregate within 2
  seconds and never blocks. Parsing runs off the UI thread.
- **NFR-3 — Robustness.** An unreadable file, a locked file, a malformed line,
  or an unknown schema variant never aborts the scan. Problems are collected and
  shown as a summary the user can open from the settings.
- **NFR-4 — Memory.** Audit logs are streamed line by line; a whole session
  tree is never held in memory at once.
- **NFR-5 — Offline.** The app performs no network communication whatsoever. No
  telemetry, no update check, no price-list download. Enforced by Tauri
  capabilities: the HTTP plugin is not included.
- **NFR-6 — Confidentiality.** System prompts, project instructions, initial
  messages, prompt/response text and absolute paths are read where needed for
  aggregation but never written to an export, a log file, or an error report.
- **NFR-7 — Localization.** The app ships in **German and English**. All
  user-facing text goes through a translation layer; no string is hardcoded in a
  component. Both language files are complete at release — a missing key is a
  build failure, not a silent fallback. The language follows the operating
  system locale on first start (German for `de-*`, English otherwise) and can be
  switched in the settings without restarting the app. Locale governs number,
  currency and date formatting as well as text, via `Intl` — `1.413,58 USD` in
  German, `1,413.58 USD` in English. Code, comments, documentation and commit
  messages are English regardless.
- **NFR-8 — Stack parity with CalView.** Preact + Preact Signals, TypeScript
  strict/ES2022, Vite, plain CSS with custom properties, Vitest + jsdom, Tauri
  v2, npm, GitHub Actions. Deviations require justification in `CLAUDE.md`.
  Deliberate deviations so far: `@tauri-apps/plugin-fs` for filesystem access
  and watching, `@tauri-apps/plugin-dialog` for the US-1.2 folder picker (S7)
  and, from S15, reused for US-4.2's price-table JSON export/import (a native
  save/open dialog plus two new Rust commands, never `@tauri-apps/plugin-fs`
  itself, so the read-only capability list is untouched),
  `@testing-library/preact` as a dev-only component-testing tool (S7), a
  translation layer (NFR-7), and
  Playwright for end-to-end tests (NFR-9). CalView's HTTP plugin, keyring and
  Outlook COM code are not carried over.
- **NFR-9 — Testability.** Two layers, both running in CI.
  - *Unit tests (Vitest).* All parsing, aggregation, pricing and budget logic
    lives in pure functions under `src/model/` and is testable without Tauri and
    without the UI. The regression case of US-1.3 runs against a small committed
    fixture set (synthetic and anonymised — the real reference material is never
    committed).
  - *End-to-end tests (Playwright).* The main paths are covered: app start with
    discovered data through to the start page; opening a project and then a
    session, and going back; changing the period; entering a price and seeing
    both totals; setting a budget and triggering the warning state; exporting
    CSV; switching the language. Playwright drives the frontend against
    the Vite build with the Tauri filesystem layer replaced by a fixture-backed
    fake, so the tests run headless on a Linux CI runner without a packaged app.
    Tests assert on accessible roles and `data-testid`, never on translated
    text, so they survive both locales — and one test runs the overview path in
    each locale.
- **NFR-10 — Release process.** As in CalView: version synchronised across
  `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`; a
  `v*.*.*` tag triggers the build and a draft GitHub release. Windows builds run
  on a `windows-latest` runner; `CROSS_COMPILE.md` documents the Linux fallback.
- **NFR-11 — Accessibility.** `SHOULD`. Keyboard operation of all tables and
  dialogs; state never conveyed by colour alone; sufficient contrast.
- **NFR-12 — Licensing.** EUPL-1.2, author Sebastian Rettig, matching CalView.
  Third-party licences are collected at build time and shown in an About dialog.
- **NFR-13 — Development against real data.** `npm run dev` runs the full app
  in the browser against the local `reference-material/` tree, without Tauri and
  without a packaged build, so UI work can be done in a normal browser with hot
  reload.
  - A Vite dev-server middleware exposes the configured reference directory
    read-only over HTTP (directory listing + file streaming), mirroring the way
    CalView uses a Vite dev proxy for CalDAV.
  - The filesystem service has two implementations behind one interface: the
    Tauri fs plugin in the packaged app, the dev middleware under `npm run dev`.
    The model layer cannot tell them apart, and nothing above the service layer
    branches on which one is active.
  - The directory is configurable (env var, defaulting to `../reference-material`
    relative to the project root) so it works without the data being inside the
    project.
  - The middleware exists only in the dev server. It is never part of a
    production build, and a missing reference directory degrades to the normal
    empty state (US-1.1) rather than an error.
  - This is a development convenience, not a test harness: Playwright uses its
    own committed fixtures (NFR-9), because `reference-material/` is not in Git.

---

## Open points

1. **`claude-code-sessions`.** Our sample contains manifests but no
   `audit.jsonl` under that root, so that code path cannot be validated against
   real data before release.
