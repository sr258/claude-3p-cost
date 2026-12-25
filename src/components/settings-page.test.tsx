import { render, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as appState from "../state/app-state.js";
import { ALL_TIME } from "../model/date-range.js";
import { EMPTY_MODEL_BREAKDOWN, EMPTY_TOTALS } from "../model/totals.js";
import type { Report } from "../model/report-types.js";
import { SettingsPage } from "./settings-page.js";

function visibleText(element: Element): string {
  const clone = element.cloneNode(true) as Element;
  for (const hidden of Array.from(clone.querySelectorAll(".visually-hidden"))) {
    hidden.remove();
  }
  return clone.textContent ?? "";
}

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    sessions: [],
    projectGroups: [],
    folderGroups: [],
    totals: EMPTY_TOTALS,
    models: EMPTY_MODEL_BREAKDOWN,
    byDay: [],
    byMonth: [],
    undated: { requests: 0, costMicroUsd: 0 },
    gaps: {
      openRequests: 0,
      sessionsWithoutManifest: 0,
      costMicroUsdWithoutManifest: 0,
      archivedSessions: 0,
    },
    problems: [],
    range: ALL_TIME,
    excluded: { sessions: 0, requests: 0, costMicroUsd: 0, undatedRequests: 0 },
    ...overrides,
  };
}

function resetSignals(): void {
  appState.locale.value = "en";
  appState.discovery.value = null;
  appState.report.value = null;
  appState.fullReport.value = null;
  appState.manualRoots.value = [];
  appState.pickMessage.value = "none";
  appState.scanState.value = "idle";
  appState.problemCount.value = 0;
  appState.resetAllPrices();
  appState.setOwnPricesEnabled(false);
}

describe("SettingsPage", () => {
  beforeEach(() => {
    resetSignals();
  });

  afterEach(() => {
    resetSignals();
    vi.restoreAllMocks();
  });

  it("the price table is hidden while own prices are off and returns with the entered value (D8)", () => {
    appState.setOwnPricesEnabled(false);
    const { unmount } = render(<SettingsPage />);
    expect(screen.queryByTestId("price-table-editor")).toBeNull();
    unmount();

    appState.setOwnPricesEnabled(true);
    render(<SettingsPage />);
    expect(screen.getByTestId("price-table-editor")).toBeTruthy();
  });

  it("the data section lists every root actually used and no absolute path reaches textContent (NFR-6)", () => {
    appState.discovery.value = {
      roots: [
        {
          candidate: { path: "/invented/secret/path", label: "a-label", origin: "auto" },
          accounts: 1,
          profiles: 1,
        },
      ],
      searched: [],
      profiles: [],
      sessions: [],
      accountCount: 1,
      profileCount: 1,
      problems: [],
    };

    render(<SettingsPage />);

    const list = screen.getByTestId("settings-roots");
    expect(visibleText(list)).not.toContain("/invented/secret/path");
    expect(list.querySelector("li")!.getAttribute("title")).toBe("/invented/secret/path");
  });

  /**
   * A MANUALLY added root's `candidate.label` IS its absolute path
   * (`filesystem-tauri.ts`'s `rootCandidates`, `folder-picker.ts`), unlike an
   * auto candidate's `%APPDATA%\…` pattern string. Rendering `label` straight
   * out therefore puts the path into `textContent` for exactly the roots the
   * user picked by hand — the surface an export or clipboard copy reads
   * (NFR-6). Only the basename may be visible.
   */
  it("a manually added root is shown by basename, with the path in title only (NFR-6)", () => {
    appState.discovery.value = {
      roots: [
        {
          candidate: {
            path: "/invented/backup/sessions-archive",
            label: "/invented/backup/sessions-archive",
            origin: "manual",
          },
          accounts: 1,
          profiles: 1,
        },
      ],
      searched: [],
      profiles: [],
      sessions: [],
      accountCount: 1,
      profileCount: 1,
      problems: [],
    };

    render(<SettingsPage />);

    const item = screen.getByTestId("settings-root");
    expect(visibleText(item).trim()).toBe("sessions-archive");
    expect(visibleText(item)).not.toContain("/invented");
    expect(item.getAttribute("title")).toBe("/invented/backup/sessions-archive");
  });

  it("accounts and profiles are stated (US-1.1)", () => {
    appState.discovery.value = {
      roots: [],
      searched: [],
      profiles: [],
      sessions: [],
      accountCount: 2,
      profileCount: 3,
      problems: [],
    };
    render(<SettingsPage />);
    expect(screen.getByTestId("settings-accounts").textContent).toContain("2");
    expect(screen.getByTestId("settings-profiles").textContent).toContain("3");
  });

  it("costBasis and provider are stated (US-4.1, D12)", () => {
    appState.fullReport.value = makeReport({
      sessions: [
        {
          requests: [
            {
              timestamp: "2026-01-01T00:00:00Z",
              costMicroUsd: 0,
              durationMs: 0,
              durationApiMs: 0,
              numTurns: 0,
              isError: false,
              usage: {
                inputTokens: 0,
                outputTokens: 0,
                thinkingTokens: 0,
                cacheCreationInputTokens: 0,
                cacheReadInputTokens: 0,
                cacheCreation1hInputTokens: 0,
                cacheCreation5mInputTokens: 0,
                webSearchRequests: 0,
                webFetchRequests: 0,
              },
              models: [
                {
                  model: "model-a",
                  costMicroUsd: 0,
                  inputTokens: 0,
                  outputTokens: 0,
                  cacheReadInputTokens: 0,
                  cacheCreationInputTokens: 0,
                  webSearchRequests: 0,
                  provider: "foundry",
                  costBasis: "list",
                  contextWindow: 200_000,
                },
              ],
              subagents: null,
            },
          ],
        } as never,
      ],
    });

    render(<SettingsPage />);

    expect(screen.getByTestId("settings-cost-basis").textContent).toContain("foundry");
    expect(screen.getByTestId("settings-cost-basis").textContent).toContain("list");
  });

  it("the price table is populated under a bounded range that excludes a model (D17)", () => {
    appState.fullReport.value = makeReport({
      models: {
        models: [
          {
            model: "excluded-model",
            costMicroUsd: 1,
            inputTokens: 0,
            outputTokens: 0,
            cacheReadInputTokens: 0,
            cacheCreationInputTokens: 0,
            webSearchRequests: 0,
            requests: 1,
          },
        ],
        costMicroUsd: 1,
      },
    });
    appState.report.value = makeReport(); // report (bounded) has NO models

    appState.setOwnPricesEnabled(true);
    render(<SettingsPage />);

    expect(screen.getByText("excluded-model")).toBeTruthy();
  });

  it("a rescan in progress shows the running indicator and keeps the price table", () => {
    appState.scanState.value = "scanning";
    appState.setOwnPricesEnabled(true);
    render(<SettingsPage />);
    expect(screen.getByTestId("settings-scanning")).toBeTruthy();
    expect(screen.getByTestId("price-table-editor")).toBeTruthy();
  });

  it("renders in both locales", () => {
    const { unmount } = render(<SettingsPage />);
    expect(screen.getByTestId("settings-page")).toBeTruthy();
    unmount();
    appState.locale.value = "de";
    render(<SettingsPage />);
    expect(screen.getByTestId("settings-page")).toBeTruthy();
    appState.locale.value = "en";
  });
});
