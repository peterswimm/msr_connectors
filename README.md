# MSR Connectors

<!-- TODO: Replace with actual CI badge URLs -->
![Build Status](https://img.shields.io/badge/build-passing-brightgreen)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

## Overview

Monorepo for **Microsoft 365 Copilot connectors** that sync MSR Event Agent content into Microsoft Graph and Copilot. The project provides both a Graph connector for indexing content into Microsoft Search and a Copilot plugin for live API queries through a declarative agent.

## Architecture

```
┌──────────────┐
│  Agent API   │
│ (MSR Events) │
└──────┬───────┘
       │
       ├──────────────────────────────────────────────┐
       │                                              │
       ▼                                              ▼
┌──────────────────┐                      ┌───────────────────────┐
│ agent-api-client │                      │    agent-api-client   │
│   (typed HTTP)   │                      │     (typed HTTP)      │
└───────┬──────────┘                      └───────────┬───────────┘
        │                                             │
        ▼                                             ▼
┌──────────────────┐                      ┌───────────────────────┐
│ search-connector │                      │ knowledge-connector   │
│ (uses graph-     │                      │ (Copilot plugin /     │
│  connector-core) │                      │  declarative agent)   │
└───────┬──────────┘                      └───────────┬───────────┘
        │                                             │
        ▼                                             ▼
┌──────────────────┐                      ┌───────────────────────┐
│ Microsoft Graph  │                      │   Microsoft 365       │
│ External         │──────────────────────│   Copilot             │
│ Connections      │                      └───────────────────────┘
└───────┬──────────┘
        │
        ▼
┌──────────────────┐
│ Microsoft Search │
│ / Copilot        │
└──────────────────┘
```

## Repository Structure

```
msr_connectors/
├── packages/
│   ├── graph-connector-core/   # Graph client, throttle/retry, payload validation
│   └── agent-api-client/       # Typed client for the MSR Event Agent API
├── apps/
│   ├── search-connector/       # Graph external connection, schema, ingestion
│   └── knowledge-connector/    # Copilot plugin with declarative agent
├── package.json                # Workspace root
├── tsconfig.base.json          # Shared TypeScript configuration
└── vitest.workspace.ts         # Test configuration
```

## Prerequisites

- **Node.js** >= 20
- **npm** >= 9
- **Azure AD app registration** with Microsoft Graph permissions
- **MSR Event Agent API** access credentials

## Quick Start

```bash
# Clone the repository
git clone https://github.com/microsoft/msr-connectors.git
cd msr-connectors

# Install dependencies
npm install

# Configure environment variables (see each app's .env.example)
cp apps/search-connector/.env.example apps/search-connector/.env
cp apps/knowledge-connector/.env.example apps/knowledge-connector/.env

# Build all packages and apps
npm run build

# Run tests
npm run test
```

## Packages

### @msr-connectors/graph-connector-core

Shared library for interacting with the Microsoft Graph External Connections API. Provides:

- Authenticated Graph client setup
- Throttle and retry handling (HTTP 429 / 503)
- External item payload validation
- Schema registration helpers

### @msr-connectors/agent-api-client

Typed HTTP client for the MSR Event Agent API. Provides:

- Strongly typed request/response models
- Authentication handling
- Pagination support
- Error mapping

## Apps

### search-connector

Creates Microsoft Graph external connections, registers schemas, and ingests MSR Event Agent content as external items. Indexed content appears in Microsoft Search and Microsoft 365 Copilot.

**Key operations:**
- Create / update external connections
- Register item schemas
- Full and incremental content ingestion
- Delete stale items

### knowledge-connector

Microsoft 365 Copilot plugin implemented as a declarative agent. Enables live queries against the MSR Event Agent API directly from Copilot, without requiring content to be pre-indexed.

**Key operations:**
- Declarative agent manifest and plugin definition
- Real-time API queries via adaptive cards
- Natural language to API parameter mapping

## Local Development

### search-connector

```bash
# Set environment variables
cd apps/search-connector
cp .env.example .env
# Edit .env with your Azure AD and Agent API credentials:
#   AZURE_TENANT_ID=<your-tenant-id>
#   AZURE_CLIENT_ID=<your-client-id>
#   AZURE_CLIENT_SECRET=<your-client-secret>
#   AGENT_API_BASE_URL=<agent-api-url>
#   AGENT_API_KEY=<agent-api-key>

# Build and run
npm run build
npm start
```

### knowledge-connector

```bash
# Set environment variables
cd apps/knowledge-connector
cp .env.example .env
# Edit .env with your credentials

# Build and run
npm run build
npm start
```

### Environment Variables

| Variable | Description | Required |
|---|---|---|
| `AZURE_TENANT_ID` | Azure AD tenant ID | Yes |
| `AZURE_CLIENT_ID` | Azure AD app registration client ID | Yes |
| `AZURE_CLIENT_SECRET` | Azure AD app registration client secret | Yes |
| `AGENT_API_BASE_URL` | MSR Event Agent API base URL | Yes |
| `AGENT_API_KEY` | MSR Event Agent API key | Yes |

## Testing

Run the full test suite from the repository root:

```bash
npm run test
```

Tests use [Vitest](https://vitest.dev/) and are co-located with source files. To run in watch mode:

```bash
npm run test:watch
```

## Contributing

We welcome contributions! Please review the following before submitting a pull request:

1. Read and follow the [Code of Conduct](CODE_OF_CONDUCT.md)
2. Fork the repository and create a feature branch from `main`
3. Use descriptive branch names: `feature/add-incremental-sync`, `fix/retry-on-throttle`
4. Write or update tests for your changes
5. Ensure `npm run build` and `npm run test` pass
6. Open a pull request with a clear description of the changes

For security issues, please see [SECURITY.md](SECURITY.md) — **do not** open a public GitHub issue.

## License

This project is licensed under the [MIT License](LICENSE).
