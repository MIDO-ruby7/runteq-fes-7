import { describe, expect, it } from "vitest";
import { normalizeShots, validateShotFile } from "./shots";

describe("app screenshots", () => {
  it("rejects the wrong type, a huge file, and a ninth image", () => {
    expect(validateShotFile({ size: 100, mime: "image/svg+xml" }).ok).toBe(false);
    expect(validateShotFile({ size: 6 * 1024 * 1024, mime: "image/png" }).ok).toBe(false);
    expect(validateShotFile({ size: 1000, mime: "image/webp" }).ok).toBe(true);
    const tooMany = Array.from({ length: 9 }, (_, index) => ({ path: `/shot-${index}.png` }));
    expect(normalizeShots(tooMany).ok).toBe(false);
  });

  it("keeps optional alt text and a single cover", () => {
    const result = normalizeShots([
      { path: "/seed/a.svg", alt: " 画面 " },
      { path: "/seed/b.svg", cover: true },
    ]);
    expect(result).toEqual({
      ok: true,
      shots: [
        { path: "/seed/a.svg", alt: "画面", cover: false },
        { path: "/seed/b.svg", alt: "", cover: true },
      ],
    });
  });
});
