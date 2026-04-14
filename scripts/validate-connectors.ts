/**
 * Connector Validation Script — Pre-flight checks for MSR Copilot Connectors.
 *
 * Validates schema definitions, manifest files, OpenAPI specs, and cross-connector
 * consistency before deployment. Inspired by Microsoft's Copilot Connector Checker.
 *
 * Usage:
 *   npx tsx scripts/validate-connectors.ts        # normal mode
 *   npx tsx scripts/validate-connectors.ts --ci    # CI mode (warnings are failures)
 */
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

// ── Types ──────────────────────────────────────────────────────

interface SchemaProperty {
  name: string;
  type: string;
  isSearchable?: boolean;
  isRetrievable?: boolean;
  isQueryable?: boolean;
  isRefinable?: boolean;
  isExactMatchRequired?: boolean;
  labels?: string[];
  aliases?: string[];
  description?: string;
}

type CheckStatus = "pass" | "fail" | "warn";

export interface CheckResult {
  status: CheckStatus;
  message: string;
}

// ── Constants ──────────────────────────────────────────────────

const VALID_GRAPH_TYPES = new Set([
  "String",
  "DateTime",
  "Boolean",
  "Int64",
  "Double",
  "StringCollection",
]);

const RECOMMENDED_LABELS = new Set([
  "title",
  "url",
  "iconUrl",
  "lastModifiedDateTime",
  "createdBy",
  "createdDateTime",
  "authors",
]);

const CONNECTION_ID_PATTERN = /^[a-zA-Z][a-zA-Z0-9]{2,31}$/;

const KNOWN_CONTENT_TYPES = [
  "event",
  "session",
  "person",
  "publication",
  "project",
  "video",
];

// ── Schema Validation ──────────────────────────────────────────

export function validatePropertyDescriptions(
  schema: SchemaProperty[],
): CheckResult {
  const searchable = schema.filter((p) => p.isSearchable);
  const missing = searchable.filter((p) => !p.description);

  if (missing.length === 0) {
    return {
      status: "pass",
      message: `All ${searchable.length} searchable properties have descriptions`,
    };
  }
  return {
    status: "fail",
    message: `Searchable properties missing descriptions: ${missing.map((p) => p.name).join(", ")}`,
  };
}

export function validateAllDescriptions(
  schema: SchemaProperty[],
): CheckResult {
  const missing = schema.filter((p) => !p.description);
  if (missing.length === 0) {
    return {
      status: "pass",
      message: `All ${schema.length} properties have descriptions`,
    };
  }
  return {
    status: "warn",
    message: `Properties missing descriptions (best practice): ${missing.map((p) => p.name).join(", ")}`,
  };
}

export function validateSemanticLabels(
  schema: SchemaProperty[],
): CheckResult {
  const assignedLabels = new Set(schema.flatMap((p) => p.labels ?? []));
  const missing = [...RECOMMENDED_LABELS].filter(
    (l) => !assignedLabels.has(l),
  );

  if (missing.length === 0) {
    return {
      status: "pass",
      message: `All recommended semantic labels assigned: ${[...RECOMMENDED_LABELS].join(", ")}`,
    };
  }
  return {
    status: "warn",
    message: `Missing recommended semantic labels: ${missing.join(", ")}`,
  };
}

export function validateNoDuplicateProperties(
  schema: SchemaProperty[],
): CheckResult {
  const seen = new Set<string>();
  const dupes: string[] = [];

  for (const p of schema) {
    if (seen.has(p.name)) {
      dupes.push(p.name);
    }
    seen.add(p.name);
  }

  if (dupes.length === 0) {
    return {
      status: "pass",
      message: `No duplicate property names (${schema.length} properties)`,
    };
  }
  return {
    status: "fail",
    message: `Duplicate property names found: ${dupes.join(", ")}`,
  };
}

export function validatePropertyTypes(
  schema: SchemaProperty[],
): CheckResult {
  const invalid = schema.filter((p) => !VALID_GRAPH_TYPES.has(p.type));

  if (invalid.length === 0) {
    return {
      status: "pass",
      message: `All property types are valid Graph types`,
    };
  }
  return {
    status: "fail",
    message: `Invalid property types: ${invalid.map((p) => `${p.name} (${p.type})`).join(", ")}`,
  };
}

