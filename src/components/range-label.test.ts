import { afterEach, describe, expect, it } from "vitest";
import { locale } from "../state/app-state.js";
import { formatDate } from "../i18n/format.js";
import { translate } from "../i18n/translate.js";
import { ALL_TIME, resolvePreset, type DateRange } from "../model/date-range.js";
import { utcOffset } from "../model/time-buckets.js";
import { periodButtonLabel, rangeLabel, rangePeriodText } from "./range-label.js";

describe("rangePeriodText", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("formats a bounded span with an inclusive end day", () => {
    // toMs is EXCLUSIVE (S13 plan §2 Q3): the day before it is what a
    // reader must see as the last included day. `tDate` renders in the
    // HOST zone (rangePeriodText applies no explicit `timeZone: "UTC"`,
    // unlike trend-section.tsx's bucket-key formatting) — so the boundary
    // is built from local-time `Date` components, not `Date.UTC`, or the
    // pin is only correct on a host whose offset happens to be zero
    // (LEARNINGS: a zone test using a UTC-midnight instant passes under
    // some offsets and silently fails to exercise the boundary under
    // others; local midnight is a day boundary in every host zone).
    const fromMs = new Date(2026, 7, 24, 12).getTime();
    const toMs = new Date(2026, 8, 24, 0, 0, 0, 0).getTime(); // exclusive -> last day is local 2026-09-23
    const text = rangePeriodText(fromMs, toMs);
    const expected = translate("en", "range.span", {
      from: formatDate("en", fromMs),
      to: formatDate("en", toMs - 1),
    });
    expect(text).toBe(expected);
    // The off-by-one this pins: using toMs itself (not toMs - 1) would show
    // 2026-09-24, one day past the actual last included day.
    expect(text).not.toBe(
      translate("en", "range.span", { from: formatDate("en", fromMs), to: formatDate("en", toMs) }),
    );
  });

  it("formats an unbounded end as a 'from' span", () => {
    const fromMs = new Date(2026, 7, 24, 12).getTime();
    expect(rangePeriodText(fromMs, null)).toBe(
      translate("en", "range.spanFrom", { from: formatDate("en", fromMs) }),
    );
  });

  it("formats an unbounded start as a 'to' span, with the inclusive end day", () => {
    const toMs = new Date(2026, 8, 24, 0, 0, 0, 0).getTime();
    expect(rangePeriodText(null, toMs)).toBe(
      translate("en", "range.spanTo", { to: formatDate("en", toMs - 1) }),
    );
  });
});

describe("rangeLabel", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("returns null for an all-time range", () => {
    expect(rangeLabel(ALL_TIME)).toBeNull();
  });

  it("returns null when the range argument itself is null", () => {
    expect(rangeLabel(null)).toBeNull();
  });

  it("returns the formatted span for a bounded range", () => {
    const range: DateRange = {
      fromMs: new Date(2026, 7, 24, 12).getTime(),
      toMs: new Date(2026, 8, 24, 0, 0, 0, 0).getTime(),
    };
    expect(rangeLabel(range)).toBe(rangePeriodText(range.fromMs, range.toMs));
  });
});

describe("periodButtonLabel", () => {
  afterEach(() => {
    locale.value = "en";
  });

  it("names this month as its month and year", () => {
    const nowMs = Date.UTC(2026, 8, 17, 12);
    const range = resolvePreset("thisMonth", nowMs, utcOffset);
    expect(periodButtonLabel("thisMonth", range)).toBe(
      formatDate("en", range.fromMs!, { month: "long", year: "numeric" }),
    );
  });

  it("names last month as the previous month's name", () => {
    const nowMs = Date.UTC(2026, 8, 17, 12);
    const range = resolvePreset("lastMonth", nowMs, utcOffset);
    expect(periodButtonLabel("lastMonth", range)).toBe(
      formatDate("en", range.fromMs!, { month: "long", year: "numeric" }),
    );
    expect(periodButtonLabel("lastMonth", range)).not.toBe(
      periodButtonLabel("thisMonth", resolvePreset("thisMonth", nowMs, utcOffset)),
    );
  });

  it("names a custom range as its span", () => {
    const range: DateRange = {
      fromMs: new Date(2026, 7, 24, 12).getTime(),
      toMs: new Date(2026, 8, 24, 0, 0, 0, 0).getTime(),
    };
    expect(periodButtonLabel("custom", range)).toBe(rangeLabel(range));
  });

  it("names all time", () => {
    expect(periodButtonLabel("all", ALL_TIME)).toBe(translate("en", "range.all"));
  });

  it("a month-boundary instant is labelled with its own month in a negative-offset zone", () => {
    // 2026-09-01T00:30 local in UTC-5 is 2026-08-31T05:30 UTC. If the label
    // formatted the instant in UTC instead of the host zone, it would read
    // August instead of September.
    const minusFive = () => -300;
    const nowMs = Date.UTC(2026, 8, 5, 12);
    const range = resolvePreset("thisMonth", nowMs, minusFive);
    expect(periodButtonLabel("thisMonth", range)).toBe(
      formatDate("en", range.fromMs!, { month: "long", year: "numeric" }),
    );
  });
});
