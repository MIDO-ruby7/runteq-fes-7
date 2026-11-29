import { describe, expect, it } from "vitest";
import { entryShareText, siteShareText, xPostIntent } from "./x-share";

describe("X share text", () => {
  it("names the app and only the festival hashtag", () => {
    const text = entryShareText("朝ごはん当番");
    expect(text).toBe("第7回RUNTEQ祭に朝ごはん当番が応募中！ #RUNTEQ祭");
    expect(text).not.toMatch(/部門|賞|賞金|時|:/);
    expect(siteShareText()).toBe("第7回RUNTEQ祭 #RUNTEQ祭");
  });

  it("builds an intent with text and url and no extra parameters", () => {
    const href = xPostIntent(entryShareText("朝ごはん当番"), "https://fes.example/apps/1");
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe("https://x.com/intent/post");
    expect(url.searchParams.get("text")).toBe("第7回RUNTEQ祭に朝ごはん当番が応募中！ #RUNTEQ祭");
    expect(url.searchParams.get("url")).toBe("https://fes.example/apps/1");
    expect([...url.searchParams.keys()].sort()).toEqual(["text", "url"]);
  });
});
