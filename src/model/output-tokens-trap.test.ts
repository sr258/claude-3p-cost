import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAuditText } from "./audit-parser.js";
import { ASSISTANT_NOISE_JSONL, TOOL_USAGE_JSONL } from "../../test/fixtures/audit/index.js";

/**
 * The roadmap's named exit criterion for S3 (MAP.md §4.1), kept in its own
 * file so it cannot be lost in a refactor of the main spec (S3 plan §10).
 * S12 added the codebase's first `assistant` branch (`tool-usage.ts`,
 * delegated to from `audit-parser.ts`'s `assistant` case) for the now-removed
 * tool-usage feature; S16f deletes that branch along with the feature, so the
 * parser has gone back to having no `assistant`-specific code at all, and the
 * original source grep is restored below.
 */
describe("output tokens trap", () => {
  it("output tokens come from the result line, not from assistant lines", () => {
    const text = readFileSync(ASSISTANT_NOISE_JSONL, "utf-8");
    const session = parseAuditText("b2c3d4e5", text);

    // The wrong number is whatever the fixture's non-result lines carry, read
    // from the fixture rather than hard-coded, so this assertion keeps biting
    // if the fixture is reshaped. MAP.md §4.1 measured 1,661 against 152,004
    // on a real session; the fixture reproduces the 1–3 per-line snapshot, and
    // the contrast, not that session's total.
    const snapshotSum = text
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as { message?: { usage?: { output_tokens?: number } } })
      .reduce((sum, obj) => sum + (obj.message?.usage?.output_tokens ?? 0), 0);

    expect(snapshotSum).toBeGreaterThan(0);
    expect(session.requests).toHaveLength(1);
    expect(session.requests[0].usage.outputTokens).toBe(152004);
    expect(session.requests[0].usage.outputTokens).not.toBe(snapshotSum);
  });

  it("the parser source contains no assistant branch", () => {
    // S3's original named exit criterion, restored now that S16f removed the
    // S12 tool-usage branch: the parser must not read an `assistant` line's
    // `type === "assistant"` at all -- it falls through to the generic
    // ignore branch along with every other unread type.
    const source = readFileSync(join(process.cwd(), "src", "model", "audit-parser.ts"), "utf-8");
    expect(source).not.toMatch(/type\s*===\s*"assistant"/);
  });

  it("an assistant line carrying tool_use blocks still contributes no tokens or cost", () => {
    // The fixture's assistant lines carry both the 1-3-token snapshot AND
    // tool_use blocks (now unread by anything) -- proof the result line's
    // own usage total wins regardless.
    const text = readFileSync(TOOL_USAGE_JSONL, "utf-8");
    const session = parseAuditText("f00d1234", text);

    const snapshotSum = text
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as { message?: { usage?: { output_tokens?: number } } })
      .reduce((sum, obj) => sum + (obj.message?.usage?.output_tokens ?? 0), 0);

    expect(snapshotSum).toBeGreaterThan(0);
    expect(session.requests).toHaveLength(1);
    expect(session.requests[0].usage.outputTokens).toBe(90210);
    expect(session.requests[0].usage.outputTokens).not.toBe(snapshotSum);
  });
});
