/**
 * Tests for connector validation functions.
 */
import { describe, it, expect } from "vitest";
import {
  validatePropertyDescriptions,
  validateAllDescriptions,
  validateSemanticLabels,
  validateNoDuplicateProperties,
  validatePropertyTypes,
  validateConnectionId,
  validateContentBuilderCoverage,
  validateDeclarativeAgentSchema,
  validateGraphConnectorsCapability,
  validateActionsReference,
  validateApiPluginRuntime,
  validatePluginFunctionsMatchRuntime,
  validateOperationIdsUnique,
  validateRoutesMatchServer,
  validateRequiredParamsDocumented,
  validateConnectionIdMatch,
  validateEnvVarsDocumented,
} from "./validate-connectors.js";

// ── Schema Validation Tests ────────────────────────────────────

describe("validatePropertyDescriptions", () => {
  it("passes when all searchable properties have descriptions", () => {
    const schema = [
      { name: "title", type: "String", isSearchable: true, description: "The title" },
      { name: "url", type: "String", isSearchable: false },
    ];
    const result = validatePropertyDescriptions(schema);
    expect(result.status).toBe("pass");
  });

  it("fails when a searchable property lacks a description", () => {
    const schema = [
      { name: "title", type: "String", isSearchable: true, description: "The title" },
      { name: "body", type: "String", isSearchable: true },
    ];
    const result = validatePropertyDescriptions(schema);
    expect(result.status).toBe("fail");
    expect(result.message).toContain("body");
  });

  it("passes with no searchable properties", () => {
    const schema = [{ name: "id", type: "String" }];
    const result = validatePropertyDescriptions(schema);
    expect(result.status).toBe("pass");
  });
});

describe("validateAllDescriptions", () => {
  it("passes when all properties have descriptions", () => {
    const schema = [
      { name: "title", type: "String", description: "Title" },
      { name: "url", type: "String", description: "URL" },
    ];
    expect(validateAllDescriptions(schema).status).toBe("pass");
  });

  it("warns when some properties lack descriptions", () => {
    const schema = [
      { name: "title", type: "String", description: "Title" },
      { name: "url", type: "String" },
    ];
    const result = validateAllDescriptions(schema);
    expect(result.status).toBe("warn");
    expect(result.message).toContain("url");
  });
});

describe("validateSemanticLabels", () => {
  it("passes when all recommended labels are assigned", () => {
    const schema = [
      { name: "a", type: "String", labels: ["title"] },
      { name: "b", type: "String", labels: ["url"] },
      { name: "c", type: "String", labels: ["iconUrl"] },
      { name: "d", type: "DateTime", labels: ["lastModifiedDateTime"] },
      { name: "e", type: "String", labels: ["createdBy"] },
      { name: "f", type: "DateTime", labels: ["createdDateTime"] },
      { name: "g", type: "StringCollection", labels: ["authors"] },
    ];
    expect(validateSemanticLabels(schema).status).toBe("pass");
  });

  it("warns when a recommended label is missing", () => {
    const schema = [
      { name: "a", type: "String", labels: ["title"] },
    ];
    const result = validateSemanticLabels(schema);
    expect(result.status).toBe("warn");
    expect(result.message).toContain("url");
  });
});

// ── Duplicate Properties ───────────────────────────────────────

describe("validateNoDuplicateProperties", () => {
  it("passes with unique property names", () => {
    const schema = [
      { name: "title", type: "String" },
      { name: "url", type: "String" },
    ];
    expect(validateNoDuplicateProperties(schema).status).toBe("pass");
  });

  it("fails with duplicate property names", () => {
    const schema = [
      { name: "title", type: "String" },
      { name: "url", type: "String" },
      { name: "title", type: "String" },
    ];
    const result = validateNoDuplicateProperties(schema);
    expect(result.status).toBe("fail");
    expect(result.message).toContain("title");
  });
});

// ── Property Types ─────────────────────────────────────────────

