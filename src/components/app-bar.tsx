/**
 * S16d §4.1/D11/D9. The top bar on EVERY page: the app title, the last-scan
 * state, and the settings button. Replaces the app-bar `LanguageSwitcher`
 * (moved into settings, D13) and absorbs `AppNav` and `StatusBar`, both
 * deleted this session.
 *
 * Props only, no signal reads (the `HeadlineTotal`/`ContextBar` contract) —
 * the fan-out this forces is deliberate (LEARNINGS: "optional props are how
 * a plan's test silently goes unwritten").
 *
 * D11's three last-scan states: no scan yet AND scanning -> `scan.running`;
 * no scan yet -> `status.neverScanned`; otherwise -> `status.lastScanAt`,
 * which is KEPT during a rescan (US-8.2's own wording: the last-scan time is
 * the last SUCCESSFUL one) — `lastScanAt !== null` always wins over
 * `scanning`.
 */
import { t, tDateTime } from "../i18n/index.js";

export interface AppBarProps {
  readonly scanning: boolean;
  /** Epoch ms of the last SUCCESSFUL scan. Null before the first one. */
  readonly lastScanAt: number | null;
  readonly onOpenSettings: () => void;
}

export function AppBar(props: AppBarProps) {
  const { scanning, lastScanAt, onOpenSettings } = props;

  let lastScanText: string;
  if (lastScanAt !== null) {
    lastScanText = t("status.lastScanAt", { time: tDateTime(lastScanAt) });
  } else if (scanning) {
    lastScanText = t("scan.running");
  } else {
    lastScanText = t("status.neverScanned");
  }

  return (
    <header class="app-bar" data-testid="app-bar">
      <h1 class="app-bar__title">{t("app.title")}</h1>
      <span class="app-bar__meta" data-testid="app-bar-last-scan">
        {lastScanText}
      </span>
      <button type="button" class="c3p-btn" data-testid="app-bar-settings" onClick={onOpenSettings}>
        {t("nav.settings")}
      </button>
    </header>
  );
}
