import { describe, expect, it } from "vitest";
import { groupLabelText, sessionFolderParts } from "./group-label.js";
import type { GroupLabel } from "../model/report-types.js";
import type { FolderRef } from "../model/project-types.js";

describe("groupLabelText", () => {
  it("a named project uses its name", () => {
    const label: GroupLabel = {
      kind: "project",
      project: { kind: "named", spaceId: "space-1", name: "Acme Rollout" },
    };
    expect(groupLabelText(label)).toEqual({
      text: "Acme Rollout",
      parts: [{ text: "Acme Rollout", isNetworkDrive: false }],
    });
  });

  it("a project of kind none uses the translated label", () => {
    const label: GroupLabel = { kind: "project", project: { kind: "none" } };
    const result = groupLabelText(label);
    expect(result.text.length).toBeGreaterThan(0);
    expect(result.text).not.toBe("space-1");
  });

  it("a project label exposes a single unmarked part with no title", () => {
    const label: GroupLabel = {
      kind: "project",
      project: { kind: "named", spaceId: "space-1", name: "Acme Rollout" },
    };
    const result = groupLabelText(label);
    expect(result.parts).toEqual([{ text: "Acme Rollout", isNetworkDrive: false }]);
  });

  it("an unknown spaceId is shown with the unknown marker and the raw id", () => {
    const label: GroupLabel = {
      kind: "project",
      project: { kind: "unknown", spaceId: "raw-space-id" },
    };
    const result = groupLabelText(label);
    expect(result.text).toContain("raw-space-id");
  });
});

describe("sessionFolderParts (S16c §4.6)", () => {
  it("returns no parts for a session with no folder", () => {
    const folder: FolderRef = { kind: "none" };
    expect(sessionFolderParts(folder)).toEqual([]);
  });

  it("exposes the full path as a title and the basename as text", () => {
    const folder: FolderRef = {
      kind: "folders",
      key: "k",
      folders: [{ display: "notes", path: "C:/Users/me/Documents/notes", kind: "local" }],
    };
    expect(sessionFolderParts(folder)).toEqual([
      { text: "notes", title: "C:/Users/me/Documents/notes", isNetworkDrive: false },
    ]);
  });

  it("joins multiple folders into one basename-and-title part each", () => {
    const folder: FolderRef = {
      kind: "folders",
      key: "k",
      folders: [
        { display: "invoices", path: "C:/Users/me/Documents/invoices", kind: "local" },
        { display: "reports", path: "C:/Users/me/Documents/reports", kind: "local" },
      ],
    };
    expect(sessionFolderParts(folder).map((p) => p.text)).toEqual(["invoices", "reports"]);
    expect(sessionFolderParts(folder).map((p) => p.title)).toEqual([
      "C:/Users/me/Documents/invoices",
      "C:/Users/me/Documents/reports",
    ]);
  });

  it("marks a network-drive folder and leaves a local one unmarked", () => {
    const folder: FolderRef = {
      kind: "folders",
      key: "k",
      folders: [{ display: "share", path: "//nas/share", kind: "network-drive" }],
    };
    expect(sessionFolderParts(folder)).toEqual([
      { text: "share", title: "//nas/share", isNetworkDrive: true },
    ]);
  });

  it("marks only the network-drive part when kinds are mixed", () => {
    const folder: FolderRef = {
      kind: "folders",
      key: "k",
      folders: [
        { display: "local-src", path: "/home/me/local-src", kind: "local" },
        { display: "share", path: "//nas/share", kind: "network-drive" },
      ],
    };
    expect(sessionFolderParts(folder).map((p) => p.isNetworkDrive)).toEqual([false, true]);
  });
});
