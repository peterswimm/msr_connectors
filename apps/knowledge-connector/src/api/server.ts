/**
 * Knowledge Connector — API server.
 *
 * Serves the OpenAPI endpoints that Microsoft 365 Copilot calls
 * to retrieve MSR Event Agent content for grounding AI responses.
 *
 * Endpoints:
 *   GET /api/search          — Search across all MSR Event Agent content
 *   GET /api/events          — Browse events
 *   GET /api/sessions        — Browse sessions / talks
 *   GET /api/people          — Find speakers and researchers
 *   GET /api/publications    — Browse publications
 *   GET /api/projects        — Browse research projects
 *   GET /api/videos          — Browse event videos
 *   GET /api/health          — Health check
 *   GET /api/openapi.yaml    — OpenAPI specification (YAML)
 *   GET /docs                — Swagger UI explorer
 */
import express from "express";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { AgentApiClient } from "@msr-connectors/agent-api-client";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const openapiYaml = readFileSync(resolve(__dirname, "../../appPackage/openapi.yaml"), "utf-8");

const app = express();
const port = parseInt(process.env.PORT ?? "8080", 10);
const DATA_API_URL = process.env.DATA_API_URL ?? "http://localhost:7071";

const client = new AgentApiClient({ baseUrl: DATA_API_URL });

/**
 * Proxy a request to the MSR Event Agent API, with error handling.
 * Used for the /api/search endpoint which has no typed client method.
 */
async function proxyToDataApi(path: string, query: Record<string, string> = {}): Promise<unknown> {
  const url = new URL(path, DATA_API_URL);
  for (const [key, value] of Object.entries(query)) {
    if (value) url.searchParams.set(key, value);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Event Agent API returned ${res.status}: ${res.statusText}`);
  }
  return res.json();
}

/* ── Search ───────────────────────────────────────────────── */

app.get("/api/search", async (req, res) => {
  try {
    const { query, type, limit } = req.query as Record<string, string>;
    if (!query) {
      res.status(400).json({ error: "query parameter is required" });
      return;
    }

    const data = await proxyToDataApi("/v1/search", {
      q: query,
      type: type ?? "all",
      limit: limit ?? "10",
    });

    res.json(data);
  } catch (err) {
    console.error("[search]", err);
    res.status(502).json({ error: "Failed to search content" });
  }
});

/* ── Events ───────────────────────────────────────────────── */

app.get("/api/events", async (req, res) => {
  try {
    const { q, limit } = req.query as Record<string, string>;
    const data = await client.getEvents({
      q: q || undefined,
      limit: limit ? parseInt(limit, 10) : 10,
    });
    res.json(data);
  } catch (err) {
    console.error("[events]", err);
    res.status(502).json({ error: "Failed to fetch events" });
  }
});

/* ── Sessions ─────────────────────────────────────────────── */

app.get("/api/sessions", async (req, res) => {
  try {
    const { q, limit } = req.query as Record<string, string>;
    const data = await client.getSessions({
      q: q || undefined,
      limit: limit ? parseInt(limit, 10) : 10,
    });
    res.json(data);
  } catch (err) {
    console.error("[sessions]", err);
    res.status(502).json({ error: "Failed to fetch sessions" });
  }
});

/* ── People ───────────────────────────────────────────────── */

app.get("/api/people", async (req, res) => {
  try {
    const { q, limit } = req.query as Record<string, string>;
    const data = await client.getPeople({
      q: q || undefined,
      limit: limit ? parseInt(limit, 10) : 10,
    });
    res.json(data);
  } catch (err) {
    console.error("[people]", err);
    res.status(502).json({ error: "Failed to fetch people" });
  }
});

/* ── Publications ─────────────────────────────────────────── */

app.get("/api/publications", async (req, res) => {
  try {
    const { q, limit } = req.query as Record<string, string>;
    const data = await client.getPublications({
      q: q || undefined,
      limit: limit ? parseInt(limit, 10) : 10,
    });
    res.json(data);
  } catch (err) {
    console.error("[publications]", err);
    res.status(502).json({ error: "Failed to fetch publications" });
  }
});

/* ── Projects ─────────────────────────────────────────────── */

app.get("/api/projects", async (req, res) => {
  try {
    const { q, limit } = req.query as Record<string, string>;
    const data = await client.getProjects({
      q: q || undefined,
      limit: limit ? parseInt(limit, 10) : 10,
    });
    res.json(data);
  } catch (err) {
    console.error("[projects]", err);
    res.status(502).json({ error: "Failed to fetch projects" });
  }
});

/* ── Videos ───────────────────────────────────────────────── */

app.get("/api/videos", async (req, res) => {
  try {
    const { q, limit } = req.query as Record<string, string>;
    const data = await client.getVideos({
      q: q || undefined,
      limit: limit ? parseInt(limit, 10) : 10,
    });
    res.json(data);
  } catch (err) {
    console.error("[videos]", err);
    res.status(502).json({ error: "Failed to fetch videos" });
  }
});

/* ── Health ───────────────────────────────────────────────── */

app.get("/api/health", (_req, res) => {
  res.json({
    status: "healthy",
    app: "knowledge-connector",
    timestamp: new Date().toISOString(),
    dataApi: DATA_API_URL,
  });
});

/* ── OpenAPI spec ─────────────────────────────────────────── */

app.get("/api/openapi.yaml", (_req, res) => {
  res.setHeader("Content-Type", "text/yaml");
  res.send(openapiYaml);
});

/* ── Swagger UI ──────────────────────────────────────────── */

app.get("/docs", (_req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Knowledge Connector — API Explorer</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.21.0/swagger-ui.css" />
  <style>
    .swagger-ui .topbar { display: none; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.21.0/swagger-ui-bundle.js"></script>
  <script>
    SwaggerUIBundle({
      url: "/api/openapi.yaml",
      dom_id: "#swagger-ui",
      presets: [
        SwaggerUIBundle.presets.apis,
        SwaggerUIBundle.SwaggerUIStandalonePreset,
      ],
      layout: "BaseLayout",
    });
  </script>
</body>
</html>`);
});

/* ── Start ────────────────────────────────────────────────── */

app.listen(port, () => {
  console.log(`[Knowledge Connector] Listening on port ${port}`);
  console.log(`  Event Agent API: ${DATA_API_URL}`);
  console.log(`  Endpoints:`);
  console.log(`    GET /api/search?query=...`);
  console.log(`    GET /api/events`);
  console.log(`    GET /api/sessions`);
  console.log(`    GET /api/people`);
  console.log(`    GET /api/publications`);
  console.log(`    GET /api/projects`);
  console.log(`    GET /api/videos`);
  console.log(`    GET /api/health`);
  console.log(`    GET /api/openapi.yaml`);
  console.log(`    GET /docs (Swagger UI)`);
});
