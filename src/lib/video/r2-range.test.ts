import { describe, expect, it, vi } from "vitest";
import { serveRangedVideo, videoKeyFromPath, type RangedVideoObject, type VideoBucket } from "./r2-range";

function stream(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

function object(extra: Partial<RangedVideoObject> = {}): RangedVideoObject {
  return {
    body: stream("0123456789"),
    size: 10,
    httpEtag: "\"abc\"",
    httpMetadata: { contentType: "video/mp4" },
    ...extra,
  };
}

function bucket(found: RangedVideoObject | null = object()): VideoBucket & { get: ReturnType<typeof vi.fn>; head: ReturnType<typeof vi.fn> } {
  return {
    get: vi.fn(async () => found),
    head: vi.fn(async () => found ? { ...found, body: null } : null),
  };
}

describe("video keys", () => {
  it("accepts a single videos/ segment and rejects anything else", () => {
    expect(videoKeyFromPath("/api/media/videos/fes.mp4")).toBe("videos/fes.mp4");
    expect(videoKeyFromPath("/api/media/videos/FES_01.webm")).toBe("videos/FES_01.webm");
    expect(videoKeyFromPath("/api/media/videos/a/b.mp4")).toBeNull();
    expect(videoKeyFromPath("/api/media/videos/../secret")).toBeNull();
    expect(videoKeyFromPath("/api/media/shots/a.png")).toBeNull();
    expect(videoKeyFromPath("/api/media/videos/%")).toBeNull();
  });
});

describe("ranged video responses", () => {
  it("streams a full object as 200 with accept-ranges, etag, and type", async () => {
    const media = bucket();
    const response = await serveRangedVideo(new Request("https://fes.example/api/media/videos/fes.mp4"), media, "videos/fes.mp4");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("video/mp4");
    expect(response.headers.get("ETag")).toBe("\"abc\"");
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(response.headers.get("Content-Length")).toBe("10");
    expect(response.headers.get("Content-Range")).toBeNull();
    expect(await response.text()).toBe("0123456789");
    expect(media.head).not.toHaveBeenCalled();
    expect(media.get).toHaveBeenCalledOnce();
  });

  it("answers a range with 206 and content-range", async () => {
    const media = bucket(object({ range: { offset: 2, length: 4 } }));
    const response = await serveRangedVideo(
      new Request("https://fes.example/api/media/videos/fes.mp4", { headers: { Range: "bytes=2-5" } }),
      media,
      "videos/fes.mp4",
    );
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe("bytes 2-5/10");
    expect(response.headers.get("Content-Length")).toBe("4");
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    const passed = media.get.mock.calls[0]?.[1] as { range: Headers };
    expect(passed.range.get("range")).toBe("bytes=2-5");
  });

  it("returns 200 and the whole file when the request has no Range header", async () => {
    const media = bucket(object({ range: { offset: 0, length: 10 } }));
    const response = await serveRangedVideo(new Request("https://fes.example/api/media/videos/fes.mp4"), media, "videos/fes.mp4");
    expect(response.status).toBe(200);
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("Content-Range")).toBeNull();
    expect(response.headers.get("Content-Length")).toBe("10");
    expect(await response.text()).toBe("0123456789");
    expect(media.get).toHaveBeenCalledWith("videos/fes.mp4");
  });

  it("uses a suffix range when R2 reports one", async () => {
    const media = bucket(object({ range: { suffix: 3 } }));
    const response = await serveRangedVideo(
      new Request("https://fes.example/api/media/videos/fes.mp4", { headers: { Range: "bytes=-3" } }),
      media,
      "videos/fes.mp4",
    );
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe("bytes 7-9/10");
    expect(response.headers.get("Content-Length")).toBe("3");
  });

  it("answers HEAD from head() and does not download the body", async () => {
    const media = bucket();
    const response = await serveRangedVideo(
      new Request("https://fes.example/api/media/videos/fes.mp4", { method: "HEAD" }),
      media,
      "videos/fes.mp4",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Length")).toBe("10");
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("ETag")).toBe("\"abc\"");
    expect(await response.text()).toBe("");
    expect(media.get).not.toHaveBeenCalled();
    expect(media.head).toHaveBeenCalledWith("videos/fes.mp4");
  });

  it("refuses other methods and missing or illegal keys", async () => {
    const media = bucket();
    const posted = await serveRangedVideo(
      new Request("https://fes.example/api/media/videos/fes.mp4", { method: "POST" }),
      media,
      "videos/fes.mp4",
    );
    expect(posted.status).toBe(405);
    expect(posted.headers.get("Allow")).toBe("GET, HEAD");
    const missing = await serveRangedVideo(new Request("https://fes.example/api/media/videos/nope.mp4"), bucket(null), "videos/nope.mp4");
    expect(missing.status).toBe(404);
    const illegal = await serveRangedVideo(new Request("https://fes.example/api/media/videos/a/b.mp4"), media, "videos/a/b.mp4");
    expect(illegal.status).toBe(404);
    expect(media.get).not.toHaveBeenCalled();
  });
});