export function validateConnectionId(connectionId: string): CheckResult {
  if (CONNECTION_ID_PATTERN.test(connectionId)) {
    return {
      status: "pass",
      message: `Connection ID "${connectionId}" follows Graph naming rules (3-32 alphanumeric)`,
    };
  }
  return {
    status: "fail",
    message: `Connection ID "${connectionId}" does not match pattern: must start with a letter, 3-32 alphanumeric characters`,
  };
}

export function validateContentBuilderCoverage(
  contentTypes: string[],
  builderExports: string[],
): CheckResult {
  const builderMap: Record<string, string> = {
    event: "buildEventContent",
    session: "buildSessionContent",
    person: "buildPersonContent",
    publication: "buildPublicationContent",
    project: "buildProjectContent",
    video: "buildVideoContent",
  };

  const missing: string[] = [];
  for (const ct of contentTypes) {
    const fn = builderMap[ct];
    if (fn && !builderExports.includes(fn)) {
      missing.push(`${ct} → ${fn}`);
    }
  }

  if (missing.length === 0) {
    return {
      status: "pass",
      message: `All content types have builder functions`,
    };
  }
  return {
    status: "fail",
    message: `Missing content builder functions: ${missing.join(", ")}`,
  };
}

// ── Declarative Agent Validation ───────────────────────────────

export function validateDeclarativeAgentSchema(
  manifest: Record<string, unknown>,
): CheckResult {
  const schema = manifest.$schema as string | undefined;
  if (
    schema &&
    schema.includes("developer.microsoft.com") &&
    schema.includes("declarative-agent")
  ) {
    return {
      status: "pass",
      message: `Valid $schema reference: ${schema}`,
    };
  }
  return {
    status: "fail",
    message: `Missing or invalid $schema in declarative agent manifest`,
  };
}

export function validateGraphConnectorsCapability(
  manifest: Record<string, unknown>,
  expectedConnectionId: string,
): CheckResult {
  const capabilities = manifest.capabilities as
    | Array<Record<string, unknown>>
    | undefined;
  if (!capabilities || !Array.isArray(capabilities)) {
    return { status: "fail", message: "No capabilities array in manifest" };
  }

  const gc = capabilities.find(
    (c) => c.name === "GraphConnectors",
  ) as Record<string, unknown> | undefined;
  if (!gc) {
    return { status: "fail", message: "No GraphConnectors capability found" };
  }

  const connections = gc.connections as
    | Array<Record<string, string>>
    | undefined;
  if (!connections || connections.length === 0) {
    return {
      status: "fail",
      message: "GraphConnectors has no connections defined",
    };
  }

  const ids = connections.map((c) => c.connection_id);
  if (ids.includes(expectedConnectionId)) {
    return {
      status: "pass",
      message: `GraphConnectors references connection "${expectedConnectionId}"`,
    };
  }
  return {
    status: "fail",
    message: `GraphConnectors connection_id mismatch: expected "${expectedConnectionId}", found [${ids.join(", ")}]`,
  };
}

export function validateActionsReference(
  manifest: Record<string, unknown>,
): CheckResult {
  const actions = manifest.actions as
    | Array<Record<string, string>>
    | undefined;
  if (!actions || actions.length === 0) {
    return { status: "warn", message: "No actions defined in manifest" };
  }

  const files = actions.map((a) => a.file);
  if (files.includes("api-plugin.json")) {
    return {
      status: "pass",
      message: `Actions reference api-plugin.json`,
    };
  }
  return {
    status: "fail",
    message: `Actions do not reference api-plugin.json (found: ${files.join(", ")})`,
  };
}

// ── API Plugin Validation ──────────────────────────────────────

export function validateApiPluginRuntime(
  plugin: Record<string, unknown>,
): CheckResult {
  const runtimes = plugin.runtimes as
    | Array<Record<string, unknown>>
    | undefined;
  if (!runtimes || runtimes.length === 0) {
    return { status: "fail", message: "No runtimes defined in API plugin" };
  }

  const openApiRuntime = runtimes.find((r) => r.type === "OpenApi");
  if (!openApiRuntime) {
    return { status: "fail", message: "No OpenApi runtime found" };
  }

  const spec = openApiRuntime.spec as Record<string, string> | undefined;
  if (spec?.url === "openapi.yaml") {
    return {
      status: "pass",
      message: `API plugin runtime references openapi.yaml`,
    };
  }
  return {
    status: "fail",
    message: `API plugin runtime does not reference openapi.yaml`,
  };
}

