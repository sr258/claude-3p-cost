import type { DetectedEncoding } from "./encoding.js";
import type { Problem } from "./problems.js";

export interface TokenUsage {
  readonly inputTokens: number;
  /**
   * From the RESULT line's usage block only — never from an assistant line.
   * `output_tokens` on `assistant` lines is the `message_start` snapshot (1–3
   * tokens), not the true total (MAP.md §4.1). See `audit-parser.ts` §5.
   */
  readonly outputTokens: number;
  readonly cacheCreationInputTokens: number;
  readonly cacheReadInputTokens: number;
}

export interface ModelUsageRecord {
  /** The exact modelUsage key. The "[1m]" suffix is NEVER normalised away. */
  readonly model: string;
  readonly costMicroUsd: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheReadInputTokens: number;
  readonly cacheCreationInputTokens: number;
  readonly webSearchRequests: number;
  readonly provider: string | null;
  readonly costBasis: string | null;
  readonly contextWindow: number | null;
}

export interface RequestRecord {
  /** Raw ISO-8601 string exactly as it appears. NEVER parsed here — no clock in src/model. */
  readonly timestamp: string | null;
  readonly costMicroUsd: number;
  readonly durationMs: number;
  readonly durationApiMs: number;
  readonly numTurns: number;
  readonly isError: boolean;
  readonly usage: TokenUsage;
  readonly models: readonly ModelUsageRecord[];
}

export interface LifecycleCounts {
  readonly queued: number;
  readonly started: number;
  readonly completed: number;
}

export interface AuditSession {
  /** Caller-supplied: the session directory name. The parser does no I/O and cannot know it. */
  readonly sourceId: string;
  /** Derived from the system/init cwd; falls back to sourceId. */
  readonly sessionId: string;
  /** Sensitive-ish: displayed as a basename at most, never exported (NFR-6). */
  readonly cwd: string | null;
  readonly initModel: string | null;
  /** result.session_id — the CLI session UUID. NOT the session directory. See §10. */
  readonly cliSessionId: string | null;
  readonly requests: readonly RequestRecord[];
  readonly lifecycle: LifecycleCounts;
  /** max(0, started - completed) — the "offene Anfragen" figure of US-1.5. */
  readonly openRequests: number;
  /** Non-empty lines seen, malformed ones included. */
  readonly lineCount: number;
  /** Uncapped, unlike `problems`. */
  readonly malformedLineCount: number;
  readonly encoding: DetectedEncoding | null;
  /** Capped at MAX_PROBLEMS_PER_SCOPE. */
  readonly problems: readonly Problem[];
}
