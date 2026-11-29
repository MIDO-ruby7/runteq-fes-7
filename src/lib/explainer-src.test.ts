import { describe, expect, it } from "vitest";
import { LIGHT_EXPLAINER_SRC, selfHostedExplainerSrc } from "./explainer-src";

describe("self-hosted explainer", () => {
  it("points the heavy 1080p file at the hashed 720p copy", () => {
    expect(selfHostedExplainerSrc("videos/explainer-v10.mp4")).toBe(LIGHT_EXPLAINER_SRC);
    expect(selfHostedExplainerSrc("https://cdn.example.com/other.mp4")).toBe("https://cdn.example.com/other.mp4");
    expect(selfHostedExplainerSrc("")).toBeNull();
  });
});
