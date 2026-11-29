const VIDEO_KEY = /^videos\/[A-Za-z0-9._-]+$/;
const CACHE_CONTROL = "public, max-age=3600";

export type R2ByteRange = {
  offset?: number;
  length?: number;
  end?: number;
  suffix?: number;
};

/** The slice of the R2 object binding this route needs. */
export type RangedVideoObject = {
  body?: ReadableStream<Uint8Array> | null;
  size: number;
  httpEtag?: string;
  httpMetadata?: { contentType?: string };
  range?: R2ByteRange;
  writeHttpMetadata?: (headers: Headers) => void;
};

export type VideoBucket = {
  get(key: string, options?: { range?: Headers }): Promise<RangedVideoObject | null>;
  head(key: string): Promise<RangedVideoObject | null>;
};

export function videoKeyFromPath(pathname: string): string | null {
  const raw = pathname.replace(/^\/api\/media\//, "");
  let key: string;
  try {
    key = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return VIDEO_KEY.test(key) ? key : null;
}

function contentRange(object: RangedVideoObject): { start: number; end: number; length: number } {
  const range = object.range ?? {};
  if (typeof range.suffix === "number") {
    const length = Math.min(range.suffix, object.size);
    const start = Math.max(0, object.size - length);
    return { start, end: object.size - 1, length };
  }
  const start = range.offset ?? 0;
  const end = typeof range.end === "number"
    ? range.end
    : typeof range.length === "number"
      ? start + range.length - 1
      : object.size - 1;
  const length = typeof range.length === "number" ? range.length : end - start + 1;
  return { start, end, length };
}

function objectHeaders(object: RangedVideoObject): Headers {
  const headers = new Headers();
  object.writeHttpMetadata?.(headers);
  const type = object.httpMetadata?.contentType;
  if (type && !headers.has("content-type")) headers.set("Content-Type", type);
  if (object.httpEtag) headers.set("ETag", object.httpEtag);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", CACHE_CONTROL);
  return headers;
}

/**
 * Stream one intro video from R2. GET honors Range (206). HEAD uses head() and sends no body.
 * Anything other than GET or HEAD is refused. The key must be a single videos/ path segment.
 */
export async function serveRangedVideo(request: Request, bucket: VideoBucket, key: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  if (!VIDEO_KEY.test(key)) return new Response(null, { status: 404 });

  if (request.method === "HEAD") {
    const head = await bucket.head(key);
    if (!head) return new Response(null, { status: 404 });
    const headers = objectHeaders(head);
    headers.set("Content-Length", String(head.size));
    return new Response(null, { status: 200, headers });
  }

  const rangeHeader = request.headers.get("Range");
  const object = rangeHeader ? await bucket.get(key, { range: request.headers }) : await bucket.get(key);
  if (!object) return new Response(null, { status: 404 });
  const headers = objectHeaders(object);
  if (rangeHeader && object.range) {
    const span = contentRange(object);
    headers.set("Content-Range", `bytes ${span.start}-${span.end}/${object.size}`);
    headers.set("Content-Length", String(span.length));
    return new Response(object.body ?? null, { status: 206, headers });
  }
  headers.set("Content-Length", String(object.size));
  return new Response(object.body ?? null, { status: 200, headers });
}
