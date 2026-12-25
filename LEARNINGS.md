# Learnings

Persistent memory across sessions: things that are true of this project or this
development setup, are not obvious from the code, and cost somebody time. Every
agent reads this file before starting work. Only the session orchestrator writes
it, at the end of a session and with the user's approval.

Newest entry first.

---

- **To find dead code, check each exported symbol for a reader, not the module
  or the callers that supply a value.** An option can be passed through three
  layers and never be read at the end, and a kept module can still export a
  function nobody needs. A function called only by its own test is dead.
- **`Object.freeze({...})` and `as never` in test data hide removed fields from
  `tsc`.** Both switch off the excess-property check. After deleting a field from
  a shared type, search the tests for its name as well.
- **A test that claims two code paths agree must call both.** Comparing one of
  them with a fixed number only repeats an existing check and moves with any
  drift it was meant to catch.
- **Reusing `CostBarRow` does not bring the table's alignment with it.** Each new
  table needs its own alignment rules in `src/styles/index.css`; without them the
  `<th>` default misaligns names and amounts. Only a screenshot shows it.
- **A bar, chart or popover needs one Playwright test that measures its box.**
  jsdom has no layout: a bar set to 42% of a cell 0 px wide passes every unit
  test and is invisible on screen. Check `getBoundingClientRect()` and look at a
  screenshot.
- **A sum check cannot see an extra empty bucket.** The total stays right when a
  time series has one zero step too many. Also pin the number of steps and the
  last key, and check whether a day-count helper includes both ends before
  dividing by 7.
- **Nothing fails when a translation key has no reader.** `tsc` only reports
  missing keys, so planned deletions and new keys that were never wired up go
  unnoticed. Search for readers at the end, including plural base names and keys
  built in template strings such as `prices.json.invalid.*`; a plain search
  reports those as unused.
- **A dependency test must compare both values before and after the change.**
  Merely reading the second value (`void x.value`) can never fail.
- **Whether a label is safe to show depends on the code that fills it, not the
  code that displays it.** `RootCandidate.label` is a harmless pattern for
  folders found automatically, but the full path for ones added by hand. Check
  every place that writes such a field, and test with `origin: "manual"`: an
  `"auto"` fixture agrees with the bug.
- **When a change alters what makes a value `null`, reread the text shown for
  that `null`.** Types and tests stay green while the sentence becomes false.
- **A button in the app bar can be pressed on every page, including the one it
  opens.** Never treat "already there" as impossible; test pressing it twice,
  especially if it stores where to return to.
- **Removing an input field also removes the user's only way to fill a missing
  value behind it.** Check what happens when that value is `null`: sessions using
  web search on a model without a shipped price would have stayed excluded from
  the own-prices total for good, because `recompute.ts` excludes on any missing
  price that was used.
- **A click test under a CSS overlay does not prove that hover text works.**
  Playwright refuses a click on a covered sibling cell but silently accepts one
  on a covered descendant of the overlay's own button, so the test stays green
  while the `title` is unreachable. Assert the topmost element with
  `document.elementFromPoint` at the element's centre, then click with
  `page.mouse.click` at those coordinates.
- **`SessionRow.sessionId` is not a unique key.** Discovery adds one row per
  directory across all roots, accounts and profiles, and two directories can
  collapse onto one ID. Look sessions up through `findSession`, whose result can
  be "ambiguous"; `recomputeReport().bySessionId` silently keeps the last of two
  rows. The reference data contains no duplicate, so only a synthetic fixture
  tests this.
- **Compare the values of sentinel keys, not their names.** Two modules each
  defined a "nothing here" key with the same string, so filling one map from
  both silently overwrote an entry and showed a wrong total. A test using two
  different keys cannot see it.
- **A recomputation fixture must vary token counts, not the stored cost.**
  Recomputation prices tokens, so fixtures that differ only in `costMicroUsd`
  give identical results and separate nothing.
- **Focus after navigation cannot be read in the same tick as the page
  change.** Preact runs `useEffect` after paint, so a single immediate read can
  see `document.body` and look like an accessibility bug. Use a retrying
  assertion.
