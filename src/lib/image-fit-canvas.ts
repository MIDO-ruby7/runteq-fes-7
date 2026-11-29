const ICON_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

function extensionFor(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  return "jpg";
}

/** Keep a validated icon when the Worker cannot crop it. */
export function iconWithoutCanvas(bytes: Uint8Array, mime: string): { body: Uint8Array; contentType: string; ext: string } {
  if (!ICON_TYPES.includes(mime as (typeof ICON_TYPES)[number])) {
    throw new Error("アイコンはPNG、JPEG、WebP、GIFにしてください。");
  }
  if (bytes.byteLength === 0 || bytes.byteLength > 1_500_000) {
    throw new Error("この環境では1.5MBまでの画像をそのまま保存できます。");
  }
  return { body: bytes, contentType: mime, ext: extensionFor(mime) };
}

/** Center-crop to a 512px square WebP. Used inside the Worker, where sharp is not bundled. */
export async function squareWebp(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof OffscreenCanvas !== "function" || typeof createImageBitmap !== "function") {
    throw new Error("この環境ではアイコンを正方形にできません。");
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const bitmap = await createImageBitmap(new Blob([copy.buffer]));
  const canvas = new OffscreenCanvas(512, 512);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("アイコンを処理できません。");
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, 512, 512);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.86 });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function iconPayload(bytes: Uint8Array, mime: string): Promise<{ body: Uint8Array; contentType: string; ext: string }> {
  try {
    const body = await squareWebp(bytes);
    return { body, contentType: "image/webp", ext: "webp" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("正方形にできません")) throw error;
    return iconWithoutCanvas(bytes, mime);
  }
}
