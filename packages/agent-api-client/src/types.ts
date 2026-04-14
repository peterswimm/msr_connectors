/**
 * TypeScript types for the MSR Event Agent API data model.
 *
 * Based on the canonical schema definitions in msr-event-agent-api
 * (src/lib/schemaDefinitions.ts). Only the public, consumer-facing
 * fields are included — internal / embedding fields are omitted.
 */

// ── Events ──────────────────────────────────────────────────

export interface MsrEvent {
  id: string;
  name?: string;
  title?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  location?: string;
  tags?: string[];
  lastUpdated?: string;
  organization?: string;
  subtitle?: string;
  startTime?: string;
  endTime?: string;
  slug?: string;
  excerpt?: string;
  eventTime?: string;
  eventLink?: string;
  recordingLink?: string;
  url?: string;
  researchAreas?: string[];
  regions?: string[];
  eventTypes?: string[];
  impactThemes?: string[];
  sourceUrl?: string;
}

// ── Sessions (eventitems with type "Session") ───────────────

export interface MsrSession {
  id: string;
  eventId: string;
  type?: string;
  name?: string;
  title?: string;
  description?: string;
  tags?: string[];
  startTime?: string;
  endTime?: string;
  date?: string;
  speakers?: string[];
  people?: string[];
  room?: string;
  building?: string;
  floor?: string;
  topic?: string;
  authors?: string[];
  links?: Array<{ type?: string; url?: string; label?: string }>;
  imageUrl?: string;
  aiReason?: string;
  url?: string;
  sessionTypes?: string[];
  slug?: string;
  sourceUrl?: string;
}

// ── People ──────────────────────────────────────────────────

export interface MsrPerson {
  id: string;
  name: string;
  slug?: string;
  title?: string;
  url?: string;
  bio?: string;
  imageUrl?: string;
  researchAreas?: string[];
  lab?: string;
  group?: string;
  region?: string;
  status?: string;
}

// ── Publications ────────────────────────────────────────────

export interface MsrPublication {
  id: string;
  title: string;
  slug?: string;
  abstract?: string;
  datePublished?: string;
  year?: number;
  url?: string;
  authors?: Array<{ name?: string; type?: string; wpId?: number; url?: string }>;
  doi?: string;
  arxivId?: string;
  semanticScholarId?: string;
  venue?: string;
  publisher?: string;
  researchAreas?: string[];
  publicationType?: string;
  fieldsOfStudy?: string[];
  citationCount?: number;
  influentialCitationCount?: number;
}

// ── Projects ────────────────────────────────────────────────

export interface MsrProject {
  id: string;
  title: string;
  slug?: string;
  description?: string;
  excerpt?: string;
  url: string;
  projectStatus?: string;
  researchAreas?: string[];
  impactThemes?: string[];
  eventId?: string;
  sourceUrl?: string;
}

// ── Videos ──────────────────────────────────────────────────

export interface MsrVideo {
  id: string;
  title: string;
  slug?: string;
  description?: string;
  url: string;
  externalUrl?: string;
  secondaryUrl?: string;
  downloadUrl?: string;
  researchAreas?: string[];
  videoTypes?: string[];
  impactThemes?: string[];
  sourceUrl?: string;
}

// ── API response envelope ───────────────────────────────────

export interface ApiListResponse<T> {
  items: T[];
  totalCount: number;
  nextLink?: string;
}

// ── Content domains exposed by the API ──────────────────────

export type ContentDomain =
  | "events"
  | "sessions"
  | "people"
  | "publications"
  | "projects"
  | "videos";

// ── Query parameters accepted by list endpoints ─────────────

export interface QueryParams {
  /** Comma-separated list of fields to return */
  fields?: string;
  /** Maximum number of items to return */
  top?: number;
  /** Number of items to skip (offset) */
  skip?: number;
  /** OData-style filter expression */
  filter?: string;
  /** Free-text search query */
  q?: string;
  /** Maximum number of items (alias used by some endpoints) */
  limit?: number;
}
