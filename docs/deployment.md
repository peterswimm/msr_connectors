# Deployment Guide

This document covers the ALM-style deployment pipeline for the MSR Connectors monorepo, including environment setup, Azure federated identity configuration, and step-by-step deployment procedures.

> **Inspired by:** [Microsoft Copilot ALM Starter](https://github.com/microsoft/copilot-alm-starter)

## Table of Contents

- [Pipeline Overview](#pipeline-overview)
- [Environments](#environments)
- [GitHub Environment Configuration](#github-environment-configuration)
- [Azure Federated Identity (OIDC)](#azure-federated-identity-oidc)
- [First Deployment](#first-deployment)
- [Updating the Schema](#updating-the-schema)
- [Re-Ingestion](#re-ingestion)
- [Knowledge Connector Deployment](#knowledge-connector-deployment)
- [Rollback Procedures](#rollback-procedures)
- [Workflow Reference](#workflow-reference)

---

## Pipeline Overview

The deployment pipeline consists of three GitHub Actions workflows:

| Workflow | Trigger | Purpose |
|---|---|---|
| **CI** (`ci.yml`) | Push / PR to `main` | Build, typecheck, lint, test, validate |
| **Validate PR** (`validate-pr.yml`) | PR to `main` | Connector-specific validation, schema change detection, manifest checks |
| **Deploy Connectors** (`deploy.yml`) | Manual (`workflow_dispatch`) | Environment-gated deployment of schema, content, and knowledge connector |

### Deploy workflow jobs

```
validate → deploy-schema → ingest
         ↘ deploy-knowledge ↗
                 ↓
         post-deploy-validate
```

Actions available:
- **deploy-all** — Full deployment: schema + ingest + knowledge connector
- **schema-only** — Create/update the Graph external connection and schema
- **ingest-only** — Run content ingestion only (schema must already exist)
- **knowledge-connector-only** — Deploy the knowledge connector API to Azure
- **validate-only** — Run validation checks without deploying

---

## Environments

Configure three GitHub environments to gate deployments:

| Environment | Purpose | Protection Rules |
|---|---|---|
| `dev` | Development/testing | None (auto-approve) |
| `staging` | Pre-production validation | Optional: require reviewer |
| `production` | Live deployment | Required: 1+ reviewer, wait timer |

Configure environments in **Settings → Environments** in your GitHub repository.

---

## GitHub Environment Configuration

Each environment requires the following secrets and variables.

### Secrets

| Secret | Description |
|---|---|
| `AZURE_CLIENT_ID` | App registration client ID (with federated credential) |
| `AZURE_TENANT_ID` | Azure AD tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Azure subscription ID |

### Variables

| Variable | Description | Example |
|---|---|---|
| `CONNECTION_ID` | Graph external connection identifier | `msrApiEventContent` |
| `CONNECTION_NAME` | Human-readable connection name | `MSR Event Agent Content` |
| `CONNECTION_DESCRIPTION` | Connection description | `Events, sessions, ...` |
| `DATA_API_URL` | MSR Event Agent API base URL | `https://msr-data-service-api-dev.azurewebsites.net` |
| `KNOWLEDGE_CONNECTOR_APP_NAME` | Azure Web App name | `msr-knowledge-connector-dev` |
| `INGESTION_CONCURRENCY` | (Optional) Concurrent Graph API requests | `4` |

---

## Azure Federated Identity (OIDC)

The deploy workflow uses OpenID Connect (OIDC) to authenticate with Azure — no client secrets stored in GitHub.

### Setup Steps

1. **Create an App Registration** in Azure AD (or reuse an existing one).

2. **Add a Federated Credential** for each environment:

   ```
   Azure Portal → App Registration → Certificates & secrets → Federated credentials → Add credential
   ```

   | Field | Value |
   |---|---|
   | Federated credential scenario | GitHub Actions deploying Azure resources |
   | Organization | `<your-github-org>` |
   | Repository | `<your-repo-name>` |
   | Entity type | Environment |
   | Environment name | `dev` / `staging` / `production` |
   | Subject identifier | `repo:<org>/<repo>:environment:<env>` |

3. **Grant the App Registration permissions:**
   - **Microsoft Graph** → `ExternalConnection.ReadWrite.All`, `ExternalItem.ReadWrite.All` (for the search connector)
   - **Azure RBAC** → `Contributor` role on the resource group (for Web App deployment)

4. **Store the App Registration details** as environment secrets in GitHub (see above).

### Verify

```bash
# Test locally with Azure CLI
az login --federated-token <token> --service-principal \
  -u <client-id> -t <tenant-id>
```

---

## First Deployment

For a brand-new environment with no existing Graph connection:

### 1. Configure the GitHub environment

Set all secrets and variables listed in [GitHub Environment Configuration](#github-environment-configuration).

### 2. Deploy schema

Run the **Deploy Connectors** workflow:
- **Environment:** `dev`
- **Action:** `schema-only`

This creates the Graph external connection and registers the schema. The schema provisioning may take several minutes.

### 3. Ingest content

Once the schema is provisioned, run:
- **Environment:** `dev`
- **Action:** `ingest-only`

This crawls the MSR Event Agent API and pushes items into the Graph connector. The job has a 30-minute timeout.

### 4. Deploy knowledge connector

Run:
- **Environment:** `dev`
- **Action:** `knowledge-connector-only`

This deploys the API plugin server to Azure Web Apps.

### 5. Verify

The `post-deploy-validate` job runs automatically and checks the knowledge connector health endpoint. You can also verify manually:

```bash
curl https://<app-name>.azurewebsites.net/health
```

### All-in-one

For subsequent deployments, use **deploy-all** to run schema + ingest + knowledge connector in one go.

---

## Updating the Schema

> ⚠️ **Important:** Microsoft Graph external connection schemas **cannot be updated in-place**. You must delete the old connection and create a new one.

### When schema changes are needed:

1. Make schema changes in `apps/search-connector/src/schema/`.
2. Open a PR — the **Validate PR** workflow will detect schema changes and post a warning comment.
3. Before deploying, delete the existing connection:
   ```bash
   npm run schema:delete -w apps/search-connector
   ```
4. Run the **Deploy Connectors** workflow with **schema-only** action.
5. Re-ingest all content with **ingest-only** action.

### When schema changes are NOT needed:

If only ingestion logic or data mappings changed, you can skip schema deployment and just re-ingest.

---

## Re-Ingestion

To refresh content without changing the schema:

1. Run the **Deploy Connectors** workflow:
   - **Action:** `ingest-only`
   - **Environment:** target environment

The ingestion script is idempotent — it upserts items by their external ID.

---

## Knowledge Connector Deployment

The knowledge connector is an Express.js API server deployed to Azure Web Apps.

1. Ensure the Azure Web App exists and is configured with:
   - Node.js 20 runtime
   - App settings matching the variables in `.env.example`
2. Run the workflow with **knowledge-connector-only** action.

---

## Rollback Procedures

### Knowledge Connector

Azure Web Apps maintains deployment slots and history:

```bash
# List recent deployments
az webapp deployment list -g <resource-group> -n <app-name>

# Revert to a previous deployment
az webapp deployment slot swap -g <resource-group> -n <app-name> \
  --slot staging --target-slot production
```

Alternatively, re-run a previous successful **Deploy Connectors** workflow from the Actions tab.

### Search Connector (Graph Connection)

Graph external items can be individually deleted or the entire connection can be reset:

```bash
# Delete and recreate the connection
npm run schema:delete -w apps/search-connector
npm run schema:create -w apps/search-connector
npm run ingest -w apps/search-connector
```

### Emergency: Disable Connection

To immediately stop serving results from a connector without deleting data:

1. Go to the [Microsoft 365 admin center](https://admin.microsoft.com)
2. Navigate to **Settings → Search & intelligence → Data sources**
3. Disable the connection

---

## Workflow Reference

### Deploy Connectors (`deploy.yml`)

```bash
# Via GitHub CLI
gh workflow run deploy.yml \
  -f environment=dev \
  -f action=deploy-all
```

### Validate PR (`validate-pr.yml`)

Runs automatically on PRs to `main`. No manual trigger needed.

### CI (`ci.yml`)

Runs automatically on push/PR to `main`. Includes connector validation.

---

## Additional Resources

- [Microsoft Copilot ALM Starter](https://github.com/microsoft/copilot-alm-starter) — Reference ALM patterns for Microsoft 365 Copilot
- [Microsoft Graph Connectors Overview](https://learn.microsoft.com/en-us/microsoftgraph/connecting-external-content-connectors-overview)
- [GitHub Actions OIDC with Azure](https://learn.microsoft.com/en-us/azure/developer/github/connect-from-azure-openid-connect)
- [Azure Web Apps Deploy Action](https://github.com/Azure/webapps-deploy)
