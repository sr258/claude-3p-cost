/**
 * The only place where the model's `{ kind: "none" }` and `{ kind: "unknown" }`
 * project labels, and the folder ref's `{ kind: "none" }` label, become
 * translated text (S8 plan §6.3). Pure — no DOM, no signals — so `S10`'s
 * folder grouping needs no change here: a `{ kind: "folders" }` label already
 * renders basenames joined for display and carries the joined full paths as
 * `title`.
 */
import { isNetworkDrive } from "../model/folder-grouping.js";
import { pathBasename } from "../model/paths.js";
import { t } from "../i18n/index.js";
import type { GroupLabel } from "../model/report-types.js";
import type { FolderRef } from "../model/project-types.js";

export interface GroupLabelPart {
  /** Basename, or the translated project label. Never a path. */
  readonly text: string;
  /** Full path -- HOVER ONLY (NFR-6). S19 MUST strip it from exports. */
  readonly title?: string;
  readonly isNetworkDrive: boolean;
}

export interface GroupLabelText {
  /** The parts' text joined with ", ". */
  readonly text: string;
  readonly parts: readonly GroupLabelPart[];
}

/*
 * There is no joined `title`: S16c left `GroupLabelPart.title` as the only
 * carrier of a full path, because that is the one a `title=` attribute is
 * rendered from. A joined copy had no reader and was one careless
 * `textContent` read away from an NFR-6 leak.
 */

export function groupLabelText(label: GroupLabel): GroupLabelText {
  if (label.kind === "project") {
    const project = label.project;
    let text: string;
    if (project.kind === "none") {
      text = t("overview.noProject");
    } else if (project.kind === "named") {
      text = project.name;
    } else {
      text = t("overview.unknownProject", { spaceId: project.spaceId });
    }
    return { text, parts: [{ text, isNetworkDrive: false }] };
  }

  const folder = label.folder;
  if (folder.kind === "none") {
    const text = t("overview.noFolder");
    return { text, parts: [{ text, isNetworkDrive: false }] };
  }
  const parts: GroupLabelPart[] = folder.folders.map((f) => ({
    text: pathBasename(f.path ?? f.display),
    title: f.path ?? f.display,
    isNetworkDrive: isNetworkDrive(f),
  }));
  const text = parts.map((p) => p.text).join(", ");
  return { text, parts };
}

/**
 * US-2.4 (S16c §4.6): a session's own folder, as display parts for the
 * no-project page's session row. `[]` for `kind: "none"` — a session with no
 * connected folder renders no folder text at all, never a "No folder" label
 * (that label belongs to the project-list's folder GROUP bucket, a different
 * concept from one session's own folder set).
 */
export function sessionFolderParts(folder: FolderRef): readonly GroupLabelPart[] {
  if (folder.kind === "none") {
    return [];
  }
  return folder.folders.map((f) => ({
    text: pathBasename(f.path ?? f.display),
    title: f.path ?? f.display,
    isNetworkDrive: isNetworkDrive(f),
  }));
}
