import { afterEach, describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { users } from "../../src/lib/db/schema";
import { eq } from "drizzle-orm";
import { createApp } from "./festival";
import { sealSession } from "./session";

process.env.DATABASE_URL = ":memory:";

const origin = "http://127.0.0.1:43123";
const userId = "yt_member";
const adminId = "yt_admin";

async function cookieFor(id: string, githubId: string) {
  const token = await sealSession({ userId: id, githubId });
  return `runteq_fes_session=${encodeURIComponent(token)}`;
}

describe("explainer youtube setting", () => {
  afterEach(async () => {
    const database = await db();
    await database.delete(users).where(eq(users.id, userId));
    await database.delete(users).where(eq(users.id, adminId));
  });

  it("lets only an admin save a watch, youtu.be, or shorts URL", async () => {
    const database = await db();
    const now = Date.now();
    await database.insert(users).values([
      { id: userId, githubId: "92001", role: "user", createdAt: now },
      { id: adminId, githubId: "92002", role: "admin", createdAt: now },
    ]);
    const app = createApp();
    const headers = (cookie: string) => ({ origin, cookie, "content-type": "application/json" });
    const member = await cookieFor(userId, "92001");
    const admin = await cookieFor(adminId, "92002");

    const denied = await app.request("http://127.0.0.1:43123/api/ops/explainer", {
      method: "POST",
      headers: headers(member),
      body: JSON.stringify({ youtube: "https://www.youtube.com/watch?v=jNQXAC9IVRw" }),
    });
    expect(denied.status).toBe(403);

    const bad = await app.request("http://127.0.0.1:43123/api/ops/explainer", {
      method: "POST",
      headers: headers(admin),
      body: JSON.stringify({ youtube: "https://vimeo.com/123" }),
    });
    expect(bad.status).toBe(400);

    const saved = await app.request("http://127.0.0.1:43123/api/ops/explainer", {
      method: "POST",
      headers: headers(admin),
      body: JSON.stringify({
        video: "videos/explainer-v10.mp4",
        youtube: "https://youtu.be/jNQXAC9IVRw",
        poster: "",
        about: "",
      }),
    });
    expect(saved.status).toBe(200);

    const guide = await app.request("http://127.0.0.1:43123/api/guide");
    const body = await guide.json() as { explainer: { src: string | null; youtubeId: string | null; poster: string } };
    expect(body.explainer.youtubeId).toBe("jNQXAC9IVRw");
    expect(body.explainer.src).toBeNull();
    expect(body.explainer.poster).toBe("https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg");

    await app.request("http://127.0.0.1:43123/api/ops/explainer", {
      method: "POST",
      headers: headers(admin),
      body: JSON.stringify({ video: "videos/explainer-v10.mp4", youtube: "", poster: "", about: "" }),
    });
    const fallback = await (await app.request("http://127.0.0.1:43123/api/guide")).json() as { explainer: { src: string | null; youtubeId: string | null } };
    expect(fallback.explainer.youtubeId).toBeNull();
    expect(fallback.explainer.src).toBe("/videos/explainer-6e55e99e4c87.mp4");
  });
});