- **A diff-shaped invariant must be stated as a token-level comparison, not a
  line grep.** A line-oriented filter cannot express "same element, rewrapped",
  so a formatter that rewraps a tag when a new attribute crosses `printWidth`
  produces residual lines that look like semantic changes. Normalise whitespace
  on both revisions and diff after stripping the added attribute — one command,
  and it turns a plausible explanation into a verified one.
- **`translatePlural` substitutes only `{count}`.** A plural key carrying a
  second placeholder must go through `t()` / `translate()` with the `.one` /
  `.other` branch chosen explicitly; `recompute.excluded.*` is the live example.
  Reaching for `tPlural` reflexively gives a `TArgs` type error, not a runtime
  bug, but it costs a detour.
- **A zone-format pin builds its boundary instant from local-time
  `Date(y, m, d, h)` components, never `Date.UTC(...)`.** Where a function's
  contract is to format a real instant in the *host* zone, `timeZone: "UTC"` is
  not the fix. A development machine at UTC+2 renders a UTC-midnight boundary
  and UTC-midnight-minus-1ms as the same local calendar day, so the off-by-one
  control never triggers.
- **A formatting assertion needs an input on which the two formatters
  disagree.** `tNumber(4) === String(4)`, so a test named for catching
  `String()` instead of `tNumber` is vacuous below 1000 — any
  thousands-separator claim needs a four-digit value. Reviewing such a test
  means checking the fixture's values against the claim, not just that the test
  exists.
- **When hidden text lands inside an element an exact-equality assertion reads,
  the fix is a `visibleText()` helper, not `toContain`.** Stripping
  `.visually-hidden` descendants from a clone restores the "nothing else is in
  this cell" property on the surface where it now lives, and is stronger than
  the original because it also permits-and-ignores the new alternative.
  `toContain` silently widens the assertion to "somewhere in here".
- **A CSS class defined for markup that was never written is invisible to every
  check in the exit set.** It passes lint, build, format and both suites while
  doing nothing, and the plan sentence it implements reads as delivered. Where a
  plan describes a rule *and* the markup hook it needs, grep the components for
  the hook — the stylesheet alone never says whether anything uses it.
- **A testid is one app-wide namespace, not a per-component one.** Two
  components defined in different files can render on the same page, and
  `getByTestId` has no scope — so the obvious name for a new control is often
  already taken by the existing control it will sit beside, and the collision
  shows up only where both render at once. Unit tests render one component at a
  time and never see it. Grep the whole of `src/` and `e2e/` for a testid
  before choosing it.
- **A test file that renders the whole app inherits every child's async side
  effects.** A fire-and-forget scan on mount writes module-level signals, so a
  mock that resolves lands those writes at an unpredictable later point —
  inside a *different* test in the same file. A never-settling mock is the
  right tool where the test makes no claim about the async path, but state that
  at the mock, and check what the function writes *before* its suspension
  point, because those writes still happen.
- **`@testing-library/preact`'s `render` is `act`-wrapped; a raw DOM `.click()`
  is not.** An effect assertion straight after `render` sees effects already
  flushed, so a first-mount guard is testable synchronously; the same assertion
  after a click must go through `waitFor` or `fireEvent`. Backwards, this gives
  either a flaky test or a permanently green one — and the fix is never to
  change `useEffect` to `useLayoutEffect` to suit a test.
- **A new architecture rule in `CLAUDE.md` is a claim that needs a test.** A
  durable rule about what a function does *not* do is exactly the statement
  nothing goes red for when it stops being true. Whenever a session writes one,
  ask which test would fail if the behaviour changed, and add it where the
  answer is none.
- **Two numbers that agree "to within a rounding error" have not agreed.** An
  independently derived expected total and the pipeline's differed by 22 µUSD
  on 1,413 USD; that was diagnosed as a language-level rounding artefact and
  the measurement pinned over the prediction. It was a real deviation from an
  explicit decision about where a sum is taken, and the correct implementation
  reproduces the predicted figure exactly. Resolve such a residual to zero or
  explain it to the unit; never pin the measurement over the prediction without
  doing so.
