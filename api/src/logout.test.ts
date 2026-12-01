import { describe, expect, it } from "vitest";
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

async function sessionCookieHeader(userId: string, githubId: string) {
  const token = await sealSession({ userId, githubId });
  return `runteq_fes_session=${encodeURIComponent(token)}`;
}

describe("logout", () => {
  it("rejects a request from another site, then clears the session cookie", async () => {
    const database = await db();
    const existing = await database.select({ id: users.id }).from(users);
    if (!existing.some((row) => row.id === "logout_test_user")) {
      await database.insert(users).values({
        id: "logout_test_user",
        githubId: "97001",
        role: "user",
        createdAt: Date.now(),
      });
    }

    const app = createApp();
    const cookie = await sessionCookieHeader("logout_test_user", "97001");

    const before = await app.request("http://127.0.0.1:43123/api/session", {
      headers: { cookie },
    });
    expect(before.status).toBe(200);
    const beforeBody = (await before.json()) as { user: { id: string } | null };
    expect(beforeBody.user?.id).toBe("logout_test_user");

    const blocked = await app.request("http://127.0.0.1:43123/api/auth/logout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(blocked.status).toBe(403);
    expect(await blocked.json()).toEqual({ error: "別のサイトからは操作できません。" });

    const loggedOut = await app.request("http://127.0.0.1:43123/api/auth/logout", {
      method: "POST",
      headers: { ...originHeaders, cookie },
      body: "{}",
    });
    expect(loggedOut.status).toBe(200);
    expect(await loggedOut.json()).toEqual({ ok: true });
    const cleared = loggedOut.headers.get("set-cookie") ?? "";
    expect(cleared).toMatch(/runteq_fes_session=/);
    expect(cleared).toMatch(/Max-Age=0/);

    const after = await app.request("http://127.0.0.1:43123/api/session");
    expect(after.status).toBe(200);
    expect(await after.json()).toEqual({ user: null });
  });
});
