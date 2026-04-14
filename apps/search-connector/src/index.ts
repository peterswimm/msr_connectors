/**
 * MSR API Copilot Search Connector — Main entry point.
 *
 * A Microsoft Graph connector that indexes MSR Event Agent content
 * (events, sessions, people, publications, projects, videos) for
 * Microsoft Search and Microsoft 365 Copilot.
 *
 * Usage:
 *   npm run schema:create   # Create the connection + schema in Graph
 *   npm run ingest           # Push content items to the connection
 *   npm run schema:delete    # Tear down the connection
 */

export { MSR_API_CONTENT_SCHEMA, getConnectionConfig } from "./schema/msr-schema.js";
export {
  buildEventContent,
  buildSessionContent,
  buildPersonContent,
  buildPublicationContent,
  buildProjectContent,
  buildVideoContent,
  buildSummaryItem,
} from "./ingestion/content-builder.js";

// If run directly, show help
const isMain =
  process.argv[1]?.endsWith("index.ts") ||
  process.argv[1]?.endsWith("index.js");

if (isMain) {
  console.log(`
MSR API Copilot Search Connector
==================================
Commands:
  npm run schema:create    Create Graph connection and schema
  npm run schema:delete    Delete Graph connection
  npm run ingest           Index MSR Event Agent content into the connection
  npm run dev              Start dev server with Swagger UI at /docs

Environment:
  CONNECTION_ID:   ${process.env.CONNECTION_ID ?? "(not set)"}
  DATA_API_URL:    ${process.env.DATA_API_URL ?? "(not set)"}
  AZURE_TENANT_ID: ${process.env.AZURE_TENANT_ID ? "✓" : "✗"}
  AZURE_CLIENT_ID: ${process.env.AZURE_CLIENT_ID ? "✓" : "✗"}
`);
}
