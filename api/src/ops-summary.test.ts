import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "../../src/lib/db/client";
import { users } from "../../src/lib/db/schema";
import { resetPageViewsCache } from "../../src/lib/web-analytics";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

describe("ops summary", () => {
  const previousIds = process.env.ADMIN_GITHUB_IDS;
  const previousToken = process.env.CF_ANALYTICS_TOKEN;
  const previousAccount = process.env.CF_ACCOUNT_TAG;
  const previousFetch = globalThis.fetch;
  afterEach(() => {
    if (previousIds === undefined) delete process.env.ADMIN_GITHUB_IDS;
    else process.env.ADMIN_GITHUB_IDS = previousIds;
    if (previousToken === undefined) delete process.env.CF_ANALYTICS_TOKEN;
    else process.env.CF_ANALYTICS_TOKEN = previousToken;
    if (previousAccount === undefined) delete process.env.CF_ACCOUNT_TAG;
    else process.env.CF_ACCOUNT_TAG = previousAccount;
    globalThis.fetch = previousFetch;
    resetPageViewsCache();
  });

  async function adminCookie() {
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
    const cookie = `runteq_fes_session=${encodeURIComponent(await sealSession({ userId: "ops_summary_admin", githubId: "1999000099" }))}`;
    return { total, cookie, app: createApp() };
  }

  it("returns the users-table count for admins", async () => {
    delete process.env.CF_ANALYTICS_TOKEN;
    delete process.env.CF_ACCOUNT_TAG;
    const { total, cookie, app } = await adminCookie();
    const denied = await app.request("http://127.0.0.1:43123/api/ops/summary");
    expect(denied.status).toBe(403);
    const listed = await app.request("http://127.0.0.1:43123/api/ops/summary", { headers: { cookie } });
    expect(listed.status).toBe(200);
    const body = await listed.json() as { users: number; submissions: number; voters: number; comments: number; stamps: number; pageViews: number | null };
    expect(body.users).toBe(total);
    expect(typeof body.submissions).toBe("number");
    expect(typeof body.voters).toBe("number");
    expect(typeof body.comments).toBe("number");
    expect(typeof body.stamps).toBe("number");
    expect(body.pageViews).toBeNull();
  });

  it("adds festival page views from GraphQL and keeps other counts when analytics fails", async () => {
    process.env.CF_ANALYTICS_TOKEN = "test-token";
    process.env.CF_ACCOUNT_TAG = "test-account";
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body)) as { variables: { start: string; end: string } };
      const count = payload.variables.end >= "2026-11-29" && payload.variables.start <= "2026-12-01" ? 880 : 0;
      return new Response(
        JSON.stringify({ data: { viewer: { accounts: [{ rumPageloadEventsAdaptiveGroups: [{ count }] }] } } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    globalThis.fetch = fetchImpl as unknown as typeof fetch;
    const { total, cookie, app } = await adminCookie();
    const listed = await app.request("http://127.0.0.1:43123/api/ops/summary", { headers: { cookie } });
    expect(listed.status).toBe(200);
    const body = await listed.json() as { users: number; pageViews: number | null };
    expect(body.users).toBe(total);
    expect(body.pageViews).toBe(880);
    expect(fetchImpl).toHaveBeenCalled();

    resetPageViewsCache();
    globalThis.fetch = vi.fn(async () => new Response("nope", { status: 502 })) as unknown as typeof fetch;
    const fallback = await app.request("http://127.0.0.1:43123/api/ops/summary", { headers: { cookie } });
    expect(fallback.status).toBe(200);
    const failed = await fallback.json() as { users: number; pageViews: number | null };
    expect(failed.users).toBe(total);
    expect(failed.pageViews).toBeNull();
  });
});
