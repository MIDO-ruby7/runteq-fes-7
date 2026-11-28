import { describe, expect, it } from "vitest";
import { decideGithubAccess, onAllowlist } from "./github-access";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("github access", () => {
  it("lets an allowlisted graduate in without an org", async () => {
    const decision = await decideGithubAccess({
      login: "@Grad-User",
      token: "token",
      org: "runteq",
      team: null,
      allowlist: ["grad-user"],
      failClosed: true,
      fetchImpl: async () => {
        throw new Error("should not call GitHub");
      },
    });
    expect(decision).toEqual({ ok: true, via: "allowlist" });
    expect(onAllowlist("Grad-User", ["grad-user"])).toBe(true);
  });

  it("requires an active org membership when an org is configured", async () => {
    const seen: string[] = [];
    const denied = await decideGithubAccess({
      login: "visitor",
      token: "secret-token",
      org: "runteq",
      team: null,
      allowlist: [],
      failClosed: true,
      fetchImpl: async (url) => {
        seen.push(String(url));
        return jsonResponse(404, {});
      },
    });
    expect(denied).toEqual({ ok: false, reason: "not-member" });
    expect(seen[0]).toContain("/user/memberships/orgs/runteq");

    const allowed = await decideGithubAccess({
      login: "student",
      token: "secret-token",
      org: "runteq",
      team: "students",
      allowlist: [],
      failClosed: true,
      fetchImpl: async () => jsonResponse(200, { state: "active" }),
    });
    expect(allowed).toEqual({ ok: true, via: "team" });
  });

  it("fails closed in production when no org or allowlist is configured", async () => {
    const decision = await decideGithubAccess({
      login: "anyone",
      token: "token",
      org: null,
      team: null,
      allowlist: [],
      failClosed: true,
    });
    expect(decision).toEqual({ ok: false, reason: "no-rule" });
  });
});
