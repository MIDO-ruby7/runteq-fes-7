import { DEFAULT_MAX_VOTES_PER_USER } from "./config";
import { isVotingOpen, type FestivalCalendar } from "./phase";

export type VoteDenial =
  | "not_started"
  | "outside_period"
  | "hidden"
  | "self"
  | "team"
  | "duplicate"
  | "limit"
  | "missing";

export type VoteDecision = { ok: true; updated?: boolean } | { ok: false; reason: VoteDenial };

export type Voter = {
  id: string;
  githubLogin: string;
};

export type VoteSubject = {
  id: string;
  ownerId: string;
  ownerGithubLogin: string;
  teamGithubLogins: string[];
  hidden: boolean;
  verified?: boolean;
};

function normalizeLogin(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function ownershipBlock(
  voter: Voter,
  entry: Pick<VoteSubject, "ownerId" | "ownerGithubLogin" | "teamGithubLogins">,
): "self" | "team" | null {
  const login = normalizeLogin(voter.githubLogin);
  const owner = normalizeLogin(entry.ownerGithubLogin);
  if (voter.id === entry.ownerId || (login !== "" && login === owner)) return "self";
  const team = entry.teamGithubLogins.map(normalizeLogin).filter(Boolean);
  if (login !== "" && team.includes(login)) return "team";
  return null;
}

export function evaluateVote(input: {
  now: Date;
  voter: Voter;
  entry: VoteSubject | null;
  existingEntryIds: string[];
  maxVotes: number;
  calendar?: FestivalCalendar;
}): VoteDecision {
  const { now, voter, entry, existingEntryIds, maxVotes, calendar } = input;
  if (!entry) return { ok: false, reason: "missing" };
  if (!isVotingOpen(now, calendar)) return { ok: false, reason: "outside_period" };
  if (entry.hidden) return { ok: false, reason: "hidden" };
  const block = ownershipBlock(voter, entry);
  if (block) return { ok: false, reason: block };
  if (existingEntryIds.includes(entry.id)) return { ok: false, reason: "duplicate" };
  if (existingEntryIds.length >= maxVotes) return { ok: false, reason: "limit" };
  return { ok: true };
}

export function voteDenialMessage(reason: VoteDenial, maxVotes = DEFAULT_MAX_VOTES_PER_USER): string {
  switch (reason) {
    case "not_started":
      return "投票はまだ始まっていません。";
    case "outside_period":
      return "いまは投票期間ではありません。";
    case "hidden":
      return "この作品は投票できません。";
    case "self":
      return "自分の作品には投票できません。";
    case "team":
      return "チームメンバーとして入っている作品には投票できません。";
    case "duplicate":
      return "この作品にはすでに投票しています。";
    case "limit":
      return `投票は1人${maxVotes}票までです。`;
    case "missing":
      return "作品が見つかりません。";
  }
}
