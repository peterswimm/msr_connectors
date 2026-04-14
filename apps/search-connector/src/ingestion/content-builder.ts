/**
 * Content building utilities for MSR Event Agent content items.
 *
 * Best practices applied:
 * - Lead with the most important information
 * - Use labeled sections for structure
 * - Concatenate related fields into a single rich content value
 * - Include metadata inline to help Copilot understand context
 *
 * Reference: https://learn.microsoft.com/graph/connecting-external-content-manage-items
 */

import type {
  MsrEvent,
  MsrSession,
  MsrPerson,
  MsrPublication,
  MsrProject,
  MsrVideo,
} from "@msr-connectors/agent-api-client";

function joinList(arr: unknown): string {
  return Array.isArray(arr) ? arr.join(", ") : "";
}

export function buildEventContent(e: Partial<MsrEvent>): string {
  const parts = [`Event: ${e.title ?? e.name ?? ""}`];
  if (e.startDate) parts.push(`Date: ${e.startDate}${e.endDate ? ` – ${e.endDate}` : ""}`);
  if (e.location) parts.push(`Location: ${e.location}`);
  if (e.description) parts.push(`\nDescription: ${e.description}`);
  return parts.join("\n");
}

export function buildSessionContent(s: Partial<MsrSession>): string {
  const parts = [`Session: ${s.title ?? s.name ?? ""}`];
  if (s.speakers) parts.push(`Speakers: ${joinList(s.speakers)}`);
  if (s.startTime) parts.push(`Start Time: ${s.startTime}`);
  if (s.description) parts.push(`\nDescription: ${s.description}`);
  return parts.join("\n");
}

export function buildPersonContent(p: Partial<MsrPerson>): string {
  const parts = [`Person: ${p.name ?? ""}`];
  if (p.title) parts.push(`Role: ${p.title}`);
  if (p.researchAreas) parts.push(`Research Areas: ${joinList(p.researchAreas)}`);
  if (p.bio) parts.push(`\nBio: ${p.bio}`);
  return parts.join("\n");
}

export function buildPublicationContent(pub: Partial<MsrPublication>): string {
  const parts = [`Publication: ${pub.title ?? ""}`];
  if (pub.authors) {
    const names = pub.authors.map((a) => (typeof a === "string" ? a : a.name ?? "")).filter(Boolean);
    if (names.length > 0) parts.push(`Authors: ${names.join(", ")}`);
  }
  if (pub.datePublished) parts.push(`Published: ${pub.datePublished}`);
  if (pub.abstract) parts.push(`\nAbstract: ${pub.abstract}`);
  return parts.join("\n");
}

export function buildProjectContent(p: Partial<MsrProject>): string {
  const parts = [`Project: ${p.title ?? ""}`];
  if (p.projectStatus) parts.push(`Status: ${p.projectStatus}`);
  if (p.researchAreas) parts.push(`Tags: ${joinList(p.researchAreas)}`);
  if (p.description) parts.push(`\nDescription: ${p.description}`);
  return parts.join("\n");
}

export function buildVideoContent(v: Partial<MsrVideo>): string {
  const parts = [`Video: ${v.title ?? ""}`];
  if (v.researchAreas) parts.push(`Tags: ${joinList(v.researchAreas)}`);
  if (v.description) parts.push(`\nDescription: ${v.description}`);
  return parts.join("\n");
}

/**
 * Builds a pre-computed summary item for aggregate Copilot queries.
 * Ingest alongside detail items so Copilot can answer count/trend questions.
 */
export function buildSummaryItem(counts: {
  events: number;
  sessions: number;
  people: number;
  publications: number;
  projects: number;
  videos: number;
}) {
  const now = new Date().toISOString();
  const contentParts = [
    `MSR Event Agent Content Summary — ${now.slice(0, 10)}`,
    `Events indexed: ${counts.events}`,
    `Sessions indexed: ${counts.sessions}`,
    `People indexed: ${counts.people}`,
    `Publications indexed: ${counts.publications}`,
    `Projects indexed: ${counts.projects}`,
    `Videos indexed: ${counts.videos}`,
    `Total items: ${Object.values(counts).reduce((a, b) => a + b, 0)}`,
  ];

  return {
    id: `summary-msr-events-${now.slice(0, 10)}`,
    properties: {
      contentType: "summary",
      title: `MSR Event Agent Content Summary — ${now.slice(0, 10)}`,
      lastModifiedDateTime: now,
      createdBy: "",
    },
    content: {
      type: "text" as const,
      value: contentParts.join("\n"),
    },
    acl: [{ type: "everyone" as const, value: "everyone", accessType: "grant" as const }],
  };
}
