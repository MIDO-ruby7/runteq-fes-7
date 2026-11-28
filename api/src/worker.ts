import { createApp } from "./festival";

const app = createApp();

export default {
  fetch(request: Request, env: { ASSETS?: { fetch: (request: Request) => Promise<Response> } }) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return app.fetch(request);
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("not found", { status: 404 });
  },
};
