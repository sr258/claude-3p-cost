/**
 * US-1.2's manual-folder list and picker, extracted from `EmptyState` (S16d
 * D14) so both the empty state (no data yet) and the settings page (already
 * has data) can add and remove a folder. Self-contained, no props — like
 * `EmptyState` before it, it reads the signals it needs directly from
 * `state/app-state.ts`.
 *
 * `pick === "no-session-data"` (US-1.2 AC 4: a folder with no `audit.jsonl`)
 * is rendered here too, so it works identically from either caller.
 */
import { pathBasename } from "../model/paths.js";
import { t } from "../i18n/index.js";
import { chooseFolder, manualRoots, pickMessage, removeManualRoot } from "../state/app-state.js";

export function FolderSettings() {
  const roots = manualRoots.value;
  const pick = pickMessage.value;

  return (
    <div class="folder-settings" data-testid="folder-settings">
      {roots.length > 0 && (
        <div class="folder-settings__roots" data-testid="manual-roots">
          <h3>{t("empty.manualRootsTitle")}</h3>
          <ul role="list">
            {roots.map((path) => {
              const name = pathBasename(path);
              return (
                <li key={path} title={path}>
                  <span>{name}</span>
                  <button
                    type="button"
                    class="c3p-btn"
                    aria-label={t("empty.removeRootLabel", { name })}
                    data-testid={`remove-root-${path}`}
                    onClick={() => removeManualRoot(path)}
                  >
                    {t("empty.removeRoot")}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <button
        type="button"
        class="c3p-btn c3p-btn--primary folder-settings__choose"
        data-testid="choose-folder-button"
        onClick={() => void chooseFolder()}
      >
        {t("empty.chooseFolder")}
      </button>

      {pick === "no-session-data" && (
        <p class="folder-settings__error" role="alert" data-testid="pick-no-session-data">
          {t("empty.noDataInFolder")}
        </p>
      )}

      {pick === "failed" && (
        <p class="folder-settings__error" role="alert" data-testid="pick-failed">
          {t("empty.pickFailed")}
        </p>
      )}
    </div>
  );
}
