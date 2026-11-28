import { describe, expect, it } from "vitest";
import { DEFAULT_MAX_VOTES_PER_USER, parseMaxVotes } from "./config";
import { evaluateVote, ownershipBlock, voteDenialMessage, type VoteSubject, type Voter } from "./vote-rules";

const votingNow = new Date("2026-12-30T15:00:00+09:00");
const before = new Date("2026-12-26T23:59:00+09:00");
const votingStart = new Date("2026-12-30T00:00:00+09:00");
const votingLast = new Date("2027-01-07T23:59:59+09:00");
const votingOver = new Date("2027-01-08T00:00:00+09:00");

const stranger: Voter = { id: "user_guest", githubLogin: "guest-san" };
const owner: Voter = { id: "user_owner", githubLogin: "owner-san" };
const teammate: Voter = { id: "user_team", githubLogin: "team-san" };

const app: VoteSubject = {
  id: "entry_app",
  ownerId: owner.id,
  ownerGithubLogin: "Owner-San",
  teamGithubLogins: ["Team-San", "@other-mate"],
  hidden: false,
};

function decide(
  overrides: Partial<Parameters<typeof evaluateVote>[0]> & { voter?: Voter; entry?: VoteSubject | null } = {},
) {
  const decision = evaluateVote({
    now: votingNow,
    voter: stranger,
    entry: app,
    existingEntryIds: [],
    maxVotes: DEFAULT_MAX_VOTES_PER_USER,
    ...overrides,
  });
  return decision.ok ? "ok" : decision.reason;
}

describe("vote rules", () => {
  it("allows a stranger one vote for someone else's app during the voting period", () => {
    expect(decide()).toBe("ok");
  });

  it("rejects a vote for your own app, even if the login differs only by case", () => {
    expect(decide({ voter: owner })).toBe("self");
    expect(decide({ voter: { id: "another-id", githubLogin: "owner-san" } })).toBe("self");
  });

  it("rejects a team member matched by GitHub login", () => {
    expect(decide({ voter: teammate })).toBe("team");
    expect(decide({ voter: { id: "user_other", githubLogin: "Other-Mate" } })).toBe("team");
    expect(ownershipBlock(stranger, app)).toBeNull();
  });

  it("does not treat a prefix of a login as the same person", () => {
    expect(decide({ voter: { id: "user_x", githubLogin: "team" } })).toBe("ok");
  });

  it("allows only one vote per app and up to the configured limit", () => {
    expect(decide({ existingEntryIds: [app.id] })).toBe("duplicate");
    expect(decide({ existingEntryIds: ["a", "b"], maxVotes: 3 })).toBe("ok");
    expect(decide({ existingEntryIds: ["a", "b", "c"], maxVotes: 3 })).toBe("limit");
    expect(decide({ existingEntryIds: ["a"], maxVotes: 1 })).toBe("limit");
    expect(voteDenialMessage("limit", 3)).toBe("投票は1人3票までです。");
  });

  it("checks the duplicate before the limit so a cast vote is not described as a new one", () => {
    expect(decide({ existingEntryIds: [app.id, "a", "b"], maxVotes: 3 })).toBe("duplicate");
  });

  it("rejects votes outside the voting period, including the boundaries", () => {
    expect(decide({ now: before })).toBe("outside_period");
    expect(decide({ now: votingStart })).toBe("ok");
    expect(decide({ now: votingLast })).toBe("ok");
    expect(decide({ now: votingOver })).toBe("outside_period");
    expect(decide({ now: new Date("2027-01-09T15:30:00+09:00") })).toBe("outside_period");
  });

  it("does not explain a closed period as a self-vote", () => {
    expect(decide({ now: before, voter: owner })).toBe("outside_period");
  });

  it("rejects hidden entries and missing entries", () => {
    expect(decide({ entry: { ...app, hidden: true } })).toBe("hidden");
    expect(decide({ entry: null })).toBe("missing");
  });

  it("reads the vote cap from config", () => {
    expect(DEFAULT_MAX_VOTES_PER_USER).toBe(3);
    expect(parseMaxVotes(undefined)).toBe(3);
    expect(parseMaxVotes("2")).toBe(2);
    expect(parseMaxVotes("0")).toBe(3);
    expect(parseMaxVotes("nope")).toBe(3);
  });
});
