/**
 * Generates the OpenAPI 3.0 spec for the search connector dev server.
 *
 * The spec is built programmatically so it stays in sync with the
 * actual connection config and schema definitions.
 */
import { getConnectionConfig, MSR_API_CONTENT_SCHEMA } from "./schema/msr-schema.js";

export function generateOpenApiSpec(port: number | string) {
  const config = getConnectionConfig();

  return {
    openapi: "3.0.3",
    info: {
      title: "MSR Search Connector — Dev API",
      version: "0.1.0",
      description:
        "Admin and diagnostic endpoints for the MSR Event Agent Graph connector. " +
        "Use these during local development to inspect the connection configuration " +
        "and registered schema without calling Microsoft Graph directly.",
    },
    servers: [{ url: `http://localhost:${port}`, description: "Local dev server" }],
    paths: {
      "/health": {
        get: {
          operationId: "healthCheck",
          summary: "Health check",
          description: "Returns a simple health status indicating the dev server is running.",
          tags: ["Health"],
          responses: {
            "200": {
              description: "Server is healthy",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/HealthResponse" },
                },
              },
            },
          },
        },
      },
      "/admin/status": {
        get: {
          operationId: "getAdminStatus",
          summary: "Connection config & env check",
          description:
            "Returns the resolved connection configuration and indicates which " +
            "required environment variables are set.",
          tags: ["Admin"],
          responses: {
            "200": {
              description: "Current connection config and env var status",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/StatusResponse" },
                },
              },
            },
          },
        },
      },
      "/admin/schema": {
        get: {
          operationId: "getAdminSchema",
          summary: "Graph connector schema",
          description: "Returns the MSR_API_CONTENT_SCHEMA and connection config registered with Microsoft Graph.",
          tags: ["Admin"],
          responses: {
            "200": {
              description: "Schema and connection configuration",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/SchemaResponse" },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        HealthResponse: {
          type: "object",
          properties: {
            status: { type: "string", example: "ok" },
            uptime: { type: "number", description: "Process uptime in seconds" },
          },
          required: ["status", "uptime"],
        },
        StatusResponse: {
          type: "object",
          properties: {
            connectionConfig: {
              type: "object",
              properties: {
                id: { type: "string", example: config.id },
                name: { type: "string", example: config.name },
                description: { type: "string" },
                contentCategory: { type: "string" },
              },
            },
            env: {
              type: "object",
              description: "Shows whether each required env var is set (true/false).",
              additionalProperties: { type: "boolean" },
            },
          },
          required: ["connectionConfig", "env"],
        },
        SchemaResponse: {
          type: "object",
          properties: {
            connectionConfig: {
              type: "object",
              properties: {
                id: { type: "string" },
                name: { type: "string" },
              },
            },
            schemaPropertyCount: { type: "integer", example: MSR_API_CONTENT_SCHEMA.length },
            schema: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  type: { type: "string" },
                  isSearchable: { type: "boolean" },
                  isRetrievable: { type: "boolean" },
                  isQueryable: { type: "boolean" },
                },
              },
            },
          },
          required: ["connectionConfig", "schemaPropertyCount", "schema"],
        },
      },
    },
  };
}
