import { inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { comments, entries, users } from "../../src/lib/db/schema";
import { deleteOwnEntry } from "../../src/lib/db/queries";
import { festivalCalendar } from "../../src/lib/phase";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

const owner = "own_owner";
const other = "own_other";
const entryId = "own_entry";
const commentId = "own_comment";

async function cookie(id: string, githubId: string) {
  return `runteq_fes_session=${encodeURIComponent(await sealSession({ userId: id, githubId }))}`;
}

describe("own comments and entries", () => {
  it("lets only the author edit or delete a comment", async () => {
    const database = await db();
    const now = Date.now();
    await database.delete(comments).where(inArray(comments.id, [commentId]));
    await database.delete(entries).where(inArray(entries.id, [entryId]));
    await database.delete(users).where(inArray(users.id, [owner, other]));
    await database.insert(users).values([
      { id: owner, githubId: "94001", role: "user", createdAt: now },
      { id: other, githubId: "94002", role: "user", createdAt: now },
    ]);
    await database.insert(entries).values({
      id: entryId,
      ownerId: owner,
      name: "自分の作品",
      description: "確認",
      appUrl: "https://own.example.com/app",
      techStack: "Vitest",
      entryType: "individual",
      acknowledged: 1,
      hidden: 0,
      verified: 1,
      createdAt: now,
      updatedAt: now,
    });
    await database.insert(comments).values({
      id: commentId,
      entryId,
      userId: owner,
      body: "最初の文",
      hidden: 0,
      createdAt: now,
    });
    const app = createApp();
    const author = await cookie(owner, "94001");
    const stranger = await cookie(other, "94002");
    const headers = { origin: "http://127.0.0.1:43123", "content-type": "application/json" };
    const anon = await app.request(`http://127.0.0.1:43123/api/comments/${commentId}`, { method: "PATCH", body: JSON.stringify({ body: "改" }), headers });
    expect(anon.status).toBe(401);
    const anonDelete = await app.request(`http://127.0.0.1:43123/api/entries/${entryId}`, { method: "DELETE", headers });
    expect(anonDelete.status).toBe(401);
    const forbidden = await app.request(`http://127.0.0.1:43123/api/comments/${commentId}`, { method: "PATCH", headers: { ...headers, cookie: stranger }, body: JSON.stringify({ body: "改ざん" }) });
    expect(forbidden.status).toBe(403);
    const edited = await app.request(`http://127.0.0.1:43123/api/comments/${commentId}`, { method: "PATCH", headers: { ...headers, cookie: author }, body: JSON.stringify({ body: "直した" }) });
    expect(edited.status).toBe(200);
    const removed = await app.request(`http://127.0.0.1:43123/api/comments/${commentId}`, { method: "DELETE", headers: { ...headers, cookie: stranger } });
    expect(removed.status).toBe(403);
    const gone = await app.request(`http://127.0.0.1:43123/api/comments/${commentId}`, { method: "DELETE", headers: { ...headers, cookie: author } });
    expect(gone.status).toBe(200);

    const closed = await deleteOwnEntry(database, { id: entryId, userId: owner, now: new Date("2027-01-02T12:00:00+09:00"), calendar: festivalCalendar });
    expect(closed.ok).toBe(false);
    if (!closed.ok) expect(closed.status).toBe(403);
    const open = await deleteOwnEntry(database, { id: entryId, userId: other, now: new Date("2026-12-10T12:00:00+09:00"), calendar: festivalCalendar });
    expect(open.ok).toBe(false);
    if (!open.ok) expect(open.status).toBe(403);
    const deleted = await deleteOwnEntry(database, { id: entryId, userId: owner, now: new Date("2026-12-10T12:00:00+09:00"), calendar: festivalCalendar });
    expect(deleted.ok).toBe(true);
  });
});
