import { describe, expect, it } from "vitest";
import { avatarFor, displayFor, loginFor, rememberLogin } from "./github-identity";

describe("github identity cache", () => {
  it("resolves a cached login without calling GitHub and falls back when it cannot", async () => {
    rememberLogin("4242", "octocat");
    expect(await loginFor("4242", async () => { throw new Error("network"); })).toBe("octocat");
    expect(await loginFor("7", async () => new Response("no", { status: 404 }))).toBeNull();
    expect(avatarFor("4242")).toBe("https://avatars.githubusercontent.com/u/4242");
    expect(await displayFor("7", async () => new Response("no", { status: 404 }))).toEqual({
      name: "参加者",
      login: "",
      avatarUrl: "https://avatars.githubusercontent.com/u/7",
    });
  });
});
