import { describe, expect, it } from "vitest";
import { revealVotesToAuthors } from "./config";
import { sanitizeVoteComment } from "./vote-comment";

describe("vote comment", () => {
  it("keeps an optional note within 200 characters", () => {
    expect(sanitizeVoteComment(undefined)).toEqual({ ok: true, comment: null });
    expect(sanitizeVoteComment("  くじが公平。  ")).toEqual({ ok: true, comment: "くじが公平。" });
    expect(sanitizeVoteComment("あ".repeat(200)).ok).toBe(true);
    expect(sanitizeVoteComment("あ".repeat(201))).toEqual({ ok: false, error: "推しポイントは200文字までです。" });
  });

  it("hides 推しポイント from authors unless the reveal flag is on", () => {
    const previous = process.env.REVEAL_VOTES_TO_AUTHORS;
    delete process.env.REVEAL_VOTES_TO_AUTHORS;
    expect(revealVotesToAuthors()).toBe(false);
    process.env.REVEAL_VOTES_TO_AUTHORS = "1";
    expect(revealVotesToAuthors()).toBe(true);
    if (previous === undefined) delete process.env.REVEAL_VOTES_TO_AUTHORS;
    else process.env.REVEAL_VOTES_TO_AUTHORS = previous;
  });
});
