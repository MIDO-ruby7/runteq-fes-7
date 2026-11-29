import { describe, expect, it } from "vitest";
import { breakJapanese } from "./line-break";

describe("Japanese line breaks", () => {
  it("does not start a line with a closing mark", () => {
    const lines = breakJapanese("朝ごはん当番、また私？ってなってない？", 10);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines.slice(1)) {
      expect(line.startsWith("、")).toBe(false);
      expect(line.startsWith("。")).toBe(false);
      expect(line.startsWith("」")).toBe(false);
    }
  });
});
