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
 * Voting runs 2026-12-27 00:00 through 2027-01-06 23:59 JST.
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
  voting: "審査・投票",
  waiting: "審査終了",
  event: "当日",
  after: "終了",
};

type TokyoParts = { year: number; month: number; day: number; hour: number; minute: number };

function tokyoParts(date: Date): TokyoParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: pick("year"), month: pick("month"), day: pick("day"), hour: pick("hour"), minute: pick("minute") };
}

function clock(parts: TokyoParts): string {
  return `${parts.hour}:${String(parts.minute).padStart(2, "0")}`;
}

/** Last instant that is still inside the period. */
export function inclusiveEnd(period: Period): Date {
  return new Date(period.endExclusive.getTime() - 1);
}

/** `12/26` in Asia/Tokyo. */
export function monthDay(date: Date): string {
  const parts = tokyoParts(date);
  return `${parts.month}/${parts.day}`;
}

function monthDayLong(date: Date): string {
  const parts = tokyoParts(date);
  return `${parts.month}月${parts.day}日`;
}

export type ScheduleRow = { title: string; range: string };

/** Dates shown on the top page and the app list. Derived from the calendar, not copied by hand. */
function weekdayMark(date: Date): string {
  const label = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", weekday: "short" })
    .format(date)
    .replace("曜日", "");
  return `（${label}）`;
}

export function scheduleFromCalendar(calendar: FestivalCalendar = festivalCalendar): ScheduleRow[] {
  const event = tokyoParts(calendar.event.start);
  return [
    { title: "応募", range: `${monthDay(calendar.applications.start)}–${monthDay(inclusiveEnd(calendar.applications))}` },
    { title: "投票", range: `${monthDay(calendar.voting.start)}–${monthDay(inclusiveEnd(calendar.voting))}` },
    { title: "当日", range: `${event.year}/${event.month}/${event.day}${weekdayMark(calendar.event.start)}` },
  ];
}

/**
 * The only date line for pictures, video, and the hero caption.
 * No start or end time, and no venue.
 */
export function eventHoldLine(calendar: FestivalCalendar = festivalCalendar): string {
  const parts = tokyoParts(calendar.event.start);
  const weekday = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", weekday: "short" })
    .format(calendar.event.start)
    .replace("曜日", "");
  return `${parts.year}年${parts.month}月${parts.day}日（${weekday}）開催`;
}

export function updateNotice(calendar: FestivalCalendar = festivalCalendar): string {
  const deadline = monthDay(inclusiveEnd(calendar.applications));
  return `応募締切（${deadline}）までは、応募されたアプリの内容が更新されることがあります。`;
}

export function applicationsOpenNote(calendar: FestivalCalendar = festivalCalendar): string {
  const start = monthDay(calendar.applications.start);
  const deadline = monthDay(inclusiveEnd(calendar.applications));
  return `応募は${start}から受け付けます。締切（${deadline}）までは、応募したアプリの内容を更新できます。`;
}

/** Shown on the list once apps exist. The second sentence of the empty-list notice. */
export function listUpdateNotice(calendar: FestivalCalendar = festivalCalendar): string {
  const deadline = monthDay(inclusiveEnd(calendar.applications));
  return `応募締切（${deadline}）までは、アプリの内容が更新されることがあります。`;
}

/** One notice when the list has no entries yet. */
export function emptyListNotice(calendar: FestivalCalendar = festivalCalendar): string {
  const start = monthDay(calendar.applications.start);
  return `応募は${start}から受け付けます。${listUpdateNotice(calendar)}`;
}

export function phaseMessage(phase: Phase, calendar: FestivalCalendar = festivalCalendar): string {
  const appEnd = inclusiveEnd(calendar.applications);
  const voteEnd = inclusiveEnd(calendar.voting);
  switch (phase) {
    case "before":
      return `${monthDayLong(calendar.applications.start)} ${clock(tokyoParts(calendar.applications.start))}（日本時間）から応募がはじまります。作品の仕上げをどうぞ。`;
    case "applications":
      return `応募を受け付けています。${monthDayLong(appEnd)} ${clock(tokyoParts(appEnd))}（日本時間）までに、公開したアプリのURLを出してください。`;
    case "voting":
      return `作品を触って、投票できます。審査は${monthDayLong(voteEnd)} ${clock(tokyoParts(voteEnd))}（日本時間）までです。`;
    case "waiting":
      return "審査と投票は締め切りました。当日まで、作品一覧は見られます。";
    case "event":
      return `いまは第7回RUNTEQ祭の当日です。${clock(tokyoParts(calendar.event.start))}から${clock(tokyoParts(calendar.event.endExclusive))}です。`;
    case "after":
      return "第7回RUNTEQ祭は終わりました。応募作品は一覧から見られます。";
  }
}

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