- **A rule stated as an exclusion rule can also be a rounding rule.** "The
  session is the unit of exclusion, so it must also be the unit of summation"
  reads as being about which rows contribute, and an implementation that pools
  only the included rows' token counts and prices them once satisfies every
  exclusion test while changing the arithmetic. Where a plan names a unit of
  summation, pin it with a fixture on which two summation orders give different
  numbers.
- **A negative control on a denominator needs a non-zero numerator.** Swapping
  the denominator of a deviation ratio passed cleanly because the fixture's
  numerator was zero — 0/A equals 0/B for every A and B. Settle it by running
  the control, not by reasoning about which field the patch changed.
- **Optional props are how a plan's test silently goes unwritten.** Making a
  new prop optional to avoid a call-site fan-out also leaves the component's
  test files untouched, and with them the tests the plan wanted there. Nothing
  goes red; the criterion simply has no unit coverage. When a session threads
  new data into an existing component, the required-prop fan-out is the
  mechanism that forces the tests to exist.
- **`Object.hasOwn` is the only predicate that keeps a versioned JSON import
  backward-compatible once `null` carries meaning.** Reading `raw[field]`, or
  `raw[field] ?? null`, cannot distinguish absent from explicit `null`, so every
  file the previous version exported fails validation with a corruption-shaped
  error on a file the user can plainly read. Absent means "use the shipped
  default"; present-`null` means "explicitly unknown".
- **`JSON.stringify` cannot produce a `__proto__` key, so any
  prototype-pollution test built from an object literal is vacuous.** In a
  literal, `__proto__: {...}` sets the prototype instead of creating an own
  property; `stringify` then emits `{}` and the "malicious" document contains
  nothing dangerous at all. `JSON.parse` does create it as an own property.
  Build such documents as raw JSON strings, and assert the precondition
  (`Object.hasOwn(parsed, "__proto__")`) so the test cannot silently go hollow.
- **A reachability guard needs a list of modules it must reach, not just a size
  floor.** `graph.size > 6` proves the traversal reached something; it cannot
  distinguish a graph covering every module that can touch the filesystem from
  one that wandered into six translation catalogues. Without naming what each
  graph is responsible for, the entry set is decorative and gutting it fails
  nothing. A corollary for negative controls on such a guard: removing an entry
  proves nothing if another listed entry already imports it.
- **Canonicalising a path's parent does not confine the path.** The file *name*
  can itself be a symlink into a protected directory, and `OpenOptions::open`
  follows it — the parent check passes and the protected file is truncated.
  Resolve the full target whenever it already exists, not only the directory
  holding it.
- **An ISO day string formatted through `Intl` renders the previous day west of
  UTC.** `new Date("2026-09-21")` is UTC midnight and `dateStyle` formatting
  defaults to the host zone. A calendar day carrying no zone must be formatted
  with `timeZone: "UTC"`; a test deriving its expectation from the same
  `new Date(iso)` the component uses agrees with the bug rather than catching it.
- **`cargo test` parallelises across a shared `static`, and a lock held only
  while mutating it is not enough** — the guard has to be held for the whole
  test body. Tests touching shared Rust state race into spurious failures with
  no bug in the code under test; removing the guard here failed in 8 runs of 8.
- **A bundle-marker guard must enumerate every fake that exists, not the one it
  was written for.** A second fake module ships its own marker, and a script
  greping for a single hardcoded string passes cleanly over a bundle containing
  the other one — the silent pass the guard exists to prevent. Re-run its
  negative control whenever a fake changes shape, and check the existing alias
  list before assuming a support module needs creating.
- **A "computed before X" ordering guard rail is only testable if X can
  discard something the computation would have used.** Where the discard
  criterion is definitionally the same predicate as "this row contributes
  nothing", both orderings agree on every possible fixture and no test can
  separate them. Ask whether the two orderings are separable by any input at
  all before asking for a test that pins one; if they are not, the honest
  output is a comment in the implementation plus a test named for the property
  it really guards — never a test whose title claims the ordering.