export function validatePluginFunctionsMatchRuntime(
  plugin: Record<string, unknown>,
): CheckResult {
  const functions = plugin.functions as
    | Array<Record<string, string>>
    | undefined;
  const runtimes = plugin.runtimes as
    | Array<Record<string, unknown>>
    | undefined;

  if (!functions || !runtimes) {
    return { status: "fail", message: "Missing functions or runtimes" };
  }

  const fnNames = new Set(functions.map((f) => f.name));
  const runtimeFns = new Set(
    runtimes.flatMap(
      (r) => (r.run_for_functions as string[] | undefined) ?? [],
    ),
  );

  const unregistered = [...fnNames].filter((n) => !runtimeFns.has(n));
  const orphaned = [...runtimeFns].filter((n) => !fnNames.has(n));

  if (unregistered.length === 0 && orphaned.length === 0) {
    return {
      status: "pass",
      message: `All ${fnNames.size} plugin functions registered in runtime`,
    };
  }

  const msgs: string[] = [];
  if (unregistered.length > 0) {
    msgs.push(`Functions not in runtime: ${unregistered.join(", ")}`);
  }
  if (orphaned.length > 0) {
    msgs.push(`Runtime references missing functions: ${orphaned.join(", ")}`);
  }
  return { status: "fail", message: msgs.join("; ") };
}

// ── OpenAPI Validation ─────────────────────────────────────────

export function validateOperationIdsUnique(
  operationIds: string[],
): CheckResult {
  const seen = new Set<string>();
  const dupes: string[] = [];

  for (const id of operationIds) {
    if (seen.has(id)) dupes.push(id);
    seen.add(id);
  }

  if (dupes.length === 0) {
    return {
      status: "pass",
      message: `All ${operationIds.length} operationIds are unique`,
    };
  }
  return {
    status: "fail",
    message: `Duplicate operationIds: ${dupes.join(", ")}`,
  };
}

export function validateRoutesMatchServer(
  openapiPaths: string[],
  serverRoutes: string[],
): CheckResult {
  const missing = openapiPaths.filter((p) => !serverRoutes.includes(p));

  if (missing.length === 0) {
    return {
      status: "pass",
      message: `All ${openapiPaths.length} OpenAPI paths have server routes`,
    };
  }
  return {
    status: "fail",
    message: `OpenAPI paths missing from server: ${missing.join(", ")}`,
  };
}

export function validateRequiredParamsDocumented(
  paths: Record<
    string,
    Record<
      string,
      {
        parameters?: Array<{
          name: string;
          required?: boolean;
          description?: string;
        }>;
      }
    >
  >,
): CheckResult {
  const undocumented: string[] = [];

  for (const [path, methods] of Object.entries(paths)) {
    for (const [, config] of Object.entries(methods)) {
      const params = config.parameters;
      if (!params) continue;
      for (const p of params) {
        if (p.required && !p.description) {
          undocumented.push(`${path}: ${p.name}`);
        }
      }
    }
  }

  if (undocumented.length === 0) {
    return {
      status: "pass",
      message: `All required parameters have descriptions`,
    };
  }
  return {
    status: "fail",
    message: `Required parameters missing descriptions: ${undocumented.join(", ")}`,
  };
}

// ── Cross-Connector Validation ─────────────────────────────────

export function validateConnectionIdMatch(
  agentConnectionId: string,
  schemaConnectionId: string,
): CheckResult {
  if (agentConnectionId === schemaConnectionId) {
    return {
      status: "pass",
      message: `Connection IDs match: "${agentConnectionId}"`,
    };
  }
  return {
    status: "fail",
    message: `Connection ID mismatch: declarativeAgent="${agentConnectionId}" vs schema default="${schemaConnectionId}"`,
  };
}

export function validateEnvVarsDocumented(
  envExampleContent: string,
  label: string,
): CheckResult {
  const lines = envExampleContent.split("\n").filter((l) => l.trim() && !l.startsWith("#"));
  const vars = lines
    .map((l) => l.split("=")[0]?.trim())
    .filter(Boolean);

  const undocumented: string[] = [];
  const allLines = envExampleContent.split("\n");

  for (const v of vars) {
    const varIdx = allLines.findIndex((l) => l.startsWith(v));
    if (varIdx <= 0) continue;
    // Check if there's a comment above this variable
    const prevLine = allLines[varIdx - 1];
    if (!prevLine || !prevLine.startsWith("#")) {
      undocumented.push(v);
    }
  }

  if (undocumented.length === 0) {
    return {
      status: "pass",
      message: `All env vars in ${label} have comments`,
    };
  }
  return {
    status: "warn",
    message: `Env vars without comments in ${label}: ${undocumented.join(", ")}`,
  };
}

