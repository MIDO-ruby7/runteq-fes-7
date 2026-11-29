import { describe, expect, it } from "vitest";
import { mediaSrc } from "./settings";

describe("explainer media src", () => {
  it("accepts an https URL, a site path, and an R2 key", () => {
    expect(mediaSrc("https://cdn.example.com/fes.mp4")).toBe("https://cdn.example.com/fes.mp4");
    expect(mediaSrc("/illust/explainer-poster.webp")).toBe("/illust/explainer-poster.webp");
    expect(mediaSrc("videos/fes.mp4")).toBe("/api/media/videos/fes.mp4");
  });

  it("rejects scripts, protocol-relative URLs, and path traversal", () => {
    expect(mediaSrc("javascript:alert(1)")).toBeNull();
    expect(mediaSrc("//evil.example/fes.mp4")).toBeNull();
    expect(mediaSrc("../secret.mp4")).toBeNull();
    expect(mediaSrc("videos/../../etc/passwd")).toBeNull();
    expect(mediaSrc("")).toBeNull();
  });
});
