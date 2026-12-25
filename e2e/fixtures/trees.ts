/**
 * The three fixture trees the Playwright specs drive (S8 plan §6.10). Every
 * value is invented — nothing copied, quoted or paraphrased from the
 * reference tree, which is not in Git and never will be (plan §0.4).
 */
import { folderKey, folderRefOf, NO_FOLDER_KEY } from "../../src/model/folder-grouping.js";
import { projectKey } from "../../src/model/project-assignment.js";
import type { FakeTree } from "../support/fake-tauri-plugin.js";

const HOST_ENVIRONMENT = Object.freeze({
  platform: "windows" as const,
  localAppData: "C:/Users/e2e/AppData/Local",
  appData: "C:/Users/e2e/AppData/Roaming",
  home: null,
});

/** Candidate roots that do not exist: zero directories, zero files. */
export const emptyTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({}),
  hostEnvironment: HOST_ENVIRONMENT,
});

const SMOKE_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const SMOKE_SESSION = `${SMOKE_ROOT}/acct-1/profile-1/sess-smoke`;

/**
 * One session with a multi-line `audit.jsonl`, read through the fake
 * `FileHandle` in chunks smaller than the file — the read loop only
 * terminates correctly if the fake returns `null` at EOF, never `0`
 * (LEARNINGS; plan §0.3 item 1, §7.2's named harness test).
 */
/** The single result line in `smokeTree`'s audit log. */
export const SMOKE_TOTAL_USD = 4.2;

export const smokeTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({
    [`${SMOKE_SESSION}/audit.jsonl`]: [
      '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
      '{"type":"command_lifecycle","state":"queued"}',
      '{"type":"command_lifecycle","state":"started"}',
      '{"type":"result","timestamp":"2026-02-01T08:00:00.000Z","total_cost_usd":4.20,"duration_ms":5000,"duration_api_ms":4500,"num_turns":1,"is_error":false,"session_id":"sess-smoke-full-uuid"}',
      '{"type":"command_lifecycle","state":"completed"}',
      "",
    ].join("\n"),
  }),
  hostEnvironment: HOST_ENVIRONMENT,
});

const OVERVIEW_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const OVERVIEW_PROFILE = `${OVERVIEW_ROOT}/acct-1/profile-1`;

function resultLine(fields: {
  readonly timestamp: string;
  readonly totalCostUsd: number;
  readonly durationMs: number;
  readonly durationApiMs: number;
  readonly numTurns: number;
  readonly sessionId: string;
  readonly modelUsage?: Record<string, unknown>;
  /** S11 plan §6: optional so every pre-S11 tree above is untouched. */
  readonly usage?: Record<string, unknown>;
  readonly serverToolUse?: {
    readonly webSearchRequests?: number;
    readonly webFetchRequests?: number;
  };
  readonly subagentStats?: Record<string, unknown>;
  readonly isError?: boolean;
}): string {
  const usage =
    fields.usage || fields.serverToolUse
      ? {
          ...fields.usage,
          ...(fields.serverToolUse
            ? {
                server_tool_use: {
                  web_search_requests: fields.serverToolUse.webSearchRequests ?? 0,
                  web_fetch_requests: fields.serverToolUse.webFetchRequests ?? 0,
                },
              }
            : {}),
        }
      : undefined;
  return JSON.stringify({
    type: "result",
    timestamp: fields.timestamp,
    total_cost_usd: fields.totalCostUsd,
    duration_ms: fields.durationMs,
    duration_api_ms: fields.durationApiMs,
    num_turns: fields.numTurns,
    is_error: fields.isError ?? false,
    session_id: fields.sessionId,
    ...(fields.modelUsage ? { modelUsage: fields.modelUsage } : {}),
    ...(usage ? { usage } : {}),
    ...(fields.subagentStats ? { subagent_stats: fields.subagentStats } : {}),
  });
}

/**
 * S12 plan §6: an `assistant` line carrying `tool_use` blocks, mirroring
 * `resultLine`'s optional-field style. `requestId` is optional so a caller
 * can reproduce the "no request_id" dedup fallback deliberately; every
 * `tools` entry becomes one `tool_use` block with its own invented id.
 */
function assistantLine(fields: {
  readonly requestId?: string;
  readonly tools: readonly { readonly id: string; readonly name: string }[];
}): string {
  return JSON.stringify({
    type: "assistant",
    ...(fields.requestId ? { request_id: fields.requestId } : {}),
    message: {
      usage: { output_tokens: 2 },
      content: fields.tools.map((tool) => ({
        type: "tool_use",
        id: tool.id,
        name: tool.name,
      })),
    },
  });
}

// Highest-cost group: above 1000 USD with non-zero cents, so a wrong locale
// format or a wrong sort order gives a visibly different answer (plan §0.3
// item 5). Carries a model-variant suffix alongside its base model (the
// "[1m]" suffix is never normalised away, MAP.md) and one aborted request —
// a `command_lifecycle` "started" with no matching "completed"/result.
const NEBULA_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-opus-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}', // aborted: no matching completed
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-01-01T09:00:00.000Z",
    totalCostUsd: 1234.56,
    durationMs: 120_000,
    durationApiMs: 110_000,
    numTurns: 5,
    sessionId: "nebula01-full-uuid",
    modelUsage: {
      "claude-opus-5": { costUSD: 600.0, inputTokens: 5000, outputTokens: 9000 },
      "claude-opus-5[1m]": { costUSD: 634.56, inputTokens: 5000, outputTokens: 11000 },
    },
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

const QUARTZ_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-01-02T09:00:00.000Z",
    totalCostUsd: 300.1,
    durationMs: 30_000,
    durationApiMs: 28_000,
    numTurns: 2,
    sessionId: "quartz02-full-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

const GHOST_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-01-03T09:00:00.000Z",
    totalCostUsd: 50.25,
    durationMs: 8_000,
    durationApiMs: 7_500,
    numTurns: 1,
    sessionId: "ghost03-full-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

const NOPROJ_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-01-04T09:00:00.000Z",
    totalCostUsd: 10.0,
    durationMs: 2_000,
    durationApiMs: 1_800,
    numTurns: 1,
    sessionId: "noproj04-full-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