// ── Helpers ────────────────────────────────────────────────────

function parseYamlPaths(yamlContent: string): {
  paths: string[];
  operationIds: string[];
  pathDetails: Record<
    string,
    Record<
      string,
      {
        parameters?: Array<{
          name: string;
          required?: boolean;
          description?: string;
        }>;
      }
    >
  >;
} {
  // Lightweight YAML path parser — no dependency required.
  const paths: string[] = [];
  const operationIds: string[] = [];
  const pathDetails: Record<
    string,
    Record<
      string,
      {
        parameters?: Array<{
          name: string;
          required?: boolean;
          description?: string;
        }>;
      }
    >
  > = {};

  const lines = yamlContent.split("\n");
  let currentPath = "";
  let currentMethod = "";
  let inParams = false;
  let currentParam: {
    name: string;
    required?: boolean;
    description?: string;
  } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trimEnd();

    // Top-level path (2-space indent under paths:)
    const pathMatch = trimmed.match(/^  (\/\S+):$/);
    if (pathMatch) {
      currentPath = pathMatch[1];
      paths.push(currentPath);
      pathDetails[currentPath] = {};
      inParams = false;
      currentParam = null;
      continue;
    }

    // HTTP method (4-space indent)
    const methodMatch = trimmed.match(/^    (get|post|put|patch|delete):$/);
    if (methodMatch && currentPath) {
      currentMethod = methodMatch[1];
      pathDetails[currentPath][currentMethod] = { parameters: [] };
      inParams = false;
      currentParam = null;
      continue;
    }

    // operationId
    const opIdMatch = trimmed.match(/^\s+operationId:\s*(\S+)/);
    if (opIdMatch) {
      operationIds.push(opIdMatch[1]);
      continue;
    }

    // parameters: section
    if (trimmed.match(/^\s+parameters:$/)) {
      inParams = true;
      continue;
    }

    if (inParams && currentPath && currentMethod) {
      // New parameter (- name: ...)
      const nameMatch = trimmed.match(/^\s+- name:\s*(\S+)/);
      if (nameMatch) {
        if (currentParam) {
          pathDetails[currentPath][currentMethod].parameters!.push(
            currentParam,
          );
        }
        currentParam = { name: nameMatch[1] };
        continue;
      }

      // required field
      const reqMatch = trimmed.match(/^\s+required:\s*(true|false)/);
      if (reqMatch && currentParam) {
        currentParam.required = reqMatch[1] === "true";
        continue;
      }

      // description field
      const descMatch = trimmed.match(/^\s+description:\s*(.+)/);
      if (descMatch && currentParam) {
        currentParam.description = descMatch[1];
        continue;
      }

      // responses: ends parameters section
      if (trimmed.match(/^\s+responses:/)) {
        if (currentParam) {
          pathDetails[currentPath][currentMethod].parameters!.push(
            currentParam,
          );
          currentParam = null;
        }
        inParams = false;
      }
    }
  }

  return { paths, operationIds, pathDetails };
}

