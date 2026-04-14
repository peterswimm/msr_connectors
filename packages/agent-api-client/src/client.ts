/**
 * Typed client for the MSR Event Agent API.
 *
 * Uses native `fetch` — no runtime dependencies.
 */
import type {
  ApiListResponse,
  ContentDomain,
  MsrEvent,
  MsrPerson,
  MsrProject,
  MsrPublication,
  MsrSession,
  MsrVideo,
  QueryParams,
} from "./types.js";

export interface AgentApiClientOptions {
  /** Base URL of the Agent API (e.g. "http://localhost:7071") */
  baseUrl: string;
  /** Extra headers sent with every request */
  headers?: Record<string, string>;
}

export class AgentApiClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;

  constructor(options: AgentApiClientOptions) {
    // Strip trailing slash so path concatenation is predictable
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.headers = options.headers ?? {};
  }

  // ── Domain helpers ──────────────────────────────────────────

  async getEvents(params?: QueryParams): Promise<ApiListResponse<MsrEvent>> {
    return this.fetchList<MsrEvent>("/v1/events", params);
  }

  async getSessions(params?: QueryParams): Promise<ApiListResponse<MsrSession>> {
    return this.fetchList<MsrSession>("/v1/sessions", params);
  }

  async getPeople(params?: QueryParams): Promise<ApiListResponse<MsrPerson>> {
    return this.fetchList<MsrPerson>("/v1/people", params);
  }

  async getPublications(params?: QueryParams): Promise<ApiListResponse<MsrPublication>> {
    return this.fetchList<MsrPublication>("/v1/publications", params);
  }

  async getProjects(params?: QueryParams): Promise<ApiListResponse<MsrProject>> {
    return this.fetchList<MsrProject>("/v1/projects", params);
  }

  async getVideos(params?: QueryParams): Promise<ApiListResponse<MsrVideo>> {
    return this.fetchList<MsrVideo>("/v1/videos", params);
  }

  async getAll(domain: ContentDomain, params?: QueryParams): Promise<ApiListResponse<unknown>> {
    return this.fetchList(`/v1/${domain}`, params);
  }

  // ── Health check ────────────────────────────────────────────

  async healthCheck(): Promise<{ status: string; url: string }> {
    const res = await this.request("/v1/health");
    const body = (await res.json()) as Record<string, unknown>;
    return { status: String(body.status ?? "ok"), url: this.baseUrl };
  }

  // ── Internals ───────────────────────────────────────────────

  private async fetchList<T>(path: string, params?: QueryParams): Promise<ApiListResponse<T>> {
    const res = await this.request(path, params);
    const body = await res.json();

    // The agent API may return a plain array or an object with a `value` array.
    const items: T[] = Array.isArray(body)
      ? body
      : Array.isArray((body as Record<string, unknown>).value)
        ? ((body as Record<string, unknown>).value as T[])
        : [];

    const totalCount =
      typeof (body as Record<string, unknown>).totalCount === "number"
        ? (body as Record<string, unknown>).totalCount as number
        : items.length;

    const nextLink =
      typeof (body as Record<string, unknown>).nextLink === "string"
        ? ((body as Record<string, unknown>).nextLink as string)
        : undefined;

    return { items, totalCount, nextLink };
  }

  private async request(path: string, params?: QueryParams): Promise<Response> {
    const url = new URL(`${this.baseUrl}${path}`);

    if (params) {
      if (params.fields) url.searchParams.set("fields", params.fields);
      if (params.top != null) url.searchParams.set("top", String(params.top));
      if (params.skip != null) url.searchParams.set("skip", String(params.skip));
      if (params.filter) url.searchParams.set("filter", params.filter);
      if (params.q) url.searchParams.set("q", params.q);
      if (params.limit != null) url.searchParams.set("limit", String(params.limit));
    }

    const res = await fetch(url.toString(), { headers: this.headers });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `Agent API request failed: ${res.status} ${res.statusText} — ${url.pathname}${text ? ` — ${text}` : ""}`
      );
    }

    return res;
  }
}
