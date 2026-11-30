import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { users } from "../../src/lib/db/schema";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";
process.env.ENABLE_PHASE_PREVIEW = "1";

const userId = "deploy_confirm_user";

function entryBody(extra: Record<string, string> = {}) {
  return {
    name: "朝ごはん当番",
    description: "当番を公平に回します。",
    highlights: "くじで回します。",
    appUrl: "https://example.com/deploy-confirm",
    entryType: "individual",
    category: "ミニアプリ",
    displayName: "ゆい",
    devStyle: "solo",
    appReading: "あさごはんとうばん",
    acknowledged: "1",
    publicConsent: "1",
    contactConsent: "1",
    contact: "yui@example.com",
    preview: "applications",
    ...extra,
  };
}

describe("deploy confirmation", () => {
  it("rejects an entry when the deploy checkbox is missing", async () => {
    const database = await db();
    const existing = await database.select({ id: users.id }).from(users).where(eq(users.id, userId));
    if (existing.length === 0) {
      await database.insert(users).values({ id: userId, githubId: "95001", role: "user", createdAt: Date.now() });
    }
    const cookie = `runteq_fes_session=${encodeURIComponent(await sealSession({ userId, githubId: "95001" }))}`;
    const app = createApp();
    const headers = {
      origin: "http://127.0.0.1:43123",
      host: "127.0.0.1:43123",
      "content-type": "application/json",
      cookie,
    };
    const rejected = await app.request("http://127.0.0.1:43123/api/entries", {
      method: "POST",
      headers,
      body: JSON.stringify(entryBody()),
    });
    expect(rejected.status).toBe(400);
    const body = await rejected.json() as { error?: string };
    expect(body.error).toBe("「アプリはデプロイされていますか？」にチェックを入れてください。");
  });
});
