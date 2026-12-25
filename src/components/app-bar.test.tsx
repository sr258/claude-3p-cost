import { render, screen } from "@testing-library/preact";
import { describe, expect, it, vi } from "vitest";
import { formatDateTime } from "../i18n/format.js";
import { translate } from "../i18n/translate.js";
import { locale } from "../state/app-state.js";
import { AppBar } from "./app-bar.js";

describe("AppBar", () => {
  it("shows the never-scanned label before the first scan", () => {
    render(<AppBar scanning={false} lastScanAt={null} onOpenSettings={() => {}} period={null} />);
    expect(screen.getByTestId("app-bar-last-scan").textContent).toBe(
      translate("en", "status.neverScanned"),
    );
  });

  it("shows the running indicator while the first scan runs", () => {
    render(<AppBar scanning={true} lastScanAt={null} onOpenSettings={() => {}} period={null} />);
    expect(screen.getByTestId("app-bar-last-scan").textContent).toBe(
      translate("en", "scan.running"),
    );
  });

  it("shows the last successful time, and still the same time once a rescan starts (D11)", () => {
    const scannedAt = Date.UTC(2026, 8, 15, 12, 0);
    const { rerender } = render(
      <AppBar scanning={false} lastScanAt={scannedAt} onOpenSettings={() => {}} period={null} />,
    );
    const expected = translate("en", "status.lastScanAt", {
      time: formatDateTime("en", scannedAt),
    });
    expect(screen.getByTestId("app-bar-last-scan").textContent).toBe(expected);

    // A rescan starts: lastScanAt is still the PREVIOUS successful time.
    rerender(
      <AppBar scanning={true} lastScanAt={scannedAt} onOpenSettings={() => {}} period={null} />,
    );
    expect(screen.getByTestId("app-bar-last-scan").textContent).toBe(expected);
  });

  it("renders in both locales", () => {
    const { unmount } = render(
      <AppBar scanning={false} lastScanAt={null} onOpenSettings={() => {}} period={null} />,
    );
    expect(screen.getByTestId("app-bar-settings").textContent).toBe(
      translate("en", "nav.settings"),
    );
    expect(screen.getByTestId("app-bar-last-scan").textContent).toBe(
      translate("en", "status.neverScanned"),
    );
    unmount();

    // The locale really is switched here — asserting only the English render
    // would leave the test's own name untested (and `nav.settings` happens to
    // differ between the catalogues, so the two expectations cannot agree by
    // accident).
    locale.value = "de";
    try {
      render(<AppBar scanning={false} lastScanAt={null} onOpenSettings={() => {}} period={null} />);
      expect(screen.getByTestId("app-bar-settings").textContent).toBe(
        translate("de", "nav.settings"),
      );
      expect(screen.getByTestId("app-bar-last-scan").textContent).toBe(
        translate("de", "status.neverScanned"),
      );
      expect(translate("de", "status.neverScanned")).not.toBe(
        translate("en", "status.neverScanned"),
      );
    } finally {
      locale.value = "en";
    }
  });

  it("the settings button carries c3p-btn and calls onOpenSettings", () => {
    const onOpenSettings = vi.fn();
    render(
      <AppBar scanning={false} lastScanAt={null} onOpenSettings={onOpenSettings} period={null} />,
    );
    const button = screen.getByTestId("app-bar-settings");
    expect(button.className).toContain("c3p-btn");
    button.click();
    expect(onOpenSettings).toHaveBeenCalled();
  });

  it("renders the period menu when a period is given", () => {
    render(
      <AppBar
        scanning={false}
        lastScanAt={null}
        onOpenSettings={() => {}}
        period={{
          preset: "thisMonth",
          activeLabel: "September 2026",
          fromDay: null,
          toDay: null,
          invalid: false,
          onPreset: () => {},
          onCustomDays: () => {},
        }}
      />,
    );
    expect(screen.getByTestId("period-menu")).not.toBeNull();
    expect(screen.queryByText(translate("en", "app.title"))).toBeNull();
  });

  it("renders the app title when period is null", () => {
    render(<AppBar scanning={false} lastScanAt={null} onOpenSettings={() => {}} period={null} />);
    expect(screen.queryByTestId("period-menu")).toBeNull();
    expect(screen.getByText(translate("en", "app.title"))).not.toBeNull();
  });

  it("the app title is not a level-one heading", () => {
    render(<AppBar scanning={false} lastScanAt={null} onOpenSettings={() => {}} period={null} />);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });
});
