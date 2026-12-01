import { afterEach, describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { users } from "../../src/lib/db/schema";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

describe("ops summary", () => {
  const previousIds = process.env.ADMIN_GITHUB_IDS;
  afterEach(() => {
    if (previousIds === undefined) delete process.env.ADMIN_GITHUB_IDS;
    else process.env.ADMIN_GITHUB_IDS = previousIds;
  });

  it("returns the users-table count for admins", async () => {
    process.env.ADMIN_GITHUB_IDS = "1999000099";
    const database = await db();
    const existing = await database.select({ id: users.id }).from(users);
    if (!existing.some((row) => row.id === "ops_summary_admin")) {
      await database.insert(users).values({
        id: "ops_summary_admin",
        githubId: "1999000099",
        role: "user",
        createdAt: Date.now(),
      });
    }
    if (!existing.some((row) => row.id === "ops_summary_member")) {
      await database.insert(users).values({
        id: "ops_summary_member",
        githubId: "1999000100",
        role: "user",
        createdAt: Date.now(),
      });
    }
    const total = (await database.select({ id: users.id }).from(users)).length;
    const app = createApp();
    const denied = await app.request("http://127.0.0.1:43123/api/ops/summary");
    expect(denied.status).toBe(403);
    const admin = `runteq_fes_session=${encodeURIComponent(await sealSession({ userId: "ops_summary_admin", githubId: "1999000099" }))}`;
    const listed = await app.request("http://127.0.0.1:43123/api/ops/summary", { headers: { cookie: admin } });
    expect(listed.status).toBe(200);
    const body = await listed.json() as { users: number; submissions: number; voters: number; comments: number; stamps: number };
    expect(body.users).toBe(total);
    expect(typeof body.submissions).toBe("number");
    expect(typeof body.voters).toBe("number");
    expect(typeof body.comments).toBe("number");
    expect(typeof body.stamps).toBe("number");
  });
});
