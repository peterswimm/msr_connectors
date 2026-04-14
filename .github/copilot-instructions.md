# MSR Connectors — AI Assistant Context

Microsoft 365 Copilot connectors that index MSR Event Agent API content (events, sessions, people, publications, projects, videos) into Microsoft Search and serve it to Copilot via a knowledge plugin.

## Build & Test

```bash
npm install                # Install all workspaces
npm run build              # TypeScript compilation (all workspaces)
npm run typecheck           # Type-check without emitting
npm run test               # Vitest across all workspaces
npm run lint               # ESLint (.ts files)
npm run lint:fix           # ESLint with auto-fix
npm run validate           # 18-check connector validation (schema, manifests, cross-connector)
npm run validate:ci        # Same but warnings are failures
npm run clean              # Remove dist/ and node_modules

# Per-workspace commands
npm run dev -w apps/search-connector       # Dev server at http://localhost:8081/docs
npm run dev -w apps/knowledge-connector    # Dev server at http://localhost:8080/docs
npm run ingest -w apps/search-connector    # Push content to Graph connection
npm run schema:create -w apps/search-connector   # Create Graph connection + schema
npm run schema:delete -w apps/search-connector   # Delete Graph connection

# Single test file
npx vitest run packages/agent-api-client/__tests__/client.test.ts
```

## Architecture

npm workspaces monorepo:

```
packages/
  graph-connector-core/    → Graph client, throttle, semaphore, payload check
  agent-api-client/        → Typed HTTP client for MSR Event Agent API
apps/
  search-connector/        → Graph external connector (schema + ingestion)
  knowledge-connector/     → Express proxy server + M365 Copilot plugin
scripts/
  validate-connectors.ts   → Pre-flight validation (18 checks)
```

Dependency graph:

```
search-connector ──→ graph-connector-core ──→ @azure/identity
                 ──→ agent-api-client          @microsoft/microsoft-graph-client

knowledge-connector ──→ agent-api-client
```

Workspace packages are referenced as `@msr-connectors/*` with `"*"` version in `package.json`.

## Key Conventions

- **TypeScript strict mode**, target ES2022, `module: "Node16"`, `moduleResolution: "Node16"`
- **ESM modules** — all packages use `"type": "module"`, imports end in `.js`
- **npm workspaces** — dependencies declared per package, hoisted to root
- **Node ≥ 20** required (`engines` in root `package.json`)
- **No runtime dependencies** in `agent-api-client` — uses native `fetch`
- **`DefaultAzureCredential` only** — no API keys or connection strings in code
- **Unused vars** with `_` prefix are allowed (`argsIgnorePattern: "^_"`)
- **`@typescript-eslint/no-explicit-any`** is `warn` (not error)
- **Tests** live in `__tests__/` dirs within each package, use vitest
- **Vitest workspace** config at root discovers `packages/*/vitest.config.ts`, `apps/*/vitest.config.ts`, `scripts/vitest.config.ts`

Import pattern for workspace packages:

```typescript
import { createGraphClient, throttledRequest } from "@msr-connectors/graph-connector-core";
import { AgentApiClient } from "@msr-connectors/agent-api-client";
import type { MsrEvent } from "@msr-connectors/agent-api-client";
```

Error handling pattern in knowledge connector endpoints:

```typescript
app.get("/api/events", async (req, res) => {
  try {
    const data = await client.getEvents({ /* params */ });
    res.json(data);
  } catch (err) {
    console.error("[events]", err);
    res.status(502).json({ error: "Failed to fetch events" });
  }
});
```

## Search Connector

Indexes MSR content into Microsoft Graph as external items for Microsoft Search and Copilot.

| Key file | Purpose |
|---|---|
| `src/schema/msr-schema.ts` | Single source of truth — 19 schema properties, connection config |
| `src/schema/create-connection.ts` | Creates Graph external connection + registers schema |
| `src/schema/delete-connection.ts` | Deletes Graph external connection |
| `src/ingestion/content-builder.ts` | One builder function per content type (6 types + summary) |
| `src/ingestion/run-ingestion.ts` | Fetches from agent API → transforms → pushes to Graph |
| `src/dev-server.ts` | Express dev server with Swagger UI at `/docs` |
| `src/index.ts` | Package exports + CLI help |

