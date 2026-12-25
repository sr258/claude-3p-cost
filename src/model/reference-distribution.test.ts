/**
 * The reference distribution, read against `reference-material/` at runtime
 * (S4 plan §6). Skips cleanly when that directory is absent — as it will be
 * in CI, since the directory is gitignored and never committed. Asserts
 * counts only; the discovered names are `console.log`ged for a human to
 * read and never written to disk or asserted on (NFR-6).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAuditBytes } from "./audit-parser.js";
import { DEFAULT_PRICES } from "./default-prices.js";
import { buildManifestIndex, parseManifestBytes } from "./manifest.js";
import { PRICE_FIELDS } from "./prices.js";
import { createProblemCollector } from "./problems.js";
import { projectKey, resolveSessions, summarizeGaps } from "./project-assignment.js";
import { buildReport } from "./report.js";
import { mergeSpaceIndexes, parseSpacesBytes } from "./spaces.js";
import type { ParsedManifest } from "./project-types.js";
import { recomputeSessions } from "./recompute.js";
import { buildCostSplit } from "./cost-split.js";
import { ALL_TIME } from "./date-range.js";
import { utcOffset } from "./time-buckets.js";
import { buildChartSeries } from "./trend.js";

const repoRoot = process.cwd();
const dir = process.env.CLAUDE3P_REFERENCE_DIR ?? join(repoRoot, "reference-material");

function walk(root: string, predicate: (fileName: string) => boolean): string[] {
  const out: string[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current)) {
      const full = join(current, entry);
      const stats = statSync(full);
      if (stats.isDirectory()) {
        stack.push(full);
      } else if (predicate(entry)) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

describe.skipIf(!existsSync(dir))("reference distribution", () => {
  it("matches the known counts of the local reference-material tree", () => {
    const problems = createProblemCollector();

    const spacesFiles = walk(dir, (name) => name === "spaces.json");
    const spaceIndexes = spacesFiles.map((path) => parseSpacesBytes(readFileSync(path), problems));
    const spaces = mergeSpaceIndexes(spaceIndexes);

    const manifestFiles = walk(dir, (name) => name.startsWith("local_") && name.endsWith(".json"));
    const manifests: ParsedManifest[] = [];
    for (const path of manifestFiles) {
      const parsed = parseManifestBytes(readFileSync(path), basename(path), problems);
      if (parsed !== null) {
        manifests.push(parsed);
      }
    }
    const index = buildManifestIndex(manifests, problems);

    const auditFiles = walk(dir, (name) => name === "audit.jsonl");
    const audits = auditFiles.map((path) => {
      const sourceId = basename(dirname(path));
      return parseAuditBytes(sourceId, readFileSync(path));
    });

    const resolved = resolveSessions(audits, index, spaces, problems);
    const gaps = summarizeGaps(resolved);

    const buckets = new Map<string, string>();
    for (const session of resolved) {
      const key = projectKey(session.project);
      if (!buckets.has(key)) {
        const label =
          session.project.kind === "named"
            ? session.project.name
            : session.project.kind === "unknown"
              ? `unknown:${session.project.spaceId}`
              : "(no project)";
        buckets.set(key, label);
      }
    }
    // A human reads this to confirm seven entries: the six recognisable
    // project names plus the no-project bucket. Never asserted, never
    // written to a file (plan §6, §9 Tier 2) — the repository's guarantee is
    // the count below, not the names.
    console.log("Reference distribution buckets:", [...buckets.values()]);

    expect(spaces.size).toBe(6);
    expect(buckets.size).toBe(7);
    expect(manifests.length).toBe(152);
    expect(audits.length).toBe(150);
    expect(gaps.openRequests).toBe(14);
    expect(gaps.sessionsWithoutManifest).toBe(0);
    expect(resolved.filter((r) => r.project.kind === "unknown")).toHaveLength(0);
    expect(problems.problems.filter((p) => p.kind === "duplicate-session-key")).toHaveLength(2);

    // US-1.3's whole-tree regression (S5 plan §7). The exact sum is asserted
    // to the cent, not the POC's printed 1413.58 — the POC rounds per session
    // before summing, which is precisely the bug S5 does not port (plan §2 Q9).
    const report = buildReport(resolved, problems.problems);

    expect(report.sessions).toHaveLength(150);
    expect(report.totals.requests).toBe(508);
    expect(report.projectGroups).toHaveLength(7);
    expect(Math.round(report.totals.costMicroUsd / 10_000) / 100).toBe(1413.59);
    // Measured in S5, not independently confirmed against what Claude Desktop
    // displays — unlike the seven projects above. Pinned so it cannot drift.
    expect(report.totals.costMicroUsd).toBe(1_413_585_188);

    // S15 plan §6: with [1m] defaults shipped (Q1), every model actually
    // seen in this real tree has a COMPLETE default — every one of the five
    // fields is non-null. Inert as coverage for "a model with no default
    // gets an empty row" (LEARNINGS: a regression pin computed from real
    // data cannot prove a guard-rail that is a no-op on that data) — that
    // property is covered by the synthetic fixture in price-table.test.ts.
    for (const modelTotal of report.models.models) {
      const price = DEFAULT_PRICES.get(modelTotal.model);
      expect(price, `no shipped default for ${modelTotal.model}`).toBeDefined();
      for (const field of PRICE_FIELDS) {
        expect(price![field], `${modelTotal.model}.${field}`).not.toBeNull();
      }
    }

    // S16 plan §5.8: pins what the pipeline ACTUALLY yields for the own-price
    // recomputation under the shipped defaults. Every model in this real tree
    // has a complete shipped default (asserted just above), so
    // `recomputeSessions` never excludes a session here — this is the "own
    // price, 1h + web search column" figure, not a test of the exclusion rule
    // (that is inert on real data and covered by synthetic fixtures instead,
    // per LEARNINGS). S16f removes the 5-minute bracket entirely; the figure
    // below is the one that survives, unchanged by that removal.
    //
    // This is the plan's §5.8 figure, derived independently during planning,
    // and the pipeline now reproduces it to the micro-USD. It did NOT at
    // first: an earlier `recomputeSessions` pooled the included sessions'
    // token counts and priced the pool once, which is 22 µUSD below Q7's
    // "sum of the included sessions' figures" on this tree. The gap was the
    // rounding order, and it was the implementation's, not the plan's — the
    // agreement below is the cross-check that says so.
    const recomputation = recomputeSessions(report.sessions, DEFAULT_PRICES);
    expect(recomputation.excluded.sessions).toBe(0);
    expect(recomputation.costMicroUsd).toBe(1_448_439_674);

    // S16f plan §3.3: the SPLIT's own real-data pin — the quantity US-3.1
    // actually displays, summed over every session, not the own-price
    // recomputation above. The two arithmetics are expected to coincide here
    // (both round per session per model), but `buildCostSplit` is a separate
    // code path with its own category aggregation, web-search drop rule and
    // classification, and nothing else in the suite prices real token counts
    // through it. Compared EXACTLY; a mismatch is stop-and-report, never a
    // re-pin (LEARNINGS: two numbers that agree "to within a rounding error"
    // have not agreed).
    let splitTotalMicroUsd = 0;
    let unpricedSessions = 0;
    let noModelDataSessions = 0;
    let unattributedMicroUsd = 0;
    for (const session of report.sessions) {
      const split = buildCostSplit(session.models, session.totals.costMicroUsd, DEFAULT_PRICES);
      if (split.kind === "ok") {
        splitTotalMicroUsd += split.estimatedTotalMicroUsd;
        unattributedMicroUsd += split.unattributedCostMicroUsd;
      } else if (split.kind === "unpriced") {
        unpricedSessions += 1;
      } else if (split.kind === "noModelData") {
        noModelDataSessions += 1;
      }
    }
    expect(splitTotalMicroUsd).toBe(1_448_439_674);
    // §3.2: the real tree contains no unpriced model, no session with result
    // lines but no `modelUsage`, and no unattributed remainder at all — so
    // those three branches have NO real-data coverage and are tested only by
    // the synthetic fixtures in `cost-split.test.ts`. Pinned here so that
    // stays a stated fact rather than an assumption.
    expect(unpricedSessions).toBe(0);
    expect(noModelDataSessions).toBe(0);
    expect(unattributedMicroUsd).toBe(0);
    // §3.1: the split at the 1-hour cache-write rate overshoots the measured
    // total by +2.47 %. That residual is the reason for every "≈" on the page
    // and is never scaled away.
    expect(splitTotalMicroUsd).toBeGreaterThan(report.totals.costMicroUsd);

    // S16c §3.4: the real-data companion to the synthetic duplicate fixture
    // in `report.test.ts`'s "findSession reports the count when two rows
    // share an id" — `sessionId` is NOT guaranteed unique across merged
    // roots/accounts/profiles in general, but this pin says the real
    // reference tree happens to have none (LEARNINGS: a real-data pin cannot
    // prove a guard inert on that data; the synthetic fixture is the one
    // that actually exercises `findSession`'s "ambiguous" branch).
    const sessionIds = report.sessions.map((s) => s.sessionId);
    expect(new Set(sessionIds).size).toBe(sessionIds.length);

    // S16e plan §8.5: "Alles" shows 1,413.59 USD through the CHART, not only
    // through `report.totals`. The reference tree spans 2026-08-03 to
    // 2026-09-14 (43 days), so the chart picks "day" granularity and draws
    // 43 points. An exact integer identity — never "within a rounding
    // error" (LEARNINGS) — proves the chart neither invents nor loses money
    // under "Alles".
    const chartSeries = buildChartSeries(report.sessions, utcOffset, ALL_TIME);
    expect(chartSeries.granularity).toBe("day");
    expect(chartSeries.points).toHaveLength(43);
    const chartSum =
      chartSeries.points.reduce((sum, p) => sum + p.costMicroUsd, 0) +
      chartSeries.undated.costMicroUsd;
    expect(chartSum).toBe(1_413_585_188);
  });
});
