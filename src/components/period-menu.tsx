/**
 * US-5.1's period menu (S16e plan §5.1, D4/D11/D12): a disclosure in the app
 * bar holding the five quick choices plus the custom from/to fields, and
 * naming the active period on its own button. A disclosure, not
 * `role="menu"` — a menu may not contain text inputs, and the custom fields
 * live inside the same popover.
 *
 * Props only, no signal reads (the `HeadlineTotal`/`ContextBar` contract).
 * Local transient state is the popover's open/closed flag only.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { t } from "../i18n/index.js";
import type { RangePresetId } from "../model/date-range.js";

export interface PeriodMenuProps {
  readonly preset: RangePresetId;
  /** periodButtonLabel(...) — the component does no date maths. */
  readonly activeLabel: string;
  readonly fromDay: string | null;
  readonly toDay: string | null;
  readonly invalid: boolean;
  readonly onPreset: (id: RangePresetId) => void;
  readonly onCustomDays: (from: string | null, to: string | null) => void;
}

interface PresetDef {
  readonly id: Exclude<RangePresetId, "custom">;
  readonly labelKey: "range.thisMonth" | "range.lastMonth" | "range.thisQuarter" | "range.all";
}

/** D11: this order, "Alles" NOT first. */
const PRESETS: readonly PresetDef[] = [
  { id: "thisMonth", labelKey: "range.thisMonth" },
  { id: "lastMonth", labelKey: "range.lastMonth" },
  { id: "thisQuarter", labelKey: "range.thisQuarter" },
  { id: "all", labelKey: "range.all" },
];

function toValueOrEmpty(day: string | null): string {
  return day ?? "";
}

function toDayOrNull(value: string): string | null {
  return value === "" ? null : value;
}

export function PeriodMenu(props: PeriodMenuProps) {
  const { preset, activeLabel, fromDay, toDay, invalid, onPreset, onCustomDays } = props;
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onDocumentClick(event: MouseEvent): void {
      const target = event.target as Node;
      if (
        popoverRef.current !== null &&
        !popoverRef.current.contains(target) &&
        buttonRef.current !== null &&
        !buttonRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, [open]);

  function closeAndFocusButton(): void {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function onPopoverKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      closeAndFocusButton();
    }
  }

  function choosePreset(id: RangePresetId): void {
    onPreset(id);
    // "custom" keeps the popover open so the user can reach the fields that
    // have just appeared; every other choice closes it.
    if (id !== "custom") {
      setOpen(false);
    }
  }

  return (
    <div class="period-menu" data-testid="period-menu">
      <button
        type="button"
        class="c3p-btn"
        ref={buttonRef}
        data-testid="period-button"
        aria-expanded={open}
        aria-label={t("period.button", { period: activeLabel })}
        onClick={() => setOpen((v) => !v)}
      >
        {activeLabel}
      </button>
      {open && (
        <div
          class="period-menu__popover"
          data-testid="period-popover"
          ref={popoverRef}
          onKeyDown={onPopoverKeyDown}
        >
          <div class="period-menu__presets" role="radiogroup" aria-label={t("period.label")}>
            {PRESETS.map((def) => (
              <button
                type="button"
                class="c3p-btn"
                role="radio"
                key={def.id}
                data-testid="period-option"
                data-preset={def.id}
                aria-checked={preset === def.id}
                onClick={() => choosePreset(def.id)}
              >
                {t(def.labelKey)}
              </button>
            ))}
            <button
              type="button"
              class="c3p-btn"
              role="radio"
              data-testid="period-option"
              data-preset="custom"
              aria-checked={preset === "custom"}
              onClick={() => choosePreset("custom")}
            >
              {t("range.custom")}
            </button>
          </div>
          {preset === "custom" && (
            <div class="period-menu__dates">
              <label>
                <span>{t("range.from")}</span>
                <input
                  type="date"
                  data-testid="period-from"
                  value={toValueOrEmpty(fromDay)}
                  onChange={(event) =>
                    onCustomDays(toDayOrNull((event.target as HTMLInputElement).value), toDay)
                  }
                />
              </label>
              <label>
                <span>{t("range.to")}</span>
                <input
                  type="date"
                  data-testid="period-to"
                  value={toValueOrEmpty(toDay)}
                  onChange={(event) =>
                    onCustomDays(fromDay, toDayOrNull((event.target as HTMLInputElement).value))
                  }
                />
              </label>
              {invalid && (
                <p data-testid="period-invalid" role="alert">
                  {t("range.invalid")}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
