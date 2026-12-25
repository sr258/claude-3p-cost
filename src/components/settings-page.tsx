/**
 * S16d §4.2: the settings page — language, own prices (behind a switch,
 * D8), data (roots/accounts/profiles/sessions/manual folders/costBasis/
 * problems), and about. One column, full width (the user's layout choice,
 * §4.2 option A). Reads signals directly from `state/app-state.ts`, the
 * `EmptyState` precedent (S7 plan §7.3) — composes `LanguageSwitcher`,
 * `PriceTableEditor`, `FolderSettings`, `ProblemList`.
 */
import { useState } from "preact/hooks";
import { t, tNumber, tPlural } from "../i18n/index.js";
import { DEFAULT_PRICES, DEFAULT_PRICES_AS_OF } from "../model/default-prices.js";
import { buildPriceRows } from "../model/price-table.js";
import { rootDisplayLabel } from "../model/discovery-paths.js";
import {
  costBasis,
  discovery,
  exportPrices,
  fullReport,
  importPrices,
  importPricesFromFile,
  ownPricesEnabled,
  priceOverrides,
  problemCount,
  report,
  resetAllPrices,
  resetPriceRow,
  scanState,
  setOwnPricesEnabled,
  setPrice,
} from "../state/app-state.js";
import { FolderSettings } from "./folder-settings.js";
import { LanguageSwitcher } from "./language-switcher.js";
import { PriceTableEditor } from "./price-table-editor.js";
import { ProblemList } from "./problem-list.js";

function joinValues(values: readonly string[], truncated: boolean): string {
  if (values.length === 0) {
    return "";
  }
  const joined = values.join(", ");
  return truncated ? `${joined} (${t("recompute.truncated")})` : joined;
}

export function SettingsPage() {
  const [problemsOpen, setProblemsOpen] = useState(false);

  const currentDiscovery = discovery.value;
  const currentFullReport = fullReport.value;
  const currentReport = report.value;
  const basis = costBasis.value;
  const scanning = scanState.value === "scanning";

  const sessionsFound =
    currentFullReport?.sessions.length ?? currentDiscovery?.sessions.length ?? 0;
  const problems = currentReport?.problems ?? [];
  const totalProblems = problemCount.value;

  const priceRows = buildPriceRows(
    currentFullReport?.models.models ?? [],
    DEFAULT_PRICES,
    priceOverrides.value,
  );

  return (
    <section class="settings" data-testid="settings-page">
      <section
        class="settings__section"
        data-testid="settings-section-language"
        aria-label={t("settings.language")}
      >
        <h2>{t("settings.language")}</h2>
        <LanguageSwitcher />
      </section>

      <section
        class="settings__section"
        data-testid="settings-section-own-prices"
        aria-label={t("settings.ownPrices")}
      >
        <h2>{t("settings.ownPrices")}</h2>
        <p>{t("settings.ownPricesIntro")}</p>
        <label class="settings__row">
          <input
            type="checkbox"
            data-testid="own-prices-switch"
            checked={ownPricesEnabled.value}
            onChange={(e) => setOwnPricesEnabled((e.target as HTMLInputElement).checked)}
          />
          {t("settings.ownPricesSwitch")}
        </label>
        {ownPricesEnabled.value && (
          <PriceTableEditor
            rows={priceRows}
            asOfDate={DEFAULT_PRICES_AS_OF}
            onSetPrice={setPrice}
            onResetRow={resetPriceRow}
            onResetAll={resetAllPrices}
            onExport={exportPrices}
            onImportFile={importPricesFromFile}
            onApplyImport={importPrices}
          />
        )}
      </section>

      <section
        class="settings__section"
        data-testid="settings-section-data"
        aria-label={t("settings.data")}
      >
        <h2>{t("settings.data")}</h2>
        {scanning && <p data-testid="settings-scanning">{t("scan.running")}</p>}

        <h3>{t("settings.roots")}</h3>
        {currentDiscovery !== null && currentDiscovery.roots.length > 0 ? (
          <ul role="list" data-testid="settings-roots">
            {currentDiscovery.roots.map((root) => (
              <li key={root.candidate.path} title={root.candidate.path} data-testid="settings-root">
                {rootDisplayLabel(root.candidate)}
              </li>
            ))}
          </ul>
        ) : (
          <p data-testid="settings-roots-none">{t("settings.rootsNone")}</p>
        )}

        <p data-testid="settings-accounts">
          {tPlural("scan.accountCount", currentDiscovery?.accountCount ?? 0)}
        </p>
        <p data-testid="settings-profiles">
          {tPlural("scan.profileCount", currentDiscovery?.profileCount ?? 0)}
        </p>
        <p data-testid="settings-sessions">
          {t("settings.sessionsFound")}: {tNumber(sessionsFound)}
        </p>

        <h3>{t("settings.manualRoots")}</h3>
        <FolderSettings />

        {basis !== null && (
          <p data-testid="settings-cost-basis">
            {basis.costBases.length === 0
              ? t("recompute.costBasisNoBases", {
                  providers: joinValues(basis.providers, basis.truncated),
                })
              : t("recompute.costBasis", {
                  bases: joinValues(basis.costBases, basis.truncated),
                  providers: joinValues(basis.providers, basis.truncated),
                })}
            {basis.unstatedCostBasisEntries > 0 && (
              <span>
                {" ("}
                {t(
                  basis.unstatedCostBasisEntries === 1
                    ? "recompute.costBasisUnstated.one"
                    : "recompute.costBasisUnstated.other",
                  { count: tNumber(basis.unstatedCostBasisEntries) },
                )}
                {")"}
              </span>
            )}
          </p>
        )}

        <p data-testid="problem-count">
          {t("settings.problems")}: {tNumber(totalProblems)}
          {totalProblems > 0 && (
            <button
              type="button"
              class="c3p-btn c3p-btn--quiet"
              data-testid="problem-toggle"
              aria-expanded={problemsOpen}
              onClick={() => setProblemsOpen(!problemsOpen)}
            >
              {problemsOpen ? t("settings.problemsHide") : t("settings.problemsShow")}
            </button>
          )}
        </p>
        {problemsOpen && <ProblemList problems={problems} totalCount={totalProblems} />}
      </section>

      <section
        class="settings__section"
        data-testid="settings-section-about"
        aria-label={t("settings.about")}
      >
        <h2>{t("settings.about")}</h2>
        <p data-testid="settings-version">
          {t("settings.aboutText", { version: __APP_VERSION__ })}
        </p>
      </section>
    </section>
  );
}
