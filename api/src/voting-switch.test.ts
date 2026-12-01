import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { entries, users, votes } from "../../src/lib/db/schema";
import { loadVotingOpen, setVotingOpen } from "../../src/lib/settings";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

const origin = "http://127.0.0.1:43123";
const userId = "vote_switch_user";
const adminId = "vote_switch_admin";
const entryId = "vote_switch_app";

async function cookieFor(id: string, githubId: string) {
  const token = await sealSession({ userId: id, githubId });
  return `runteq_fes_session=${encodeURIComponent(token)}`;
}

describe("voting switch", () => {
  const previousIds = process.env.ADMIN_GITHUB_IDS;
  afterEach(() => {
    delete process.env.ENABLE_PHASE_PREVIEW;
    if (previousIds === undefined) delete process.env.ADMIN_GITHUB_IDS;
    else process.env.ADMIN_GITHUB_IDS = previousIds;
  });

  it("stays closed until an admin opens it, and a member cannot toggle it", async () => {
    process.env.ENABLE_PHASE_PREVIEW = "1";
    process.env.ADMIN_GITHUB_IDS = "91002";
    const database = await db();
    const now = Date.now();
    await database.delete(votes).where(eq(votes.entryId, entryId));
    await database.delete(entries).where(eq(entries.id, entryId));
    await database.delete(users).where(eq(users.id, userId));
    await database.delete(users).where(eq(users.id, adminId));
    await database.insert(users).values([
      { id: userId, githubId: "91001", role: "user", createdAt: now },
      { id: adminId, githubId: "91002", role: "admin", createdAt: now },
    ]);
    await database.insert(entries).values({
      id: entryId,
      ownerId: adminId,
      name: "スイッチ確認",
      description: "投票開始の確認用です。",
      appUrl: "https://switch.example.com/app",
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
    });
    await setVotingOpen(database, false);
    expect(await loadVotingOpen(database)).toBe(false);

    const app = createApp();
    const member = await cookieFor(userId, "91001");
    const admin = await cookieFor(adminId, "91002");
    const headers = (cookie: string) => ({
      origin,
      cookie,
      "content-type": "application/json",
    });

    const closed = await app.request("http://127.0.0.1:43123/api/votes", {
      method: "POST",
      headers: headers(member),
      body: JSON.stringify({ entryId, preview: "voting" }),
    });
    expect(closed.status).toBe(400);
    expect(await closed.json()).toEqual({ error: "投票はまだ始まっていません。" });

    const denied = await app.request("http://127.0.0.1:43123/api/ops/voting", {
      method: "POST",
      headers: headers(member),
      body: JSON.stringify({ open: true }),
    });
    expect(denied.status).toBe(403);
    expect(await loadVotingOpen(database)).toBe(false);

    const opened = await app.request("http://127.0.0.1:43123/api/ops/voting", {
      method: "POST",
      headers: headers(admin),
      body: JSON.stringify({ open: true }),
    });
    expect(opened.status).toBe(200);
    expect(await opened.json()).toEqual({ open: true });

    const accepted = await app.request("http://127.0.0.1:43123/api/votes", {
      method: "POST",
      headers: headers(member),
      body: JSON.stringify({ entryId, preview: "voting", comment: "ここが好き。" }),
    });
    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toMatchObject({ ok: true });

    const shut = await app.request("http://127.0.0.1:43123/api/ops/voting", {
      method: "POST",
      headers: headers(admin),
      body: JSON.stringify({ open: false }),
    });
    expect(shut.status).toBe(200);
    const again = await app.request("http://127.0.0.1:43123/api/votes", {
      method: "POST",
      headers: headers(member),
      body: JSON.stringify({ entryId, preview: "voting", comment: "もう一票。" }),
    });
    expect(again.status).toBe(400);
    expect(await again.json()).toEqual({ error: "投票はまだ始まっていません。" });
  });
});