/** The exact sum of the four sessions below: 1234.56 + 300.10 + 50.25 + 10.00. */
export const OVERVIEW_TOTAL_USD = 1594.91;

/**
 * Four project buckets (plan §6.10): two named spaces ("Nebula Launch",
 * "Quartz Program"), one session whose manifest names a `spaceId` absent
 * from `spaces.json` (unknown), and one session with no manifest at all
 * (none). Cost descending: nebula > quartz > ghost (unknown) > noproj (none).
 */
export const overviewTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({
    [`${OVERVIEW_PROFILE}/spaces.json`]: JSON.stringify([
      { id: "space-nebula", name: "Nebula Launch" },
      { id: "space-quartz", name: "Quartz Program" },
    ]),
    [`${OVERVIEW_PROFILE}/local_nebula01-manifest-uuid.json`]: JSON.stringify({
      title: "Nebula kickoff",
      spaceId: "space-nebula",
      model: "claude-opus-5",
    }),
    [`${OVERVIEW_PROFILE}/local_quartz02-manifest-uuid.json`]: JSON.stringify({
      title: "Quartz sync",
      spaceId: "space-quartz",
      model: "claude-sonnet-5",
    }),
    [`${OVERVIEW_PROFILE}/local_ghost03-manifest-uuid.json`]: JSON.stringify({
      title: "Ghost project",
      spaceId: "ghost-space-unknown",
      model: "claude-sonnet-5",
    }),
    // noproj04 has no manifest at all — ProjectRef "none".
    [`${OVERVIEW_PROFILE}/nebula01/audit.jsonl`]: NEBULA_AUDIT,
    [`${OVERVIEW_PROFILE}/quartz02/audit.jsonl`]: QUARTZ_AUDIT,
    [`${OVERVIEW_PROFILE}/ghost03/audit.jsonl`]: GHOST_AUDIT,
    [`${OVERVIEW_PROFILE}/noproj04/audit.jsonl`]: NOPROJ_AUDIT,
  }),
  hostEnvironment: HOST_ENVIRONMENT,
});

// ─── drilldownTree (S9, US-2.2) ────────────────────────────────────────────
// Every value invented (plan §0.2); nothing copied, quoted or paraphrased
// from the reference tree. `overviewTree` above is untouched: its four
// one-session groups are asserted on by e2e/overview.spec.ts.

const DRILLDOWN_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const DRILLDOWN_PROFILE = `${DRILLDOWN_ROOT}/acct-1/profile-1`;

function drilldownResultLine(fields: {
  readonly timestamp: string;
  readonly totalCostUsd: number;
  readonly durationMs: number;
  readonly durationApiMs: number;
  readonly numTurns: number;
  readonly sessionId: string;
  readonly outputTokens: number;
  readonly cacheReadInputTokens: number;
}): string {
  return JSON.stringify({
    type: "result",
    timestamp: fields.timestamp,
    total_cost_usd: fields.totalCostUsd,
    duration_ms: fields.durationMs,
    duration_api_ms: fields.durationApiMs,
    num_turns: fields.numTurns,
    is_error: false,
    session_id: fields.sessionId,
    usage: {
      output_tokens: fields.outputTokens,
      cache_read_input_tokens: fields.cacheReadInputTokens,
    },
  });
}

function drilldownAudit(fields: {
  readonly timestamp: string;
  readonly totalCostUsd: number;
  readonly durationMs: number;
  readonly durationApiMs: number;
  readonly numTurns: number;
  readonly sessionId: string;
  readonly outputTokens: number;
  readonly cacheReadInputTokens: number;
}): string {
  return [
    '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
    '{"type":"command_lifecycle","state":"queued"}',
    '{"type":"command_lifecycle","state":"started"}',
    drilldownResultLine(fields),
    '{"type":"command_lifecycle","state":"completed"}',
    "",
  ].join("\n");
}

/**
 * The four-session "Aurora Team" project (plan §6.6). The requirement is not
 * a remark: cost order, title order and session-id order are all mutually
 * different, so a comparator that sorts the wrong field — or one that falls
 * through to the sessionId tie-break — cannot produce the expected row order
 * by accident (LEARNINGS: build a test so the wrong implementation gives a
 * different answer).
 *
 *   cost desc:      cccc3333(140.00) > bbbb2222(75.00) > dddd4444(45.00) > aaaa1111(20.50)
 *   title asc:       "Data import"(dddd) < "Kickoff plan"(cccc) < "Zulu retro"(aaaa) < ""(bbbb, last)
 *   sessionId asc:   aaaa1111 < bbbb2222 < cccc3333 < dddd4444
 *
 * All three sequences are distinct permutations of the same four ids.
 */
export const AURORA_SPACE_ID = "space-aurora";
export const SOLSTICE_SPACE_ID = "space-solstice";

/**
 * aaaa1111: archived. bbbb2222: manifest present but title-less, with no
 * `lastActivityAt` — a session with genuinely NO manifest at all is always
 * `ProjectRef` "none" (`resolveProject` in `src/model/project-assignment.ts`
 * returns `{ kind: "none" }` whenever `meta === null`), which is a DIFFERENT
 * group key from a named space's — so it cannot be one of a named project's
 * four sessions. This manifest reproduces the same observable properties the
 * plan's "no manifest at all" was after (the untitled placeholder,
 * `sessionLastActivity`'s fallback to the audit timestamp) without that
 * contradiction. See the implementer's report for the full reasoning.
 */
export const AURORA_ARCHIVED_SESSION_ID = "aaaa1111";
export const AURORA_UNTITLED_SESSION_ID = "bbbb2222";
/** cccc3333: manifest lastActivityAt (2026-03-05) differs from its audit timestamp (2026-03-01). */
export const AURORA_MANIFEST_ACTIVITY_SESSION_ID = "cccc3333";

export const AURORA_COST_DESC_ORDER = ["cccc3333", "bbbb2222", "dddd4444", "aaaa1111"] as const;
export const AURORA_SESSION_ID_ASC_ORDER = [
  "aaaa1111",
  "bbbb2222",
  "cccc3333",
  "dddd4444",
] as const;

export const SOLSTICE_SESSION_ID = "eeee5555";

