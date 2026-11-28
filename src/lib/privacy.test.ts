import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { comments, entries, users, votes } from "./db/schema";
import { deleteUserData, purgePersonalData } from "./privacy";

describe("personal data deletion", () => {
  it("removes a person's account and the fields that identify them", async () => {
    const opened = openDatabase(":memory:");
    await migrate(opened.client);
    const now = Date.now();
    await opened.db.insert(users).values({
      id: "person",
      githubId: "100",
      githubLogin: "student",
      name: "表示名",
      avatarUrl: "https://avatars.githubusercontent.com/u/100",
      createdAt: now,
    });
    await opened.db.insert(entries).values({
      id: "app",
      ownerId: "person",
      name: "作品",
      description: "説明",
      appUrl: "https://example.com/app",
      repoUrl: null,
      imageUrl: null,
      techStack: "ミニアプリ",
      entryType: "individual",
      acknowledged: 1,
      hidden: 0,
      displayName: "とぴ",
      cohort: "52",
      timesUrl: "https://times.example/topi",
      xUrl: "https://x.com/topi",
      createdAt: now,
      updatedAt: now,
    });
    await opened.db.insert(votes).values({ id: "vote", userId: "person", entryId: "app", createdAt: now });
    await opened.db.insert(comments).values({
      id: "comment",
      entryId: "app",
      userId: "person",
      body: "コメント",
      hidden: 0,
      createdAt: now,
    });

    await deleteUserData(opened.db, "person");

    expect(await opened.db.select().from(users).where(eq(users.id, "person"))).toEqual([]);
    expect(await opened.db.select().from(votes)).toEqual([]);
    expect(await opened.db.select().from(comments)).toEqual([]);
    const entry = (await opened.db.select().from(entries))[0];
    expect(entry?.displayName).toBe("");
    expect(entry?.timesUrl).toBeNull();
    expect(entry?.xUrl).toBeNull();
    expect(entry?.name).toBe("作品");

    await opened.db.insert(users).values({
      id: "admin",
      githubId: "2",
      githubLogin: "festival-admin",
      name: "運営",
      avatarUrl: null,
      createdAt: now,
    });
    const removed = await purgePersonalData(opened.db, ["festival-admin"]);
    expect(removed).toBe(0);
  });
});
