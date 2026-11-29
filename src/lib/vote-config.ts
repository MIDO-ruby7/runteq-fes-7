import type { FestivalCalendar } from "./phase";
import { festivalCalendar } from "./phase";
import { ownershipBlock, type VoteDenial, type VoteSubject, type Voter } from "./vote-rules";

export const QUESTION_KINDS = ["pick", "single", "stars", "text"] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];

export const DEFAULT_QUESTION_ID = "q_default";

export type QuestionShape = {
  id: string;
  title: string;
  kind: QuestionKind;
  required: boolean;
  maxPicks: number;
  opensAt: number | null;
  closesAt: number | null;
};

export type AnswerDenial = VoteDenial | "closed" | "star" | "empty" | "kind";

export function isQuestionKind(value: string): value is QuestionKind {
  return (QUESTION_KINDS as readonly string[]).includes(value);
}

export function questionWindow(question: QuestionShape, calendar: FestivalCalendar = festivalCalendar) {
  return {
    start: question.opensAt ?? calendar.voting.start.getTime(),
    endExclusive: question.closesAt ?? calendar.voting.endExclusive.getTime(),
  };
}

export function questionIsOpen(
  now: Date,
  question: QuestionShape,
  calendar: FestivalCalendar = festivalCalendar,
): boolean {
  const window = questionWindow(question, calendar);
  const time = now.getTime();
  return time >= window.start && time < window.endExclusive;
}

function appBlock(
  voter: Voter,
  entry: VoteSubject | null,
): AnswerDenial | null {
  if (!entry) return "missing";
  if (entry.hidden || entry.verified === false) return "hidden";
  return ownershipBlock(voter, entry);
}

export function evaluateConfiguredAnswer(input: {
  now: Date;
  calendar?: FestivalCalendar;
  question: QuestionShape | null;
  voter: Voter;
  entry: VoteSubject | null;
  alreadyEntryIds: string[];
  star?: number | null;
  text?: string;
}): { ok: true; mode: "insert" | "replace" } | { ok: false; reason: AnswerDenial } {
  const { now, question, voter, entry, alreadyEntryIds } = input;
  const calendar = input.calendar ?? festivalCalendar;
  if (!question) return { ok: false, reason: "missing" };
  if (!questionIsOpen(now, question, calendar)) return { ok: false, reason: "closed" };

  if (question.kind === "text") {
    const text = (input.text ?? "").trim();
    if (question.required && !text) return { ok: false, reason: "empty" };
    if (text.length > 1000) return { ok: false, reason: "empty" };
    return { ok: true, mode: alreadyEntryIds.length > 0 ? "replace" : "insert" };
  }

  const block = appBlock(voter, entry);
  if (block) return { ok: false, reason: block };
  const entryId = entry!.id;
  const already = alreadyEntryIds.includes(entryId);

  if (question.kind === "stars") {
    const star = input.star ?? 0;
    if (!Number.isInteger(star) || star < 1 || star > 5) return { ok: false, reason: "star" };
    return { ok: true, mode: already ? "replace" : "insert" };
  }

  if (question.kind === "single") {
    if (already) return { ok: false, reason: "duplicate" };
    return { ok: true, mode: alreadyEntryIds.length > 0 ? "replace" : "insert" };
  }

  if (question.kind === "pick") {
    if (already) return { ok: false, reason: "duplicate" };
    const maxPicks = Math.max(1, question.maxPicks);
    if (alreadyEntryIds.length >= maxPicks) return { ok: false, reason: "limit" };
    return { ok: true, mode: "insert" };
  }

  return { ok: false, reason: "kind" };
}

export function answerDenialMessage(reason: AnswerDenial, maxPicks = 3): string {
  switch (reason) {
    case "not_started":
      return "投票はまだ始まっていません。";
    case "closed":
    case "outside_period":
      return "この質問はいま受け付けていません。";
    case "hidden":
      return "この作品には回答できません。";
    case "self":
      return "自分の作品には投票できません。";
    case "team":
      return "チームメンバーとして入っている作品には投票できません。";
    case "duplicate":
      return "この作品はすでに選んでいます。";
    case "limit":
      return `選べるのは${maxPicks}作品までです。`;
    case "missing":
      return "質問か作品が見つかりません。";
    case "star":
      return "星は1から5までです。";
    case "empty":
      return "この質問は入力が必要です。";
    case "kind":
      return "この質問の形式には答えられません。";
  }
}
