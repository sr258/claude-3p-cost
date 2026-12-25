/**
 * US-5.2/US-3.3's column chart (S16e plan §5.3, D7/D9/D10). Hand-rolled
 * HTML/CSS columns — no `<svg>`, no `viewBox`, no path arithmetic (D9). A
 * roving tabindex over `<button>` columns, each announcing its value on
 * hover and on keyboard focus, PLUS a visually hidden equivalent table for
 * screen readers (D7) — the duplication is deliberate: the buttons are for
 * exploring, the table for reading straight through.
 *
 * Props only, no signal reads. `series` is never re-bucketed, re-sorted or
 * re-summed here (the model layer already decided the shape); the component
 * only renders it.
 */
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { t, tCurrency, tDate, tNumber } from "../i18n/index.js";
import {
  MAX_TREND_POINTS,
  type Granularity,
  type TrendPoint,
  type TrendSeries,
} from "../model/trend.js";

export interface CostChartProps {
  /** Ascending. The component never re-buckets, never sorts, never sums. */
  readonly series: TrendSeries;
  /** The figure's accessible name. */
  readonly label: string;
}

/**
 * A bucket key is a calendar label already expressed in the resolved zone.
 * Rendering it goes through `timeZone: "UTC"` deliberately (LEARNINGS: an
 * ISO day string formatted through `Intl` renders the previous day west of
 * UTC) — reconstructing a UTC instant from the key's parts and formatting
 * THAT instant in UTC.
 */
function formatPeriod(key: string, granularity: Granularity): string {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  if (granularity === "month") {
    return tDate(Date.UTC(y, m - 1, 1), { year: "numeric", month: "short", timeZone: "UTC" });
  }
  const d = Number(key.slice(8, 10));
  const dayText = tDate(Date.UTC(y, m - 1, d), { day: "numeric", month: "short", timeZone: "UTC" });
  if (granularity === "week") {
    return t("chart.weekOf", { day: dayText });
  }
  return dayText;
}

/** Thins the visible x-axis labels so they never overlap (§5.3): every
 * seventh day column, every fourth week, every month. Every column keeps
 * its full label in its accessible name regardless. */
function showsAxisLabel(index: number, granularity: Granularity): boolean {
  if (granularity === "month") {
    return true;
  }
  const step = granularity === "day" ? 7 : 4;
  return index % step === 0;
}

export function CostChart(props: CostChartProps) {
  const { series, label } = props;
  // Two different things, deliberately two pieces of state (plan §5.3): the
  // ROVING TAB STOP is `activeIndex`, which always exists so the chart has
  // exactly one tab stop; the SHOWN VALUE is `hoveredIndex ?? focusedIndex`,
  // which is null until the user actually points at or focuses a column and
  // null again once both have left. Collapsing the two would either show a
  // value nobody asked for or move the tab stop under the mouse pointer.
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const columnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const barsRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLSpanElement | null>(null);

  const points = series.points;
  const maxCost = Math.max(...points.map((p) => p.costMicroUsd), 1);
  const clampedActiveIndex = Math.min(activeIndex, Math.max(points.length - 1, 0));
  const shownIndex = hoveredIndex ?? focusedIndex;
  const shownPoint: TrendPoint | undefined =
    shownIndex === null ? undefined : points[Math.min(shownIndex, points.length - 1)];

  // The tip sits over the centre of its own column and is clamped to the
  // chart box at both ends, so the first and last column's value is never
  // half outside the figure. Measured, not guessed: only the layout knows
  // how wide the formatted currency string is. jsdom reports 0 for every
  // box, which is harmless — the unit tests assert the text, not the
  // position; the Playwright test asserts the position.
  useLayoutEffect(() => {
    const tip = tipRef.current;
    const bars = barsRef.current;
    if (tip === null || bars === null || shownIndex === null || points.length === 0) {
      return;
    }
    const boxWidth = bars.clientWidth;
    const centre = (boxWidth * (shownIndex + 0.5)) / points.length;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.max(half, Math.min(centre, boxWidth - half))}px`;
  }, [shownIndex, points.length]);

  function focusColumn(index: number): void {
    setActiveIndex(index);
    columnRefs.current[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent, index: number): void {
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        focusColumn(Math.min(index + 1, points.length - 1));
        break;
      case "ArrowLeft":
        event.preventDefault();
        focusColumn(Math.max(index - 1, 0));
        break;
      case "Home":
        event.preventDefault();
        focusColumn(0);
        break;
      case "End":
        event.preventDefault();
        focusColumn(points.length - 1);
        break;
    }
  }

  return (
    <figure class="cost-chart" data-testid="cost-chart" aria-label={label}>
      {shownPoint !== undefined && (
        <span class="cost-chart__tip" data-testid="chart-tooltip" ref={tipRef}>
          {formatPeriod(shownPoint.key, series.granularity)} ·{" "}
          {tCurrency(shownPoint.costMicroUsd / 1e6)}
        </span>
      )}
      <div class="cost-chart__bars" ref={barsRef} onMouseLeave={() => setHoveredIndex(null)}>
        {points.map((point, index) => {
          const heightPct = (point.costMicroUsd / maxCost) * 100;
          const periodText = formatPeriod(point.key, series.granularity);
          return (
            <button
              type="button"
              class="cost-chart__column"
              key={point.key}
              data-testid="chart-column"
              data-key={point.key}
              data-zero={point.isZero}
              ref={(el) => {
                columnRefs.current[index] = el;
              }}
              tabIndex={index === clampedActiveIndex ? 0 : -1}
              onFocus={() => {
                setActiveIndex(index);
                setFocusedIndex(index);
              }}
              onBlur={() => setFocusedIndex(null)}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              <span
                class="cost-chart__fill"
                aria-hidden="true"
                style={{ height: `${heightPct}%` }}
              />
              {showsAxisLabel(index, series.granularity) && (
                <span class="cost-chart__axis-label" aria-hidden="true">
                  {periodText}
                </span>
              )}
              <span class="visually-hidden">
                {t("chart.columnValue", {
                  period: periodText,
                  cost: tCurrency(point.costMicroUsd / 1e6),
                })}
              </span>
            </button>
          );
        })}
      </div>

      <table class="visually-hidden" data-testid="chart-table">
        <caption>{t("chart.tableCaption")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("chart.columnPeriod")}</th>
            <th scope="col">{t("chart.columnCost")}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.key} data-testid="chart-table-row">
              <td>{formatPeriod(point.key, series.granularity)}</td>
              <td>{tCurrency(point.costMicroUsd / 1e6)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {series.undated.requests > 0 && (
        <p data-testid="chart-undated">
          {t("chart.undated", {
            cost: tCurrency(series.undated.costMicroUsd / 1e6),
            count: tNumber(series.undated.requests),
          })}
        </p>
      )}

      {!series.filled && (
        <p data-testid="chart-unfilled">
          {t("chart.unfilled", { max: tNumber(MAX_TREND_POINTS) })}
        </p>
      )}
    </figure>
  );
}
