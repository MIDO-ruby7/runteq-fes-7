import { describe, expect, it } from "vitest";
import { accessDeniedMessage, decideGithubAccess, onAllowlist } from "./github-access";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("github access", () => {
  it("lets an allowlisted graduate in without an org", async () => {
    const decision = await decideGithubAccess({
      githubId: "42",
      login: "@Grad-User",
      token: "token",
      org: "runteq",
      team: null,
      allowlist: ["42"],
      failClosed: true,
      fetchImpl: async () => {
        throw new Error("should not call GitHub");
      },
    });
    expect(decision).toEqual({ ok: true, via: "allowlist" });
    expect(onAllowlist("42", ["42"])).toBe(true);
  });

  it("requires an active org membership when an org is configured", async () => {
    const seen: string[] = [];
    const denied = await decideGithubAccess({
      githubId: "7",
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
      githubId: "8",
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

  it("tells an org admin to approve the app when OAuth access is restricted", async () => {
    const decision = await decideGithubAccess({
      githubId: "11",
      login: "student",
      token: "secret-token",
      org: "runteq",
      team: null,
      allowlist: [],
      failClosed: true,
      fetchImpl: async () =>
        jsonResponse(403, {
          message: "Although you appear to have the correct authorization credentials, the `runteq` organization has enabled OAuth App access restrictions.",
        }),
    });
    expect(decision).toEqual({ ok: false, reason: "needs-approval" });
    expect(accessDeniedMessage("needs-approval")).toContain("管理者");
    expect(accessDeniedMessage("not-member")).toContain("Organizationに所属しているメンバー");
    expect(accessDeniedMessage("needs-approval")).not.toBe(accessDeniedMessage("not-member"));
  });

  it("fails closed in production when no org or allowlist is configured", async () => {
    const decision = await decideGithubAccess({
      githubId: "9",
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
