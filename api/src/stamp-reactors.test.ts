import { describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { entries, reactions, users } from "../../src/lib/db/schema";
import { createApp } from "./festival";

process.env.DATABASE_URL = ":memory:";

describe("entry stamp reactors", () => {
  it("returns public names on the detail payload without ids or emails", async () => {
    const database = await db();
    const now = Date.now();
    const existingUsers = await database.select({ id: users.id }).from(users);
    const have = new Set(existingUsers.map((row) => row.id));
    if (!have.has("reactor_owner")) {
      await database.insert(users).values([
        { id: "reactor_owner", githubId: "1999000050", role: "user", nickname: "ゆい", createdAt: now },
        { id: "reactor_mio", githubId: "1999000051", role: "user", nickname: "みお", createdAt: now },
        { id: "reactor_haru", githubId: "1999000052", role: "user", nickname: "はる", createdAt: now },
      ]);
    }
    const existingEntries = await database.select({ id: entries.id }).from(entries);
    if (!existingEntries.some((row) => row.id === "1999000053")) {
      await database.insert(entries).values({
        id: "1999000053",
        ownerId: "reactor_owner",
        name: "朝ごはん当番",
        description: "説明",
        appUrl: "https://example.com/stamp-reactors-app",
        techStack: "ミニアプリ",
        entryType: "individual",
        acknowledged: 1,
        displayName: "田中ゆい",
        hidden: 0,
        verified: 1,
        createdAt: now,
        updatedAt: now,
      });
      await database.insert(reactions).values([
        { id: "rx_1999000054", userId: "reactor_mio", targetType: "entry", targetId: "1999000053", stamp: "kusa", createdAt: now },
        { id: "rx_1999000055", userId: "reactor_haru", targetType: "entry", targetId: "1999000053", stamp: "kusa", createdAt: now + 1 },
      ]);
    }

    const app = createApp();
    const hidden = await app.request("http://127.0.0.1:43123/api/entries/missing-entry");
    expect(hidden.status).toBe(404);

    const res = await app.request("http://127.0.0.1:43123/api/entries/1999000053");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      stamps: { stamp: string; count: number }[];
      reactors: { stamp: string; names: string[]; more: number }[];
    };
    expect(body.stamps.find((item) => item.stamp === "kusa")?.count).toBe(2);
    expect(body.reactors.find((item) => item.stamp === "kusa")).toEqual({
      stamp: "kusa",
      names: ["みお", "はる"],
      more: 0,
    });
    const text = JSON.stringify(body.reactors);
    expect(text).not.toMatch(/reactor_|githubId|userId|email|"199900005[012]"/i);
  });
});
