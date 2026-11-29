import { describe, expect, it } from "vitest";
import { canDeleteStamp, inspectStampUpload, pickerStamps, reorderIds, STAMP_MAX_BYTES } from "./stamp-files";

function png(width: number, height: number) {
  const body = Buffer.alloc(13);
  body.writeUInt32BE(width, 0);
  body.writeUInt32BE(height, 4);
  const chunk = Buffer.alloc(12 + body.length);
  chunk.writeUInt32BE(body.length, 0);
  chunk.write("IHDR", 4, "ascii");
  body.copy(chunk, 8);
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk, Buffer.from("tEXtjunk")]);
}

describe("stamp uploads", () => {
  it("accepts a square PNG and drops text metadata", () => {
    const result = inspectStampUpload(png(64, 64));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.file.mime).toBe("image/png");
    expect(result.file.bytes.includes(Buffer.from("tEXtjunk"))).toBe(false);
  });

  it("rejects a wide PNG, a scripted SVG, and a file over 1MB", () => {
    expect(inspectStampUpload(png(64, 32)).ok).toBe(false);
    expect(inspectStampUpload(Buffer.from('<svg viewBox="0 0 32 32"><script></script></svg>')).ok).toBe(false);
    expect(inspectStampUpload(Buffer.alloc(STAMP_MAX_BYTES + 1)).ok).toBe(false);
    expect(inspectStampUpload(Buffer.from("GIF89a")).ok).toBe(false);
  });

  it("accepts a square GIF and a square SVG", () => {
    const gif = Buffer.alloc(10);
    gif.write("GIF89a", 0, "ascii");
    gif.writeUInt16LE(96, 6);
    gif.writeUInt16LE(96, 8);
    const gifResult = inspectStampUpload(gif);
    expect(gifResult.ok && gifResult.file.ext).toBe("gif");
    const svg = inspectStampUpload(Buffer.from('<svg viewBox="0 0 64 64"></svg>'));
    expect(svg.ok && svg.file.mime).toBe("image/svg+xml");
  });
});

describe("stamp catalog rules", () => {
  it("hides a stamp from the picker without forgetting it", () => {
    const rows = [
      { id: "sake", hidden: 0 },
      { id: "bijuyoi", hidden: 1 },
    ];
    expect(pickerStamps(rows).map((row) => row.id)).toEqual(["sake"]);
    expect(rows.map((row) => row.id)).toContain("bijuyoi");
  });

  it("refuses to delete a stamp that still has reactions", () => {
    expect(canDeleteStamp(2)).toBe(false);
    expect(canDeleteStamp(0)).toBe(true);
    expect(reorderIds(["a", "b"], ["b", "a"])).toEqual(["b", "a"]);
    expect(reorderIds(["a", "b"], ["a"])).toBeNull();
  });
});