describe("validatePropertyTypes", () => {
  it("passes with valid Graph types", () => {
    const schema = [
      { name: "a", type: "String" },
      { name: "b", type: "DateTime" },
      { name: "c", type: "Boolean" },
      { name: "d", type: "Int64" },
      { name: "e", type: "Double" },
      { name: "f", type: "StringCollection" },
    ];
    expect(validatePropertyTypes(schema).status).toBe("pass");
  });

  it("fails with invalid type", () => {
    const schema = [
      { name: "a", type: "String" },
      { name: "b", type: "Integer" },
    ];
    const result = validatePropertyTypes(schema);
    expect(result.status).toBe("fail");
    expect(result.message).toContain("Integer");
  });
});

// ── Connection ID ──────────────────────────────────────────────

describe("validateConnectionId", () => {
  it("accepts valid connection IDs", () => {
    expect(validateConnectionId("msrApiEventContent").status).toBe("pass");
    expect(validateConnectionId("abc").status).toBe("pass");
    expect(validateConnectionId("MyConnector123").status).toBe("pass");
  });

  it("rejects IDs that start with a number", () => {
    expect(validateConnectionId("1abc").status).toBe("fail");
  });

  it("rejects IDs that are too short", () => {
    expect(validateConnectionId("ab").status).toBe("fail");
  });

  it("rejects IDs that are too long", () => {
    expect(validateConnectionId("a".repeat(33)).status).toBe("fail");
  });

  it("rejects IDs with special characters", () => {
    expect(validateConnectionId("my-connector").status).toBe("fail");
    expect(validateConnectionId("my_connector").status).toBe("fail");
    expect(validateConnectionId("my connector").status).toBe("fail");
  });
});

// ── Content Builder Coverage ───────────────────────────────────

describe("validateContentBuilderCoverage", () => {
  it("passes when all content types have builders", () => {
    const types = ["event", "session", "person", "publication", "project", "video"];
    const exports = [
      "buildEventContent",
      "buildSessionContent",
      "buildPersonContent",
      "buildPublicationContent",
      "buildProjectContent",
      "buildVideoContent",
    ];
    expect(validateContentBuilderCoverage(types, exports).status).toBe("pass");
  });

  it("fails when a builder is missing", () => {
    const types = ["event", "session", "person"];
    const exports = ["buildEventContent", "buildSessionContent"];
    const result = validateContentBuilderCoverage(types, exports);
    expect(result.status).toBe("fail");
    expect(result.message).toContain("person");
  });
});

// ── Declarative Agent ──────────────────────────────────────────

describe("validateDeclarativeAgentSchema", () => {
  it("passes with valid $schema", () => {
    const manifest = {
      $schema: "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.3/schema.json",
    };
    expect(validateDeclarativeAgentSchema(manifest).status).toBe("pass");
  });

  it("fails without $schema", () => {
    expect(validateDeclarativeAgentSchema({}).status).toBe("fail");
  });

  it("fails with wrong $schema", () => {
    const manifest = { $schema: "https://example.com/schema.json" };
    expect(validateDeclarativeAgentSchema(manifest).status).toBe("fail");
  });
});

describe("validateGraphConnectorsCapability", () => {
  it("passes when connection_id matches", () => {
    const manifest = {
      capabilities: [
        {
          name: "GraphConnectors",
          connections: [{ connection_id: "msrApiEventContent" }],
        },
      ],
    };
    expect(
      validateGraphConnectorsCapability(manifest, "msrApiEventContent").status,
    ).toBe("pass");
  });

  it("fails when connection_id does not match", () => {
    const manifest = {
      capabilities: [
        {
          name: "GraphConnectors",
          connections: [{ connection_id: "other" }],
        },
      ],
    };
    const result = validateGraphConnectorsCapability(manifest, "msrApiEventContent");
    expect(result.status).toBe("fail");
    expect(result.message).toContain("mismatch");
  });

  it("fails when no capabilities exist", () => {
    expect(
      validateGraphConnectorsCapability({}, "msrApiEventContent").status,
    ).toBe("fail");
  });
});

describe("validateActionsReference", () => {
  it("passes when api-plugin.json is referenced", () => {
    const manifest = {
      actions: [{ id: "test", file: "api-plugin.json" }],
    };
    expect(validateActionsReference(manifest).status).toBe("pass");
  });

  it("fails when a different file is referenced", () => {
    const manifest = {
      actions: [{ id: "test", file: "other.json" }],
    };
    expect(validateActionsReference(manifest).status).toBe("fail");
  });
});

// ── API Plugin ─────────────────────────────────────────────────

