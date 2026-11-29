import { describe, expect, it } from "vitest";
import { avatarFor, displayFor, loginFor, rememberLogin, sanitizeNickname, userIcon, userLabel } from "./github-identity";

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

  it("prefers a nickname and an uploaded icon over the GitHub identity", () => {
    expect(sanitizeNickname("  みお\n ")).toBe("みお");
    expect(sanitizeNickname("")).toBeNull();
    expect(userLabel("みお", "suzuki-mio")).toBe("みお");
    expect(userLabel(null, "suzuki-mio")).toBe("suzuki-mio");
    expect(userLabel(null, null)).toBe("参加者");
    expect(userIcon("icons/11111111-1111-1111-1111-111111111111.webp", "7")).toBe("/api/media/icons/11111111-1111-1111-1111-111111111111.webp");
    expect(userIcon("seed/avatars/tanaka-yui.svg", "7")).toBe("/seed/avatars/tanaka-yui.svg");
    expect(userIcon("seed/avatars/../secret.svg", "7")).toBe("https://avatars.githubusercontent.com/u/7");
    expect(userIcon("nope", "7")).toBe("https://avatars.githubusercontent.com/u/7");
  });
});
