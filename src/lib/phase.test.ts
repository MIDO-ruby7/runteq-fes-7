import { describe, expect, it } from "vitest";
import {
  applicationsOpenNote,
  APPLY_CLOSED_NOTICE,
  applyNavDisabled,
  applySubmitDisabled,
  canEditEntry,
  canSubmitEntry,
  countdownTarget,
  phaseMessage,
  festivalCalendar,
  getPhase,
  isVotingOpen,
  resolveNow,
  emptyListNotice,
  emptyListNoticeForPhase,
  heroApplyClosedNotice,
  heroApplyVisible,
  votePageStatus,
  eventHoldLine,
  listUpdateNotice,
  scheduleFromCalendar,
  updateNotice,
} from "./phase";

const at = (iso: string) => new Date(iso);

describe("festival periods in Asia/Tokyo", () => {
  it("keeps the published boundaries", () => {
    expect(festivalCalendar.timeZone).toBe("Asia/Tokyo");
    expect(festivalCalendar.applications.start.toISOString()).toBe("2026-11-30T15:00:00.000Z");
    expect(festivalCalendar.applications.acceptFrom.toISOString()).toBe("2026-11-29T15:00:00.000Z");
    expect(festivalCalendar.applications.endExclusive.toISOString()).toBe("2026-12-26T15:00:00.000Z");
    expect(festivalCalendar.voting.start.toISOString()).toBe("2026-12-26T15:00:00.000Z");
    expect(festivalCalendar.voting.endExclusive.toISOString()).toBe("2027-01-06T15:00:00.000Z");
    expect(festivalCalendar.event.start.toISOString()).toBe("2027-01-09T06:00:00.000Z");
    expect(festivalCalendar.event.endExclusive.toISOString()).toBe("2027-01-09T07:00:00.000Z");
  });

  it("stays closed until the actual opening instant on 2026-11-30 JST", () => {
    expect(getPhase(at("2026-11-29T23:59:59+09:00"))).toBe("before");
    expect(getPhase(at("2026-11-30T00:00:00+09:00"))).toBe("applications");
    expect(getPhase(at("2026-11-30T23:59:59+09:00"))).toBe("applications");
    expect(canEditEntry(at("2026-11-28T12:00:00+09:00"))).toBe(false);
    expect(canEditEntry(at("2026-11-30T12:00:00+09:00"))).toBe(true);
    expect(canSubmitEntry(at("2026-11-28T12:00:00+09:00"))).toBe(false);
    expect(canSubmitEntry(at("2026-11-30T12:00:00+09:00"))).toBe(true);
    expect(isVotingOpen(at("2026-11-28T12:00:00+09:00"))).toBe(false);
  });

  it("keeps 12-26 23:59 inside applications", () => {
    expect(getPhase(at("2026-12-01T00:00:00+09:00"))).toBe("applications");
    expect(getPhase(at("2026-12-26T23:59:59+09:00"))).toBe("applications");
    expect(canEditEntry(at("2026-12-10T15:00:00+09:00"))).toBe(true);
    expect(canSubmitEntry(at("2026-12-10T15:00:00+09:00"))).toBe(true);
    expect(canSubmitEntry(at("2026-12-26T23:59:59+09:00"))).toBe(true);
    expect(isVotingOpen(at("2026-12-26T12:00:00+09:00"))).toBe(false);
  });

  it("closes applications and opens voting at 2026-12-27 00:00", () => {
    expect(getPhase(at("2026-12-27T00:00:00+09:00"))).toBe("voting");
    expect(canSubmitEntry(at("2026-12-27T00:00:00+09:00"))).toBe(false);
    expect(canEditEntry(at("2026-12-27T00:00:00+09:00"))).toBe(true);
    expect(isVotingOpen(at("2026-12-27T00:00:00+09:00"))).toBe(true);
    expect(applySubmitDisabled({ editing: false, deployed: true, phase: "voting" })).toBe(true);
    expect(applySubmitDisabled({ editing: true, deployed: true, phase: "voting" })).toBe(false);
    expect(applySubmitDisabled({ editing: false, deployed: true, phase: "applications" })).toBe(false);
    expect(applySubmitDisabled({ editing: false, deployed: false, phase: "applications" })).toBe(true);
    expect(applyNavDisabled("applications")).toBe(false);
    expect(applyNavDisabled("voting")).toBe(true);
    expect(applyNavDisabled("waiting")).toBe(true);
    expect(applyNavDisabled("")).toBe(false);
    expect(heroApplyClosedNotice("applications")).toBeNull();
    expect(heroApplyClosedNotice("")).toBeNull();
    expect(heroApplyClosedNotice("voting")).toBe(APPLY_CLOSED_NOTICE);
    expect(APPLY_CLOSED_NOTICE).toBe("応募期間は終了しました！応募ありがとうございました！");
    expect(heroApplyVisible("applications")).toBe(true);
    expect(heroApplyVisible("")).toBe(true);
    expect(heroApplyVisible("voting")).toBe(false);
    expect(votePageStatus(null)).toBe("loading");
    expect(votePageStatus(true)).toBe("open");
    expect(votePageStatus(false)).toBe("closed");
  });

  it("keeps the last minute of voting on 1/6 and stops at the next midnight", () => {
    expect(getPhase(at("2027-01-06T23:59:59+09:00"))).toBe("voting");
    expect(isVotingOpen(at("2027-01-06T23:59:59.999+09:00"))).toBe(true);
    expect(getPhase(at("2027-01-07T00:00:00+09:00"))).toBe("waiting");
    expect(isVotingOpen(at("2027-01-07T00:00:00+09:00"))).toBe(false);
  });

  it("prints the public schedule from the calendar", () => {
    expect(scheduleFromCalendar().map((row) => `${row.title} ${row.range}`)).toEqual([
      "応募 12/1–12/26",
      "投票 12/27–1/6",
      "開催日 2027/1/9（土）",
    ]);
    expect(eventHoldLine()).toBe("2027年1月9日（土）開催");
    expect(eventHoldLine()).not.toMatch(/\d{1,2}:\d{2}/);
    expect(updateNotice()).toBe("応募締切（12/26）までは、応募されたアプリの内容が更新されることがあります。");
    expect(applicationsOpenNote()).toContain("応募は12/1から受け付けます");
    expect(applicationsOpenNote()).toContain("12/26");
    expect(emptyListNotice()).toBe("応募は12/1から受け付けます。応募締切（12/26）までは、アプリの内容が更新されることがあります。");
    expect(emptyListNoticeForPhase("applications")).toBe(listUpdateNotice());
    expect(emptyListNoticeForPhase("applications")).not.toContain("応募は12/1から受け付けます");
    expect(listUpdateNotice()).toBe("応募締切（12/26）までは、アプリの内容が更新されることがあります。");
    for (const phase of ["before", "applications", "voting", "waiting", "event", "after"] as const) {
      expect(phaseMessage(phase)).not.toMatch(/\d{1,2}:\d{2}/);
    }
    expect(phaseMessage("before")).toBe("応募は12/1から受け付けます。作品の仕上げをどうぞ。");
    expect(phaseMessage("applications")).toBe("応募を受け付けています。締切は12/26です。公開したアプリのURLを出してください。");
    expect(phaseMessage("event")).toContain("2027年1月9日（土）開催");
    expect(phaseMessage("before") + phaseMessage("applications")).not.toContain("月");
  });

  it("treats event day as 15:00 inclusive and 16:00 exclusive", () => {
    expect(getPhase(at("2027-01-09T14:59:59+09:00"))).toBe("waiting");
    expect(getPhase(at("2027-01-09T15:00:00+09:00"))).toBe("event");
    expect(getPhase(at("2027-01-09T15:59:59+09:00"))).toBe("event");
    expect(getPhase(at("2027-01-09T16:00:00+09:00"))).toBe("after");
    expect(isVotingOpen(at("2027-01-09T15:30:00+09:00"))).toBe(false);
  });

  it("points the countdown at the next boundary", () => {
    expect(countdownTarget("before").target?.toISOString()).toBe(festivalCalendar.applications.acceptFrom.toISOString());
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
