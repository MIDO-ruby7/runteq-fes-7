import sharp from "sharp";

/** Center-crop to a 512px square and encode WebP. Used by Node and tests. */
export async function squareWebp(bytes: Uint8Array): Promise<Uint8Array> {
  const out = await sharp(bytes)
    .rotate()
    .resize(512, 512, { fit: "cover", position: "centre" })
    .webp({ quality: 86 })
    .toBuffer();
  return new Uint8Array(out);
}

export async function iconPayload(bytes: Uint8Array, _mime: string): Promise<{ body: Uint8Array; contentType: string; ext: string }> {
  const body = await squareWebp(bytes);
  return { body, contentType: "image/webp", ext: "webp" };
}
