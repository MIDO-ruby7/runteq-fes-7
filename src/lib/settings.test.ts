import { describe, expect, it } from "vitest";
import { DEFAULT_EXPLAINER_ABOUT, explainerAbout, mediaSrc } from "./settings";

describe("explainer media src", () => {
  it("accepts an https URL, a site path, and an R2 key", () => {
    expect(mediaSrc("https://cdn.example.com/fes.mp4")).toBe("https://cdn.example.com/fes.mp4");
    expect(mediaSrc("/illust/explainer-poster.webp")).toBe("/illust/explainer-poster.webp");
    expect(mediaSrc("videos/fes.mp4")).toBe("/api/media/videos/fes.mp4");
  });

  it("uses the narration-based explanation until ops replaces it", () => {
    expect(explainerAbout("")).toBe(DEFAULT_EXPLAINER_ABOUT);
    expect(explainerAbout("  差し替え  ")).toBe("差し替え");
    expect(DEFAULT_EXPLAINER_ABOUT).toContain("バトランが甲子園なら、RUNTEQ祭は文化祭です。");
    expect(DEFAULT_EXPLAINER_ABOUT).toContain("在校生も卒業生も");
    expect(DEFAULT_EXPLAINER_ABOUT).toContain("触って投票するだけで参加できます。");
    expect(DEFAULT_EXPLAINER_ABOUT).not.toMatch(/\d{1,2}:\d{2}/);
    expect(DEFAULT_EXPLAINER_ABOUT).not.toContain("賞金");
  });

  it("rejects scripts, protocol-relative URLs, and path traversal", () => {
    expect(mediaSrc("javascript:alert(1)")).toBeNull();
    expect(mediaSrc("//evil.example/fes.mp4")).toBeNull();
    expect(mediaSrc("../secret.mp4")).toBeNull();
    expect(mediaSrc("videos/../../etc/passwd")).toBeNull();
    expect(mediaSrc("")).toBeNull();
  });
});
