import { describe, expect, it } from "vitest";
import { openDatabase } from "./client";
import { migrate } from "./migrate";
import { comments, entries, reactions, users } from "./schema";
import { dashboardCounts } from "./community";

describe("dashboard counts", () => {
  it("counts every row in the users table as registered people", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    expect(await dashboardCounts(opened.db)).toMatchObject({
      users: 0,
      submissions: 0,
      voters: 0,
      comments: 0,
      stamps: 0,
    });
    await opened.db.insert(users).values([
      { id: "u1", githubId: "1999000001", role: "user", createdAt: 1 },
      { id: "u2", githubId: "1999000002", role: "user", createdAt: 2 },
      { id: "u3", githubId: "1999000003", role: "admin", createdAt: 3 },
    ]);
    expect(await dashboardCounts(opened.db)).toMatchObject({
      users: 3,
      submissions: 0,
      voters: 0,
      comments: 0,
      stamps: 0,
    });
  });

  it("counts visible comments and stamps, and skips hidden or deleted comments", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "1999000001", role: "user", createdAt: 1 });
    await opened.db.insert(entries).values({
      id: "app",
      ownerId: "owner",
      name: "作品",
      description: "説明",
      appUrl: "https://example.com/app-counts",
      techStack: "ミニアプリ",
      entryType: "individual",
      acknowledged: 1,
      createdAt: 1,
      updatedAt: 1,
    });
    await opened.db.insert(comments).values([
      { id: "c-visible-1", entryId: "app", userId: "owner", body: "見える1", hidden: 0, createdAt: 1 },
      { id: "c-visible-2", entryId: "app", userId: "owner", body: "見える2", hidden: 0, createdAt: 2 },
      { id: "c-hidden", entryId: "app", userId: "owner", body: "非表示", hidden: 1, createdAt: 3 },
      { id: "c-deleted", entryId: "app", userId: "owner", body: "削除", hidden: 0, deletedAt: 4, createdAt: 4 },
    ]);
    await opened.db.insert(reactions).values([
      { id: "r-entry-1", userId: "owner", targetType: "entry", targetId: "app", stamp: "kusa", createdAt: 1 },
      { id: "r-entry-2", userId: "owner", targetType: "entry", targetId: "app", stamp: "heart", createdAt: 2 },
      { id: "r-entry-3", userId: "owner", targetType: "entry", targetId: "app", stamp: "tensai", createdAt: 3 },
      { id: "r-visible-1", userId: "owner", targetType: "comment", targetId: "c-visible-1", stamp: "kusa", createdAt: 4 },
      { id: "r-visible-2", userId: "owner", targetType: "comment", targetId: "c-visible-2", stamp: "heart", createdAt: 5 },
      { id: "r-hidden", userId: "owner", targetType: "comment", targetId: "c-hidden", stamp: "kusa", createdAt: 6 },
      { id: "r-deleted", userId: "owner", targetType: "comment", targetId: "c-deleted", stamp: "kusa", createdAt: 7 },
    ]);
    expect(await dashboardCounts(opened.db)).toMatchObject({
      users: 1,
      submissions: 1,
      comments: 2,
      stamps: 5,
    });
  });
});
