import { createApp } from "./festival";
import { bindWorkerEnv } from "../../src/lib/runtime";
import { db } from "../../src/lib/db/client";
import { markRenderWaiting } from "../../src/lib/video/queue";
import { deleteContacts } from "../../src/lib/contacts";

const app = createApp();

type WorkerEnv = Record<string, unknown> & {
  ASSETS?: { fetch: (request: Request) => Promise<Response> };
};

function applyEnv(env: WorkerEnv) {
  bindWorkerEnv(env);
}

export default {
  async fetch(request: Request, env: WorkerEnv) {
    applyEnv(env);
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return app.fetch(request);
    if (env.ASSETS) return env.ASSETS.fetch(request);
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
