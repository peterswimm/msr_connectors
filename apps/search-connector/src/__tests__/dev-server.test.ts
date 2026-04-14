import { describe, it, expect } from "vitest";
import { generateOpenApiSpec } from "../openapi-spec.js";

describe("generateOpenApiSpec", () => {
  const spec = generateOpenApiSpec(8081);

  it("returns a valid OpenAPI 3.0 structure", () => {
    expect(spec.openapi).toBe("3.0.3");
    expect(spec.info).toBeDefined();
    expect(spec.info.title).toBe("MSR Search Connector — Dev API");
    expect(spec.info.version).toBe("0.1.0");
    expect(spec.paths).toBeDefined();
    expect(spec.components?.schemas).toBeDefined();
  });

  it("includes the local dev server URL", () => {
    expect(spec.servers).toHaveLength(1);
    expect(spec.servers[0].url).toBe("http://localhost:8081");
  });

  it("documents the /health endpoint", () => {
    expect(spec.paths["/health"]).toBeDefined();
    expect(spec.paths["/health"].get.operationId).toBe("healthCheck");
  });

  it("documents the /admin/status endpoint", () => {
    expect(spec.paths["/admin/status"]).toBeDefined();
    expect(spec.paths["/admin/status"].get.operationId).toBe("getAdminStatus");
    expect(spec.paths["/admin/status"].get.tags).toContain("Admin");
  });

  it("documents the /admin/schema endpoint", () => {
    expect(spec.paths["/admin/schema"]).toBeDefined();
    expect(spec.paths["/admin/schema"].get.operationId).toBe("getAdminSchema");
    expect(spec.paths["/admin/schema"].get.tags).toContain("Admin");
  });

  it("includes component schemas for all response types", () => {
    const schemas = spec.components.schemas;
    expect(schemas.HealthResponse).toBeDefined();
    expect(schemas.StatusResponse).toBeDefined();
    expect(schemas.SchemaResponse).toBeDefined();
  });

  it("reflects the connection config in examples", () => {
    const statusSchema = spec.components.schemas.StatusResponse;
    expect(
      statusSchema.properties.connectionConfig.properties.id.example,
    ).toBeDefined();
  });

  it("reflects schema property count in example", () => {
    const schemaResp = spec.components.schemas.SchemaResponse;
    expect(schemaResp.properties.schemaPropertyCount.example).toBeGreaterThan(0);
  });
});
