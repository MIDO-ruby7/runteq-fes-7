import fs from "node:fs";
import path from "node:path";

/** Local disk stand-in. Production should swap this for Vercel Blob or S3. */
export function mediaRoot(): string {
  const root = path.join(process.cwd(), "data", "media");
  fs.mkdirSync(root, { recursive: true });
  return root;
}

export function mediaPath(...parts: string[]): string {
  const root = mediaRoot();
  const target = path.resolve(root, ...parts);
  if (!target.startsWith(root)) throw new Error("invalid media path");
  return target;
}

export function writeMedia(relative: string, data: Buffer): string {
  const target = mediaPath(relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, data);
  return relative.replaceAll("\\", "/");
}

export function readMedia(relative: string): Buffer | null {
  const target = mediaPath(relative);
  if (!fs.existsSync(target)) return null;
  return fs.readFileSync(target);
}
