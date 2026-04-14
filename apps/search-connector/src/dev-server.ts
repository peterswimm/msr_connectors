/**
 * Lightweight Express dev server for the MSR Search Connector.
 *
 * Provides interactive Swagger UI at /docs and admin/diagnostic endpoints
 * so developers can inspect the Graph connector configuration locally
 * without calling Microsoft Graph.
 *
 * Start: npm run dev
 */
import express from "express";
import { getConnectionConfig, MSR_API_CONTENT_SCHEMA } from "./schema/msr-schema.js";
import { generateOpenApiSpec } from "./openapi-spec.js";

const PORT = process.env.PORT ?? 8081;
const app = express();

// ── Health ──────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

// ── Admin endpoints ─────────────────────────────────────────────────
app.get("/admin/status", (_req, res) => {
  const config = getConnectionConfig();
  res.json({
    connectionConfig: config,
    env: {
      CONNECTION_ID: !!process.env.CONNECTION_ID,
      CONNECTION_NAME: !!process.env.CONNECTION_NAME,
      DATA_API_URL: !!process.env.DATA_API_URL,
      AZURE_TENANT_ID: !!process.env.AZURE_TENANT_ID,
      AZURE_CLIENT_ID: !!process.env.AZURE_CLIENT_ID,
      AZURE_CLIENT_SECRET: !!process.env.AZURE_CLIENT_SECRET,
    },
  });
});

app.get("/admin/schema", (_req, res) => {
  const config = getConnectionConfig();
  res.json({
    connectionConfig: { id: config.id, name: config.name },
    schemaPropertyCount: MSR_API_CONTENT_SCHEMA.length,
    schema: MSR_API_CONTENT_SCHEMA,
  });
});

// ── OpenAPI spec ────────────────────────────────────────────────────
app.get("/api/openapi.json", (_req, res) => {
  res.json(generateOpenApiSpec(PORT));
});

// ── Swagger UI (CDN-based, no npm dependency) ───────────────────────
app.get("/docs", (_req, res) => {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Search Connector — Dev Tools</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.21.0/swagger-ui.css" />
  <style>
    body { margin: 0; background: #fafafa; }
    .swagger-ui .topbar { display: none; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.21.0/swagger-ui-bundle.js"></script>
  <script>
    SwaggerUIBundle({
      url: "/api/openapi.json",
      dom_id: "#swagger-ui",
      presets: [SwaggerUIBundle.presets.apis, SwaggerUIBundle.SwaggerUIStandalonePreset],
      layout: "BaseLayout",
    });
  </script>
</body>
</html>`;
  res.type("html").send(html);
});

// ── Start ───────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
Search Connector — Dev Server
================================
  Swagger UI:   http://localhost:${PORT}/docs
  OpenAPI spec: http://localhost:${PORT}/api/openapi.json
  Health:       http://localhost:${PORT}/health
  Admin status: http://localhost:${PORT}/admin/status
  Admin schema: http://localhost:${PORT}/admin/schema
`);
});

export { app };
