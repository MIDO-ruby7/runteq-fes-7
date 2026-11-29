import { createHash, createHmac } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Media bytes. Local disk is the default. When R2_* is set, put/get use Cloudflare R2 (SigV4).
 * ffmpeg still writes the finished file with writeMedia, which stays on local disk.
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

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

export function signR2Request(input: {
  method: string;
  account: string;
  bucket: string;
  key: string;
  accessKey: string;
  secret: string;
  body: Buffer;
  contentType?: string;
  now?: Date;
}): { url: string; headers: Record<string, string> } {
  const now = input.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const host = `${input.account}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${[input.bucket, ...input.key.split("/")].map(encodeURIComponent).join("/")}`;
  const payloadHash = sha256Hex(input.body);
  const headerPairs: [string, string][] = [
    ["host", host],
    ["x-amz-content-sha256", payloadHash],
    ["x-amz-date", amzDate],
  ];
  if (input.contentType) headerPairs.push(["content-type", input.contentType]);
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));
  const canonicalHeaders = headerPairs.map(([name, value]) => `${name}:${value}\n`).join("");
  const signedHeaders = headerPairs.map(([name]) => name).join(";");
  const canonicalRequest = [input.method, canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, sha256Hex(canonicalRequest)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${input.secret}`, dateStamp), "auto"), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  const headers: Record<string, string> = {
    Authorization: `AWS4-HMAC-SHA256 Credential=${input.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
  };
  if (input.contentType) headers["Content-Type"] = input.contentType;
  return { url: `https://${host}${canonicalUri}`, headers };
}

function r2Store(): ObjectStore {
  const account = process.env.R2_ACCOUNT_ID ?? "";
  const bucket = process.env.R2_BUCKET ?? "";
  const accessKey = process.env.R2_ACCESS_KEY_ID ?? "";
  const secret = process.env.R2_SECRET_ACCESS_KEY ?? "";
  return {
    async put(key, body, contentType) {
      const signed = signR2Request({ method: "PUT", account, bucket, key, accessKey, secret, body, contentType });
      const response = await fetch(signed.url, { method: "PUT", headers: signed.headers, body: new Uint8Array(body) });
      if (!response.ok) throw new Error(`R2 put failed ${response.status}`);
    },
    async get(key) {
      const signed = signR2Request({ method: "GET", account, bucket, key, accessKey, secret, body: Buffer.alloc(0) });
      const response = await fetch(signed.url, { headers: signed.headers });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`R2 get failed ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      return { body: bytes, contentType: response.headers.get("content-type") ?? "application/octet-stream" };
    },
  };
}

export type MediaBucket = {
  put(key: string, value: Uint8Array | ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null>;
};

let mediaBucket: MediaBucket | null = null;

export function setMediaBucket(bucket: MediaBucket | null) {
  mediaBucket = bucket;
}

function bindingStore(bucket: MediaBucket): ObjectStore {
  return {
    async put(key, body, contentType) {
      await bucket.put(key, new Uint8Array(body), { httpMetadata: { contentType } });
    },
    async get(key) {
      const object = await bucket.get(key);
      if (!object) return null;
      return {
        body: Buffer.from(await object.arrayBuffer()),
        contentType: object.httpMetadata?.contentType ?? "application/octet-stream",
      };
    },
  };
}

export function objectStore(): ObjectStore {
  if (mediaBucket) return bindingStore(mediaBucket);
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
