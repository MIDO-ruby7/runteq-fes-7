export const STAMP_MAX_BYTES = 1024 * 1024;

export type StampFile = { mime: string; ext: "png" | "gif" | "webp" | "svg"; bytes: Buffer };

const KEEP_PNG = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS"]);

export function inspectStampUpload(bytes: Buffer): { ok: true; file: StampFile } | { ok: false; error: string } {
  if (bytes.length === 0 || bytes.length > STAMP_MAX_BYTES) return { ok: false, error: "画像は1MBまでです。" };
  const png = readPng(bytes);
  if (png) return square(png, stripPng(bytes), "image/png", "png");
  const gif = readGif(bytes);
  if (gif) return square(gif, bytes, "image/gif", "gif");
  const webp = readWebp(bytes);
  if (webp) return square(webp, bytes, "image/webp", "webp");
  const svg = readSvg(bytes);
  if (svg) return square(svg, bytes, "image/svg+xml", "svg");
  return { ok: false, error: "PNG、GIF、WebP、安全なSVGだけ使えます。" };
}

function square(size: { width: number; height: number } | null, bytes: Buffer, mime: string, ext: StampFile["ext"]) {
  if (!size || size.width < 1 || size.width !== size.height || size.width > 2048) {
    return { ok: false as const, error: "正方形の画像にしてください。" };
  }
  return { ok: true as const, file: { mime, ext, bytes } };
}

function readPng(bytes: Buffer): { width: number; height: number } | null {
  const sig = "89504e470d0a1a0a";
  if (bytes.subarray(0, 8).toString("hex") !== sig || bytes.length < 24) return null;
  const type = bytes.subarray(12, 16).toString("ascii");
  if (type !== "IHDR") return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function stripPng(bytes: Buffer): Buffer {
  const parts: Buffer[] = [bytes.subarray(0, 8)];
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString("ascii");
    const end = offset + 12 + length;
    if (end > bytes.length) break;
    if (KEEP_PNG.has(type)) parts.push(bytes.subarray(offset, end));
    offset = end;
    if (type === "IEND") break;
  }
  return Buffer.concat(parts);
}

function readGif(bytes: Buffer): { width: number; height: number } | null {
  const head = bytes.subarray(0, 6).toString("ascii");
  if ((head !== "GIF87a" && head !== "GIF89a") || bytes.length < 10) return null;
  return { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
}

function readWebp(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 30 || bytes.subarray(0, 4).toString("ascii") !== "RIFF" || bytes.subarray(8, 12).toString("ascii") !== "WEBP") return null;
  const chunk = bytes.subarray(12, 16).toString("ascii");
  if (chunk === "VP8X") {
    return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  }
  if (chunk === "VP8 " && bytes.length >= 30) {
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8L" && bytes.length >= 25) {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

function readSvg(bytes: Buffer): { width: number; height: number } | null {
  const text = bytes.toString("utf8").trim();
  if (!text.includes("<svg") || /<script|javascript:|on[a-z]+\s*=|<foreignObject|<iframe/i.test(text)) return null;
  const viewBox = text.match(/viewBox\s*=\s*["']\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (viewBox) return { width: Number(viewBox[1]), height: Number(viewBox[2]) };
  const width = text.match(/\bwidth\s*=\s*["']([\d.]+)/i);
  const height = text.match(/\bheight\s*=\s*["']([\d.]+)/i);
  if (!width || !height) return null;
  return { width: Number(width[1]), height: Number(height[1]) };
}

export function pickerStamps<T extends { hidden: number }>(rows: T[]): T[] {
  return rows.filter((row) => row.hidden === 0);
}

export function canDeleteStamp(reactionCount: number): boolean {
  return reactionCount === 0;
}

export function reorderIds(current: string[], next: string[]): string[] | null {
  if (next.length !== current.length || new Set(next).size !== next.length) return null;
  if (!current.every((id) => next.includes(id))) return null;
  return next;
}
