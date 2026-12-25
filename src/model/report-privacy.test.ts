/**
 * NFR-6 containment for `buildReport` (S5 plan §9.5). Fixtures used here
 * actually carry a `systemPrompt`, an `initialMessage` and an absolute-looking
 * path, so the assertions can fail.
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { describe, expect, it } from "vitest";
import { createAuditAccumulator, parseAuditText } from "./audit-parser.js";
import { ALL_TIME } from "./date-range.js";
import { buildManifestIndex, parseManifestText } from "./manifest.js";
import { createProblemCollector } from "./problems.js";
import { resolveSession } from "./project-assignment.js";
import { buildReport } from "./report.js";
import { buildTrend } from "./trend.js";
import { utcOffset } from "./time-buckets.js";
import {
  MANIFEST_ORDINARY_JSON,
  MANIFEST_SENSITIVE_FIELDS_JSON,
} from "../../test/fixtures/sessions/index.js";
import { TOOL_USAGE_JSONL } from "../../test/fixtures/audit/index.js";

function readText(path: string): string {
  return readFileSync(path, "utf-8");
}

describe("report privacy", () => {
  it("a SessionRow carries no cwd, systemPrompt, initialMessage or instructions field", () => {
    const problems = createProblemCollector();
    const parsed = parseManifestText(
      readText(MANIFEST_SENSITIVE_FIELDS_JSON),
      basename(MANIFEST_SENSITIVE_FIELDS_JSON),
      problems,
    )!;
    const index = buildManifestIndex([parsed], problems);
    const audit = createAuditAccumulator(parsed.meta.sessionId).finish();
    const resolved = resolveSession(audit, index, new Map(), problems);

    const report = buildReport([resolved], problems.problems);
    const keys = Object.keys(report.sessions[0]);
    expect(keys).not.toContain("cwd");
    expect(keys).not.toContain("systemPrompt");
    expect(keys).not.toContain("initialMessage");
    expect(keys).not.toContain("instructions");
  });

  it("no Problem emitted while building a report contains a path separator", () => {
    const problems = createProblemCollector();
    const parsed = parseManifestText(
      readText(MANIFEST_ORDINARY_JSON),
      basename(MANIFEST_ORDINARY_JSON),
      problems,
    )!;
    const index = buildManifestIndex([parsed], problems);
    const audit = createAuditAccumulator(parsed.meta.sessionId).finish();
    const resolved = resolveSession(audit, index, new Map(), problems);

    const report = buildReport([resolved], problems.problems);
    for (const problem of report.problems) {
      expect(problem.scope).not.toMatch(/[/\\]/);
      expect(problem.hint ?? "").not.toMatch(/[/\\]/);
    }
  });

  it("the full folder path is reachable only through ConnectedFolder.path", () => {
    const problems = createProblemCollector();
    const parsed = parseManifestText(
      readText(MANIFEST_ORDINARY_JSON),
      basename(MANIFEST_ORDINARY_JSON),
      problems,
    )!;
    const index = buildManifestIndex([parsed], problems);
    const audit = createAuditAccumulator(parsed.meta.sessionId).finish();
    const resolved = resolveSession(audit, index, new Map(), problems);

    const report = buildReport([resolved], problems.problems);
    const session = report.sessions[0];
    expect(session.folder.kind).toBe("folders");
    if (session.folder.kind === "folders") {
      const fullPath = session.folder.folders[0].path;
      expect(fullPath).toContain("/");
      // The only other place the full path could leak into is the group key,
      // which is expected and documented (S5 plan §2 Q3) — not a Problem,
      // not a title, not anywhere else on the row.
      expect(JSON.stringify(session.title)).not.toContain(fullPath);
    }
  });

  it("SessionRow.requests carries no path-like and no free-text field", () => {
    const problems = createProblemCollector();
    const parsed = parseManifestText(
      readText(MANIFEST_ORDINARY_JSON),
      basename(MANIFEST_ORDINARY_JSON),
      problems,
    )!;
    const index = buildManifestIndex([parsed], problems);
    const accumulator = createAuditAccumulator(parsed.meta.sessionId);
    accumulator.pushLine(
      JSON.stringify({
        type: "result",
        timestamp: "2026-01-01T00:00:00.000Z",
        total_cost_usd: 0.5,
        duration_ms: 1000,
        duration_api_ms: 900,
        num_turns: 1,
        is_error: false,
        session_id: "11111111-2222-3333-4444-555555555555",
      }),
    );
    const audit = accumulator.finish();
    const resolved = resolveSession(audit, index, new Map(), problems);

    const report = buildReport([resolved], problems.problems);
    expect(report.sessions[0]!.requests.length).toBeGreaterThan(0);
    for (const request of report.sessions[0]!.requests) {
      const keys = Object.keys(request);
      expect(keys).not.toContain("cwd");
      expect(keys).not.toContain("path");
      expect(keys).not.toContain("prompt");
      expect(keys).not.toContain("systemPrompt");
      expect(keys).not.toContain("initialMessage");
      expect(JSON.stringify(request)).not.toMatch(/[/\\]/);
    }
  });

  it("no tool_use id and no tool input reaches SessionRow from a log full of them", () => {
    const rawText = readText(TOOL_USAGE_JSONL);
    // Precondition (S16f plan §8, and NC7): the fixture must actually carry
    // tool_use ids, tool NAMES and tool INPUT text, or every negative
    // assertion below passes vacuously once the parser stops reading
    // `assistant` lines at all. Asserting the trigger is present is what
    // keeps this test from going hollow.
    expect(rawText).toMatch(/toolu_/);
    expect(rawText).toContain('"name":"Bash"');
    expect(rawText).toContain("secret.txt");
    expect(rawText).toContain("whoami");

    const problems = createProblemCollector();
    const parsed = parseManifestText(
      readText(MANIFEST_ORDINARY_JSON),
      basename(MANIFEST_ORDINARY_JSON),
      problems,
    )!;
    const index = buildManifestIndex([parsed], problems);
    const audit = parseAuditText(parsed.meta.sessionId, rawText);
    const resolved = resolveSession(audit, index, new Map(), problems);

    const report = buildReport([resolved], problems.problems);
    const session = report.sessions[0]!;
    const serialised = JSON.stringify(session);
    expect(serialised).not.toMatch(/toolu_/);
    // The tool's own name is as much a leak as its id once nothing displays
    // it (NFR-6), and the input text is the sensitive half outright.
    expect(serialised).not.toContain("Bash");
    expect(serialised).not.toContain("secret.txt");
    expect(serialised).not.toContain("whoami");
  });

  it("an assistant line with tool_use blocks parses with no problem and no cost contribution", () => {
    const rawText = readText(TOOL_USAGE_JSONL);
    const problems = createProblemCollector();
    const parsed = parseManifestText(
      readText(MANIFEST_ORDINARY_JSON),
      basename(MANIFEST_ORDINARY_JSON),
      problems,
    )!;
    const index = buildManifestIndex([parsed], problems);
    const audit = parseAuditText(parsed.meta.sessionId, rawText);
    const resolved = resolveSession(audit, index, new Map(), problems);

    const report = buildReport([resolved], problems.problems);
    // The fixture's nine `assistant` lines are tolerated silently -- no
    // `malformed-line`/`non-object-line` problem is recorded for any of
    // them (the manifest's own unrelated `unknown-space` problem, from using
    // an empty space index here, is not what this test is about), and the
    // session's total cost is exactly the single `result` line's
    // `total_cost_usd` (2.5 USD).
    expect(
      report.problems.filter((p) => p.kind === "malformed-line" || p.kind === "non-object-line"),
    ).toEqual([]);
    expect(report.sessions[0]!.totals.costMicroUsd).toBe(2_500_000);
    expect(report.sessions[0]!.totals.requests).toBe(1);
  });

  it("the new filter fields carry no path and no free text (S13 plan §4.2)", () => {
    const problems = createProblemCollector();
    const parsed = parseManifestText(
      readText(MANIFEST_ORDINARY_JSON),
      basename(MANIFEST_ORDINARY_JSON),
      problems,
    )!;
    const index = buildManifestIndex([parsed], problems);
    const audit = createAuditAccumulator(parsed.meta.sessionId).finish();
    const resolved = resolveSession(audit, index, new Map(), problems);

    const report = buildReport([resolved], problems.problems, {
      range: { fromMs: 0, toMs: Date.now() },
    });

    const sessionKeys = Object.keys(report.sessions[0] ?? {});
    expect(sessionKeys).not.toContain("path");
    expect(sessionKeys).not.toContain("cwd");
    // report.range and report.excluded are numbers/null only.
    expect(typeof report.range.fromMs === "number" || report.range.fromMs === null).toBe(true);
    expect(typeof report.range.toMs === "number" || report.range.toMs === null).toBe(true);
    expect(Object.values(report.excluded).every((v) => typeof v === "number")).toBe(true);
    expect(JSON.stringify(report.range)).not.toMatch(/[/\\]/);
    expect(JSON.stringify(report.excluded)).not.toMatch(/[/\\]/);
  });

  it("no TrendPoint or TrendSeries field carries a path, an id or free text (S14 plan §6 test 15)", () => {
    const problems = createProblemCollector();
    const parsed = parseManifestText(
      readText(MANIFEST_SENSITIVE_FIELDS_JSON),
      basename(MANIFEST_SENSITIVE_FIELDS_JSON),
      problems,
    )!;
    const index = buildManifestIndex([parsed], problems);
    const accumulator = createAuditAccumulator(parsed.meta.sessionId);
    accumulator.pushLine(
      JSON.stringify({
        type: "result",
        timestamp: "2026-01-01T00:00:00.000Z",
        total_cost_usd: 0.5,
        duration_ms: 1000,
        duration_api_ms: 900,
        num_turns: 1,
        is_error: false,
        session_id: "11111111-2222-3333-4444-555555555555",
      }),
    );
    const audit = accumulator.finish();
    const resolved = resolveSession(audit, index, new Map(), problems);
    const report = buildReport([resolved], problems.problems);

    const series = buildTrend(report.sessions, "day", utcOffset, ALL_TIME);
    expect(series.points.length).toBeGreaterThan(0);
    for (const point of series.points) {
      // Keys are "YYYY-MM" / "YYYY-MM-DD" only.
      expect(point.key).toMatch(/^\d{4}-\d{2}(-\d{2})?$/);
      const keys = Object.keys(point);
      expect(keys).not.toContain("path");
      expect(keys).not.toContain("cwd");
      expect(keys).not.toContain("id");
      expect(JSON.stringify(point)).not.toMatch(/[/\\]/);
    }
    expect(JSON.stringify(series.undated)).not.toMatch(/[/\\]/);
  });
});
