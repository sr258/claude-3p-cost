import { render, screen, within } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as appState from "../state/app-state.js";
import { FolderSettings } from "./folder-settings.js";

function resetSignals(): void {
  appState.manualRoots.value = [];
  appState.pickMessage.value = "none";
}

describe("FolderSettings", () => {
  beforeEach(() => {
    resetSignals();
  });

  afterEach(() => {
    resetSignals();
    vi.restoreAllMocks();
  });

  it("an added folder is listed by basename with the full path in title only", () => {
    appState.manualRoots.value = ["/invented/backup/sessions-archive"];
    render(<FolderSettings />);

    const item = screen.getByText("sessions-archive").closest("li")!;
    expect(item.getAttribute("title")).toBe("/invented/backup/sessions-archive");
    expect(item.textContent).not.toContain("/invented");
  });

  it("remove calls removeManualRoot", () => {
    appState.manualRoots.value = ["/invented/backup/sessions-archive"];
    const removeSpy = vi.spyOn(appState, "removeManualRoot").mockImplementation(() => {});
    render(<FolderSettings />);

    const button = screen.getByRole("button", { name: /sessions-archive/ });
    button.click();

    expect(removeSpy).toHaveBeenCalledWith("/invented/backup/sessions-archive");
  });

  it("no-session-data shows the US-1.2 message", () => {
    appState.pickMessage.value = "no-session-data";
    render(<FolderSettings />);
    expect(screen.getByTestId("pick-no-session-data")).toBeTruthy();
  });

  it("renders in both locales", () => {
    appState.manualRoots.value = ["/invented/x"];
    const { unmount } = render(<FolderSettings />);
    expect(screen.getByRole("button", { name: /x/ })).toBeTruthy();
    unmount();
    appState.locale.value = "de";
    render(<FolderSettings />);
    expect(screen.getByRole("button", { name: /x/ })).toBeTruthy();
    appState.locale.value = "en";
  });

  it("the within helper confirms the remove button is scoped inside the item", () => {
    appState.manualRoots.value = ["/invented/y"];
    render(<FolderSettings />);
    const item = screen.getByText("y").closest("li")!;
    expect(within(item).getByRole("button")).toBeTruthy();
  });
});
