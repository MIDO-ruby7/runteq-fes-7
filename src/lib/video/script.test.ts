import { describe, expect, it } from "vitest";
import { buildIntroScript, ZUNDA_CREDIT } from "./script";

describe("intro script", () => {
  it("skips a private repository and still credits ずんだもん", async () => {
    const script = await buildIntroScript(
      {
        name: "朝ごはん当番",
        description: "当番を回すアプリです。",
        highlights: "- 公平なくじ",
        repoUrl: "https://github.com/secret/private-app",
      },
      async () => new Response("missing", { status: 404 }),
    );
    expect(script.codeUsed).toBe(false);
    expect(script.note).toContain("非公開");
    expect(script.credit).toBe(ZUNDA_CREDIT);
    expect(script.narration.join("\n")).toContain(ZUNDA_CREDIT);
    expect(script.narration.join("\n")).not.toContain("当番を回すアプリです。");
    expect(new Set(script.narration).size).toBe(script.narration.length);
    expect(script.seconds).toBeGreaterThanOrEqual(30);
    expect(script.seconds).toBeLessThanOrEqual(60);
  });

  it("reads a public README and file names without executing anything", async () => {
    const urls: string[] = [];
    const script = await buildIntroScript(
      {
        name: "駅ピアノ日記",
        description: "駅ピアノのメモです。",
        highlights: "",
        repoUrl: "https://github.com/octo/piano",
      },
      async (input) => {
        const url = String(input);
        urls.push(url);
        if (url.endsWith("/repos/octo/piano")) return Response.json({ private: false });
        if (url.endsWith("/readme")) return new Response("# Piano\n\n駅で弾いた曲を残します。");
        if (url.endsWith("/contents/")) return Response.json([{ name: "README.md" }, { name: "app" }]);
        throw new Error(`unexpected ${url}`);
      },
    );
    expect(script.codeUsed).toBe(true);
    expect(script.narration.join("\n")).toContain("駅で弾いた曲を残します。");
    expect(urls.every((url) => url.startsWith("https://api.github.com/"))).toBe(true);
  });
});
