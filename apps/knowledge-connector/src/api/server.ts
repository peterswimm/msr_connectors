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
 */
import express from "express";
import { AgentApiClient } from "@msr-connectors/agent-api-client";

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
});
