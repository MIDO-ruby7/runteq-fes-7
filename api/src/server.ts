import { serve } from "@hono/node-server";
import { createApp } from "./festival";

const port = Number(process.env.API_PORT || 43124);
serve({ fetch: createApp().fetch, port, hostname: "0.0.0.0" }, () => {
  console.log(`api http://127.0.0.1:${port}`);
});
