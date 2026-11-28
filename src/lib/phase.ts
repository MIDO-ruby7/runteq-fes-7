export type Phase = "before" | "applications" | "voting" | "waiting" | "event" | "after";

export type Period = {
  start: Date;
  /** First instant that is no longer inside the period. */
  endExclusive: Date;
};

export type FestivalCalendar = {
  timeZone: "Asia/Tokyo";
  applications: Period;
  voting: Period;
  event: Period;
};

const at = (iso: string) => new Date(iso);

/**
 * Applications run through 2026-12-26 23:59 JST (exclusive end is the next midnight).
 * Voting runs through 2027-01-06 23:59 JST.
 * Event day is 2027-01-09 15:00–16:00 JST (16:00 is already over).
 */
export const festivalCalendar: FestivalCalendar = {
  timeZone: "Asia/Tokyo",
  applications: {
    start: at("2026-12-01T00:00:00+09:00"),
    endExclusive: at("2026-12-27T00:00:00+09:00"),
  },
  voting: {
    start: at("2026-12-27T00:00:00+09:00"),
    endExclusive: at("2027-01-07T00:00:00+09:00"),
  },
  event: {
    start: at("2027-01-09T15:00:00+09:00"),
    endExclusive: at("2027-01-09T16:00:00+09:00"),
  },
};

export function getPhase(now: Date, calendar: FestivalCalendar = festivalCalendar): Phase {
  const time = now.getTime();
  if (Number.isNaN(time)) return "before";
  if (time < calendar.applications.start.getTime()) return "before";
  if (time < calendar.applications.endExclusive.getTime()) return "applications";
  if (time < calendar.voting.start.getTime()) return "waiting";
  if (time < calendar.voting.endExclusive.getTime()) return "voting";
  if (time < calendar.event.start.getTime()) return "waiting";
  if (time < calendar.event.endExclusive.getTime()) return "event";
  return "after";
}

export function canEditEntry(now: Date, calendar: FestivalCalendar = festivalCalendar): boolean {
  return getPhase(now, calendar) === "applications";
}

export function isVotingOpen(now: Date, calendar: FestivalCalendar = festivalCalendar): boolean {
  return getPhase(now, calendar) === "voting";
}

export const phaseLabel: Record<Phase, string> = {
  before: "開催前",
  applications: "応募期間",
  voting: "投票期間",
  waiting: "投票終了",
  event: "当日",
  after: "終了",
};

export const phaseMessage: Record<Phase, string> = {
  before: "12月1日 0:00（日本時間）から応募がはじまります。作品の仕上げをどうぞ。",
  applications: "応募を受け付けています。公開したアプリのURLを、締切までに出してください。",
  voting: "投票を受け付けています。気になる作品に票を入れてください。",
  waiting: "投票は締め切りました。当日まで、作品一覧は見られます。",
  event: "いまは第7回RUNTEQ祭の当日です。15:00から16:00です。",
  after: "第7回RUNTEQ祭は終わりました。応募作品は一覧から見られます。",
};

export function countdownTarget(
  phase: Phase,
  calendar: FestivalCalendar = festivalCalendar,
): { label: string; target: Date | null } {
  switch (phase) {
    case "before":
      return { label: "応募開始まで", target: calendar.applications.start };
    case "applications":
      return { label: "応募締切まで", target: calendar.applications.endExclusive };
    case "voting":
      return { label: "投票終了まで", target: calendar.voting.endExclusive };
    case "waiting":
      return { label: "当日まで", target: calendar.event.start };
    case "event":
      return { label: "終了まで", target: calendar.event.endExclusive };
    case "after":
      return { label: "第7回は終了しました", target: null };
  }
}

export const previewIds = ["before", "applications", "voting", "waiting", "event", "after"] as const;
export type PreviewId = (typeof previewIds)[number];

const previewInstants: Record<PreviewId, string> = {
  before: "2026-11-20T12:00:00+09:00",
  applications: "2026-12-10T15:00:00+09:00",
  voting: "2026-12-30T15:00:00+09:00",
  waiting: "2027-01-08T12:00:00+09:00",
  event: "2027-01-09T15:30:00+09:00",
  after: "2027-01-10T12:00:00+09:00",
};

export function isPreviewId(value: string | null | undefined): value is PreviewId {
  return Boolean(value && (previewIds as readonly string[]).includes(value));
}

export function resolveNow(preview: PreviewId | null, realNow = new Date()): Date {
  if (!preview) return realNow;
  return new Date(previewInstants[preview]);
}

export const scheduleRows = [
  {
    title: "応募",
    when: "2026年12月1日（火）0:00 〜 12月26日（土）23:59",
    detail: "作品を1つ出します。期間中は何度でも直せます。",
  },
  {
    title: "投票",
    when: "2026年12月27日（日）0:00 〜 2027年1月6日（水）23:59",
    detail: "ログインした人が、好きな作品に投票します。",
  },
  {
    title: "当日",
    when: "2027年1月9日（土）15:00 〜 16:00",
    detail: "文化祭の時間です。すべて日本時間です。",
  },
] as const;
