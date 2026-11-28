import { describe, expect, it } from "vitest";
import { decideGithubAccess } from "../../src/lib/github-access";
import { createFestivalApi } from "./app";

describe("hono auth", () => {
  it("refuses a GitHub account that is outside the org and the allowlist", async () => {
    const app = createFestivalApi({
      decide: decideGithubAccess,
      deleteUser: async () => undefined,
      currentUserId: () => null,
    });
    const response = await app.request("/auth/github/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        login: "visitor",
        token: "token",
        org: "runteq",
        allowlist: [],
        failClosed: true,
      }),
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "not-member" });
  });
});
