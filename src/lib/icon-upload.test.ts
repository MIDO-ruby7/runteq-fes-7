import { describe, expect, it } from "vitest";
import { iconPayload, iconWithoutCanvas } from "./image-fit-canvas";

const png = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

describe("icon upload without OffscreenCanvas", () => {
  it("stores a small PNG as-is when the worker cannot crop", async () => {
    const previousCanvas = globalThis.OffscreenCanvas;
    const previousBitmap = globalThis.createImageBitmap;
    Object.defineProperty(globalThis, "OffscreenCanvas", { configurable: true, value: undefined });
    Object.defineProperty(globalThis, "createImageBitmap", { configurable: true, value: undefined });
    try {
      const saved = await iconPayload(png, "image/png");
      expect(saved.contentType).toBe("image/png");
      expect(saved.ext).toBe("png");
      expect(saved.body).toEqual(png);
    } finally {
      Object.defineProperty(globalThis, "OffscreenCanvas", { configurable: true, value: previousCanvas });
      Object.defineProperty(globalThis, "createImageBitmap", { configurable: true, value: previousBitmap });
    }
  });

  it("rejects a type or size the worker cannot store as-is", () => {
    expect(() => iconWithoutCanvas(png, "image/svg+xml")).toThrow(/PNG/);
    expect(() => iconWithoutCanvas(new Uint8Array(1_500_001), "image/png")).toThrow(/1\.5MB/);
  });
});
