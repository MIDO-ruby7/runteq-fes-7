import { afterEach, describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { users } from "../../src/lib/db/schema";
import { createApp } from "./festival";
import { sealGate, sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

const originHeaders = {
  origin: "http://127.0.0.1:43123",
  host: "127.0.0.1:43123",
  "content-type": "application/json",
};

describe("login approval request fields", () => {
  const previousIds = process.env.ADMIN_GITHUB_IDS;
  afterEach(() => {
    if (previousIds === undefined) delete process.env.ADMIN_GITHUB_IDS;
    else process.env.ADMIN_GITHUB_IDS = previousIds;
  });

  it("requires name and cohort, hides them from the gate, and shows them only to admins", async () => {
    process.env.ADMIN_GITHUB_IDS = "96001";
    const database = await db();
    const existing = await database.select({ id: users.id }).from(users);
    if (!existing.some((row) => row.id === "login_request_admin")) {
      await database.insert(users).values({
        id: "login_request_admin",
        githubId: "96001",
        role: "admin",
        createdAt: Date.now(),
      });
    }
    const app = createApp();
    const gate = `runteq_login_gate=${encodeURIComponent(await sealGate({ githubId: "4242", login: "midori-applicant" }))}`;
    const missing = await app.request("http://127.0.0.1:43123/api/auth/gate", {
      method: "POST",
      headers: { ...originHeaders, cookie: gate },
      body: "{}",
    });
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({ error: "お名前を書いてください。" });

    const created = await app.request("http://127.0.0.1:43123/api/auth/gate", {
      method: "POST",
      headers: { ...originHeaders, cookie: gate },
      body: JSON.stringify({ realName: "高橋みどり", cohort: "52" }),
    });
    expect(created.status).toBe(200);
    expect(await created.json()).toEqual({ status: "pending" });

    const retry = await app.request("http://127.0.0.1:43123/api/auth/gate", {
      method: "POST",
      headers: { ...originHeaders, cookie: gate },
      body: "{}",
    });
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual({ status: "pending" });

    const gateView = await app.request("http://127.0.0.1:43123/api/auth/gate", {
      headers: { cookie: gate },
    });
    expect(gateView.status).toBe(200);
    const gateBody = await gateView.json() as Record<string, unknown>;
    expect(gateBody).toEqual({ login: "midori-applicant", githubId: "4242", status: "pending" });
    expect(gateBody).not.toHaveProperty("realName");
    expect(gateBody).not.toHaveProperty("cohort");

    const denied = await app.request("http://127.0.0.1:43123/api/ops/approvals");
    expect(denied.status).toBe(403);

    const admin = `runteq_fes_session=${encodeURIComponent(await sealSession({ userId: "login_request_admin", githubId: "96001" }))}`;
    const listed = await app.request("http://127.0.0.1:43123/api/ops/approvals", { headers: { cookie: admin } });
    expect(listed.status).toBe(200);
    const body = await listed.json() as { pending: { githubId: string; realName: string; cohort: string }[] };
    const row = body.pending.find((item) => item.githubId === "4242");
    expect(row?.realName).toBe("高橋みどり");
    expect(row?.cohort).toBe("52");
  });
});
