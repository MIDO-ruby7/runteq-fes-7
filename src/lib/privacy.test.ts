import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { comments, entries, loginApprovals, users, votes } from "./db/schema";
import { requestApproval } from "./login-approvals";
import { deleteUserData, purgePersonalData } from "./privacy";

describe("personal data deletion", () => {
  it("removes a person's account and the fields that identify them", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    const now = Date.now();
    await opened.db.insert(users).values({
      id: "person",
      githubId: "100",
      role: "user",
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
      role: "admin",
      createdAt: now,
    });
    const previousIds = process.env.ADMIN_GITHUB_IDS;
    process.env.ADMIN_GITHUB_IDS = "2";
    try {
      const removed = await purgePersonalData(opened.db);
      expect(removed).toBe(0);
    } finally {
      if (previousIds === undefined) delete process.env.ADMIN_GITHUB_IDS;
      else process.env.ADMIN_GITHUB_IDS = previousIds;
    }
  });

  it("clears login approval names when a person or all personal data is deleted", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    const now = Date.now();
    await opened.db.insert(users).values({
      id: "person",
      githubId: "100",
      role: "user",
      createdAt: now,
    });
    await requestApproval(opened.db, "100", { realName: "申請した人", cohort: "40" });
    await requestApproval(opened.db, "999", { realName: "アカウントのない人", cohort: "12" });

    await deleteUserData(opened.db, "person");
    const own = (await opened.db.select().from(loginApprovals)).find((row) => row.githubId === "100");
    expect(own?.status).toBe("pending");
    expect(own?.realName).toBe("");
    expect(own?.cohort).toBe("");
    const leftover = (await opened.db.select().from(loginApprovals)).find((row) => row.githubId === "999");
    expect(leftover?.realName).toBe("アカウントのない人");

    const removed = await purgePersonalData(opened.db);
    expect(removed).toBe(0);
    const after = (await opened.db.select().from(loginApprovals)).find((row) => row.githubId === "999");
    expect(after?.status).toBe("pending");
    expect(after?.realName).toBe("");
    expect(after?.cohort).toBe("");
  });
});
