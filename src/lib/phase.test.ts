import { describe, expect, it } from "vitest";
import {
  canEditEntry,
  countdownTarget,
  festivalCalendar,
  getPhase,
  isVotingOpen,
  resolveNow,
} from "./phase";

const at = (iso: string) => new Date(iso);

describe("festival periods in Asia/Tokyo", () => {
  it("keeps the published boundaries", () => {
    expect(festivalCalendar.timeZone).toBe("Asia/Tokyo");
    expect(festivalCalendar.applications.start.toISOString()).toBe("2026-11-30T15:00:00.000Z");
    expect(festivalCalendar.applications.endExclusive.toISOString()).toBe("2026-12-29T15:00:00.000Z");
    expect(festivalCalendar.voting.start.toISOString()).toBe("2026-12-29T15:00:00.000Z");
    expect(festivalCalendar.voting.endExclusive.toISOString()).toBe("2027-01-07T15:00:00.000Z");
    expect(festivalCalendar.event.start.toISOString()).toBe("2027-01-09T06:00:00.000Z");
    expect(festivalCalendar.event.endExclusive.toISOString()).toBe("2027-01-09T07:00:00.000Z");
  });

  it("is before applications on the evening of 2026-11-30 JST", () => {
    expect(getPhase(at("2026-11-30T23:59:59+09:00"))).toBe("before");
    expect(canEditEntry(at("2026-11-28T12:00:00+09:00"))).toBe(false);
    expect(isVotingOpen(at("2026-11-28T12:00:00+09:00"))).toBe(false);
  });

  it("opens applications at 2026-12-01 00:00 and keeps 12-29 23:59 inside", () => {
    expect(getPhase(at("2026-12-01T00:00:00+09:00"))).toBe("applications");
    expect(getPhase(at("2026-12-29T23:59:59+09:00"))).toBe("applications");
    expect(canEditEntry(at("2026-12-10T15:00:00+09:00"))).toBe(true);
    expect(isVotingOpen(at("2026-12-27T12:00:00+09:00"))).toBe(false);
  });

  it("closes applications and opens voting at 2026-12-30 00:00", () => {
    expect(getPhase(at("2026-12-30T00:00:00+09:00"))).toBe("voting");
    expect(canEditEntry(at("2026-12-30T00:00:00+09:00"))).toBe(false);
    expect(isVotingOpen(at("2026-12-30T00:00:00+09:00"))).toBe(true);
  });

  it("keeps the last minute of voting on 1/7 and stops at the next midnight", () => {
    expect(getPhase(at("2027-01-07T23:59:59+09:00"))).toBe("voting");
    expect(isVotingOpen(at("2027-01-07T23:59:59.999+09:00"))).toBe(true);
    expect(getPhase(at("2027-01-08T00:00:00+09:00"))).toBe("waiting");
    expect(isVotingOpen(at("2027-01-08T00:00:00+09:00"))).toBe(false);
  });

  it("treats event day as 15:00 inclusive and 16:00 exclusive", () => {
    expect(getPhase(at("2027-01-09T14:59:59+09:00"))).toBe("waiting");
    expect(getPhase(at("2027-01-09T15:00:00+09:00"))).toBe("event");
    expect(getPhase(at("2027-01-09T15:59:59+09:00"))).toBe("event");
    expect(getPhase(at("2027-01-09T16:00:00+09:00"))).toBe("after");
    expect(isVotingOpen(at("2027-01-09T15:30:00+09:00"))).toBe(false);
  });

  it("points the countdown at the next boundary", () => {
    expect(countdownTarget("before").target?.toISOString()).toBe(festivalCalendar.applications.start.toISOString());
    expect(countdownTarget("applications").label).toBe("応募締切まで");
    expect(countdownTarget("voting").target?.toISOString()).toBe(festivalCalendar.voting.endExclusive.toISOString());
    expect(countdownTarget("after").target).toBeNull();
  });

  it("resolves preview clocks inside the named phase", () => {
    expect(getPhase(resolveNow("applications", at("2026-11-28T00:00:00+09:00")))).toBe("applications");
    expect(getPhase(resolveNow("voting"))).toBe("voting");
    expect(getPhase(resolveNow("event"))).toBe("event");
    expect(resolveNow(null, at("2026-11-28T12:00:00+09:00")).toISOString()).toBe(
      at("2026-11-28T12:00:00+09:00").toISOString(),
    );
  });
});
