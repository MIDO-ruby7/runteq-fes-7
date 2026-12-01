import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { entries, entryShots, users } from "../../src/lib/db/schema";
import { replaceShots } from "../../src/lib/shot-store";
import { createApp } from "./festival";

process.env.DATABASE_URL = ":memory:";

const ownerId = "1999000001";
const youtubeEntryId = "1999000002";
const shotEntryId = "1999000003";
const fallbackEntryId = "1999000004";

async function cleanup(database: Awaited<ReturnType<typeof db>>) {
  for (const id of [youtubeEntryId, shotEntryId, fallbackEntryId]) {
    await database.delete(entryShots).where(eq(entryShots.entryId, id));
    await database.delete(entries).where(eq(entries.id, id));
  }
  await database.delete(users).where(eq(users.id, ownerId));
}

describe("vote list thumbnails", () => {
  afterEach(async () => {
    await cleanup(await db());
  });

  it("returns the same list-card sources as /apps: YouTube, first screenshot, then fallback", async () => {
    const database = await db();
    const now = Date.now();
    await cleanup(database);
    await database.insert(users).values({
      id: ownerId,
      githubId: "1999000001",
      role: "user",
      createdAt: now,
    });
    await database.insert(entries).values([
      {
        id: youtubeEntryId,
        ownerId,
        name: "動画付きアプリ",
        description: "YouTubeのサムネになる確認です。",
        appUrl: "https://vote-thumbs.example.com/youtube",
        repoUrl: null,
        imageUrl: "/seed/screens/habit-1.png",
        techStack: "Vitest",
        entryType: "individual",
        teamMemberNames: "",
        teamGithubLogins: "",
        category: "ミニアプリ",
        acknowledged: 1,
        hidden: 0,
        verified: 1,
        youtubeId: "jNQXAC9IVRw",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: shotEntryId,
        ownerId,
        name: "画面だけのアプリ",
        description: "最初のスクリーンショットがサムネになります。",
        appUrl: "https://vote-thumbs.example.com/shot",
        repoUrl: null,
        imageUrl: null,
        techStack: "Vitest",
        entryType: "individual",
        teamMemberNames: "",
        teamGithubLogins: "",
        category: "ミニアプリ",
        acknowledged: 1,
        hidden: 0,
        verified: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: fallbackEntryId,
        ownerId,
        name: "サムネなしアプリ",
        description: "フォールバック表示の確認です。",
        appUrl: "https://vote-thumbs.example.com/fallback",
        repoUrl: null,
        imageUrl: null,
        techStack: "Vitest",
        entryType: "individual",
        teamMemberNames: "",
        teamGithubLogins: "",
        category: "ミニアプリ",
        acknowledged: 1,
        hidden: 0,
        verified: 1,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    const saved = await replaceShots(database, shotEntryId, [
      { path: "/shots/first.png", cover: false },
      { path: "/shots/second.png", cover: true },
    ]);
    expect(saved.ok).toBe(true);

    const app = createApp();
    const response = await app.request("http://127.0.0.1:43123/api/vote");
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      entries: { id: string; imageUrl: string | null; youtubeId?: string }[];
    };
    const byId = Object.fromEntries(body.entries.map((entry) => [entry.id, entry]));

    expect(byId[youtubeEntryId]?.youtubeId).toBe("jNQXAC9IVRw");
    expect(byId[youtubeEntryId]?.imageUrl).toBe("/seed/screens/habit-1.png");

    expect(byId[shotEntryId]?.youtubeId ?? "").toBe("");
    expect(byId[shotEntryId]?.imageUrl).toBe("/shots/first.png");

    expect(byId[fallbackEntryId]?.youtubeId ?? "").toBe("");
    expect(byId[fallbackEntryId]?.imageUrl).toBeNull();
  });
});
