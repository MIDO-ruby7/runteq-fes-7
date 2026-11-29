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
