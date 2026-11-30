import { describe, expect, it } from "vitest";
import { galleryIndex } from "./gallery";

describe("gallery index", () => {
  it("stays on the only slide and clamps the ends", () => {
    expect(galleryIndex(0, 1, 1)).toBe(0);
    expect(galleryIndex(0, 4, -1)).toBe(0);
    expect(galleryIndex(3, 4, 1)).toBe(3);
    expect(galleryIndex(1, 4, 1)).toBe(2);
  });
});
