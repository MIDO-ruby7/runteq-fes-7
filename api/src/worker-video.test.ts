import { describe, expect, it, vi } from "vitest";
import worker from "./worker";

describe("worker video route", () => {
  it("serves /api/media/videos from the R2 binding with range", async () => {
    const get = vi.fn(async () => ({
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("abcd"));
          controller.close();
        },
      }),
      size: 8,
      httpEtag: "\"etag\"",
      httpMetadata: { contentType: "video/mp4" },
      range: { offset: 0, length: 4 },
    }));
    const response = await worker.fetch(
      new Request("https://fes.example/api/media/videos/fes.mp4", { headers: { Range: "bytes=0-3" } }),
      { MEDIA: { get, head: vi.fn() } },
    );
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe("bytes 0-3/8");
    expect(await response.text()).toBe("abcd");
  });

  it("does not stream a key outside videos/", async () => {
    const get = vi.fn();
    const response = await worker.fetch(
      new Request("https://fes.example/api/media/videos/nested/fes.mp4"),
      { MEDIA: { get, head: vi.fn() } },
    );
    expect(response.status).toBe(404);
    expect(get).not.toHaveBeenCalled();
  });
});
