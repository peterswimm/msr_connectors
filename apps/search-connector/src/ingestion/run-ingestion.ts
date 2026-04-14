/**
 * Content ingestion service — fetches MSR Event Agent content from the data API
 * and pushes it to the Microsoft Graph connector as external items.
 *
 * Run: npm run ingest
 *
 * Best practices applied:
 * - Throttle-resilient retry with exponential backoff on HTTP 429
 * - Concurrent ingestion via semaphore
 * - Payload size check before each PUT
 * - Rich, information-dense content built via content-builder
 * - Pre-computed summary item for aggregate Copilot queries
 */
import {
  createGraphClient,
  throttledRequest,
  createSemaphore,
  checkPayloadSize,
} from "@msr-connectors/graph-connector-core";
import { AgentApiClient } from "@msr-connectors/agent-api-client";
import type {
  MsrEvent,
  MsrSession,
  MsrPerson,
  MsrPublication,
  MsrProject,
  MsrVideo,
} from "@msr-connectors/agent-api-client";
import { getConnectionConfig } from "../schema/msr-schema.js";
import {
  buildEventContent,
  buildSessionContent,
  buildPersonContent,
  buildPublicationContent,
  buildProjectContent,
  buildVideoContent,
  buildSummaryItem,
} from "./content-builder.js";

const DATA_API_URL = process.env.DATA_API_URL ?? "http://localhost:7071";
const CONCURRENCY = parseInt(process.env.INGESTION_CONCURRENCY ?? "4", 10);

interface ExternalItem {
  id: string;
  properties: Record<string, unknown>;
  content: { type: "text" | "html"; value: string };
  acl: Array<{ type: "everyone" | "user" | "group"; value: string; accessType: "grant" | "deny" }>;
}

const apiClient = new AgentApiClient({ baseUrl: DATA_API_URL });

async function fetchEvents(): Promise<ExternalItem[]> {
  const { items } = await apiClient.getEvents({ limit: 500 });
  return items.map((e: MsrEvent) => ({
    id: `event-${e.id}`,
    properties: {
      contentType: "event",
      title: e.title ?? e.name ?? "",
      description: e.description ?? "",
      url: e.url ?? "",
      startDate: e.startDate ?? null,
      endDate: e.endDate ?? null,
      location: e.location ?? "",
      lastModifiedDateTime: e.lastUpdated ?? new Date().toISOString(),
      createdBy: "",
    },
    content: { type: "text" as const, value: buildEventContent(e) },
    acl: [{ type: "everyone" as const, value: "everyone", accessType: "grant" as const }],
  }));
}

async function fetchSessions(): Promise<ExternalItem[]> {
  const { items } = await apiClient.getSessions({ limit: 500 });
  return items.map((s: MsrSession) => ({
    id: `session-${s.id}`,
    properties: {
      contentType: "session",
      title: s.title ?? s.name ?? "",
      description: s.description ?? "",
      url: s.url ?? "",
      speakers: s.speakers ?? [],
      startTime: s.startTime ?? null,
      lastModifiedDateTime: new Date().toISOString(),
      createdBy: Array.isArray(s.speakers) ? s.speakers[0] ?? "" : "",
    },
    content: { type: "text" as const, value: buildSessionContent(s) },
    acl: [{ type: "everyone" as const, value: "everyone", accessType: "grant" as const }],
  }));
}

async function fetchPeople(): Promise<ExternalItem[]> {
  const { items } = await apiClient.getPeople({ limit: 500 });
  return items.map((p: MsrPerson) => ({
    id: `person-${p.id}`,
    properties: {
      contentType: "person",
      title: p.name ?? "",
      personName: p.name ?? "",
      description: p.bio ?? "",
      url: p.url ?? "",
      role: p.title ?? "",
      researchAreas: p.researchAreas ?? [],
      lastModifiedDateTime: new Date().toISOString(),
      createdBy: "",
    },
    content: { type: "text" as const, value: buildPersonContent(p) },
    acl: [{ type: "everyone" as const, value: "everyone", accessType: "grant" as const }],
  }));
}