Schema properties (19 total):
- **Common (7):** `contentType`, `title`, `description`, `url`, `iconUrl`, `lastModifiedDateTime`, `createdBy`
- **Event (3):** `startDate`, `endDate`, `location`
- **Session (2):** `speakers`, `startTime`
- **Person (3):** `personName`, `role`, `researchAreas`
- **Publication (2):** `authors`, `publicationDate`
- **Shared (2):** `tags`, `status`

Content types distinguished by `contentType` property: `event`, `session`, `person`, `publication`, `project`, `video`.

Ingestion pipeline:
1. `AgentApiClient` fetches up to 500 items per content type from `DATA_API_URL`
2. Content builders produce text content strings for each item
3. A pre-computed summary item aggregates counts for Copilot
4. `checkPayloadSize()` validates each item < 4 MB
5. Items pushed via `PUT /external/connections/{id}/items/{itemId}` with semaphore-controlled concurrency
6. `throttledRequest()` retries on HTTP 429 with exponential backoff

All items have ACL `everyone:grant` (tenant-wide access).

## Knowledge Connector

Express server that proxies MSR Event Agent API endpoints for M365 Copilot grounding.

| Key file | Purpose |
|---|---|
| `src/api/server.ts` | Express routes — 1:1 proxy to agent API endpoints |
| `appPackage/declarativeAgent.json` | M365 declarative agent manifest (v1.3) |
| `appPackage/api-plugin.json` | API plugin definition — references `openapi.yaml` |
| `appPackage/openapi.yaml` | OpenAPI spec — Copilot-facing contract |

Endpoints:
- `GET /api/search?query=` — Cross-content search (proxied directly, not via typed client)
- `GET /api/events`, `/api/sessions`, `/api/people`, `/api/publications`, `/api/projects`, `/api/videos` — Browse endpoints (via `AgentApiClient`)
- `GET /api/health` — Health check
- `GET /api/openapi.yaml` — Serves OpenAPI spec
- `GET /docs` — Swagger UI

The declarative agent manifest references:
- `GraphConnectors` capability with connection ID `msrApiEventContent`
- `api-plugin.json` action for live API queries

The `appPackage/` directory is deployed to M365 as a Copilot plugin.

## Shared Packages

### graph-connector-core

`@msr-connectors/graph-connector-core` — `packages/graph-connector-core/`

| Export | Description |
|---|---|
| `createGraphClient(options?)` | Returns authenticated `Client` using `DefaultAzureCredential` + `TokenCredentialAuthenticationProvider`. Default scope: `https://graph.microsoft.com/.default` |
| `throttledRequest(fn, maxRetries?, baseDelayMs?)` | Retries on HTTP 429 with exponential backoff (default 5 retries, 1s base). Respects `retry-after` header. |
| `createSemaphore(concurrency)` | Concurrency limiter — `acquire()` returns a `release` callback |
| `checkPayloadSize(payload, maxBytes?)` | Throws if JSON-serialized payload exceeds 4 MB Graph API limit |

Dependencies: `@azure/identity`, `@microsoft/microsoft-graph-client`

### agent-api-client

`@msr-connectors/agent-api-client` — `packages/agent-api-client/`

| Export | Description |
|---|---|
| `AgentApiClient` | Typed client with methods for all 6 content domains + health check |
| `MsrEvent`, `MsrSession`, `MsrPerson`, `MsrPublication`, `MsrProject`, `MsrVideo` | Type interfaces |
| `ApiListResponse<T>` | Response envelope: `{ items: T[], totalCount, nextLink? }` |
| `ContentDomain` | Union type: `"events" \| "sessions" \| "people" \| "publications" \| "projects" \| "videos"` |
| `QueryParams` | Query parameters: `fields`, `top`, `skip`, `filter`, `q`, `limit` |

Client methods: `getEvents()`, `getSessions()`, `getPeople()`, `getPublications()`, `getProjects()`, `getVideos()`, `getAll(domain)`, `healthCheck()`

Zero runtime dependencies — uses native `fetch`.

## Adding a New Content Type

1. Add type interface to `packages/agent-api-client/src/types.ts`
2. Add client method to `packages/agent-api-client/src/client.ts`
3. Add schema properties to `apps/search-connector/src/schema/msr-schema.ts`
4. Add content builder to `apps/search-connector/src/ingestion/content-builder.ts`
5. Add `fetch*()` function and wire into `runIngestion()` in `apps/search-connector/src/ingestion/run-ingestion.ts`
6. Add endpoint to `apps/knowledge-connector/src/api/server.ts`
7. Add path to `apps/knowledge-connector/appPackage/openapi.yaml`
8. Add operation to `apps/knowledge-connector/appPackage/api-plugin.json`
9. Update tests in each modified package
10. Run `npm run validate` to check cross-connector consistency

