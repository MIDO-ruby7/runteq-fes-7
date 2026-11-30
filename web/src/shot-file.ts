import { fitLongEdge } from "../../src/lib/shot-fit";

export { fitLongEdge };

/** Resize a screenshot in the browser. Aspect is kept. Icons stay on their own 512px path. */
export async function compressShotFile(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  const bitmap = await createImageBitmap(file);
  const next = fitLongEdge(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = next.width;
  canvas.height = next.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, next.width, next.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.8));
  const ready = blob ?? await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!ready) return file;
  const type = ready.type || "image/jpeg";
  return new File([ready], type === "image/webp" ? "shot.webp" : "shot.jpg", { type });
}
