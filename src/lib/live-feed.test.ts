import { describe, expect, it } from "vitest";
import { filterLivePosts, listLiveFeed, type LiveKind } from "./db/community";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { comments, entries, reactions, users, votes } from "./db/schema";

const posts = [
  { id: "1", kind: "vote" as LiveKind },
  { id: "2", kind: "comment" as LiveKind },
  { id: "3", kind: "stamp" as LiveKind },
];

describe("timeline tabs", () => {
  it("keeps every post on すべて and filters the other tabs", () => {
    expect(filterLivePosts(posts, "all")).toHaveLength(3);
    expect(filterLivePosts(posts, "vote").map((post) => post.id)).toEqual(["1"]);
    expect(filterLivePosts(posts, "comment").map((post) => post.id)).toEqual(["2"]);
    expect(filterLivePosts(posts, "stamp").map((post) => post.id)).toEqual(["3"]);
  });
});

describe("live feed privacy", () => {
  it("returns comments and stamps without vote names or vote counts", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    const applying = Date.parse("2026-12-10T12:00:00+09:00");
    const voting = Date.parse("2026-12-30T15:00:00+09:00");
    await opened.db.insert(users).values([
      { id: "owner", githubId: "97001", role: "user", nickname: "出品者", createdAt: applying },
      { id: "voter", githubId: "97002", role: "user", nickname: "投票した人", createdAt: applying },
      { id: "talker", githubId: "97003", role: "user", nickname: "コメントした人", createdAt: applying },
    ]);
    await opened.db.insert(entries).values({
      id: "app",
      ownerId: "owner",
      name: "植物のカルテ",
      description: "説明",
      appUrl: "https://example.com/live-privacy",
      techStack: "ミニアプリ",
      entryType: "individual",
      acknowledged: 1,
      hidden: 0,
      verified: 1,
      createdAt: applying,
      updatedAt: applying,
    });
    await opened.db.insert(votes).values({ id: "vote", userId: "voter", entryId: "app", createdAt: voting - 1000 });
    await opened.db.insert(comments).values({
      id: "comment",
      entryId: "app",
      userId: "talker",
      body: "公開してよいコメント",
      hidden: 0,
      createdAt: voting - 500,
    });
    await opened.db.insert(reactions).values({
      id: "stamp",
      userId: "talker",
      targetType: "entry",
      targetId: "app",
      stamp: "kusa",
      createdAt: voting - 200,
    });

    const feed = await listLiveFeed(opened.db, voting);
    const json = JSON.stringify(feed);
    expect(feed).toEqual({ posts: feed.posts });
    expect(feed).not.toHaveProperty("votesRecent");
    expect(feed).not.toHaveProperty("votingNow");
    expect(feed.posts.map((post) => post.kind).sort()).toEqual(["comment", "stamp"]);
    expect(json).not.toContain("投票した人");
    expect(json).not.toContain("に投票しました");
    expect(feed.posts.some((post) => post.text === "コメント: 公開してよいコメント")).toBe(true);
    expect(feed.posts.some((post) => post.text === "草を押しました")).toBe(true);
  });
});
