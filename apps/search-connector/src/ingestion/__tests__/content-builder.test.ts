import { describe, it, expect } from "vitest";
import {
  buildEventContent,
  buildSessionContent,
  buildPersonContent,
  buildPublicationContent,
  buildProjectContent,
  buildVideoContent,
  buildSummaryItem,
} from "../content-builder.js";

describe("buildEventContent", () => {
  it("leads with event title", () => {
    const result = buildEventContent({ id: "1", title: "MSR Summit 2026" });
    expect(result.startsWith("Event: MSR Summit 2026")).toBe(true);
  });

  it("includes date range and location", () => {
    const result = buildEventContent({
      id: "1",
      title: "Summit",
      startDate: "2026-06-01",
      endDate: "2026-06-03",
      location: "Seattle, WA",
    });
    expect(result).toContain("Date: 2026-06-01 – 2026-06-03");
    expect(result).toContain("Location: Seattle, WA");
  });
});

describe("buildSessionContent", () => {
  it("leads with session title and includes speakers", () => {
    const result = buildSessionContent({
      id: "1",
      eventId: "e1",
      title: "AI Talk",
      speakers: ["Alice", "Bob"],
    });
    expect(result.startsWith("Session: AI Talk")).toBe(true);
    expect(result).toContain("Speakers: Alice, Bob");
  });
});

describe("buildPersonContent", () => {
  it("leads with person name and includes role", () => {
    const result = buildPersonContent({
      id: "1",
      name: "Jane Doe",
      title: "Principal Researcher",
    });
    expect(result.startsWith("Person: Jane Doe")).toBe(true);
    expect(result).toContain("Role: Principal Researcher");
  });

  it("includes research areas", () => {
    const result = buildPersonContent({
      id: "1",
      name: "Jane",
      researchAreas: ["ML", "NLP"],
    });
    expect(result).toContain("Research Areas: ML, NLP");
  });
});

describe("buildPublicationContent", () => {
  it("leads with publication title", () => {
    const result = buildPublicationContent({ id: "1", title: "AI Safety Paper" });
    expect(result.startsWith("Publication: AI Safety Paper")).toBe(true);
  });

  it("includes author names", () => {
    const result = buildPublicationContent({
      id: "1",
      title: "Paper",
      authors: [{ name: "Alice" }, { name: "Bob" }],
    });
    expect(result).toContain("Authors: Alice, Bob");
  });
});

describe("buildProjectContent", () => {
  it("leads with project title and includes status", () => {
    const result = buildProjectContent({
      id: "1",
      title: "Project X",
      url: "",
      projectStatus: "active",
    });
    expect(result.startsWith("Project: Project X")).toBe(true);
    expect(result).toContain("Status: active");
  });
});

describe("buildVideoContent", () => {
  it("leads with video title", () => {
    const result = buildVideoContent({ id: "1", title: "Keynote Replay", url: "" });
    expect(result.startsWith("Video: Keynote Replay")).toBe(true);
  });

  it("includes tags from researchAreas", () => {
    const result = buildVideoContent({
      id: "1",
      title: "T",
      url: "",
      researchAreas: ["AI", "Vision"],
    });
    expect(result).toContain("Tags: AI, Vision");
  });
});

describe("buildSummaryItem", () => {
  const counts = { events: 5, sessions: 20, people: 10, publications: 50, projects: 8, videos: 12 };

  it("has a deterministic id with today's date", () => {
    const item = buildSummaryItem(counts);
    const today = new Date().toISOString().slice(0, 10);
    expect(item.id).toBe(`summary-msr-events-${today}`);
  });

  it("content includes all counts", () => {
    const item = buildSummaryItem(counts);
    expect(item.content.value).toContain("Events indexed: 5");
    expect(item.content.value).toContain("Sessions indexed: 20");
    expect(item.content.value).toContain("People indexed: 10");
    expect(item.content.value).toContain("Publications indexed: 50");
    expect(item.content.value).toContain("Projects indexed: 8");
    expect(item.content.value).toContain("Videos indexed: 12");
  });

  it("reports correct total", () => {
    const item = buildSummaryItem(counts);
    expect(item.content.value).toContain("Total items: 105");
  });

  it("has everyone ACL with grant", () => {
    const item = buildSummaryItem(counts);
    expect(item.acl[0]).toMatchObject({ type: "everyone", accessType: "grant" });
  });
});
