/**
 * S16d §4.1/D11/D9. The top bar on EVERY page: the app title or (S16e D2)
 * the period menu, the last-scan state, and the settings button. Replaces
 * the app-bar `LanguageSwitcher` (moved into settings, D13) and absorbs
 * `AppNav` and `StatusBar`, both deleted this session.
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
 *
 * S16e D2: the title element stops being an `<h1>` and becomes a
 * `<p class="app-bar__title">` — the page's own `<h1>` is the document's
 * heading and the focus target, and two `<h1>`s on one page was already
 * wrong.
 */
import { t, tDateTime } from "../i18n/index.js";
import { PeriodMenu, type PeriodMenuProps } from "./period-menu.js";

export interface AppBarProps {
  readonly scanning: boolean;
  /** Epoch ms of the last SUCCESSFUL scan. Null before the first one. */
  readonly lastScanAt: number | null;
  readonly onOpenSettings: () => void;
  /** null renders the app title instead (the settings page, D2). */
  readonly period: PeriodMenuProps | null;
}

export function AppBar(props: AppBarProps) {
  const { scanning, lastScanAt, onOpenSettings, period } = props;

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
      {period !== null ? (
        <PeriodMenu {...period} />
      ) : (
        <p class="app-bar__title">{t("app.title")}</p>
      )}
      <span class="app-bar__meta" data-testid="app-bar-last-scan">
        {lastScanText}
      </span>
      <button type="button" class="c3p-btn" data-testid="app-bar-settings" onClick={onOpenSettings}>
        {t("nav.settings")}
      </button>
    </header>
  );
}