function extractServerRoutes(serverSource: string): string[] {
  const routes: string[] = [];
  const regex = /app\.(get|post|put|patch|delete)\s*\(\s*["']([^"']+)["']/g;
  let match;
  while ((match = regex.exec(serverSource)) !== null) {
    routes.push(match[2]);
  }
  return routes;
}

// ── Colors ─────────────────────────────────────────────────────

const green = (s: string) => `\x1b[32m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;

function statusIcon(status: CheckStatus): string {
  switch (status) {
    case "pass":
      return green("✅");
    case "fail":
      return red("❌");
    case "warn":
      return yellow("⚠️");
  }
}

function printResult(result: CheckResult): void {
  const icon = statusIcon(result.status);
  const text =
    result.status === "fail"
      ? red(result.message)
      : result.status === "warn"
        ? yellow(result.message)
        : result.message;
  console.log(`  ${icon} ${text}`);
}

// ── Main Runner ────────────────────────────────────────────────

export async function runAllChecks(rootDir: string): Promise<{
  results: Map<string, CheckResult[]>;
  failures: number;
  warnings: number;
  passes: number;
}> {
  const results = new Map<string, CheckResult[]>();
  let failures = 0;
  let warnings = 0;
  let passes = 0;

  function add(group: string, result: CheckResult) {
    if (!results.has(group)) results.set(group, []);
    results.get(group)!.push(result);
    if (result.status === "fail") failures++;
    else if (result.status === "warn") warnings++;
    else passes++;
  }

  // ── Load files ─────────────────────────────────────────────

  const searchSchemaPath = resolve(
    rootDir,
    "apps/search-connector/src/schema/msr-schema.ts",
  );
  const declarativeAgentPath = resolve(
    rootDir,
    "apps/knowledge-connector/appPackage/declarativeAgent.json",
  );
  const apiPluginPath = resolve(
    rootDir,
    "apps/knowledge-connector/appPackage/api-plugin.json",
  );
  const openapiPath = resolve(
    rootDir,
    "apps/knowledge-connector/appPackage/openapi.yaml",
  );
  const serverPath = resolve(
    rootDir,
    "apps/knowledge-connector/src/api/server.ts",
  );
  const searchEnvPath = resolve(
    rootDir,
    "apps/search-connector/.env.example",
  );
  const knowledgeEnvPath = resolve(
    rootDir,
    "apps/knowledge-connector/.env.example",
  );
  const contentBuilderPath = resolve(
    rootDir,
    "apps/search-connector/src/ingestion/content-builder.ts",
  );

  // Dynamically import the schema module
  let schema: SchemaProperty[] = [];
  let connectionId = "msrApiEventContent";

  try {
    const schemaMod = await import(searchSchemaPath);
    schema = schemaMod.MSR_API_CONTENT_SCHEMA;
    const config = schemaMod.getConnectionConfig();
    connectionId = config.id;
  } catch {
    // Fallback: parse the schema file statically
    if (existsSync(searchSchemaPath)) {
      const src = readFileSync(searchSchemaPath, "utf-8");
      // Extract default connection ID
      const idMatch = src.match(
        /CONNECTION_ID\s*\?\?\s*["']([^"']+)["']/,
      );
      if (idMatch) connectionId = idMatch[1];

      // Parse schema array from source (lightweight)
      try {
        const arrayMatch = src.match(
          /export const MSR_API_CONTENT_SCHEMA[^=]*=\s*(\[[\s\S]*?\n\];)/,
        );
        if (arrayMatch) {
          // Use Function constructor to evaluate the array literal safely
          schema = new Function(`return ${arrayMatch[1]}`)();
        }
      } catch {
        add("Search Connector", {
          status: "fail",
          message: "Could not parse schema from source file",
        });
      }
    } else {
      add("Search Connector", {
        status: "fail",
        message: `Schema file not found: ${searchSchemaPath}`,
      });
    }
  }

  // ── Search Connector checks ────────────────────────────────

  if (schema.length > 0) {
    add("Search Connector", validatePropertyDescriptions(schema));
    add("Search Connector", validateAllDescriptions(schema));
    add("Search Connector", validateSemanticLabels(schema));
    add("Search Connector", validateNoDuplicateProperties(schema));
    add("Search Connector", validatePropertyTypes(schema));
    add("Search Connector", validateConnectionId(connectionId));

    // Content builder coverage
    if (existsSync(contentBuilderPath)) {
      const builderSrc = readFileSync(contentBuilderPath, "utf-8");
      const exportMatches = builderSrc.match(
        /export function (\w+)/g,
      );
      const exports = (exportMatches ?? []).map((m) =>
        m.replace("export function ", ""),
      );
      add(
        "Search Connector",
        validateContentBuilderCoverage(KNOWN_CONTENT_TYPES, exports),
      );
    } else {
      add("Search Connector", {
        status: "warn",
        message: "Content builder not found, skipping coverage check",
      });
    }
  }

  // ── Knowledge Connector: Declarative Agent ─────────────────

  if (existsSync(declarativeAgentPath)) {
    const agent = JSON.parse(readFileSync(declarativeAgentPath, "utf-8"));
    add("Knowledge Connector", validateDeclarativeAgentSchema(agent));
    add(
      "Knowledge Connector",
      validateGraphConnectorsCapability(agent, connectionId),
    );
    add("Knowledge Connector", validateActionsReference(agent));
  } else {
    add("Knowledge Connector", {
      status: "fail",
      message: `declarativeAgent.json not found`,
    });
  }

  // ── Knowledge Connector: API Plugin ────────────────────────

  if (existsSync(apiPluginPath)) {
    const plugin = JSON.parse(readFileSync(apiPluginPath, "utf-8"));
    add("Knowledge Connector", validateApiPluginRuntime(plugin));
    add(
      "Knowledge Connector",
      validatePluginFunctionsMatchRuntime(plugin),
    );
  } else {
    add("Knowledge Connector", {
      status: "fail",
      message: `api-plugin.json not found`,
    });
  }

  // ── Knowledge Connector: OpenAPI ───────────────────────────

  if (existsSync(openapiPath)) {
    const yamlContent = readFileSync(openapiPath, "utf-8");
    const { paths, operationIds, pathDetails } =
      parseYamlPaths(yamlContent);

    add("Knowledge Connector", validateOperationIdsUnique(operationIds));
    add(
      "Knowledge Connector",
      validateRequiredParamsDocumented(pathDetails),
    );

    // Route consistency with server
    if (existsSync(serverPath)) {
      const serverSrc = readFileSync(serverPath, "utf-8");
      const serverRoutes = extractServerRoutes(serverSrc);
      add(
        "Knowledge Connector",
        validateRoutesMatchServer(paths, serverRoutes),
      );
    } else {
      add("Knowledge Connector", {
        status: "warn",
        message: "server.ts not found, skipping route consistency check",
      });
    }
  } else {
    add("Knowledge Connector", {
      status: "fail",
      message: `openapi.yaml not found`,
    });
  }

  // ── Cross-Connector checks ─────────────────────────────────

  if (existsSync(declarativeAgentPath)) {
    const agent = JSON.parse(readFileSync(declarativeAgentPath, "utf-8"));
    const caps = agent.capabilities as
      | Array<Record<string, unknown>>
      | undefined;
    const gc = caps?.find(
      (c: Record<string, unknown>) => c.name === "GraphConnectors",
    );
    const connections = (gc?.connections ?? []) as Array<
      Record<string, string>
    >;
    const agentConnId = connections[0]?.connection_id ?? "";
    add(
      "Cross-Connector",
      validateConnectionIdMatch(agentConnId, connectionId),
    );
  }

  if (existsSync(searchEnvPath)) {
    add(
      "Cross-Connector",
      validateEnvVarsDocumented(
        readFileSync(searchEnvPath, "utf-8"),
        "search-connector/.env.example",
      ),
    );
  }

  if (existsSync(knowledgeEnvPath)) {
    add(
      "Cross-Connector",
      validateEnvVarsDocumented(
        readFileSync(knowledgeEnvPath, "utf-8"),
        "knowledge-connector/.env.example",
      ),
    );
  }

  return { results, failures, warnings, passes };
}

// ── CLI Entry Point ────────────────────────────────────────────

async function main() {
  const ciMode = process.argv.includes("--ci");
  const rootDir = resolve(import.meta.dirname ?? __dirname, "..");

  console.log(bold("\n🔍 MSR Connector Validation\n"));
  console.log(dim(`Root: ${rootDir}`));
  console.log(dim(`Mode: ${ciMode ? "CI (warnings are failures)" : "Normal"}\n`));

  const { results, failures, warnings, passes } =
    await runAllChecks(rootDir);

  for (const [group, checks] of results) {
    console.log(bold(`\n── ${group} ${"─".repeat(Math.max(0, 50 - group.length))}\n`));
    for (const check of checks) {
      printResult(check);
    }
  }

  // Summary
  console.log(bold("\n── Summary ─────────────────────────────────────────\n"));
  console.log(`  ${green(`${passes} passed`)}  ${warnings > 0 ? yellow(`${warnings} warnings`) : "0 warnings"}  ${failures > 0 ? red(`${failures} failures`) : "0 failures"}`);

  const exitCode = failures > 0 || (ciMode && warnings > 0) ? 1 : 0;
  console.log(
    exitCode === 0 ? green("\n  All checks passed! ✅\n") : red("\n  Some checks failed. ❌\n"),
  );

  process.exit(exitCode);
}

// Only run CLI when executed directly (not imported by tests)
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  (process.argv[1].endsWith("validate-connectors.ts") ||
    process.argv[1].endsWith("validate-connectors.js"));

if (isDirectRun) {
  main().catch((err) => {
    console.error("Validation script failed:", err);
    process.exit(2);
  });
}
