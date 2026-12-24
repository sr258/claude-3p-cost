/**
 * S16a §5.2: four-page navigation; reduced to two items in S16c (`page`
 * became a location union with a project/session sub-structure the nav bar
 * cannot name directly, plan §5.2). A `<nav>` of two `<button type="button">`s:
 * "Costs" (current on the start, project AND session pages — any report
 * location) and "Prices". The bar itself goes away entirely in S16d.
 *
 * Deliberately NOT `role="tablist"` / `role="tab"`: these are not tab panels
 * of one document. `aria-current` carries the active state, not colour alone
 * (NFR-11); the parallel `data-section` attribute carries a value in both
 * states for tests that want one (Preact drops `false` for a non-`data-`/
 * `aria-`-prefixed attribute, so `aria-current` is `undefined`, i.e. absent,
 * when inactive — exactly what the attribute means).
 */
import { t } from "../i18n/index.js";

export type NavSection = "report" | "prices";

export interface AppNavProps {
  readonly section: NavSection;
  readonly onNavigate: (next: NavSection) => void;
}

interface NavItem {
  readonly key: NavSection;
  readonly labelKey: "nav.overview" | "nav.prices";
}

const NAV_ITEMS: readonly NavItem[] = [
  { key: "report", labelKey: "nav.overview" },
  { key: "prices", labelKey: "nav.prices" },
];

export function AppNav(props: AppNavProps) {
  const { section, onNavigate } = props;

  return (
    <nav class="app-nav" data-testid="app-nav" aria-label={t("nav.label")}>
      {NAV_ITEMS.map((item) => {
        const isActive = section === item.key;
        return (
          <button
            type="button"
            class="c3p-btn c3p-btn--quiet"
            key={item.key}
            data-testid={`nav-${item.key}`}
            data-section={item.key}
            aria-current={isActive ? "page" : undefined}
            onClick={() => onNavigate(item.key)}
          >
            {t(item.labelKey)}
          </button>
        );
      })}
    </nav>
  );
}
