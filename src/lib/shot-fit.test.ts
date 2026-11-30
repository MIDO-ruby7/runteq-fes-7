import { describe, expect, it } from "vitest";
import { fitLongEdge } from "./shot-fit";

describe("screenshot resize", () => {
  it("shrinks the long edge and keeps the aspect ratio", () => {
    expect(fitLongEdge(3200, 1800)).toEqual({ width: 1600, height: 900 });
    expect(fitLongEdge(900, 2400)).toEqual({ width: 600, height: 1600 });
    expect(fitLongEdge(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
