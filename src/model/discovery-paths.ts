/**
 * US-1.1's candidate root list (S6 plan §4.2). Pure: no `process.env`, no
 * I/O. Callers supply the environment; that keeps this module testable
 * without mocking the host.
 */
import { joinPath, normalizePath, pathBasename } from "./paths.js";

export type HostPlatform = "windows" | "macos" | "linux";

export interface HostEnvironment {
  readonly platform: HostPlatform;
  readonly localAppData: string | null; // %LOCALAPPDATA%
  readonly appData: string | null; // %APPDATA%
  readonly home: string | null;
}

export interface RootCandidate {
  /** Passed back to the FileSystem verbatim; opaque to every caller. */
  readonly path: string;
  /** For display and for the US-1.1 empty state: the UNEXPANDED form. */
  readonly label: string;
  readonly origin: "auto" | "manual";
}

/**
 * NFR-6: the only text of a root that may ever be VISIBLE.
 *
 * `label` is safe for an `"auto"` candidate — it is the unexpanded pattern
 * form (`%APPDATA%\Claude\…`) built below. It is NOT safe for a `"manual"`
 * one: `filesystem-tauri.ts`'s `rootCandidates` and `folder-picker.ts` both
 * set `label: path` for a folder the user picked, so rendering `label`
 * straight out puts an absolute path into `textContent` — the surface an
 * export or a clipboard copy reads. A manual candidate is therefore reduced
 * to its basename, exactly as the manual-folder list does; the full path
 * stays in `title` only, with no `visually-hidden` copy (CLAUDE.md's
 * documented NFR-6 exception for path hover text).
 *
 * Shared by `empty-state.tsx` and `settings-page.tsx` — both render root
 * lists, and a second copy of this rule is a second place for it to rot.
 */
export function rootDisplayLabel(candidate: RootCandidate): string {
  return candidate.origin === "manual" ? pathBasename(candidate.path) : candidate.label;
}

function candidateOrNull(
  base: string | null,
  labelPrefix: string,
  segments: readonly string[],
): RootCandidate | null {
  if (!base) {
    return null;
  }
  return {
    path: joinPath(normalizePath(base), ...segments),
    label: `${labelPrefix}\\${segments.join("\\")}`,
    origin: "auto",
  };
}

/**
 * US-1.1's five paths, in order. A candidate whose variable is null or
 * empty is omitted entirely — never joined into a bogus relative path.
 */
export function rootCandidates(env: HostEnvironment): readonly RootCandidate[] {
  const out: RootCandidate[] = [];

  const localLocal = candidateOrNull(env.localAppData, "%LOCALAPPDATA%", [
    "Claude-3p",
    "local-agent-mode-sessions",
  ]);
  if (localLocal) out.push(localLocal);

  const localCode = candidateOrNull(env.localAppData, "%LOCALAPPDATA%", [
    "Claude-3p",
    "claude-code-sessions",
  ]);
  if (localCode) out.push(localCode);

  const appLocal = candidateOrNull(env.appData, "%APPDATA%", [
    "Claude",
    "local-agent-mode-sessions",
  ]);
  if (appLocal) out.push(appLocal);

  const appCode = candidateOrNull(env.appData, "%APPDATA%", ["Claude", "claude-code-sessions"]);
  if (appCode) out.push(appCode);

  if (env.platform === "macos" && env.home) {
    out.push({
      path: joinPath(
        normalizePath(env.home),
        "Library",
        "Application Support",
        "Claude",
        "local-agent-mode-sessions",
      ),
      label: "~/Library/Application Support/Claude/local-agent-mode-sessions",
      origin: "auto",
    });
  }

  return Object.freeze(out);
}
