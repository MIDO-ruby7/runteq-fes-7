import { afterEach, describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { users } from "../../src/lib/db/schema";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

const originHeaders = {
  origin: "http://127.0.0.1:43123",
  host: "127.0.0.1:43123",
  "content-type": "application/json",
};

async function cookieFor(userId: string, githubId: string) {
  const token = await sealSession({ userId, githubId });
  return `runteq_fes_session=${encodeURIComponent(token)}`;
}

describe("admin check per request", () => {
  const previousIds = process.env.ADMIN_GITHUB_IDS;

  afterEach(() => {
    if (previousIds === undefined) delete process.env.ADMIN_GITHUB_IDS;
    else process.env.ADMIN_GITHUB_IDS = previousIds;
  });

  it("allows ops when the github id is listed even if the stored role is user", async () => {
    process.env.ADMIN_GITHUB_IDS = "98001";
    const database = await db();
    const existing = await database.select({ id: users.id }).from(users);
    if (!existing.some((row) => row.id === "admin_check_listed")) {
      await database.insert(users).values({
        id: "admin_check_listed",
        githubId: "98001",
        role: "user",
        createdAt: Date.now(),
      });
    }
    const app = createApp();
    const cookie = await cookieFor("admin_check_listed", "98001");
    const session = await app.request("http://127.0.0.1:43123/api/session", {
      headers: { cookie },
    });
    expect(session.status).toBe(200);
    const sessionBody = (await session.json()) as { user: { isAdmin: boolean; githubId: string } | null };
    expect(sessionBody.user?.githubId).toBe("98001");
    expect(sessionBody.user?.isAdmin).toBe(true);

    const opened = await app.request("http://127.0.0.1:43123/api/ops/voting", {
      headers: { cookie },
    });
    expect(opened.status).toBe(200);
    const body = (await opened.json()) as { open: boolean };
    expect(typeof body.open).toBe("boolean");
  });

  it("rejects ops when the stored role is admin but the github id is not listed", async () => {
    process.env.ADMIN_GITHUB_IDS = "111557292";
    const database = await db();
    const existing = await database.select({ id: users.id }).from(users);
    if (!existing.some((row) => row.id === "admin_check_stale")) {
      await database.insert(users).values({
        id: "admin_check_stale",
        githubId: "98002",
        role: "admin",
        createdAt: Date.now(),
      });
    }
    const app = createApp();
    const cookie = await cookieFor("admin_check_stale", "98002");
    const session = await app.request("http://127.0.0.1:43123/api/session", {
      headers: { cookie },
    });
    expect(session.status).toBe(200);
    const sessionBody = (await session.json()) as { user: { isAdmin: boolean } | null };
    expect(sessionBody.user?.isAdmin).toBe(false);

    const denied = await app.request("http://127.0.0.1:43123/api/ops/voting", {
      headers: { cookie },
    });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toEqual({ error: "運営だけが開けます。" });
  });

  it("rejects ops when not logged in", async () => {
    process.env.ADMIN_GITHUB_IDS = "98001";
    const app = createApp();
    const denied = await app.request("http://127.0.0.1:43123/api/ops/voting");
    expect(denied.status).toBe(403);
    expect(await denied.json()).toEqual({ error: "運営だけが開けます。" });
  });
});