## Adding a New Schema Property

1. Add property object to `MSR_API_CONTENT_SCHEMA` array in `apps/search-connector/src/schema/msr-schema.ts`
2. Set appropriate flags: `isSearchable`, `isRetrievable`, `isQueryable`, `isRefinable`
3. Add `description` (required for searchable properties, recommended for all)
4. Add `labels` if it maps to a Graph semantic label (e.g., `title`, `url`, `lastModifiedDateTime`)
5. Add `aliases` for alternate names Copilot might use
6. Map the property in the relevant content builder
7. Run `npm run validate` — schema changes trigger a PR warning via `validate-pr.yml`

> **Note:** Schema changes require deleting and recreating the Graph connection — they are not applied in-place.

## Validation

`npm run validate` runs 18 checks across 3 groups:

**Search Connector (7):**
- Searchable properties have descriptions
- All properties have descriptions
- Recommended semantic labels assigned (`title`, `url`, `iconUrl`, `lastModifiedDateTime`, `createdBy`, `createdDateTime`, `authors`)
- No duplicate property names
- All property types are valid Graph types (`String`, `DateTime`, `Boolean`, `Int64`, `Double`, `StringCollection`)
- Connection ID matches Graph naming rules (3–32 alphanumeric, starts with letter)
- All content types have builder functions

**Knowledge Connector (7):**
- Declarative agent has valid `$schema`
- `GraphConnectors` capability references correct connection ID
- Actions reference `api-plugin.json`
- API plugin runtime references `openapi.yaml`
- Plugin functions match runtime `run_for_functions`
- Unique `operationId`s in OpenAPI spec
- Required parameters have descriptions
- OpenAPI paths have matching server routes

**Cross-Connector (3–4):**
- Connection ID matches between declarative agent and schema
- `.env.example` vars have comments (search + knowledge)

In CI mode (`--ci`), warnings are treated as failures.

## Environment Variables

| Variable | Used by | Default | Description |
|---|---|---|---|
| `AZURE_TENANT_ID` | search-connector | — | Azure AD tenant ID |
| `AZURE_CLIENT_ID` | search-connector | — | App registration client ID |
| `AZURE_CLIENT_SECRET` | search-connector (local) | — | App client secret (local dev only) |
| `AZURE_SUBSCRIPTION_ID` | deploy workflow | — | Azure subscription ID |
| `CONNECTION_ID` | search-connector | `msrApiEventContent` | Graph external connection ID |
| `CONNECTION_NAME` | search-connector | `MSR Event Agent Content` | Human-readable connection name |
| `CONNECTION_DESCRIPTION` | search-connector | *(long default)* | Connection description |
| `DATA_API_URL` | both connectors | `http://localhost:7071` | MSR Event Agent API base URL |
| `PORT` | both connectors | search: `8081`, knowledge: `8080` | Dev server port |
| `INGESTION_CONCURRENCY` | search-connector | `4` | Concurrent Graph API requests during ingestion |
| `KNOWLEDGE_CONNECTOR_APP_NAME` | deploy workflow | — | Azure Web App name for knowledge connector |

## CI/CD

Three GitHub Actions workflows:

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | Push/PR to `main` | Typecheck → lint → test → validate on Node 20.x + 22.x. CodeQL security scan. |
| `validate-pr.yml` | PR to `main` | Connector validation, schema change detection (auto-comments on PR), JSON/YAML manifest validation |
| `deploy.yml` | Manual (`workflow_dispatch`) | Environment-gated (dev/staging/production) deployment via OIDC. Actions: `deploy-all`, `schema-only`, `ingest-only`, `knowledge-connector-only`, `validate-only`. Includes post-deploy health check. |

## Security

- **`DefaultAzureCredential` only** — no API keys or connection strings in code
- `.env` files are gitignored — never commit secrets
- Deploy workflow uses OIDC federated identity (`azure/login@v2` with `id-token: write`)
- CodeQL analysis runs on every push and PR
- `SECURITY.md` for vulnerability reporting via MSRC
