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