describe("validateApiPluginRuntime", () => {
  it("passes with OpenApi runtime referencing openapi.yaml", () => {
    const plugin = {
      runtimes: [{ type: "OpenApi", spec: { url: "openapi.yaml" } }],
    };
    expect(validateApiPluginRuntime(plugin).status).toBe("pass");
  });

  it("fails without runtimes", () => {
    expect(validateApiPluginRuntime({}).status).toBe("fail");
  });
});

describe("validatePluginFunctionsMatchRuntime", () => {
  it("passes when functions and runtime match", () => {
    const plugin = {
      functions: [{ name: "search_events" }, { name: "get_events" }],
      runtimes: [
        { type: "OpenApi", run_for_functions: ["search_events", "get_events"] },
      ],
    };
    expect(validatePluginFunctionsMatchRuntime(plugin).status).toBe("pass");
  });

  it("fails when a function is not in runtime", () => {
    const plugin = {
      functions: [{ name: "search_events" }, { name: "get_events" }],
      runtimes: [
        { type: "OpenApi", run_for_functions: ["search_events"] },
      ],
    };
    const result = validatePluginFunctionsMatchRuntime(plugin);
    expect(result.status).toBe("fail");
    expect(result.message).toContain("get_events");
  });
});

// ── OpenAPI ────────────────────────────────────────────────────

describe("validateOperationIdsUnique", () => {
  it("passes with unique IDs", () => {
    expect(
      validateOperationIdsUnique(["search_events", "get_events"]).status,
    ).toBe("pass");
  });

  it("fails with duplicate IDs", () => {
    const result = validateOperationIdsUnique([
      "search_events",
      "get_events",
      "search_events",
    ]);
    expect(result.status).toBe("fail");
    expect(result.message).toContain("search_events");
  });
});

describe("validateRoutesMatchServer", () => {
  it("passes when all OpenAPI paths exist in server", () => {
    const paths = ["/api/search", "/api/events"];
    const routes = ["/api/search", "/api/events", "/api/health"];
    expect(validateRoutesMatchServer(paths, routes).status).toBe("pass");
  });

  it("fails when an OpenAPI path is missing from server", () => {
    const paths = ["/api/search", "/api/missing"];
    const routes = ["/api/search", "/api/events"];
    const result = validateRoutesMatchServer(paths, routes);
    expect(result.status).toBe("fail");
    expect(result.message).toContain("/api/missing");
  });
});

describe("validateRequiredParamsDocumented", () => {
  it("passes when all required params have descriptions", () => {
    const paths = {
      "/api/search": {
        get: {
          parameters: [
            { name: "query", required: true, description: "Search query" },
          ],
        },
      },
    };
    expect(validateRequiredParamsDocumented(paths).status).toBe("pass");
  });

  it("fails when a required param lacks a description", () => {
    const paths = {
      "/api/search": {
        get: {
          parameters: [{ name: "query", required: true }],
        },
      },
    };
    const result = validateRequiredParamsDocumented(paths);
    expect(result.status).toBe("fail");
    expect(result.message).toContain("query");
  });
});

// ── Cross-Connector ────────────────────────────────────────────

describe("validateConnectionIdMatch", () => {
  it("passes when IDs match", () => {
    expect(
      validateConnectionIdMatch("msrApiEventContent", "msrApiEventContent")
        .status,
    ).toBe("pass");
  });

  it("fails when IDs differ", () => {
    const result = validateConnectionIdMatch("agentId", "schemaId");
    expect(result.status).toBe("fail");
    expect(result.message).toContain("mismatch");
  });
});

describe("validateEnvVarsDocumented", () => {
  it("passes when all vars have comments above them", () => {
    const content = `# App registration
AZURE_TENANT_ID=<value>
# Client
AZURE_CLIENT_ID=<value>`;
    expect(
      validateEnvVarsDocumented(content, "test/.env.example").status,
    ).toBe("pass");
  });

  it("warns when a var has no comment above it", () => {
    const content = `# Header comment
AZURE_TENANT_ID=<value>
AZURE_CLIENT_ID=<value>`;
    const result = validateEnvVarsDocumented(content, "test/.env.example");
    expect(result.status).toBe("warn");
    expect(result.message).toContain("AZURE_CLIENT_ID");
  });
});