const AAAA_AUDIT = drilldownAudit({
  timestamp: "2026-02-20T09:00:00.000Z",
  totalCostUsd: 20.5,
  durationMs: 15_000,
  durationApiMs: 14_000,
  numTurns: 2,
  sessionId: "aaaa1111-full-uuid",
  outputTokens: 500,
  cacheReadInputTokens: 1_000,
});

const BBBB_AUDIT = drilldownAudit({
  timestamp: "2026-02-25T09:00:00.000Z",
  totalCostUsd: 75.0,
  durationMs: 40_000,
  durationApiMs: 38_000,
  numTurns: 3,
  sessionId: "bbbb2222-full-uuid",
  outputTokens: 2_000,
  cacheReadInputTokens: 5_000,
});

// The manifest's lastActivityAt (below, 2026-03-05) differs from this audit
// timestamp on purpose — sessionLastActivity's precedence is observable
// rather than assumed (plan §6.6).
const CCCC_AUDIT = drilldownAudit({
  timestamp: "2026-03-01T09:00:00.000Z",
  totalCostUsd: 140.0,
  durationMs: 90_000,
  durationApiMs: 85_000,
  numTurns: 6,
  sessionId: "cccc3333-full-uuid",
  outputTokens: 9_000,
  cacheReadInputTokens: 20_000,
});

const DDDD_AUDIT = drilldownAudit({
  timestamp: "2026-03-02T09:00:00.000Z",
  totalCostUsd: 45.0,
  durationMs: 20_000,
  durationApiMs: 19_000,
  numTurns: 2,
  sessionId: "dddd4444-full-uuid",
  outputTokens: 1_200,
  cacheReadInputTokens: 2_500,
});

const EEEE_AUDIT = drilldownAudit({
  timestamp: "2026-03-03T09:00:00.000Z",
  totalCostUsd: 30.0,
  durationMs: 12_000,
  durationApiMs: 11_000,
  numTurns: 1,
  sessionId: "eeee5555-full-uuid",
  outputTokens: 800,
  cacheReadInputTokens: 1_500,
});

export const drilldownTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({
    [`${DRILLDOWN_PROFILE}/spaces.json`]: JSON.stringify([
      { id: AURORA_SPACE_ID, name: "Aurora Team" },
      { id: SOLSTICE_SPACE_ID, name: "Solstice Ops" },
    ]),
    [`${DRILLDOWN_PROFILE}/local_aaaa1111-manifest-uuid.json`]: JSON.stringify({
      title: "Zulu retro",
      spaceId: AURORA_SPACE_ID,
      model: "claude-sonnet-5",
      isArchived: true,
      lastActivityAt: Date.parse("2026-02-20T09:00:00.000Z"),
    }),
    // bbbb2222: manifest present, but no title and no lastActivityAt, so
    // sessionLastActivity falls back entirely to the audit timestamp (plan
    // §6.6) — see the AURORA_UNTITLED_SESSION_ID comment above for why this
    // is not literally "no manifest at all".
    [`${DRILLDOWN_PROFILE}/local_bbbb2222-manifest-uuid.json`]: JSON.stringify({
      spaceId: AURORA_SPACE_ID,
      model: "claude-sonnet-5",
    }),
    [`${DRILLDOWN_PROFILE}/local_cccc3333-manifest-uuid.json`]: JSON.stringify({
      title: "Kickoff plan",
      spaceId: AURORA_SPACE_ID,
      model: "claude-sonnet-5",
      lastActivityAt: Date.parse("2026-03-05T12:00:00.000Z"),
    }),
    [`${DRILLDOWN_PROFILE}/local_dddd4444-manifest-uuid.json`]: JSON.stringify({
      title: "Data import",
      spaceId: AURORA_SPACE_ID,
      model: "claude-sonnet-5",
      lastActivityAt: Date.parse("2026-03-02T09:00:00.000Z"),
    }),
    [`${DRILLDOWN_PROFILE}/local_eeee5555-manifest-uuid.json`]: JSON.stringify({
      title: "Solo check",
      spaceId: SOLSTICE_SPACE_ID,
      model: "claude-sonnet-5",
      lastActivityAt: Date.parse("2026-03-03T09:00:00.000Z"),
    }),
    [`${DRILLDOWN_PROFILE}/aaaa1111/audit.jsonl`]: AAAA_AUDIT,
    [`${DRILLDOWN_PROFILE}/bbbb2222/audit.jsonl`]: BBBB_AUDIT,
    [`${DRILLDOWN_PROFILE}/cccc3333/audit.jsonl`]: CCCC_AUDIT,
    [`${DRILLDOWN_PROFILE}/dddd4444/audit.jsonl`]: DDDD_AUDIT,
    [`${DRILLDOWN_PROFILE}/eeee5555/audit.jsonl`]: EEEE_AUDIT,
  }),
  hostEnvironment: HOST_ENVIRONMENT,
});

// ─── groupingTree (S10, US-1.5, US-2.3, US-2.4) ────────────────────────────
// Every value invented (plan §0.4); nothing copied, quoted or paraphrased
// from the reference tree. `overviewTree` and `drilldownTree` above are
// untouched. Two properties are requirements on this fixture, not remarks
// (plan §0.3 item 2, §8): the project grouping and the folder grouping must
// yield a DIFFERENT group count and a different row order (an implementation
// that ignores its `grouping` argument would otherwise pass), and at least
// two groups must have genuinely different model MIXES, not merely different
// totals (an implementation that ignores its scope would otherwise pass
// every scope spec).

const GROUPING_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const GROUPING_PROFILE = `${GROUPING_ROOT}/acct-1/profile-1`;

export const GROUPING_NEBULA_SPACE_ID = "space-g-nebula";
export const GROUPING_QUARTZ_SPACE_ID = "space-g-quartz";
/** The `spaces.json` display names -- fixture data, not translated UI text. */
export const GROUPING_NEBULA_NAME = "Grouping Nebula";
export const GROUPING_QUARTZ_NAME = "Grouping Quartz";

const GROUPING_APP_FOLDER_PATH = "C:/Users/e2e/Documents/projects/app";
const GROUPING_NAS_FOLDER_PATH = "//nas/reports";
const GROUPING_ONE_FOLDER_PATH = "C:/Users/e2e/Documents/projects/one";
const GROUPING_TWO_FOLDER_PATH = "C:/Users/e2e/Documents/projects/two";

