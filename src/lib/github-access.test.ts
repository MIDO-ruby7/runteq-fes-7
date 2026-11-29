import { describe, expect, it } from "vitest";
import { ALWAYS_ALLOWED_GITHUB_ID, accessDeniedMessage, decideGithubAccess, onAllowlist } from "./github-access";
import { githubAuthorizeUrl } from "./github";

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

describe("github access", () => {
  it("lets an allowlisted graduate in without asking GitHub", async () => {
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

  it("allows a public member when the public-members endpoint returns 204", async () => {
    const seen: { url: string; authorization: string }[] = [];
    const decision = await decideGithubAccess({
      githubId: "8",
      login: "student",
      token: "secret-token",
      org: "runteq",
      team: "students",
      allowlist: [],
      failClosed: true,
      fetchImpl: async (url, init) => {
        const headers = new Headers(init?.headers);
        seen.push({ url: String(url), authorization: headers.get("authorization") ?? "" });
        return emptyResponse(204);
      },
    });
    expect(decision).toEqual({ ok: true, via: "public" });
    expect(seen).toEqual([
      {
        url: "https://api.github.com/orgs/runteq/public_members/student",
        authorization: "Bearer secret-token",
      },
    ]);
  });

  it("denies someone who is not a public member, including when the org blocks the OAuth app", async () => {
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
        return emptyResponse(404);
      },
    });
    expect(denied).toEqual({ ok: false, reason: "not-member" });
    expect(seen).toEqual(["https://api.github.com/orgs/runteq/public_members/visitor"]);
    expect(seen.join(" ")).not.toContain("/user/memberships");
    expect(seen.join(" ")).not.toContain("/user/orgs");

    const restricted = await decideGithubAccess({
      githubId: "11",
      login: "student",
      token: "secret-token",
      org: "runteq",
      team: null,
      allowlist: [],
      failClosed: true,
      fetchImpl: async () =>
        new Response("OAuth App access restrictions", { status: 403 }),
    });
    expect(restricted).toEqual({ ok: false, reason: "not-member" });
    expect(accessDeniedMessage("not-member")).toContain("所属を公開");
  });

  it("allows an ops-approved id without a public membership", async () => {
    const decision = await decideGithubAccess({
      githubId: "15",
      login: "private-member",
      token: "secret-token",
      org: "runteq",
      team: null,
      allowlist: [],
      approved: true,
      failClosed: true,
      fetchImpl: async () => {
        throw new Error("should not call GitHub");
      },
    });
    expect(decision).toEqual({ ok: true, via: "approved" });
  });

  it("always allows the festival admin", async () => {
    const decision = await decideGithubAccess({
      githubId: ALWAYS_ALLOWED_GITHUB_ID,
      login: "MIDO-ruby7",
      token: "secret-token",
      org: "runteq",
      team: null,
      allowlist: [],
      approved: false,
      failClosed: true,
      fetchImpl: async () => {
        throw new Error("should not call GitHub");
      },
    });
    expect(decision).toEqual({ ok: true, via: "admin" });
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

  it("asks GitHub only for read:user", () => {
    const url = githubAuthorizeUrl("state");
    expect(url).toContain("scope=read%3Auser");
    expect(url).not.toContain("read%3Aorg");
  });
});
