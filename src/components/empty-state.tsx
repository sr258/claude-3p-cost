/**
 * US-1.1's empty-state card: the searched locations, the chosen-folder list
 * (US-1.2), and the provisional summary strip (S7 plan §6). Self-contained,
 * no props — like `language-switcher.tsx`, it reads the signals it needs
 * directly from `state/app-state.ts` and re-renders when they change.
 *
 * The provisional summary strip this file used to render is gone (S8 plan
 * §4.3). S8's `StatusBar` took it over; S16d deleted the status bar in turn,
 * and what it showed now lives in the app bar (the last scan time) and the
 * settings page's Data section (roots, accounts, profiles, sessions,
 * problems). The card itself, this component, and the i18n keys below are
 * permanent (S7 plan §6.2). The manual-folder list and picker moved into
 * `folder-settings.tsx` (S16d D14), shared with the settings page.
 *
 * Component-test convention this session establishes (S7 plan §7.3): query
 * by accessible role where one exists, `data-testid` otherwise, never by
 * translated text — `empty-state.test.tsx`'s "renders in both locales" case
 * enforces it.
 */
import { rootDisplayLabel } from "../model/discovery-paths.js";
import { t } from "../i18n/index.js";
import { discovery, pickMessage, scanState } from "../state/app-state.js";
import { FolderSettings } from "./folder-settings.js";

export function EmptyState() {
  const currentDiscovery = discovery.value;
  const pick = pickMessage.value;
  const searched = currentDiscovery?.searched ?? [];
  const showNoDataHeadline = pick === "no-session-data";

  return (
    <section class="empty-state" data-testid="empty-state">
      <h2
        class="empty-state__title"
        data-testid="empty-state-title"
        data-headline={showNoDataHeadline ? "no-data-in-folder" : "no-session-data"}
      >
        {showNoDataHeadline ? t("empty.noDataInFolder") : t("empty.title")}
      </h2>

      <p class="empty-state__intro">{t("empty.searchedIntro")}</p>
      {searched.length > 0 ? (
        <ul class="empty-state__locations" role="list" data-testid="searched-locations">
          {searched.map((candidate) => (
            <li key={candidate.path} title={candidate.path}>
              {rootDisplayLabel(candidate)}
            </li>
          ))}
        </ul>
      ) : (
        <p data-testid="no-known-locations">{t("empty.noKnownLocations")}</p>
      )}

      <FolderSettings />

      {scanState.value === "scanning" && <p data-testid="scan-running">{t("scan.running")}</p>}
    </section>
  );
}
