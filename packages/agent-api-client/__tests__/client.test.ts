import { describe, it, expect, vi, beforeEach } from "vitest";
import { AgentApiClient } from "../src/client.js";

/* ── Mock global fetch ────────────────────────────────────── */

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Error",
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
    headers: new Headers(),
  } as unknown as Response;
}

beforeEach(() => {
  mockFetch.mockReset();
});

/* ── Tests ─────────────────────────────────────────────────── */

describe("AgentApiClient", () => {
  const client = new AgentApiClient({ baseUrl: "https://api.example.com" });

  // ── URL construction ───────────────────────────────────────

  it("constructs URLs correctly with query params", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));

    await client.getEvents({ top: 10, skip: 5, fields: "id,title", filter: "type eq 'conference'" });

    const calledUrl = new URL(mockFetch.mock.calls[0][0] as string);
    expect(calledUrl.origin).toBe("https://api.example.com");
    expect(calledUrl.pathname).toBe("/v1/events");
    expect(calledUrl.searchParams.get("top")).toBe("10");
    expect(calledUrl.searchParams.get("skip")).toBe("5");
    expect(calledUrl.searchParams.get("fields")).toBe("id,title");
    expect(calledUrl.searchParams.get("filter")).toBe("type eq 'conference'");
  });

  it("skips empty / undefined query params", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));

    await client.getPeople({ q: "smith" });

    const calledUrl = new URL(mockFetch.mock.calls[0][0] as string);
    expect(calledUrl.searchParams.get("q")).toBe("smith");
    expect(calledUrl.searchParams.has("top")).toBe(false);
    expect(calledUrl.searchParams.has("skip")).toBe(false);
    expect(calledUrl.searchParams.has("fields")).toBe(false);
    expect(calledUrl.searchParams.has("filter")).toBe(false);
  });

  it("strips trailing slash from base URL", async () => {
    const c = new AgentApiClient({ baseUrl: "https://api.example.com/" });
    mockFetch.mockResolvedValueOnce(jsonResponse([]));

    await c.getEvents();

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toMatch(/^https:\/\/api\.example\.com\/v1\/events/);
    expect(calledUrl).not.toContain("//v1");
  });

  // ── Endpoint mapping ───────────────────────────────────────

  it("getEvents calls /v1/events", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    await client.getEvents();
    expect(mockFetch.mock.calls[0][0]).toContain("/v1/events");
  });

  it("getSessions calls /v1/sessions", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    await client.getSessions();
    expect(mockFetch.mock.calls[0][0]).toContain("/v1/sessions");
  });

  it("getPeople calls /v1/people", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    await client.getPeople();
    expect(mockFetch.mock.calls[0][0]).toContain("/v1/people");
  });

  it("getPublications calls /v1/publications", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    await client.getPublications();
    expect(mockFetch.mock.calls[0][0]).toContain("/v1/publications");
  });

  it("getProjects calls /v1/projects", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    await client.getProjects();
    expect(mockFetch.mock.calls[0][0]).toContain("/v1/projects");
  });

  it("getVideos calls /v1/videos", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    await client.getVideos();
    expect(mockFetch.mock.calls[0][0]).toContain("/v1/videos");
  });

  it("getAll routes to the correct domain", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    await client.getAll("publications", { limit: 5 });

    const calledUrl = new URL(mockFetch.mock.calls[0][0] as string);
    expect(calledUrl.pathname).toBe("/v1/publications");
    expect(calledUrl.searchParams.get("limit")).toBe("5");
  });

  // ── Response parsing ───────────────────────────────────────

  it("parses plain array response", async () => {
    const items = [{ id: "1", title: "A" }];
    mockFetch.mockResolvedValueOnce(jsonResponse(items));

    const result = await client.getEvents();
    expect(result.items).toEqual(items);
    expect(result.totalCount).toBe(1);
  });

  it("parses { value: [...] } response", async () => {
    const items = [{ id: "1" }, { id: "2" }];
    mockFetch.mockResolvedValueOnce(jsonResponse({ value: items, totalCount: 42, nextLink: "/v1/events?skip=2" }));

    const result = await client.getEvents();
    expect(result.items).toEqual(items);
    expect(result.totalCount).toBe(42);
    expect(result.nextLink).toBe("/v1/events?skip=2");
  });

  // ── Health check ───────────────────────────────────────────

  it("healthCheck returns status and url", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ status: "healthy" }));

    const health = await client.healthCheck();
    expect(health.status).toBe("healthy");
    expect(health.url).toBe("https://api.example.com");
    expect(mockFetch.mock.calls[0][0]).toContain("/v1/health");
  });

  // ── Error handling ─────────────────────────────────────────

  it("throws on non-OK response with meaningful error", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ error: "not found" }, 404));

    await expect(client.getEvents()).rejects.toThrow(/Agent API request failed: 404/);
  });

  it("includes pathname in error message", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse("server error", 500));

    await expect(client.getPeople()).rejects.toThrow(/\/v1\/people/);
  });

  // ── Custom headers ─────────────────────────────────────────

  it("sends custom headers with every request", async () => {
    const c = new AgentApiClient({
      baseUrl: "https://api.example.com",
      headers: { Authorization: "Bearer tok123" },
    });
    mockFetch.mockResolvedValueOnce(jsonResponse([]));

    await c.getEvents();

    const options = mockFetch.mock.calls[0][1] as RequestInit;
    expect(options.headers).toEqual({ Authorization: "Bearer tok123" });
  });
});
