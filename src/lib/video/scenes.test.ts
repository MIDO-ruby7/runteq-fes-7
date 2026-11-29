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
    expect(scenes[0].seconds).toBeGreaterThanOrEqual(2);
    expect(scenes[0].seconds).toBeLessThanOrEqual(2.5);
    expect(scenes.at(-1)).toMatchObject({ text: story.title, sub: "RUNTEQ祭で投票してね", foot: ZUNDA_CREDIT, image: null });
    const total = scenes.reduce((sum, scene) => sum + scene.seconds, 0);
    expect(total).toBeGreaterThanOrEqual(30);
    expect(total).toBeLessThanOrEqual(45);
  });

  it("frames up to three screenshots and keeps the ending card free of images", () => {
    const images = Array.from({ length: 9 }, (_, index) => `/shots/${index}.png`);
    const scenes = planIntroScenes({ ...story, images });
    const pictured = scenes.filter((scene) => scene.image);
    expect(pictured).toHaveLength(3);
    expect(scenes[0].image).toBeNull();
    expect(scenes.at(-1)?.image).toBeNull();
    expect(scenes.at(-1)?.foot).toBe(ZUNDA_CREDIT);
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
