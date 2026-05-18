import { Hono } from "hono";

const apiVersion = "v1";

function normalizeUpstreamUrl(raw: string | undefined) {
  const fallback = "http://127.0.0.1:3000";
  const base = (raw ?? fallback).replace(/\/$/, "");
  return `${base}/api/${apiVersion}`;
}

function toHeaders(headers: Headers) {
  const nextHeaders = new Headers(headers);
  nextHeaders.set("x-n3-api-version", apiVersion);
  return nextHeaders;
}

export function createPublicApiApp() {
  const app = new Hono();
  const upstreamBase = normalizeUpstreamUrl(process.env.PUBLIC_API_UPSTREAM);

  app.use("*", async (c, next) => {
    c.header("x-n3-api-version", apiVersion);
    await next();
  });

  app.get("/health", (c) => {
    return c.json({
      data: {
        status: "ok",
        version: apiVersion
      }
    });
  });

  app.all("/api/dashboard/*", (c) => {
    return c.json(
      {
        error: {
          code: "not_found",
          message: "Not found."
        }
      },
      404
    );
  });

  app.all(`/api/${apiVersion}/*`, async (c) => {
    const upstreamPath = c.req.path.replace(`/api/${apiVersion}`, "");
    const target = `${upstreamBase}${upstreamPath}${c.req.url.includes("?") ? `?${c.req.url.split("?")[1]}` : ""}`;
    const method = c.req.method;
    const incomingHeaders = c.req.raw.headers;
    const body = method === "GET" || method === "HEAD" ? undefined : c.req.raw.body;

    const response = await fetch(target, {
      method,
      headers: incomingHeaders,
      body,
      redirect: "manual"
    });

    return new Response(response.body, {
      status: response.status,
      headers: toHeaders(response.headers)
    });
  });

  app.all("*", (c) => {
    return c.json(
      {
        error: {
          code: "not_found",
          message: "Not found."
        }
      },
      404
    );
  });

  return app;
}
