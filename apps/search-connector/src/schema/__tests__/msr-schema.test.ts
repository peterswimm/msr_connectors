import { describe, it, expect } from "vitest";
import { MSR_API_CONTENT_SCHEMA, getConnectionConfig } from "../msr-schema.js";

describe("MSR_API_CONTENT_SCHEMA", () => {
  it("contains required semantic labels: title, url, iconUrl", () => {
    const labels = MSR_API_CONTENT_SCHEMA.flatMap((p) => p.labels ?? []);
    expect(labels).toContain("title");
    expect(labels).toContain("url");
    expect(labels).toContain("iconUrl");
  });

  it("does not mark description as retrievable (performance best practice)", () => {
    const desc = MSR_API_CONTENT_SCHEMA.find((p) => p.name === "description");
    expect(desc?.isRetrievable).toBeFalsy();
  });

  it("marks tags as isExactMatchRequired when refinable", () => {
    const tags = MSR_API_CONTENT_SCHEMA.find((p) => p.name === "tags");
    expect(tags?.isRefinable).toBe(true);
    expect(tags?.isExactMatchRequired).toBe(true);
  });

  it("does not set both isSearchable and isRefinable on the same property", () => {
    for (const prop of MSR_API_CONTENT_SCHEMA) {
      if (prop.isSearchable && prop.isRefinable) {
        throw new Error(
          `Property "${prop.name}" has both isSearchable and isRefinable — mutually exclusive`,
        );
      }
    }
  });

  it("has at most 128 properties (schema limit)", () => {
    expect(MSR_API_CONTENT_SCHEMA.length).toBeLessThanOrEqual(128);
  });

  it("marks createdBy as queryable", () => {
    const createdBy = MSR_API_CONTENT_SCHEMA.find((p) => p.name === "createdBy");
    expect(createdBy?.isQueryable).toBe(true);
  });

  it("marks role as both queryable and refinable", () => {
    const role = MSR_API_CONTENT_SCHEMA.find((p) => p.name === "role");
    expect(role?.isQueryable).toBe(true);
    expect(role?.isRefinable).toBe(true);
  });

  it("all searchable properties have descriptions", () => {
    const missing = MSR_API_CONTENT_SCHEMA.filter((p) => !p.description);
    expect(missing.map((p) => p.name)).toEqual([]);
  });

  it("all retrievable properties used as labels are marked retrievable", () => {
    const labeled = MSR_API_CONTENT_SCHEMA.filter((p) => p.labels && p.labels.length > 0);
    for (const prop of labeled) {
      expect(prop.isRetrievable, `${prop.name} has a label but is not retrievable`).toBe(true);
    }
  });
});

describe("getConnectionConfig", () => {
  it("returns default connection id", () => {
    const config = getConnectionConfig();
    expect(config.id).toBe("msrApiEventContent");
  });

  it("returns a contentCategory", () => {
    const config = getConnectionConfig();
    expect(config.contentCategory).toBeTruthy();
  });

  it("returns a rich description (> 50 chars)", () => {
    const config = getConnectionConfig();
    expect(config.description.length).toBeGreaterThan(50);
  });
});
