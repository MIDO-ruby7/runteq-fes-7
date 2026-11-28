import fs from "node:fs";
import path from "node:path";

/**
 * Media bytes. Local disk is the default. When R2_* is set, put/get use Cloudflare R2.
 * Video rendering still writes through writeMedia, which follows the same choice.
 */

export type ObjectStore = {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: Buffer; contentType: string } | null>;
};

function localStore(): ObjectStore {
  return {
    async put(key, body) {
      writeMedia(key, body);
    },
    async get(key) {
      const body = readMedia(key);
      return body ? { body, contentType: "application/octet-stream" } : null;
    },
  };
}

function r2Store(): ObjectStore {
  const account = process.env.R2_ACCOUNT_ID ?? "";
  const bucket = process.env.R2_BUCKET ?? "";
  const accessKey = process.env.R2_ACCESS_KEY_ID ?? "";
  const secret = process.env.R2_SECRET_ACCESS_KEY ?? "";
  const base = `https://${account}.r2.cloudflarestorage.com/${bucket}`;
  return {
    async put(key, body, contentType) {
      const response = await fetch(`${base}/${key}`, {
        method: "PUT",
        headers: {
          "Content-Type": contentType,
          Authorization: `Bearer ${accessKey}:${secret}`,
        },
        body: new Uint8Array(body),
      });
      if (!response.ok) throw new Error(`R2 put failed ${response.status}`);
    },
    async get(key) {
      const response = await fetch(`${base}/${key}`, {
        headers: { Authorization: `Bearer ${accessKey}:${secret}` },
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`R2 get failed ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      return { body: bytes, contentType: response.headers.get("content-type") ?? "application/octet-stream" };
    },
  };
}

export function objectStore(): ObjectStore {
  if (process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET) {
    return r2Store();
  }
  return localStore();
}

/** Local disk stand-in. Production uses R2 through objectStore when R2_* is set. */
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