/** Hover-text expectations: the full path, never shown as visible row text. */
export const GROUPING_APP_FOLDER_TITLE = GROUPING_APP_FOLDER_PATH;
export const GROUPING_NAS_FOLDER_TITLE = GROUPING_NAS_FOLDER_PATH;

function folder(
  path: string,
  kind: string | null,
): { display: string; path: string; kind: string | null } {
  return { display: path, path, kind };
}

/** The exact project-grouping keys `projectKey` produces for this fixture. */
export const GROUPING_PROJECT_GROUP_KEYS = [
  GROUPING_NEBULA_SPACE_ID,
  GROUPING_QUARTZ_SPACE_ID,
  projectKey({ kind: "none" }),
] as const;

/** The exact folder-grouping keys `folderKey` produces for this fixture. */
export const GROUPING_APP_FOLDER_KEY = folderKey(
  folderRefOf([folder(GROUPING_APP_FOLDER_PATH, "local")]),
);
export const GROUPING_NAS_FOLDER_KEY = folderKey(
  folderRefOf([folder(GROUPING_NAS_FOLDER_PATH, "network-drive")]),
);
export const GROUPING_ONE_TWO_FOLDER_KEY = folderKey(
  folderRefOf([
    folder(GROUPING_ONE_FOLDER_PATH, "local"),
    folder(GROUPING_TWO_FOLDER_PATH, "local"),
  ]),
);
export const GROUPING_NO_FOLDER_KEY = NO_FOLDER_KEY;

export const GROUPING_FOLDER_GROUP_KEYS = [
  GROUPING_APP_FOLDER_KEY,
  GROUPING_NAS_FOLDER_KEY,
  GROUPING_ONE_TWO_FOLDER_KEY,
  GROUPING_NO_FOLDER_KEY,
] as const;

/** `max(0, started - completed)`: nebula-a contributes 1, quartz-b contributes 2. */
export const GROUPING_OPEN_REQUESTS = 3;
/** The lone session with no manifest at all (`gnomanifest`). */
export const GROUPING_SESSIONS_WITHOUT_MANIFEST = 1;
export const GROUPING_MISSING_MANIFEST_COST_USD = 18.4;
export const GROUPING_ARCHIVED_SESSIONS = 1;

function groupingResultLine(fields: {
  readonly timestamp: string;
  readonly totalCostUsd: number;
  readonly sessionId: string;
  readonly modelUsage?: Record<string, unknown>;
}): string {
  return JSON.stringify({
    type: "result",
    timestamp: fields.timestamp,
    total_cost_usd: fields.totalCostUsd,
    duration_ms: 10_000,
    duration_api_ms: 9_000,
    num_turns: 1,
    is_error: false,
    session_id: fields.sessionId,
    ...(fields.modelUsage ? { modelUsage: fields.modelUsage } : {}),
  });
}

