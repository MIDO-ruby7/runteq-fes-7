import { afterEach, describe, expect, it } from "vitest";
import { adminAccess } from "./admin-access";
import { festivalCalendar } from "./phase";
import { toggleStamp } from "./stamps";
import { evaluateConfiguredAnswer, questionIsOpen, type QuestionShape } from "./vote-config";
import type { VoteSubject, Voter } from "./vote-rules";

const votingNow = new Date("2026-12-30T15:00:00+09:00");
const stranger: Voter = { id: "guest", githubLogin: "guest-san" };
const owner: Voter = { id: "owner", githubLogin: "owner-san" };
const teammate: Voter = { id: "mate", githubLogin: "team-san" };

const app: VoteSubject = {
  id: "app",
  ownerId: owner.id,
  ownerGithubLogin: "owner-san",
  teamGithubLogins: ["team-san"],
  hidden: false,
  verified: true,
};

function question(overrides: Partial<QuestionShape> = {}): QuestionShape {
  return {
    id: "q1",
    title: "テスト",
    kind: "pick",
    required: false,
    maxPicks: 3,
    opensAt: null,
    closesAt: null,
    ...overrides,
  };
}

function answer(
  overrides: Partial<Parameters<typeof evaluateConfiguredAnswer>[0]> = {},
) {
  const decision = evaluateConfiguredAnswer({
    now: votingNow,
    question: question(),
    voter: stranger,
    entry: app,
    alreadyEntryIds: [],
    ...overrides,
  });
  return decision.ok ? decision.mode : decision.reason;
}

describe("vote question config", () => {
  it("keeps the default pick limit of 3 and blocks a fourth app", () => {
    expect(answer({ alreadyEntryIds: ["a", "b"] })).toBe("insert");
    expect(answer({ alreadyEntryIds: ["a", "b", "c"] })).toBe("limit");
  });

  it("uses a question's own open and close instead of the festival window", () => {
    const narrow = question({
      opensAt: new Date("2027-01-02T00:00:00+09:00").getTime(),
      closesAt: new Date("2027-01-03T00:00:00+09:00").getTime(),
    });
    expect(questionIsOpen(votingNow, narrow, festivalCalendar)).toBe(false);
    expect(questionIsOpen(new Date("2027-01-02T12:00:00+09:00"), narrow)).toBe(true);
    expect(answer({ now: votingNow, question: narrow })).toBe("closed");
  });

  it("lets a single-choice question replace the previous app", () => {
    const single = question({ kind: "single", maxPicks: 1 });
    expect(answer({ question: single, alreadyEntryIds: [] })).toBe("insert");
    expect(answer({ question: single, alreadyEntryIds: ["other"] })).toBe("replace");
    expect(answer({ question: single, alreadyEntryIds: [app.id] })).toBe("duplicate");
  });

  it("accepts stars from 1 to 5 and rejects anything else", () => {
    const stars = question({ kind: "stars" });
    expect(answer({ question: stars, star: 5 })).toBe("insert");
    expect(answer({ question: stars, star: 3, alreadyEntryIds: [app.id] })).toBe("replace");
    expect(answer({ question: stars, star: 0 })).toBe("star");
    expect(answer({ question: stars, star: 6 })).toBe("star");
  });

  it("requires text only when the question says so", () => {
    expect(answer({ question: question({ kind: "text", required: true }), entry: null, text: "" })).toBe("empty");
    expect(answer({ question: question({ kind: "text", required: true }), entry: null, text: "  好き  " })).toBe("insert");
    expect(answer({ question: question({ kind: "text" }), entry: null, text: "" })).toBe("insert");
  });
});

describe("self and team votes stay blocked for every app question", () => {
  it.each(["pick", "single", "stars"] as const)("blocks %s", (kind) => {
    const shaped = question({ kind });
    expect(answer({ question: shaped, voter: owner, star: 4 })).toBe("self");
    expect(answer({ question: shaped, voter: teammate, star: 4 })).toBe("team");
    expect(answer({ question: shaped, voter: stranger, entry: { ...app, verified: false }, star: 4 })).toBe("hidden");
  });
});

describe("reactions", () => {
  it("toggles a stamp on and off for the same person", () => {
    const added = toggleStamp([], "sai");
    expect(added).toEqual({ ok: true, owned: ["sai"], added: true });
    if (!added.ok) return;
    expect(toggleStamp(added.owned, "sai")).toEqual({ ok: true, owned: [], added: false });
    expect(toggleStamp(["👍"], "❤️").ok && toggleStamp(["👍"], "❤️")).toMatchObject({ owned: ["👍", "❤️"], added: true });
  });

  it("rejects a stamp that is not in the set", () => {
    expect(toggleStamp([], "祥")).toEqual({ ok: false, reason: "unknown" });
  });
});

describe("admin access", () => {
  const previousIds = process.env.ADMIN_GITHUB_IDS;
  afterEach(() => {
    if (previousIds === undefined) delete process.env.ADMIN_GITHUB_IDS;
    else process.env.ADMIN_GITHUB_IDS = previousIds;
  });

  it("allows only the admin allowlist", () => {
    delete process.env.ADMIN_GITHUB_IDS;
    expect(adminAccess(null)).toBe("anonymous");
    expect(adminAccess({ githubId: "1" })).toBe("forbidden");
    process.env.ADMIN_GITHUB_IDS = "1";
    expect(adminAccess({ githubId: "1" })).toBe("ok");
    expect(adminAccess({ githubId: "2" })).toBe("forbidden");
  });
});