- **`String(n)` inside a `t()` placeholder passes lint, type-check and the
  whole suite, and silently breaks NFR-7 in German only.** The placeholder type
  is `string`, so the compiler cannot help, and nothing enforces the `tNumber(n)`
  convention the components otherwise follow; the defect shows up as `1100`
  where `1.100` belongs, and only in one locale. Grep for `String(` under
  `src/components/` whenever a session adds a count-style key.
- **`localZoneOffset` in an end-to-end test means the CI machine's zone, not a
  fixed one.** E2E fixture timestamps must therefore sit at noon UTC, where no
  plausible offset moves them across a day boundary, and every zone-sensitive
  assertion belongs in a unit test with an injected resolver instead. This is
  the general rule for any code that buckets by time.
- **Extend the existing formatter in `src/i18n/format.ts` rather than adding a
  sibling.** `tNumber`/`formatNumber` already took an
  `Intl.NumberFormatOptions` passthrough, so giving `formatPercent`/`tPercent`
  the same shape (defaults first, `...options` last) is additive, leaves every
  call site untouched, and avoids both a duplicate formatter and a hand-built
  sign prefix — which is the U+00A0 and sign-glyph trap in another disguise.
  Check the sibling formatters before assuming a plan's file list fixes the
  file's shape.
- **A negative control that fails to fail is not automatically a plan error —
  ask what the missing test was *for* before concluding the reference was
  merely mis-numbered.** A control predicting two failures produced one, and
  the untouched test genuinely never called the patched function. But the
  property that mattered was the *composite* of the two — that a boundary
  instant lands in exactly one of two adjacent periods — and no test asserted
  it, so the bug would have survived a green suite. Under-failure is a prompt
  to look for the uncovered composite, not a bookkeeping correction.
- **A "sums to N" invariant over two views derived from one array is a
  tautology, and no negative control will reveal it — only reasoning about the
  data flow will.** Where both groupings are built from the same row array, any
  session-level filter applied consistently preserves the sum by construction,
  right or wrong. Pair such an assertion with a concrete expected count from a
  fixture engineered so the wrong rule yields a different number.
- **Passing a default's own value explicitly is a self-agreeing comparison, not
  a test of the default.** Comparing a call with `{ range: ALL_TIME }` against
  one with no options exercises the same `options?.range ?? ALL_TIME`
  expression on both sides, so a bug in what the default *means* moves both
  identically and the equality still holds. Testing a default path needs a case
  where the defaulted behaviour is observable alone — a session with zero
  `result` lines but non-zero `openRequests`, which survives unfiltered and is
  dropped under any bounded range.
- **A trailing `as <TypeName>` on a test helper silently opts a whole file out
  of the compiler fan-out that catches incomplete literals.** Widening a shared
  type only fails the build where the literal is actually checked; one
  assertion on a factory turns that into a no-op for every test in the file,
  and the next field added goes missing there silently. When a session widens a
  shared type, grep the fallout files for `as <TypeName>` as well as for the
  literals.
- **The NUL-byte scan has a permanent, legitimate hit.**
  `test/fixtures/utf16le-lines.bin` is UTF-16LE, so every ASCII character in it
  is a NUL byte, and `--encoding none` correctly refuses to transcode that
  away. The expectation is "prints exactly `test/fixtures/utf16le-lines.bin`",
  never "prints nothing" — the latter trains its reader to wave through the one
  line the check always emits, which is how a real NUL gets past it.
- **A regression pin computed from real data cannot prove a guard-rail that
  happens to be a no-op on that data.** A dedup key that removes a duplicate
  scores identically to no dedup at all when the real dataset never contains
  the duplicate in the first place — the pinned total is the same either way.
  Where a plan defends logic that is inert on the available real data, only a
  synthetic fixture built to contain the duplicate actually tests it; say so
  explicitly rather than citing the real-data pin as coverage for it.
- **Making a shared type's field non-optional fans out into every hand-built
  test object literal that constructs it, including files a session's plan
  does not name.** `tsc` will not pass otherwise. This is expected fallout,
  not scope creep — a plan adding a required field to a widely-used type
  should say so, and an implementer should not hesitate to touch an unlisted
  test file for exactly this reason.