// nebula-a: both claude-opus-5 AND its "[1m]" variant, at DIFFERENT costs
// (US-2.3's variant-distinctness criterion), archived, one open request.
const GNEBULA_A_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-opus-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  groupingResultLine({
    timestamp: "2026-04-01T09:00:00.000Z",
    totalCostUsd: 800.0,
    sessionId: "gnebula1-full-uuid",
    modelUsage: {
      "claude-opus-5": { costUSD: 600.0, inputTokens: 4000, outputTokens: 8000 },
      "claude-opus-5[1m]": { costUSD: 200.0, inputTokens: 4000, outputTokens: 6000 },
    },
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  // One unmatched "started": no matching "completed" -> one open request.
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  "",
].join("\n");

// nebula-b: shares nebula-a's folder (the "two sessions, one local folder"
// requirement) and the same project, but a different (smaller) model mix.
const GNEBULA_B_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-opus-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  groupingResultLine({
    timestamp: "2026-04-02T09:00:00.000Z",
    totalCostUsd: 50.0,
    sessionId: "gnebula2-full-uuid",
    modelUsage: {
      "claude-opus-5": { costUSD: 50.0, inputTokens: 500, outputTokens: 900 },
    },
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

// quartz-a: its folder is marked "network-drive" via resolvedFolderKinds
// (the userSelectedFolders fallback can never carry a kind — plan §0.2 item
// 1). A genuinely different model mix from nebula's (sonnet, not opus).
const GQUARTZ_A_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  groupingResultLine({
    timestamp: "2026-04-03T09:00:00.000Z",
    totalCostUsd: 300.0,
    sessionId: "gquartz1-full-uuid",
    modelUsage: {
      "claude-sonnet-5": { costUSD: 300.0, inputTokens: 2000, outputTokens: 4000 },
    },
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

// quartz-b: a TWO-folder set (one bucket, two basenames), a result line with
// NO modelUsage at all (the unattributed-row fixture point, plan §2 Q5), and
// two unmatched "started" lines (2 more open requests).
const GQUARTZ_B_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  groupingResultLine({
    timestamp: "2026-04-04T09:00:00.000Z",
    totalCostUsd: 40.0,
    sessionId: "gquartz2-full-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  "",
].join("\n");

// No manifest at all: the sessions-without-manifest gap chip and its cost,
// and (since a session with no manifest carries no folders) the no-folder
// bucket in the folder grouping.
const GNOMANIFEST_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  groupingResultLine({
    timestamp: "2026-04-05T09:00:00.000Z",
    totalCostUsd: GROUPING_MISSING_MANIFEST_COST_USD,
    sessionId: "gnomanifest-full-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

export const groupingTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({
    [`${GROUPING_PROFILE}/spaces.json`]: JSON.stringify([
      { id: GROUPING_NEBULA_SPACE_ID, name: GROUPING_NEBULA_NAME },
      { id: GROUPING_QUARTZ_SPACE_ID, name: GROUPING_QUARTZ_NAME },
    ]),
    [`${GROUPING_PROFILE}/local_gnebula1-manifest-uuid.json`]: JSON.stringify({
      title: "Grouping nebula kickoff",
      spaceId: GROUPING_NEBULA_SPACE_ID,
      model: "claude-opus-5",
      isArchived: true,
      resolvedFolderKinds: [{ display: GROUPING_APP_FOLDER_PATH, kind: "local" }],
    }),
    [`${GROUPING_PROFILE}/local_gnebula2-manifest-uuid.json`]: JSON.stringify({
      title: "Grouping nebula follow-up",
      spaceId: GROUPING_NEBULA_SPACE_ID,
      model: "claude-opus-5",
      resolvedFolderKinds: [{ display: GROUPING_APP_FOLDER_PATH, kind: "local" }],
    }),
    [`${GROUPING_PROFILE}/local_gquartz1-manifest-uuid.json`]: JSON.stringify({
      title: "Grouping quartz network drive",
      spaceId: GROUPING_QUARTZ_SPACE_ID,
      model: "claude-sonnet-5",
      resolvedFolderKinds: [{ display: GROUPING_NAS_FOLDER_PATH, kind: "network-drive" }],
    }),
    [`${GROUPING_PROFILE}/local_gquartz2-manifest-uuid.json`]: JSON.stringify({
      title: "Grouping quartz dual folder",
      spaceId: GROUPING_QUARTZ_SPACE_ID,
      model: "claude-sonnet-5",
      resolvedFolderKinds: [
        { display: GROUPING_ONE_FOLDER_PATH, kind: "local" },
        { display: GROUPING_TWO_FOLDER_PATH, kind: "local" },
      ],
    }),
    // gnomanifest has no manifest file at all -> ProjectRef "none", FolderRef "none".
    [`${GROUPING_PROFILE}/gnebula1/audit.jsonl`]: GNEBULA_A_AUDIT,
    [`${GROUPING_PROFILE}/gnebula2/audit.jsonl`]: GNEBULA_B_AUDIT,
    [`${GROUPING_PROFILE}/gquartz1/audit.jsonl`]: GQUARTZ_A_AUDIT,
    [`${GROUPING_PROFILE}/gquartz2/audit.jsonl`]: GQUARTZ_B_AUDIT,
    [`${GROUPING_PROFILE}/gnomanifest/audit.jsonl`]: GNOMANIFEST_AUDIT,
  }),
  hostEnvironment: HOST_ENVIRONMENT,
});

// ─── costDriversTree (S11, US-3.1) ─────────────────────────────────────────
// Every value invented (plan §6); nothing copied, quoted or paraphrased from
// the reference tree. `overviewTree`, `drilldownTree` and `groupingTree`
// above are untouched. One project with one session whose single project
// carries: all six token categories plus thinking, non-zero web search AND
// web fetch, a non-zero subagent count, one error request, and one aborted
// lifecycle (a "started" with no matching "completed"/result).

const COST_DRIVERS_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const COST_DRIVERS_PROFILE = `${COST_DRIVERS_ROOT}/acct-1/profile-1`;

export const COST_DRIVERS_SPACE_ID = "space-costdrivers";
export const COST_DRIVERS_SESSION_ID = "driver01";
/** No server-tool use, no subagents at all -- the "no summary" spec (plan §7). */
export const COST_DRIVERS_QUIET_SESSION_ID = "driver02";

/** S12 plan §6: ranked "Bash" (3) then "Read" (1) -- distinct counts so DOM order pins the rank. */
export const COST_DRIVERS_TOOL_NAMES_RANKED = ["Bash", "Read"] as const;

const COST_DRIVERS_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-opus-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  assistantLine({
    requestId: "req-driver01a",
    tools: [
      { id: "toolu-driver01a1", name: "Bash" },
      { id: "toolu-driver01a2", name: "Bash" },
      { id: "toolu-driver01a3", name: "Read" },
    ],
  }),
  assistantLine({
    requestId: "req-driver01b",
    tools: [{ id: "toolu-driver01b1", name: "Bash" }],
  }),
  resultLine({
    timestamp: "2026-05-01T09:00:00.000Z",
    totalCostUsd: 12.5,
    durationMs: 9_000,
    durationApiMs: 8_500,
    numTurns: 3,
    sessionId: "driver01-full-uuid",
    usage: {
      input_tokens: 4000,
      output_tokens: 9000,
      output_tokens_details: { thinking_tokens: 2200 },
      cache_creation_input_tokens: 6000,
      cache_read_input_tokens: 15000,
      cache_creation: { ephemeral_1h_input_tokens: 4000, ephemeral_5m_input_tokens: 1000 },
    },
    serverToolUse: { webSearchRequests: 2, webFetchRequests: 1 },
    subagentStats: {
      requested: 2,
      spawned: 2,
      spawned_by_subagents: 0,
      started_in_background: 0,
      completed: 2,
      failed: 0,
      killed: 0,
      refused: 0,
      max_depth: 1,
    },
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-05-01T09:10:00.000Z",
    totalCostUsd: 3.0,
    durationMs: 2_000,
    durationApiMs: 1_800,
    numTurns: 1,
    sessionId: "driver01b-full-uuid",
    isError: true,
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  // One unmatched "started": no matching "completed"/result -> one open request.
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  "",
].join("\n");

// No usage, no server_tool_use, no subagent_stats at all: the "no summary" case.
const COST_DRIVERS_QUIET_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-05-02T09:00:00.000Z",
    totalCostUsd: 1.0,
    durationMs: 1_000,
    durationApiMs: 900,
    numTurns: 1,
    sessionId: "driver02-full-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

export const costDriversTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({
    [`${COST_DRIVERS_PROFILE}/spaces.json`]: JSON.stringify([
      { id: COST_DRIVERS_SPACE_ID, name: "Cost Drivers" },
    ]),
    [`${COST_DRIVERS_PROFILE}/local_${COST_DRIVERS_SESSION_ID}-manifest-uuid.json`]: JSON.stringify(
      {
        title: "Cost driver session",
        spaceId: COST_DRIVERS_SPACE_ID,
        model: "claude-opus-5",
      },
    ),
    [`${COST_DRIVERS_PROFILE}/local_${COST_DRIVERS_QUIET_SESSION_ID}-manifest-uuid.json`]:
      JSON.stringify({
        title: "Quiet session",
        spaceId: COST_DRIVERS_SPACE_ID,
        model: "claude-sonnet-5",
      }),
    [`${COST_DRIVERS_PROFILE}/${COST_DRIVERS_SESSION_ID}/audit.jsonl`]: COST_DRIVERS_AUDIT,
    [`${COST_DRIVERS_PROFILE}/${COST_DRIVERS_QUIET_SESSION_ID}/audit.jsonl`]:
      COST_DRIVERS_QUIET_AUDIT,
  }),
  hostEnvironment: HOST_ENVIRONMENT,
});

// ─── dateRangeTree (S13, US-5.1) ────────────────────────────────────────────
// Every value invented (plan §0.2); nothing copied, quoted or paraphrased
// from the reference tree. All three sessions share one project so the
// e2e spec can watch the SAME group's session count and total move under a
// filter, rather than a group disappearing entirely.

const DATE_RANGE_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const DATE_RANGE_PROFILE = `${DATE_RANGE_ROOT}/acct-1/profile-1`;

export const DATE_RANGE_SPACE_ID = "space-daterange";
export const DATE_RANGE_PARTIAL_SESSION_ID = "rng00001";
export const DATE_RANGE_DROPPED_SESSION_ID = "rng00002";
const DATE_RANGE_WHOLE_SESSION_ID = "rng00003";

/**
 * March total: the in-range half of the straddling session (50.00) plus the
 * wholly-in-March session (100.00). Also what "Dieser Monat" resolves to
 * under the fixed clock `e2e/date-range.spec.ts` installs (2026-03-15).
 */
export const DATE_RANGE_TOTAL_MARCH_USD = 150.0;
/** Sum of every request across all three sessions, unfiltered. */
export const DATE_RANGE_TOTAL_ALL_USD = 250.0;
/**
 * S16e `period.spec.ts`: "Dieser Monat" under a clock fixed to 2026-04-15 —
 * the 04-05 (25.00) and 04-10 (75.00) requests, the whole of April (D13: the
 * current month is never clamped to elapsed days).
 */
export const DATE_RANGE_TOTAL_APRIL_USD = 100.0;
/**
 * Same clock: 1–15 March contains only the 03-10 (100.00) request and
 * excludes 03-20, so the comparison window's total equals the current
 * month's — a fixed, zone-robust "unchanged" result (S16e plan §8.4 test 2).
 */
export const DATE_RANGE_TOTAL_MARCH_TO_15_USD = 100.0;

const DATE_RANGE_PARTIAL_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-opus-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-03-20T12:00:00.000Z",
    totalCostUsd: 50.0,
    durationMs: 4_000,
    durationApiMs: 3_800,
    numTurns: 1,
    sessionId: "rng00001-march-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-04-05T12:00:00.000Z",
    totalCostUsd: 25.0,
    durationMs: 3_000,
    durationApiMs: 2_800,
    numTurns: 1,
    sessionId: "rng00001-april-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

const DATE_RANGE_DROPPED_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-04-10T12:00:00.000Z",
    totalCostUsd: 75.0,
    durationMs: 6_000,
    durationApiMs: 5_500,
    numTurns: 1,
    sessionId: "rng00002-full-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

const DATE_RANGE_WHOLE_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  resultLine({
    timestamp: "2026-03-10T12:00:00.000Z",
    totalCostUsd: 100.0,
    durationMs: 5_000,
    durationApiMs: 4_800,
    numTurns: 1,
    sessionId: "rng00003-full-uuid",
  }),
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

export const dateRangeTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({
    [`${DATE_RANGE_PROFILE}/spaces.json`]: JSON.stringify([
      { id: DATE_RANGE_SPACE_ID, name: "Date Range Test" },
    ]),
    [`${DATE_RANGE_PROFILE}/local_${DATE_RANGE_PARTIAL_SESSION_ID}-manifest-uuid.json`]:
      JSON.stringify({
        title: "Straddling session",
        spaceId: DATE_RANGE_SPACE_ID,
        model: "claude-opus-5",
      }),
    [`${DATE_RANGE_PROFILE}/local_${DATE_RANGE_DROPPED_SESSION_ID}-manifest-uuid.json`]:
      JSON.stringify({
        title: "April-only session",
        spaceId: DATE_RANGE_SPACE_ID,
        model: "claude-sonnet-5",
      }),
    [`${DATE_RANGE_PROFILE}/local_${DATE_RANGE_WHOLE_SESSION_ID}-manifest-uuid.json`]:
      JSON.stringify({
        title: "Wholly-in-March session",
        spaceId: DATE_RANGE_SPACE_ID,
        model: "claude-sonnet-5",
      }),
    [`${DATE_RANGE_PROFILE}/${DATE_RANGE_PARTIAL_SESSION_ID}/audit.jsonl`]:
      DATE_RANGE_PARTIAL_AUDIT,
    [`${DATE_RANGE_PROFILE}/${DATE_RANGE_DROPPED_SESSION_ID}/audit.jsonl`]:
      DATE_RANGE_DROPPED_AUDIT,
    [`${DATE_RANGE_PROFILE}/${DATE_RANGE_WHOLE_SESSION_ID}/audit.jsonl`]: DATE_RANGE_WHOLE_AUDIT,
  }),
  hostEnvironment: HOST_ENVIRONMENT,
});

// ─── trendTree (S14, US-5.2) ─────────────────────────────────────────────
// Every value invented (plan §0.2 style); nothing copied from the reference
// tree. Two projects so the scope switch is observable; a deliberate
// two-day gap (2026-04-03/04) in the middle of project A's activity; a
// bucket in a second calendar month (2026-05) so the granularity switch
// changes the KEY SET, not just the row count. Every timestamp is noon UTC
// (S14 plan §4.8) so the expected day keys hold under any realistic host
// offset -- the e2e run uses the HOST zone via `localZoneOffset`.

const TREND_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const TREND_PROFILE = `${TREND_ROOT}/acct-1/profile-1`;

export const TREND_SPACE_ID = "space-trend-a";
export const TREND_OTHER_SPACE_ID = "space-trend-b";
export const TREND_GAP_DAY_KEY = "2026-04-03";

/** Sum of every request across both projects, unfiltered. */
export const TREND_TOTAL_USD = 105.0;
/** Sum of project A's requests only (the scoped total). */
export const TREND_SCOPED_TOTAL_USD = 100.0;
/** The two calendar months present in the data, key ascending. */
export const TREND_MONTH_KEYS = ["2026-04", "2026-05"] as const;

const TREND_A1_SESSION_ID = "trndaaa1";
const TREND_A2_SESSION_ID = "trndaaa2";
const TREND_A3_SESSION_ID = "trndaaa3";
const TREND_A4_SESSION_ID = "trndaaa4";
const TREND_B1_SESSION_ID = "trndbbb1";

function trendAudit(fields: {
  readonly timestamp: string;
  readonly totalCostUsd: number;
  readonly sessionId: string;
}): string {
  return [
    '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
    '{"type":"command_lifecycle","state":"queued"}',
    '{"type":"command_lifecycle","state":"started"}',
    resultLine({
      timestamp: fields.timestamp,
      totalCostUsd: fields.totalCostUsd,
      durationMs: 2_000,
      durationApiMs: 1_800,
      numTurns: 1,
      sessionId: `${fields.sessionId}-uuid`,
    }),
    '{"type":"command_lifecycle","state":"completed"}',
    "",
  ].join("\n");
}

export const trendTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({
    [`${TREND_PROFILE}/spaces.json`]: JSON.stringify([
      { id: TREND_SPACE_ID, name: "Trend Project A" },
      { id: TREND_OTHER_SPACE_ID, name: "Trend Project B" },
    ]),
    [`${TREND_PROFILE}/local_${TREND_A1_SESSION_ID}-manifest-uuid.json`]: JSON.stringify({
      title: "A: April 1",
      spaceId: TREND_SPACE_ID,
      model: "claude-sonnet-5",
    }),
    [`${TREND_PROFILE}/local_${TREND_A2_SESSION_ID}-manifest-uuid.json`]: JSON.stringify({
      title: "A: April 2",
      spaceId: TREND_SPACE_ID,
      model: "claude-sonnet-5",
    }),
    [`${TREND_PROFILE}/local_${TREND_A3_SESSION_ID}-manifest-uuid.json`]: JSON.stringify({
      title: "A: April 5 (after the gap)",
      spaceId: TREND_SPACE_ID,
      model: "claude-sonnet-5",
    }),
    [`${TREND_PROFILE}/local_${TREND_A4_SESSION_ID}-manifest-uuid.json`]: JSON.stringify({
      title: "A: May 1",
      spaceId: TREND_SPACE_ID,
      model: "claude-sonnet-5",
    }),
    [`${TREND_PROFILE}/local_${TREND_B1_SESSION_ID}-manifest-uuid.json`]: JSON.stringify({
      title: "B: April 10",
      spaceId: TREND_OTHER_SPACE_ID,
      model: "claude-sonnet-5",
    }),
    [`${TREND_PROFILE}/${TREND_A1_SESSION_ID}/audit.jsonl`]: trendAudit({
      timestamp: "2026-04-01T12:00:00.000Z",
      totalCostUsd: 10.0,
      sessionId: TREND_A1_SESSION_ID,
    }),
    [`${TREND_PROFILE}/${TREND_A2_SESSION_ID}/audit.jsonl`]: trendAudit({
      timestamp: "2026-04-02T12:00:00.000Z",
      totalCostUsd: 20.0,
      sessionId: TREND_A2_SESSION_ID,
    }),
    // 2026-04-03 and 2026-04-04 are the deliberate gap: no session touches them.
    [`${TREND_PROFILE}/${TREND_A3_SESSION_ID}/audit.jsonl`]: trendAudit({
      timestamp: "2026-04-05T12:00:00.000Z",
      totalCostUsd: 30.0,
      sessionId: TREND_A3_SESSION_ID,
    }),
    [`${TREND_PROFILE}/${TREND_A4_SESSION_ID}/audit.jsonl`]: trendAudit({
      timestamp: "2026-05-01T12:00:00.000Z",
      totalCostUsd: 40.0,
      sessionId: TREND_A4_SESSION_ID,
    }),
    [`${TREND_PROFILE}/${TREND_B1_SESSION_ID}/audit.jsonl`]: trendAudit({
      timestamp: "2026-04-10T12:00:00.000Z",
      totalCostUsd: 5.0,
      sessionId: TREND_B1_SESSION_ID,
    }),
  }),
  hostEnvironment: HOST_ENVIRONMENT,
});

// ─── foldersTree (S16c, US-2.4, NFR-6) ─────────────────────────────────────
// Every value invented (plan §5.1); nothing copied, quoted or paraphrased
// from the reference tree. Both sessions here carry NO `spaceId` at all, so
// both land in the no-project bucket — the only page that still shows a
// folder (`showFolder = group.key === NO_PROJECT_KEY` in `app.tsx`), now
// that the folder-grouping toggle is gone. One group only, so there is no
// CSS/NUL selector problem to work around (plan's old `grouping.spec.ts`
// comment on `"\u0000none"` no longer applies — there is nothing to pick
// this group out FROM).

const FOLDERS_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const FOLDERS_PROFILE = `${FOLDERS_ROOT}/acct-1/profile-1`;

const FOLDERS_APP_FOLDER_PATH = "C:/Users/e2e/Documents/projects/folders-app";
const FOLDERS_NAS_FOLDER_PATH = "//nas/folders-reports";

/** Hover-text expectations: the full path, never shown as visible row text. */
export const FOLDERS_APP_FOLDER_TITLE = FOLDERS_APP_FOLDER_PATH;
export const FOLDERS_APP_FOLDER_BASENAME = "folders-app";

export const FOLDERS_APP_SESSION_ID = "fapp0001";
export const FOLDERS_NAS_SESSION_ID = "fnas0001";

// fapp0001: a local folder, and TWO result lines at different timestamps —
// one in March, one in April — so that a custom range bounded to March
// excludes the April request (`isPartial`, same mechanism as
// `date-range.spec.ts`'s `DATE_RANGE_PARTIAL_SESSION_ID`), without touching
// `excludedRequests`' actual meaning (date-range exclusion, not an aborted
// lifecycle — LEARNINGS: these are two different things that happen to
// share one UI badge).
export const FOLDERS_MARCH_FROM = "2026-03-01";
export const FOLDERS_MARCH_TO = "2026-03-31";
const FOLDERS_APP_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  '{"type":"result","timestamp":"2026-03-15T09:00:00.000Z","total_cost_usd":12.0,"duration_ms":5000,"duration_api_ms":4500,"num_turns":1,"is_error":false,"session_id":"fapp0001-full-uuid"}',
  '{"type":"command_lifecycle","state":"completed"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  '{"type":"result","timestamp":"2026-04-15T09:00:00.000Z","total_cost_usd":5.0,"duration_ms":5000,"duration_api_ms":4500,"num_turns":1,"is_error":false,"session_id":"fapp0001-full-uuid"}',
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

// fnas0001: a network-drive folder, nothing partial.
const FOLDERS_NAS_AUDIT = [
  '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
  '{"type":"command_lifecycle","state":"queued"}',
  '{"type":"command_lifecycle","state":"started"}',
  '{"type":"result","timestamp":"2026-05-02T09:00:00.000Z","total_cost_usd":8.0,"duration_ms":5000,"duration_api_ms":4500,"num_turns":1,"is_error":false,"session_id":"fnas0001-full-uuid"}',
  '{"type":"command_lifecycle","state":"completed"}',
  "",
].join("\n");

export const foldersTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze({
    // No `spaceId` field at all -> ProjectRef "none" (plan §3's
    // `resolveProject`: `meta.spaceId === null` -> `{kind: "none"}`).
    [`${FOLDERS_PROFILE}/local_fapp0001-manifest-uuid.json`]: JSON.stringify({
      title: "Folders app session",
      model: "claude-sonnet-5",
      resolvedFolderKinds: [{ display: FOLDERS_APP_FOLDER_PATH, kind: "local" }],
    }),
    [`${FOLDERS_PROFILE}/local_fnas0001-manifest-uuid.json`]: JSON.stringify({
      title: "Folders NAS session",
      model: "claude-sonnet-5",
      resolvedFolderKinds: [{ display: FOLDERS_NAS_FOLDER_PATH, kind: "network-drive" }],
    }),
    [`${FOLDERS_PROFILE}/fapp0001/audit.jsonl`]: FOLDERS_APP_AUDIT,
    [`${FOLDERS_PROFILE}/fnas0001/audit.jsonl`]: FOLDERS_NAS_AUDIT,
  }),
  hostEnvironment: HOST_ENVIRONMENT,
});

