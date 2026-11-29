import { describe, expect, it } from "vitest";
import { buildIntroScript, ZUNDA_CREDIT } from "./script";
import { toReading } from "./reading";

describe("VOICEVOX readings", () => {
  it("reads RUNTEQ祭 as ランテックさい and keeps the subtitle spelling", async () => {
    expect(toReading("気に入ったら、RUNTEQ祭で投票してね")).toBe("気に入ったら、ランテックさいで投票してね");
    expect(toReading("GitHubのAPIとURL")).toBe("ギットハブのエーピーアイとユーアールエル");
    expect(toReading(ZUNDA_CREDIT)).not.toMatch(/[A-Za-z]/);
    const script = await buildIntroScript(
      {
        name: "朝ごはん当番",
        description: "当番を回すアプリです。",
        highlights: "- 公平なくじ",
        repoUrl: null,
      },
      async () => new Response("missing", { status: 404 }),
    );
    expect(script.narration.join("\n")).toContain("RUNTEQ祭");
    expect(script.readings.join("\n")).toContain("ランテックさい");
    expect(script.readings.join("\n")).not.toMatch(/[A-Za-z]/);
  });

  it("turns a leftover ASCII word into kana before TTS", () => {
    const reading = toReading("Viteで動く");
    expect(reading).not.toMatch(/[A-Za-z]/);
    expect(reading.startsWith("ヴィ")).toBe(true);
  });
});
