import { serve } from "@hono/node-server";
import { createPublicApiApp } from "./public-api.js";

const port = Number(process.env.PORT ?? 8787);
const app = createPublicApiApp();

serve(
  {
    fetch: app.fetch,
    port
  },
  (info) => {
    console.log(`N3 public API listening on http://localhost:${info.port}`);
  }
);
