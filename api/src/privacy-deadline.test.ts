import { eq, inArray } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { comments, entries, entryContacts, reactions, users, videoJobs, votes } from "../../src/lib/db/schema";
import { listHeroBubbles, listLiveFeed } from "../../src/lib/db/community";
import { festivalCalendar } from "../../src/lib/phase";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

const ownerId = "privacy_owner";
const voterId = "privacy_voter";
const stampUserId = "privacy_stamp";
const commentUserId = "privacy_comment";
const appA = "privacy_app_a";
const appB = "privacy_app_b";
const voteId = "privacy_vote";
const commentId = "privacy_comment_row";
const stampId = "privacy_stamp_row";

async function cookie(id: string, githubId: string) {
  return `runteq_fes_session=${encodeURIComponent(await sealSession({ userId: id, githubId }))}`;
}

function entryBody(extra: Record<string, string> = {}) {
  return {
    name: "朝ごはん当番",
    description: "当番を公平に回します。",
    highlights: "くじで回します。",
    appUrl: "https://example.com/privacy-deadline",
    entryType: "individual",
    category: "ミニアプリ",
    displayName: "ゆい",
    devStyle: "solo",
    appReading: "あさごはんとうばん",
    acknowledged: "1",
    deployed: "1",
    publicConsent: "1",
    contactConsent: "1",
    contact: "yui@example.com",
    repoNone: "1",
    ...extra,
  };
}

async function cleanup(database: Awaited<ReturnType<typeof db>>) {
  const owned = await database.select({ id: entries.id }).from(entries).where(eq(entries.ownerId, ownerId));
  const ids = [...new Set([appA, appB, ...owned.map((row) => row.id)])];
  await database.delete(votes).where(eq(votes.id, voteId));
  await database.delete(comments).where(eq(comments.id, commentId));
  await database.delete(reactions).where(eq(reactions.id, stampId));
  if (ids.length > 0) {
    await database.delete(videoJobs).where(inArray(videoJobs.entryId, ids));
    await database.delete(entryContacts).where(inArray(entryContacts.entryId, ids));
    await database.delete(entries).where(inArray(entries.id, ids));
  }
  await database.delete(users).where(inArray(users.id, [ownerId, voterId, stampUserId, commentUserId]));
}

