import { describe, expect, it } from "vitest";
import {
  dayKey,
  monthKey,
  parseTimestamp,
  startOfIsoWeek,
  utcOffset,
  weekKey,
  type ZoneOffsetResolver,
} from "./time-buckets.js";

describe("parseTimestamp", () => {
  it("returns null for null, empty and non-ISO input", () => {
    expect(parseTimestamp(null)).toBeNull();
    expect(parseTimestamp("")).toBeNull();
    expect(parseTimestamp("not-a-date")).toBeNull();
  });

  it("reads the Z-suffixed ISO form used by the audit logs", () => {
    expect(parseTimestamp("2026-01-03T08:00:00.000Z")).toBe(Date.parse("2026-01-03T08:00:00.000Z"));
  });
});

describe("dayKey and monthKey", () => {
  it("agree with the POC's string slice under a UTC zone", () => {
    const epochMs = Date.parse("2026-03-07T14:22:00.000Z");
    expect(dayKey(epochMs)).toBe("2026-03-07");
    expect(monthKey(epochMs)).toBe("2026-03");
  });

  it("a positive offset moves a late-evening UTC instant to the next local day", () => {
    // 23:30 UTC + 120 minutes (UTC+2) = 01:30 the next day.
    const epochMs = Date.parse("2026-03-07T23:30:00.000Z");
    const plusTwo: ZoneOffsetResolver = () => 120;
    expect(dayKey(epochMs, plusTwo)).toBe("2026-03-08");
    expect(dayKey(epochMs, utcOffset)).toBe("2026-03-07");
  });

  it("a negative offset moves an early-morning UTC instant to the previous local day", () => {
    // 00:30 UTC - 300 minutes (UTC-5) = 19:30 the previous day.
    const epochMs = Date.parse("2026-03-07T00:30:00.000Z");
    const minusFive: ZoneOffsetResolver = () => -300;
    expect(dayKey(epochMs, minusFive)).toBe("2026-03-06");
  });

  it("the resolver is consulted per instant, so a DST change splits two days correctly", () => {
    // Both instants are 23:30 UTC, which puts them either side of local
    // midnight depending on the offset in force AT THAT INSTANT. Before the
    // jump the zone is UTC+0 (23:30 local, same day); after it is UTC+60
    // (00:30 local, next day). A single offset captured once would put BOTH
    // on the same side and get one of the two days wrong, so this case can
    // only pass if the resolver is consulted per instant.
    const beforeJump = Date.parse("2026-03-28T23:30:00.000Z");
    const afterJump = Date.parse("2026-03-29T23:30:00.000Z");
    const jump = Date.parse("2026-03-29T01:00:00.000Z");
    const dstResolver: ZoneOffsetResolver = (ms) => (ms < jump ? 0 : 60);

    expect(dayKey(beforeJump, dstResolver)).toBe("2026-03-28");
    expect(dayKey(afterJump, dstResolver)).toBe("2026-03-30");

    // The two wrong answers a captured-once offset would give.
    expect(dayKey(afterJump, () => 0)).toBe("2026-03-29");
    expect(dayKey(beforeJump, () => 60)).toBe("2026-03-29");
  });

  it("month and year rollovers produce the right key", () => {
    const endOfMonth = Date.parse("2026-01-31T23:30:00.000Z");
    const plusOneHour: ZoneOffsetResolver = () => 60;
    expect(dayKey(endOfMonth, plusOneHour)).toBe("2026-02-01");
    expect(monthKey(endOfMonth, plusOneHour)).toBe("2026-02");

    const endOfYear = Date.parse("2025-12-31T23:30:00.000Z");
    expect(dayKey(endOfYear, plusOneHour)).toBe("2026-01-01");
    expect(monthKey(endOfYear, plusOneHour)).toBe("2026-01");
  });

  it("keys are zero-padded to a fixed width so lexicographic order is chronological", () => {
    const januaryFirst = Date.parse("2026-01-01T00:00:00.000Z");
    expect(dayKey(januaryFirst)).toBe("2026-01-01");
    expect(monthKey(januaryFirst)).toBe("2026-01");
    expect(dayKey(januaryFirst) < dayKey(Date.parse("2026-01-10T00:00:00.000Z"))).toBe(true);
  });
});

describe("weekKey and startOfIsoWeek", () => {
  it("weekKey returns the Monday of the week containing the instant", () => {
    // 2026-09-17 is a Thursday; the ISO week's Monday is 2026-09-14.
    const epochMs = Date.parse("2026-09-17T12:00:00.000Z");
    expect(weekKey(epochMs)).toBe("2026-09-14");
  });

  it("weekKey puts a Sunday into the week that began the previous Monday", () => {
    // 2026-09-20 is a Sunday; its ISO week began Monday 2026-09-14.
    const epochMs = Date.parse("2026-09-20T12:00:00.000Z");
    expect(weekKey(epochMs)).toBe("2026-09-14");
  });

  it("weekKey respects the injected zone at a local-midnight boundary", () => {
    // Local 2026-09-21T00:30 in UTC+2 is UTC 2026-09-20T22:30 — a Sunday in
    // UTC but already Monday locally, so the week key must differ by zone.
    const epochMs = Date.UTC(2026, 8, 20, 22, 30);
    const plusTwo: ZoneOffsetResolver = () => 120;
    expect(weekKey(epochMs, plusTwo)).toBe("2026-09-21");
    expect(weekKey(epochMs, utcOffset)).toBe("2026-09-14");
  });

  it("startOfIsoWeek is idempotent on a Monday", () => {
    expect(startOfIsoWeek("2026-09-14")).toBe("2026-09-14");
  });

  it("startOfIsoWeek crosses a month and a year boundary", () => {
    // 2026-10-01 is a Thursday; its Monday is 2026-09-28.
    expect(startOfIsoWeek("2026-10-01")).toBe("2026-09-28");
    // 2027-01-01 is a Friday; its Monday is 2026-12-28.
    expect(startOfIsoWeek("2027-01-01")).toBe("2026-12-28");
  });
});
