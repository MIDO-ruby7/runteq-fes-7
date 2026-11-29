import { inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { entries, reactions, users } from "../../src/lib/db/schema";
import { HEART_STAMP } from "../../src/lib/stamps";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

const owner = "list_filter_owner";
const alice = "list_filter_alice";
const bob = "list_filter_bob";
const liked = "list_filter_liked";
const stamped = "list_filter_stamped";

describe("entry list filters", () => {
  it("filters by the signed-in viewer's own reactions and ignores those filters when logged out", async () => {
    const database = await db();
    const now = Date.now();
    await database.delete(reactions).where(inArray(reactions.targetId, [liked, stamped]));
    await database.delete(entries).where(inArray(entries.id, [liked, stamped]));
    await database.delete(users).where(inArray(users.id, [owner, alice, bob]));
    await database.insert(users).values([
      { id: owner, githubId: "93001", role: "user", createdAt: now },
      { id: alice, githubId: "93002", role: "user", createdAt: now },
      { id: bob, githubId: "93003", role: "user", createdAt: now },
    ]);
    await database.insert(entries).values([
      {
        id: liked,
        ownerId: owner,
        name: "絞り込みいいね",
        description: "いいね確認",
        appUrl: "https://list-filter.example.com/liked",
        techStack: "Vitest",
        entryType: "individual",
        acknowledged: 1,
        hidden: 0,
        verified: 1,
        displayName: "オーナー",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: stamped,
        ownerId: owner,
        name: "絞り込みスタンプ",
        description: "スタンプ確認",
        appUrl: "https://list-filter.example.com/stamped",
        techStack: "Vitest",
        entryType: "individual",
        acknowledged: 1,
        hidden: 0,
        verified: 1,
        displayName: "オーナー",
        createdAt: now,
        updatedAt: now,
      },
    ]);
    await database.insert(reactions).values([
      { id: "rx_filter_alice_like", userId: alice, targetType: "entry", targetId: liked, stamp: HEART_STAMP, createdAt: now },
      { id: "rx_filter_alice_kusa", userId: alice, targetType: "entry", targetId: liked, stamp: "kusa", createdAt: now },
      { id: "rx_filter_bob_like", userId: bob, targetType: "entry", targetId: stamped, stamp: HEART_STAMP, createdAt: now },
      { id: "rx_filter_bob_sugoi", userId: bob, targetType: "entry", targetId: stamped, stamp: "sugoi", createdAt: now },
    ]);

    const app = createApp();
    const aliceCookie = `runteq_fes_session=${encodeURIComponent(await sealSession({ userId: alice, githubId: "93002" }))}`;
    const loggedOut = await app.request("http://127.0.0.1:43123/api/entries?like=1&stamp=kusa");
    const loggedOutBody = await loggedOut.json() as { entries: { id: string; mine: string[] }[] };
    const loggedOutIds = loggedOutBody.entries.map((entry) => entry.id);
    expect(loggedOutIds).toContain(liked);
    expect(loggedOutIds).toContain(stamped);
    expect(loggedOutBody.entries.find((entry) => entry.id === liked)?.mine).toEqual([]);
    expect(JSON.stringify(loggedOutBody)).not.toContain(alice);
    expect(JSON.stringify(loggedOutBody)).not.toContain(bob);

    const mine = await app.request("http://127.0.0.1:43123/api/entries?like=1&stamp=kusa", { headers: { cookie: aliceCookie } });
    const mineBody = await mine.json() as { entries: { id: string; mine: string[] }[] };
    expect(mineBody.entries.map((entry) => entry.id)).toEqual([liked]);
    expect(mineBody.entries[0]?.mine).toEqual(expect.arrayContaining([HEART_STAMP, "kusa"]));
    expect(JSON.stringify(mineBody)).not.toContain(bob);

    await database.delete(reactions).where(inArray(reactions.id, ["rx_filter_alice_like", "rx_filter_alice_kusa", "rx_filter_bob_like", "rx_filter_bob_sugoi"]));
    await database.delete(entries).where(inArray(entries.id, [liked, stamped]));
    await database.delete(users).where(inArray(users.id, [owner, alice, bob]));
  });
});