describe("public vote privacy and post-deadline edits", () => {
  const previousPreview = process.env.ENABLE_PHASE_PREVIEW;

  afterEach(async () => {
    if (previousPreview === undefined) delete process.env.ENABLE_PHASE_PREVIEW;
    else process.env.ENABLE_PHASE_PREVIEW = previousPreview;
    await cleanup(await db());
  });

  it("keeps votes out of /api/live and randomizes hero vote bubbles", async () => {
    const database = await db();
    await cleanup(database);
    const applying = Date.parse("2026-12-10T12:00:00+09:00");
    const voting = Date.parse("2026-12-30T15:00:00+09:00");
    const liveNow = Date.now();
    await database.insert(users).values([
      { id: ownerId, githubId: "96001", role: "user", nickname: "出品者", createdAt: applying },
      { id: voterId, githubId: "96002", role: "user", nickname: "投票した人", createdAt: applying },
      { id: stampUserId, githubId: "96003", role: "user", nickname: "スタンプした人", createdAt: applying },
      { id: commentUserId, githubId: "96004", role: "user", nickname: "コメントした人", createdAt: applying },
    ]);
    await database.insert(entries).values([
      {
        id: appA,
        ownerId,
        name: "植物のカルテ",
        description: "確認",
        appUrl: "https://privacy.example.com/a",
        techStack: "Vitest",
        entryType: "individual",
        acknowledged: 1,
        hidden: 0,
        verified: 1,
        createdAt: applying,
        updatedAt: applying,
      },
      {
        id: appB,
        ownerId,
        name: "部室の鍵当番",
        description: "確認",
        appUrl: "https://privacy.example.com/b",
        techStack: "Vitest",
        entryType: "individual",
        acknowledged: 1,
        hidden: 0,
        verified: 1,
        createdAt: applying,
        updatedAt: applying,
      },
    ]);
    await database.insert(votes).values({
      id: voteId,
      userId: voterId,
      entryId: appA,
      createdAt: liveNow - 1000,
    });
    await database.insert(comments).values({
      id: commentId,
      entryId: appA,
      userId: commentUserId,
      body: "スタンプ以外の投稿",
      hidden: 0,
      createdAt: liveNow - 500,
    });
    await database.insert(reactions).values({
      id: stampId,
      userId: stampUserId,
      targetType: "entry",
      targetId: appA,
      stamp: "kusa",
      createdAt: liveNow - 200,
    });

    const live = await listLiveFeed(database, liveNow);
    const liveJson = JSON.stringify(live);
    expect(live).not.toHaveProperty("votesRecent");
    expect(live).not.toHaveProperty("votingNow");
    expect(live.posts.some((post) => post.kind === "vote")).toBe(false);
    expect(live.posts.some((post) => post.kind === "comment")).toBe(true);
    expect(live.posts.some((post) => post.kind === "stamp")).toBe(true);
    expect(liveJson).not.toContain("投票した人");
    expect(liveJson).not.toContain("に投票しました");
    expect(live.posts.map((post) => post.text)).toEqual(expect.arrayContaining(["コメント: スタンプ以外の投稿", "草を押しました"]));

    const app = createApp();
    const liveResponse = await app.request("http://127.0.0.1:43123/api/live");
    expect(liveResponse.status).toBe(200);
    const liveBody = await liveResponse.json() as { posts?: { kind: string; text: string; name: string }[]; votesRecent?: number; votingNow?: number };
    expect(liveBody.votesRecent).toBeUndefined();
    expect(liveBody.votingNow).toBeUndefined();
    expect(JSON.stringify(liveBody)).not.toContain("投票した人");
    expect(JSON.stringify(liveBody)).not.toContain("に投票しました");
    expect(liveBody.posts?.some((post) => post.kind === "stamp")).toBe(true);
    expect(liveBody.posts?.some((post) => post.kind === "comment")).toBe(true);

    await database.update(votes).set({ createdAt: voting - 1000 }).where(eq(votes.id, voteId));
    await database.update(reactions).set({ createdAt: voting - 200 }).where(eq(reactions.id, stampId));
    const bubbles = await listHeroBubbles(database, voting, festivalCalendar, 40, () => 0.9);
    const voteTexts = bubbles.bubbles.filter((bubble) => bubble.id.startsWith("vote-")).map((bubble) => bubble.text);
    expect(voteTexts).toHaveLength(1);
    expect(["植物のカルテに投票しました", "部室の鍵当番に投票しました"]).toContain(voteTexts[0]);
    expect(bubbles.bubbles.some((bubble) => bubble.text === "草を押しました")).toBe(true);

    process.env.ENABLE_PHASE_PREVIEW = "1";
    const bubbleResponse = await app.request("http://127.0.0.1:43123/api/hero-bubbles?preview=voting");
    expect(bubbleResponse.status).toBe(200);
    const bubbleBody = await bubbleResponse.json() as { bubbles?: { id: string; text: string }[] };
    const httpVoteTexts = (bubbleBody.bubbles ?? []).filter((bubble) => bubble.id.startsWith("vote-")).map((bubble) => bubble.text);
    expect(httpVoteTexts.length).toBeGreaterThan(0);
    for (const text of httpVoteTexts) {
      expect(["植物のカルテに投票しました", "部室の鍵当番に投票しました"]).toContain(text);
    }
    expect(JSON.stringify(bubbleBody)).not.toContain("投票した人");

    await database.delete(votes).where(eq(votes.id, voteId));
    await database.delete(comments).where(eq(comments.id, commentId));
    await database.delete(reactions).where(eq(reactions.id, stampId));
    await database.delete(entries).where(inArray(entries.id, [appA, appB]));
    const empty = await listHeroBubbles(database, voting, festivalCalendar, 40, () => 0);
    expect(empty.bubbles.filter((bubble) => bubble.id.startsWith("vote-"))).toEqual([]);
    const emptyHttp = await app.request("http://127.0.0.1:43123/api/hero-bubbles?preview=voting");
    const emptyBody = await emptyHttp.json() as { bubbles?: { id: string }[] };
    expect((emptyBody.bubbles ?? []).filter((bubble) => bubble.id.startsWith("vote-"))).toEqual([]);
  });

  it("rejects new entries after 12/27 00:00 JST and still saves edits", async () => {
    process.env.ENABLE_PHASE_PREVIEW = "1";
    const database = await db();
    await cleanup(database);
    const now = Date.now();
    await database.insert(users).values({
      id: ownerId,
      githubId: "96001",
      role: "user",
      createdAt: now,
    });
    const session = await cookie(ownerId, "96001");
    const app = createApp();
    const headers = {
      origin: "http://127.0.0.1:43123",
      host: "127.0.0.1:43123",
      "content-type": "application/json",
      cookie: session,
    };

    const created = await app.request("http://127.0.0.1:43123/api/entries", {
      method: "POST",
      headers,
      body: JSON.stringify(entryBody({ preview: "applications" })),
    });
    expect(created.status).toBe(200);
    const createdBody = await created.json() as { id?: string };
    expect(createdBody.id).toBeTruthy();

    const blocked = await app.request("http://127.0.0.1:43123/api/entries", {
      method: "POST",
      headers,
      body: JSON.stringify(entryBody({
        preview: "voting",
        name: "締切後の新規",
        appUrl: "https://example.com/privacy-deadline-new",
      })),
    });
    expect(blocked.status).toBe(400);

    const edited = await app.request("http://127.0.0.1:43123/api/entries", {
      method: "POST",
      headers,
      body: JSON.stringify(entryBody({
        preview: "voting",
        id: createdBody.id,
        name: "朝ごはん当番・更新",
        description: "締切後の編集です。",
      })),
    });
    expect(edited.status).toBe(200);
    const editedBody = await edited.json() as { id?: string };
    expect(editedBody.id).toBe(createdBody.id);

    const stored = await database.select({ name: entries.name, description: entries.description }).from(entries).where(eq(entries.id, createdBody.id ?? ""));
    expect(stored[0]?.name).toBe("朝ごはん当番・更新");
    expect(stored[0]?.description).toBe("締切後の編集です。");

  });
});
