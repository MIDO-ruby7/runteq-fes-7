import { describe, expect, it } from "vitest";
import { fitFrameSize, planIntroScenes } from "./render";
import { ZUNDA_CREDIT } from "./script";

const story = {
  title: "朝ごはん当番",
  description: "当番を回すアプリです。",
  highlights: ["公平なくじ"],
  credits: ZUNDA_CREDIT,
};

describe("intro scenes", () => {
  it("uses caption cards when the app has no screenshots", () => {
    const scenes = planIntroScenes({ ...story, images: [] });
    expect(scenes.every((scene) => scene.image === null)).toBe(true);
    expect(scenes.at(-1)?.text).toBe(ZUNDA_CREDIT);
  });

  it("frames each screenshot and keeps the credit card free of images", () => {
    const images = Array.from({ length: 9 }, (_, index) => `/shots/${index}.png`);
    const scenes = planIntroScenes({ ...story, images });
    const pictured = scenes.filter((scene) => scene.image);
    expect(pictured).toHaveLength(8);
    expect(scenes[0].image).toBeNull();
    expect(scenes.at(-1)).toMatchObject({ text: ZUNDA_CREDIT, image: null });
    expect(pictured.every((scene) => scene.sub === "")).toBe(true);
  });
});

describe("screenshot fit", () => {
  it("never scales a screenshot above its own pixels", () => {
    expect(fitFrameSize(400, 250).scale).toBe(1);
    expect(fitFrameSize(400, 250)).toMatchObject({ width: 400, height: 250 });
    const fitted = fitFrameSize(1280, 800);
    expect(fitted.scale).toBeLessThanOrEqual(1);
    expect(fitted.width).toBeLessThanOrEqual(1280);
    expect(fitted.height).toBeLessThanOrEqual(800);
  });
});
