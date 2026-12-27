import { describe, expect, it } from "vitest";
import {
  canPlayIntro,
  countSince,
  pickRandomApp,
  topStamps,
  transitionJob,
  validateClip,
} from "./media-rules";

describe("creator clips", () => {
  it("accepts a short mp4 and rejects oversized or long files", () => {
    expect(validateClip({ size: 1000, mime: "video/mp4", durationSec: 12 })).toEqual({ ok: true });
    expect(validateClip({ size: 21 * 1024 * 1024, mime: "video/mp4", durationSec: 10 }).ok).toBe(false);
    expect(validateClip({ size: 1000, mime: "video/mp4", durationSec: 31 }).ok).toBe(false);
    expect(validateClip({ size: 1000, mime: "image/png", durationSec: 1 }).ok).toBe(false);
  });
});

describe("list stamps and random apps", () => {
  it("keeps the three most used stamps", () => {
    expect(
      topStamps([
        { stamp: "sai", count: 2 },
        { stamp: "👍", count: 5 },
        { stamp: "use", count: 5 },
        { stamp: "lgtm", count: 1 },
      ]),
    ).toEqual([
      { stamp: "👍", count: 5 },
      { stamp: "use", count: 5 },
      { stamp: "sai", count: 2 },
    ]);
  });

  it("prefers apps the viewer has not opened or voted on", () => {
    expect(pickRandomApp({ ids: ["c"], seen: [], voted: [], currentId: "c" })).toBeNull();
    const picked = pickRandomApp({
      ids: ["a", "b", "c"],
      seen: ["a"],
      voted: ["b"],
      currentId: "c",
    });
    expect(["a", "b"]).toContain(picked);
    const next = pickRandomApp({ ids: ["a", "b", "c"], seen: ["a"], voted: [], currentId: "a" });
    expect(["b", "c"]).toContain(next);
  });

  it("does not pick the same app twice in a row when others remain", () => {
    for (let i = 0; i < 20; i += 1) {
      expect(pickRandomApp({ ids: ["a", "b", "c"], seen: ["a", "b", "c"], voted: [], currentId: "b" })).not.toBe("b");
    }
  });

  it("counts only events inside the live window", () => {
    const now = 1_000_000;
    expect(countSince([now - 1000, now - 20 * 60 * 1000, now + 10], now, 15 * 60 * 1000)).toBe(1);
  });
});

describe("intro video jobs", () => {
  it("moves from queued to ready and can be hidden or regenerated", () => {
    expect(transitionJob("queued", "start")).toBe("running");
    expect(transitionJob("running", "succeed")).toBe("ready");
    expect(transitionJob("running", "fail")).toBe("failed");
    expect(transitionJob("running", "needs_voice")).toBe("needs_voice");
    expect(transitionJob("needs_voice", "regenerate")).toBe("queued");
    expect(canPlayIntro({ status: "needs_voice", approved: true })).toBe(false);
    expect(transitionJob("ready", "hide")).toBe("hidden");
    expect(transitionJob("failed", "regenerate")).toBe("queued");
    expect(canPlayIntro({ status: "ready", approved: false })).toBe(false);
    expect(canPlayIntro({ status: "ready", approved: true })).toBe(true);
    expect(canPlayIntro({ status: "hidden", approved: true })).toBe(false);
  });
});
