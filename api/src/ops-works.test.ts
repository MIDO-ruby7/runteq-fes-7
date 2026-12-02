import { afterEach, describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { entries, users } from "../../src/lib/db/schema";
import { formatTokyo } from "../../src/lib/format";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

describe("ops works", () => {
  const previousIds = process.env.ADMIN_GITHUB_IDS;
  afterEach(() => {
    if (previousIds === undefined) delete process.env.ADMIN_GITHUB_IDS;
    else process.env.ADMIN_GITHUB_IDS = previousIds;
  });

  async function adminCookie() {
    process.env.ADMIN_GITHUB_IDS = "1999000003";
    const database = await db();
    const existing = await database.select({ id: users.id }).from(users);
    if (!existing.some((row) => row.id === "ops_works_admin")) {
      await database.insert(users).values({
        id: "ops_works_admin",
        githubId: "1999000003",
        role: "user",
        createdAt: Date.now(),
      });
    }
    if (!existing.some((row) => row.id === "ops_works_owner")) {
      await database.insert(users).values({
        id: "ops_works_owner",
        githubId: "1999000004",
        role: "user",
        createdAt: Date.now(),
      });
    }
    const cookie = `runteq_fes_session=${encodeURIComponent(await sealSession({ userId: "ops_works_admin", githubId: "1999000003" }))}`;
    return { cookie, app: createApp(), database };
  }

  it("is only for admins and returns the submitted-work fields without contact data", async () => {
    const { cookie, app, database } = await adminCookie();
    const createdAt = Date.UTC(2026, 10, 30, 3, 0, 0);
    const existing = await database.select({ id: entries.id }).from(entries);
    if (!existing.some((row) => row.id === "ops_works_app")) {
      await database.insert(entries).values({
        id: "ops_works_app",
        ownerId: "ops_works_owner",
        name: "朝ごはん当番",
        description: "説明",
        appUrl: "https://example.com/ops-works-app",
        techStack: "ミニアプリ",
        entryType: "individual",
        acknowledged: 1,
        displayName: "田中ゆい",
        createdAt,
        updatedAt: createdAt,
      });
    }

    const denied = await app.request("http://127.0.0.1:43123/api/ops/works");
    expect(denied.status).toBe(403);

    const listed = await app.request("http://127.0.0.1:43123/api/ops/works", { headers: { cookie } });
    expect(listed.status).toBe(200);
    const body = (await listed.json()) as { works: { id: string; name: string; displayName: string; submittedOn: string }[] };
    const row = body.works.find((item) => item.id === "ops_works_app");
    expect(row).toEqual({
      id: "ops_works_app",
      name: "朝ごはん当番",
      displayName: "田中ゆい",
      submittedOn: formatTokyo(new Date(createdAt), false),
    });
    expect(JSON.stringify(body)).not.toMatch(/email|realName|"contact"/i);
  });
});
