import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { castVote, withdrawVote } from "./db/queries";
import { entries, users, votes } from "./db/schema";
import { seedIfEmpty } from "./db/seed";
import { seedEntries, seedUsers, seedVotes } from "./db/seed-data";
import { evaluateVote } from "./vote-rules";
import type { FestivalDb } from "./db/client";

const during = new Date("2026-12-30T15:00:00+09:00");
const closed = new Date("2026-12-10T15:00:00+09:00");

async function memoryDb(): Promise<FestivalDb> {
  const opened = openDatabase(":memory:");
  await migrate(opened.client);
  return opened.db;
}

describe("vote storage", () => {
  it("stores a legal vote and rejects the same rules in the database", async () => {
    const database = await memoryDb();
    const now = Date.now();
    await database.insert(users).values([
      {
        id: "owner",
        githubId: "dev:owner",
        githubLogin: "owner-san",
        name: "オーナー",
        avatarUrl: null,
        createdAt: now,
      },
      {
        id: "mate",
        githubId: "dev:mate",
        githubLogin: "mate-san",
        name: "メイト",
        avatarUrl: null,
        createdAt: now,
      },
      {
        id: "guest",
        githubId: "dev:guest",
        githubLogin: "guest-san",
        name: "ゲスト",
        avatarUrl: null,
        createdAt: now,
      },
    ]);
    await database.insert(entries).values({
      id: "app",
      ownerId: "owner",
      name: "テストアプリ",
      description: "投票ルールの確認用です。",
      appUrl: "https://rules.example.com",
      repoUrl: null,
      imageUrl: null,
      techStack: "Vitest",
      entryType: "team",
      teamMemberNames: "オーナー、メイト",
      teamGithubLogins: "mate-san",
      category: "",
      acknowledged: 1,
      hidden: 0,
      createdAt: now,
      updatedAt: now,
    });

    expect(await castVote(database, { now: closed, voterId: "guest", entryId: "app", maxVotes: 3 })).toMatchObject({
      reason: "outside_period",
    });
    expect(await castVote(database, { now: during, voterId: "owner", entryId: "app", maxVotes: 3 })).toMatchObject({
      reason: "self",
    });
    expect(await castVote(database, { now: during, voterId: "mate", entryId: "app", maxVotes: 3 })).toMatchObject({
      reason: "team",
    });

    expect(await castVote(database, { now: during, voterId: "guest", entryId: "app", maxVotes: 1 })).toEqual({
      ok: true,
    });
    expect(await castVote(database, { now: during, voterId: "guest", entryId: "app", maxVotes: 1 })).toMatchObject({
      reason: "duplicate",
    });

    await database.insert(entries).values({
      id: "other",
      ownerId: "owner",
      name: "別のアプリ",
      description: "上限の確認用です。",
      appUrl: "https://other.example.com",
      repoUrl: null,
      imageUrl: null,
      techStack: "Vitest",
      entryType: "individual",
      teamMemberNames: "",
      teamGithubLogins: "",
      category: "",
      acknowledged: 1,
      hidden: 0,
      createdAt: now,
      updatedAt: now,
    });
    expect(await castVote(database, { now: during, voterId: "guest", entryId: "other", maxVotes: 1 })).toMatchObject({
      reason: "limit",
    });

    expect(await withdrawVote(database, { now: closed, voterId: "guest", entryId: "app" })).toMatchObject({
      reason: "outside_period",
    });
    expect(await withdrawVote(database, { now: during, voterId: "guest", entryId: "app" })).toEqual({ ok: true });
    expect(await castVote(database, { now: during, voterId: "guest", entryId: "other", maxVotes: 1 })).toEqual({
      ok: true,
    });

    const stored = await database.select().from(votes).where(eq(votes.userId, "guest"));
    expect(stored.map((row) => row.entryId)).toEqual(["other"]);
  });

  it("seeds example apps whose votes could have been cast legally", async () => {
    const database = await memoryDb();
    expect(await seedIfEmpty(database)).toBe(true);
    expect(await seedIfEmpty(database)).toBe(false);

    const userRows = await database.select().from(users);
    const entryRows = await database.select().from(entries);
    const voteRows = await database.select().from(votes);
    expect(userRows).toHaveLength(seedUsers.length);
    expect(entryRows).toHaveLength(seedEntries.length);
    expect(voteRows).toHaveLength(seedVotes.length);

    const usersById = new Map(userRows.map((user) => [user.id, user]));
    const entriesById = new Map(entryRows.map((entry) => [entry.id, entry]));
    const byVoter = new Map<string, typeof voteRows>();
    for (const vote of [...voteRows].sort((a, b) => a.createdAt - b.createdAt)) {
      const list = byVoter.get(vote.userId) ?? [];
      list.push(vote);
      byVoter.set(vote.userId, list);
    }

    for (const [userId, userVotes] of byVoter) {
      const voter = usersById.get(userId);
      expect(voter).toBeTruthy();
      const cast: string[] = [];
      for (const vote of userVotes) {
        const entry = entriesById.get(vote.entryId);
        expect(entry).toBeTruthy();
        const owner = usersById.get(entry!.ownerId);
        const decision = evaluateVote({
          now: new Date(vote.createdAt),
          voter: { id: voter!.id, githubLogin: voter!.githubLogin },
          entry: {
            id: entry!.id,
            ownerId: entry!.ownerId,
            ownerGithubLogin: owner!.githubLogin,
            teamGithubLogins: entry!.teamGithubLogins.split(",").filter(Boolean),
            hidden: entry!.hidden === 1,
          },
          existingEntryIds: cast,
          maxVotes: 3,
        });
        expect(decision).toEqual({ ok: true });
        cast.push(vote.entryId);
      }
    }
  });
});