// ─── listsTree (S16e, e2e/lists.spec.ts) ────────────────────────────────
// One project with nine sessions, so the eight-row cut and "show all" are
// observable. Cost and recency are deliberately inverted (session 1 is the
// cheapest and the most recent, session 2 is the costliest and the oldest),
// so the cost-desc order and the recency order disagree on both which
// session is hidden under the fold and which one is ninth -- switching the
// order has to visibly reorder, not just relabel.
const LISTS_ROOT = "C:/Users/e2e/AppData/Local/Claude-3p/local-agent-mode-sessions";
const LISTS_PROFILE = `${LISTS_ROOT}/acct-1/profile-1`;
export const LISTS_SPACE_ID = "space-lists";

interface ListsSessionSpec {
  readonly id: string;
  readonly title: string;
  readonly costUsd: number;
  /** Day of the month (April 2026); higher = more recent. */
  readonly activityDay: number;
}

const LISTS_SESSIONS: readonly ListsSessionSpec[] = [
  { id: "lst00001", title: "Lists session 1", costUsd: 10.0, activityDay: 9 },
  { id: "lst00002", title: "Lists session 2", costUsd: 90.0, activityDay: 1 },
  { id: "lst00003", title: "Lists session 3", costUsd: 20.0, activityDay: 8 },
  { id: "lst00004", title: "Lists session 4", costUsd: 80.0, activityDay: 2 },
  { id: "lst00005", title: "Lists session 5", costUsd: 30.0, activityDay: 7 },
  { id: "lst00006", title: "Lists session 6", costUsd: 70.0, activityDay: 3 },
  { id: "lst00007", title: "Lists session 7", costUsd: 40.0, activityDay: 6 },
  { id: "lst00008", title: "Lists session 8", costUsd: 60.0, activityDay: 4 },
  { id: "lst00009", title: "Lists session 9", costUsd: 50.0, activityDay: 5 },
] as const;

