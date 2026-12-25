/**
 * US-2.4's folder identity (S5 plan §4.4, §2 Q4). One `FolderRef` per folder
 * SET, keyed on `path` (falling back to `display`), in manifest order --
 * sorting would read nicer but would also let two differently-ordered
 * sessions merge into one bucket, which is not the invariant this buys.
 *
 * S16f: folder GROUPING is gone — `Report.folderGroups` and the toggle that
 * read it no longer exist — and `folderKey`, the `FolderRef`-to-group-key
 * function with its NUL-prefixed no-folder sentinel, went with its last
 * caller. What remains feeds `SessionRow.folder` alone: the session row's
 * folder display (`group-label.ts`'s `sessionFolderParts`) and, later,
 * S19's export. `FolderRef.key` is still the identity of a folder set and
 * is still built and tested here; there is simply no second key space for
 * it to collide with any more, which is why the sentinel is gone rather
 * than kept "just in case".
 */
import type { ConnectedFolder, FolderRef } from "./project-types.js";

const NUL = "\u0000";

/**
 * A session's folder set as one bucket. Manifest order is preserved, not
 * sorted -- see plan section 2 Q4. Key segments are `path`, falling back to
 * `display`, joined with NUL -- not legal in a JSON-sourced path, the same
 * collision-proofing `project-assignment.ts` uses for `projectKey`.
 */
export function folderRefOf(folders: readonly ConnectedFolder[]): FolderRef {
  if (folders.length === 0) {
    return { kind: "none" };
  }
  const key = folders.map((f) => f.path ?? f.display).join(NUL);
  return { kind: "folders", key, folders };
}

/**
 * The exact `kind` string a manifest's `resolvedFolderKinds` entry carries
 * for a network drive (S10 plan §6.1). Only that entry point can ever
 * populate `kind` at all -- the `userSelectedFolders` fallback in
 * `manifest.ts` always sets `kind: null` (plan §0.2 item 1), so a folder
 * known only through that fallback can never be marked, which is the data's
 * limit and not a bug S10 fixes.
 */
export const NETWORK_DRIVE_KIND = "network-drive";

/** Exact match only. A null or unrecognised kind is not a network drive. */
export function isNetworkDrive(folder: ConnectedFolder): boolean {
  return folder.kind === NETWORK_DRIVE_KIND;
}
