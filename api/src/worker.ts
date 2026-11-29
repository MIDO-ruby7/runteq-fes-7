import { createApp } from "./festival";
import { bindWorkerEnv } from "../../src/lib/runtime";
import { db } from "../../src/lib/db/client";
import { markRenderWaiting } from "../../src/lib/video/queue";
import { deleteContacts } from "../../src/lib/contacts";
import { serveRangedVideo, videoKeyFromPath, type VideoBucket } from "../../src/lib/video/r2-range";

const app = createApp();

type WorkerEnv = Record<string, unknown> & {
  ASSETS?: { fetch: (request: Request) => Promise<Response> };
};

function applyEnv(env: WorkerEnv) {
  bindWorkerEnv(env);
}

function isVideoBucket(value: unknown): value is VideoBucket {
  return Boolean(value) && typeof value === "object" && typeof (value as VideoBucket).get === "function" && typeof (value as VideoBucket).head === "function";
}

export default {
  async fetch(request: Request, env: WorkerEnv) {
    applyEnv(env);
    const url = new URL(request.url);
    if (/^\/videos\/explainer-[a-f0-9]{12}\.mp4$/.test(url.pathname) && env.ASSETS) {
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      headers.set("Accept-Ranges", "bytes");
      return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
    }
    if (url.pathname.startsWith("/api/media/videos") && isVideoBucket(env.MEDIA)) {
      const key = videoKeyFromPath(url.pathname);
      if (!key) return new Response(null, { status: 404 });
      return serveRangedVideo(request, env.MEDIA, key);
    }
    if (url.pathname.startsWith("/api/")) return app.fetch(request);
    if (env.ASSETS) {
      const asset = await env.ASSETS.fetch(request);
      const type = asset.headers.get("content-type") ?? "";
      if (!type.includes("text/html")) return asset;
      const headers = new Headers(asset.headers);
      headers.set(
        "Content-Security-Policy",
        "frame-src https://www.youtube-nocookie.com; img-src 'self' data: blob: https://i.ytimg.com https://avatars.githubusercontent.com",
      );
      return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
    }
    return new Response("not found", { status: 404 });
  },
  async scheduled(_event: unknown, env: WorkerEnv) {
    applyEnv(env);
    await deleteContacts(await db(), { now: new Date() });
  },
  async queue(batch: { messages: { body: unknown }[] }, env: WorkerEnv) {
    applyEnv(env);
    const database = await db();
    for (const message of batch.messages) {
      const body = message.body as { jobId?: string };
      if (body?.jobId) await markRenderWaiting(database, body.jobId);
    }
  },
};