/** First eight sessions in cost-desc order (session 1, cheapest, is ninth). */
export const LISTS_COST_DESC_ORDER = [
  "lst00002",
  "lst00004",
  "lst00006",
  "lst00008",
  "lst00009",
  "lst00007",
  "lst00005",
  "lst00003",
  "lst00001",
] as const;

/** First eight sessions in recency-desc order (session 2, oldest, is ninth). */
export const LISTS_RECENT_DESC_ORDER = [
  "lst00001",
  "lst00003",
  "lst00005",
  "lst00007",
  "lst00009",
  "lst00008",
  "lst00006",
  "lst00004",
  "lst00002",
] as const;

function listsAudit(spec: ListsSessionSpec): string {
  return [
    '{"type":"system","subtype":"init","model":"claude-sonnet-5"}',
    '{"type":"command_lifecycle","state":"queued"}',
    '{"type":"command_lifecycle","state":"started"}',
    resultLine({
      timestamp: `2026-04-${String(spec.activityDay).padStart(2, "0")}T09:00:00.000Z`,
      totalCostUsd: spec.costUsd,
      durationMs: 5_000,
      durationApiMs: 4_500,
      numTurns: 1,
      sessionId: `${spec.id}-full-uuid`,
    }),
    '{"type":"command_lifecycle","state":"completed"}',
    "",
  ].join("\n");
}

const LISTS_FILES: Record<string, string> = {
  [`${LISTS_PROFILE}/spaces.json`]: JSON.stringify([{ id: LISTS_SPACE_ID, name: "Lists Team" }]),
};
for (const spec of LISTS_SESSIONS) {
  LISTS_FILES[`${LISTS_PROFILE}/local_${spec.id}-manifest-uuid.json`] = JSON.stringify({
    title: spec.title,
    spaceId: LISTS_SPACE_ID,
    model: "claude-sonnet-5",
    lastActivityAt: Date.parse(
      `2026-04-${String(spec.activityDay).padStart(2, "0")}T09:00:00.000Z`,
    ),
  });
  LISTS_FILES[`${LISTS_PROFILE}/${spec.id}/audit.jsonl`] = listsAudit(spec);
}

export const listsTree: FakeTree = Object.freeze({
  directories: Object.freeze([]),
  files: Object.freeze(LISTS_FILES),
  hostEnvironment: HOST_ENVIRONMENT,
});