- **A source-level grep guard keyed on plain words also blocks the guarded
  module's own comments from using those words**, and is trivially evadable by
  a differently-spelled field access it wasn't written to catch. It is a cheap
  tripwire, not a proof — write the module's documentation around the words it
  must avoid, and pair the grep with a behavioural test that actually exercises
  the property the grep is a stand-in for. The behavioural test is the one that
  holds; treat the grep as the weaker half.

- **A NUL-byte scan needs a form that works from a non-interactive shell, not
  just an interactive one.** `command grep -rlaP` assumes GNU-compatible grep;
  from this environment's Bash tool the same command resolves to BSD grep,
  which has no `-P` at all, and `ugrep` is not on that shell's `PATH`. `rg -l
  --text --no-ignore --hidden --encoding none -e '\x00' <paths>` is the
  reliable substitute — but only with `--encoding none`: ripgrep otherwise
  detects a UTF-16 BOM, transcodes to UTF-8 before matching, and reports a
  NUL-containing file clean, a silent false negative worse than a command that
  errors loudly. Verify any NUL scan against a synthetic NUL file and a known
  BOM'd fixture, not by trusting the exit code.
- **`querySelectorAll("th")` on an outer table also matches every nested
  table's headers once a detail row nests tables inside it**, inflating a
  column count and making a `colSpan` assertion pass against the wrong number.
  Scope with `:scope > thead > tr > th` to count only the table's own columns.
- **A "shares sum to 1" assertion cannot by itself catch a spurious extra
  category** if the wrong implementation also folds that category into the
  denominator — the shares still sum to 1. Pair any normalised-share assertion
  with an explicit pin on the total/denominator value.
- **`no-irregular-whitespace` does not catch a raw U+00A0 inside a string
  literal.** The rule's `skipStrings` option defaults to `true`, so an
  `eslint.config.js` entry of `{ skipTemplates: true }` widens an already-open
  door, and a comment there claiming string or JSX text is not exempt is wrong.
  Every invisible non-breaking space in a test expectation passes lint silently.
  Derive expected strings from `formatCurrency` / `formatPercent` rather than
  typing them out, because `Intl` emits U+00A0 and not U+0020.
- **A literal U+0000 in a CSS attribute selector can never match.** CSS
  tokenisation replaces a NUL with U+FFFD before the selector engine sees it, so
  `[data-group-key="…U+0000…"]` silently matches nothing. Playwright's
  `toHaveAttribute` compares attribute values in JS and is unaffected: locate a
  NUL-keyed row by index or another non-CSS route, then pin it with a
  `toHaveAttribute` on the key so the assertion stays real.
- **Preact keeps `false` for `data-*` and `aria-*` attributes and drops it for
  every other attribute name.** `data-selected={false}` renders
  `data-selected="false"`; the same expression on a non-hyphenated name removes
  the attribute entirely. Assert both branches, or a test that checks only the
  `true` case cannot distinguish `"false"` from absent.
- **Verify a fixture's "makes the wrong implementation fail" property by
  breaking the implementation.** One-line patches — always use the first
  grouping, always use the global breakdown — take minutes and turn a claim into
  a failure count. Do it once for whichever fixture property a plan calls
  load-bearing, and restore the patched file byte-for-byte afterwards.
- **The NUL-byte scan covers `src plugins scripts e2e test` and not `docs/`,
  where raw NULs are already sitting.** Committed plan documents contain them,
  written while describing a NUL-prefixed sentinel key. Prose about a sentinel
  value is exactly where the byte gets in, so either widen the scan or write the
  escape in documents too.
- **`hasAttribute("onclick")` is a vacuous assertion in Preact.** JSX event
  props are attached with `addEventListener` and never produce an `onclick`
  content attribute, so `expect(el.hasAttribute("onclick")).toBe(false)` passes
  whether or not a handler exists. A test asserting an element is *not*
  clickable must spy on `addEventListener` and carry a positive control on an
  element that is wired — otherwise it certifies exactly the boundary it was
  written to guard.
- **An injectable dependency whose default agrees with the injection on every
  fixture is untested by construction.** Ignoring the injected option entirely
  can pass the entire suite: every ASCII string orders identically under code
  units and under an `Intl.Collator`. Test an injection point with a value no
  default can produce — for a comparator, a deliberately reversed one.
- **A session with no manifest cannot sit inside a named project's group.**
  `resolveProject` maps `meta === null` to `{ kind: "none" }` and `projectKey`
  to the `" none"` bucket, a different group key from any named space. A fixture
  wanting untitled or missing-activity behaviour *inside* a named space needs a
  manifest that carries `spaceId` and simply omits the fields under test: that
  yields `title: ""` and `lastActivityAt: null` without moving the group.
- **Amending a test because a fallback changed its inputs can silently delete
  the coverage the test existed for.** When a plan sanctions amending an
  assertion, check what property the original was guarding and where that
  property now lives.
- **A bundle-grep guard must key on a string that a live code path evaluates,
  and the only proof that it does is grepping a built artefact.** A bare
  `export const MARKER = "…"` that nothing imports is tree-shaken out of the
  output, after which the grep passes cleanly over a bundle that does contain
  the thing being guarded against. Interpolate the marker into an
  always-reachable failure path, and verify against the built file rather than
  the source.
- **A quoted English string in an end-to-end assertion is the translated-text
  trap in its easiest disguise.** `toHaveText("1 session")` reads as a
  numeric-shape assertion and passes, yet breaks under a catalogue edit or the
  other locale — including in a file whose own header promises never to assert
  on translated text. Derive the expected string from the catalogue, and grep
  new specs for quoted English words, not only for obviously translated labels.
- **ESLint's `ignores` does not read `.gitignore`.** Every build output
  directory has to be named in both files, or `eslint .` lints a minified
  bundle and buries the real findings under hundreds of errors from generated
  code. Adding a build output is a two-file edit.
- **`CostTotals` carries no session count, so any "total sessions" figure in
  the UI is necessarily derived.** Summing the group session counts is correct
  only while every grouping is a partition; a filter, or a grouping that puts
  one session in two buckets, breaks it silently and nothing in the types says
  so.
- **A name-level static guard must know the project's own import aliases, and
  is only as good as its last negative control.** `read-only-guarantee.test.ts`
  matched `invoke(` literally while the code it guards imports
  `{ invoke as tauriInvoke }` — a write command called through the alias passed
  the guard clean. Five of six injected breakages were caught; the sixth was
  found only because the control was run rather than reasoned about. Any
  analyser keyed on an identifier has to resolve the binding, or it certifies
  exactly the idiom the codebase uses. Re-run the controls whenever the guarded
  code changes style.
- **`fs:allow-open` is a write-capable permission**: `commands::open` honours a
  caller-supplied `OpenOptions`, so the read-only property of US-1.6 lives in
  the call sites, not in the capability file. Never "simplify" the permission
  list to `fs:read-all` or `fs:default`.
- **The fs plugin's `FileHandle.read` returns `null` at EOF, not `0`** — a read
  loop that breaks on `0` hangs the app, one that breaks on `null` is correct.
  And `FileHandle.close()` goes through `plugin:resources|close`, not a
  `plugin:fs|*` command, so a capability listing only `fs:allow-*` is
  sufficient; there is no missing permission to "fix".
- **Check a plan's boundary values against the pure function that consumes
  them.** S7's plan had Rust populate `local_app_data`/`app_data` on macOS;
  followed literally, `rootCandidates()` would have emitted four macOS paths
  labelled `%LOCALAPPDATA%\…`. Returning `None` was right and the plan was
  wrong.
- **NFR-8 deviation bookkeeping lives in two files.** `CLAUDE.md`'s stack table
  and `REQUIREMENTS.md`'s NFR-8 list both enumerate deviations; updating only
  the first leaves them disagreeing. Edit both together.
- **Grep for leaked reference data case-insensitively.** A case-sensitive search
  for the reference tree's project names reports a clean repository while
  several committed documents contain them capitalised. Any privacy check over
  the tree needs `-i`, or it certifies the wrong answer.
- **Per-audit problems never reach the UI.** `buildReport` takes only the
  scan-wide collector and `SessionRow` carries no problems field, so everything
  `parseAuditLines` records — `malformed-line`, `missing-cost` — is dropped
  before the report. Plumbing it through needs `MAX_PROBLEMS_PER_SCOPE`'s flat
  global cap of 20 replaced by a per-scope cap first, or noisy sessions crowd
  out every scan-level problem.
- **A raw `U+0000` in a TypeScript source survives `tsc`, ESLint and Prettier
  unremarked.** Two shipped in one session — a NUL guard and a map-key
  separator — both semantically correct and both invisible in every editor and
  diff, one whitespace-normalising tool away from silently changing meaning.
  Write `\u0000`, and keep a scan for byte `0x00` over `src/`, `plugins/`,
  `scripts/`, `e2e/` and `test/`. One way such a byte gets in is the editing
  tools themselves: an escape sequence typed into a file-writing parameter can
  be decoded before it reaches disk, yielding a raw `0x00` rather than the six
  literal characters. Double-escape it, and let the byte scan settle which of
  the two actually landed.
- **The NUL-byte scan needs the right command, and it is not the obvious one.**
  `grep -rIl $'\0' …` is truncated by bash to `grep -rIl "" …`: it matches every
  text file and, because of `-I`, skips the one file that actually contains a
  NUL. `grep -rlP '\x00' …` fails too — without `-a`, grep classifies a
  NUL-containing file as binary and `-l` reports nothing. The working form is
  `grep -rlaP '\x00' src plugins scripts e2e test`, expecting no output; verify
  it against a synthetic NUL-containing file rather than trusting it. Compounding
  this, `grep` in this development shell is a bash function wrapping `ugrep` with
  `-I`, `--hidden` and `--exclude-dir` forced on, so any command relying on stock
  `grep` behaviour — especially binary-file handling — does something else.
  `command grep` bypasses the wrapper.
- **A spec that boots a Vite dev server needs `// @vitest-environment node`.**
  Under jsdom, esbuild aborts with `Invariant violation: "new
  TextEncoder().encode("") instanceof Uint8Array" is incorrectly false` —
  jsdom's `Uint8Array` belongs to a different realm than Node's.
- **Vite's `server.port: 0` means port 5173, not an ephemeral port**, because
  `0` is falsy and falls through to the default; and a dev server with no
  explicit `host` binds `::1` only, so Node's `fetch` to `127.0.0.1` gets
  `ECONNREFUSED`. Pass `host: "127.0.0.1"` and read the bound port from
  `server.httpServer.address()`.
- **Reference tree constants**: 1,413,585,188 integer micro-USD, 150 sessions,
  508 requests, 7 projects; the cost split at shipped list prices sums to
  1,448,439,674. Asserted in `src/model/reference-distribution.test.ts`. Pin them rather than re-deriving;
  the tree is gitignored and CI never sees it.
- **Vitest hides `console.log` from passing tests**: the default reporter
  swallows it, so anything logged "for a human to read" is invisible under
  `npm test` and `npm run regression`. Use `--reporter=verbose`, or assert it.
- **`display` in manifest folder entries is a path, not a label**: both
  `resolvedFolderKinds[].display` and object-form `userSelectedFolders[].display`
  hold a full path; only `name` is a bare label. Treating `display` as
  non-path-like collapses distinct folders onto a shared basename key and
  mis-attributes cost across projects.
- **Hand-built literals are not a substitute for a fixture** when the parser is
  the step that populates the field under test — pre-filling that field assumes
  away the only thing that can go wrong. If a plan names a fixture, ask what
  step it exercises before replacing it.
- **Build a test so the wrong implementation gives a different answer**: a zone
  test using instants at 00:30 UTC passes under any constant offset (use
  instants near local midnight straddling the jump); a comparator test that only
  checks tie-break stability at equal values misses a null verdict multiplied by
  the direction sign, which inverts "nulls last" on the descending pass.
- **`localeCompare` is the model layer's back door to i18n**: `src/model/` bans
  `src/i18n/` imports, but a bare `localeCompare` reaches host-locale collation
  anyway and makes ordering machine-dependent. Compare by code unit; inject a
  collator where real collation is needed.
