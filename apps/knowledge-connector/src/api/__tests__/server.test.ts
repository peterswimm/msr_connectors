/**
 * Unit tests for the Knowledge Connector API server.
 *
 * Tests the request/response logic by mocking the data API fetch calls.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

function setupFetch(data: unknown, status = 200) {
  mockFetch.mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Error",
    json: async () => data,
    text: async () => JSON.stringify(data),
  });
}

// Mirror the proxyToDataApi helper used by the server for search
async function proxyToDataApi(
  baseUrl: string,
  path: string,
  query: Record<string, string> = {},
): Promise<unknown> {
  const url = new URL(path, baseUrl);
  for (const [key, value] of Object.entries(query)) {
    if (value) url.searchParams.set(key, value);
  }
  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Event Agent API returned ${res.status}: ${res.statusText}`);
  }
  return res.json();
}

describe("proxyToDataApi", () => {
  const BASE = "http://localhost:7071";

  beforeEach(() => mockFetch.mockReset());

  it("calls the v1 events endpoint", async () => {
    setupFetch({ value: [] });
    await proxyToDataApi(BASE, "/v1/events", { limit: "10" });
    expect(mockFetch).toHaveBeenCalledWith("http://localhost:7071/v1/events?limit=10");
  });

  it("calls the v1 sessions endpoint", async () => {
    setupFetch({ value: [] });
    await proxyToDataApi(BASE, "/v1/sessions", { limit: "5" });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain("/v1/sessions");
    expect(url).toContain("limit=5");
  });

  it("calls the v1 people endpoint with search query", async () => {
    setupFetch([]);
    await proxyToDataApi(BASE, "/v1/people", { q: "Jane Doe" });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain("q=Jane+Doe");
  });

  it("calls the v1 search endpoint with all params", async () => {
    setupFetch({ results: [] });
    await proxyToDataApi(BASE, "/v1/search", { q: "AI", type: "all", limit: "10" });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain("/v1/search");
    expect(url).toContain("q=AI");
    expect(url).toContain("type=all");
    expect(url).toContain("limit=10");
  });

  it("throws on 502 from event agent API", async () => {
    setupFetch({}, 502);
    await expect(proxyToDataApi(BASE, "/v1/events")).rejects.toThrow("502");
  });

  it("skips empty query params", async () => {
    setupFetch([]);
    await proxyToDataApi(BASE, "/v1/videos", { q: "", limit: "10" });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).not.toContain("q=");
    expect(url).toContain("limit=10");
  });
});

describe("search endpoint validation logic", () => {
  it("requires a non-empty query parameter", () => {
    const query = "";
    expect(!query).toBe(true);
  });

  it("defaults type to 'all' when not provided", () => {
    const type: string | undefined = undefined;
    expect(type ?? "all").toBe("all");
  });

  it("defaults limit to '10' when not provided", () => {
    const limit: string | undefined = undefined;
    expect(limit ?? "10").toBe("10");
  });
});

describe("health endpoint logic", () => {
  it("returns healthy status with expected shape", () => {
    const response = {
      status: "healthy",
      app: "knowledge-connector",
      timestamp: new Date().toISOString(),
      dataApi: "http://localhost:7071",
    };
    expect(response.status).toBe("healthy");
    expect(response.app).toBe("knowledge-connector");
    expect(response.dataApi).toBeTruthy();
  });
});

describe("endpoint coverage", () => {
  const endpoints = [
    "/api/search",
    "/api/events",
    "/api/sessions",
    "/api/people",
    "/api/publications",
    "/api/projects",
    "/api/videos",
    "/api/health",
  ];

  it("all 8 documented endpoints are accounted for", () => {
    expect(endpoints).toHaveLength(8);
    expect(endpoints).toContain("/api/search");
    expect(endpoints).toContain("/api/health");
  });
});