async function fetchPublications(): Promise<ExternalItem[]> {
  const { items } = await apiClient.getPublications({ limit: 500 });
  return items.map((pub: MsrPublication) => {
    const authorNames = (pub.authors ?? []).map((a) =>
      typeof a === "string" ? a : a.name ?? ""
    ).filter(Boolean);
    return {
      id: `pub-${pub.id}`,
      properties: {
        contentType: "publication",
        title: pub.title ?? "",
        description: pub.abstract ?? "",
        url: pub.url ?? "",
        authors: authorNames,
        publicationDate: pub.datePublished ?? null,
        lastModifiedDateTime: new Date().toISOString(),
        createdBy: authorNames[0] ?? "",
      },
      content: { type: "text" as const, value: buildPublicationContent(pub) },
      acl: [{ type: "everyone" as const, value: "everyone", accessType: "grant" as const }],
    };
  });
}

async function fetchProjects(): Promise<ExternalItem[]> {
  const { items } = await apiClient.getProjects({ limit: 500 });
  return items.map((p: MsrProject) => ({
    id: `project-${p.id}`,
    properties: {
      contentType: "project",
      title: p.title ?? "",
      description: p.description ?? "",
      url: p.url ?? "",
      tags: p.researchAreas ?? [],
      status: p.projectStatus ?? "active",
      lastModifiedDateTime: new Date().toISOString(),
      createdBy: "",
    },
    content: { type: "text" as const, value: buildProjectContent(p) },
    acl: [{ type: "everyone" as const, value: "everyone", accessType: "grant" as const }],
  }));
}

async function fetchVideos(): Promise<ExternalItem[]> {
  const { items } = await apiClient.getVideos({ limit: 500 });
  return items.map((v: MsrVideo) => ({
    id: `video-${v.id}`,
    properties: {
      contentType: "video",
      title: v.title ?? "",
      description: v.description ?? "",
      url: v.url ?? "",
      tags: v.researchAreas ?? [],
      lastModifiedDateTime: new Date().toISOString(),
      createdBy: "",
    },
    content: { type: "text" as const, value: buildVideoContent(v) },
    acl: [{ type: "everyone" as const, value: "everyone", accessType: "grant" as const }],
  }));
}

async function pushItems(items: ExternalItem[], connectionId: string) {
  const client = createGraphClient();
  const semaphore = createSemaphore(CONCURRENCY);
  let success = 0;
  let failed = 0;
  let skipped = 0;

  const tasks = items.map(async (item) => {
    try {
      checkPayloadSize(item);
    } catch {
      console.warn(`  ⚠ Skipping ${item.id}: payload exceeds size limit`);
      skipped++;
      return;
    }

    const release = await semaphore.acquire();
    try {
      await throttledRequest(() =>
        client.api(`/external/connections/${connectionId}/items/${item.id}`).put(item),
      );
      success++;
    } catch (err) {
      console.error(`  ✗ Failed to push ${item.id}:`, err);
      failed++;
    } finally {
      release();
    }
  });

  await Promise.all(tasks);
  return { success, failed, skipped };
}

async function runIngestion() {
  const config = getConnectionConfig();
  console.log(`\nMSR Event Agent Ingestion → ${config.id}`);
  console.log("=".repeat(50));

  console.log("\n📅 Fetching events...");
  const events = await fetchEvents();
  console.log(`   Found ${events.length} events`);

  console.log("🎤 Fetching sessions...");
  const sessions = await fetchSessions();
  console.log(`   Found ${sessions.length} sessions`);

  console.log("👤 Fetching people...");
  const people = await fetchPeople();
  console.log(`   Found ${people.length} people`);

  console.log("📚 Fetching publications...");
  const publications = await fetchPublications();
  console.log(`   Found ${publications.length} publications`);

  console.log("🔬 Fetching projects...");
  const projects = await fetchProjects();
  console.log(`   Found ${projects.length} projects`);

  console.log("🎬 Fetching videos...");
  const videos = await fetchVideos();
  console.log(`   Found ${videos.length} videos`);

  const summary = buildSummaryItem({
    events: events.length,
    sessions: sessions.length,
    people: people.length,
    publications: publications.length,
    projects: projects.length,
    videos: videos.length,
  });

  const allItems: ExternalItem[] = [
    ...events, ...sessions, ...people, ...publications, ...projects, ...videos, summary,
  ];

  console.log(`\n📤 Pushing ${allItems.length} items (concurrency: ${CONCURRENCY})...`);

  if (events.length + sessions.length + people.length + publications.length + projects.length + videos.length === 0) {
    console.log("⚠ No items to ingest. Is the DATA_API_URL configured?");
    return;
  }

  const result = await pushItems(allItems, config.id);
  console.log(
    `\n✓ Ingestion complete: ${result.success} succeeded, ${result.failed} failed, ${result.skipped} skipped`,
  );
}

runIngestion().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
