/**
 * S16c §0.1 D5 / §4.1: the model breakdown is a tab beside the project/
 * session list on the start and project pages, covering exactly what that
 * page covers. A REAL tablist — `role="tablist"` / `role="tab"` /
 * `role="tabpanel"`, `aria-selected`, `aria-controls`, roving `tabIndex`,
 * Arrow-Left/Right and Home/End — because these two panels genuinely are
 * panels of one page (unlike S16a's four-page nav, which deliberately did
 * NOT take the tablist role).
 *
 * Props only, no signal reads. The caller renders the panels themselves
 * (`app.tsx`); this component only renders the tab strip and hands back the
 * ids the caller's `<div role="tabpanel">` must carry.
 */
import type { ComponentChildren } from "preact";
import { t } from "../i18n/index.js";
import type { ReportTab } from "../state/app-state.js";

export interface ReportTabsProps {
  readonly value: ReportTab;
  readonly onChange: (next: ReportTab) => void;
  /** "tabs.projects" on the start page, "tabs.sessions" on a project page. */
  readonly listLabelKey: "tabs.projects" | "tabs.sessions";
  /** A stable prefix so two instances on one page (there is only ever one) never collide. */
  readonly idPrefix: string;
  /** S16e plan §5.4 (D14): the session sort toggle on a project page's list tab; null elsewhere. */
  readonly trailing: ComponentChildren | null;
}

interface TabDef {
  readonly key: ReportTab;
  readonly labelKey: "tabs.projects" | "tabs.sessions" | "tabs.models";
}

const ORDER: readonly ReportTab[] = ["list", "models"];

export function tabId(idPrefix: string, tab: ReportTab): string {
  return `${idPrefix}-tab-${tab}`;
}

export function panelId(idPrefix: string, tab: ReportTab): string {
  return `${idPrefix}-panel-${tab}`;
}

export function ReportTabs(props: ReportTabsProps) {
  const { value, onChange, listLabelKey, idPrefix, trailing } = props;

  const tabs: readonly TabDef[] = [
    { key: "list", labelKey: listLabelKey },
    { key: "models", labelKey: "tabs.models" },
  ];

  function move(delta: number, from: number): void {
    const next = (from + delta + ORDER.length) % ORDER.length;
    onChange(ORDER[next]!);
  }

  function onKeyDown(event: KeyboardEvent, index: number): void {
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        move(1, index);
        break;
      case "ArrowLeft":
        event.preventDefault();
        move(-1, index);
        break;
      case "Home":
        event.preventDefault();
        onChange(ORDER[0]!);
        break;
      case "End":
        event.preventDefault();
        onChange(ORDER[ORDER.length - 1]!);
        break;
    }
  }

  return (
    <div class="report-tabs" data-testid="report-tabs" role="tablist" aria-label={t("tabs.label")}>
      {tabs.map((tab, index) => {
        const isSelected = value === tab.key;
        return (
          <button
            type="button"
            class="c3p-btn c3p-btn--quiet"
            key={tab.key}
            id={tabId(idPrefix, tab.key)}
            role="tab"
            data-testid={`tab-${tab.key}`}
            aria-selected={isSelected}
            aria-controls={panelId(idPrefix, tab.key)}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(tab.key)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {t(tab.labelKey)}
          </button>
        );
      })}
      {trailing !== null && <div class="report-tabs__trailing">{trailing}</div>}
    </div>
  );
}
