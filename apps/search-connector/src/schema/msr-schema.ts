/**
 * Graph Connector schema definitions for MSR Event Agent content types.
 *
 * Defines the external connection schema that tells Microsoft Search / Copilot
 * how to interpret and display MSR content items. Covers events, sessions,
 * people, publications, projects, and videos.
 *
 * Reference: https://learn.microsoft.com/graph/connecting-external-content-manage-schema
 */

/** Schema property definition for the Graph connector. */
interface SchemaProperty {
  name: string;
  type: "String" | "DateTime" | "Boolean" | "Int64" | "Double" | "StringCollection";
  isSearchable?: boolean;
  isRetrievable?: boolean;
  isQueryable?: boolean;
  isRefinable?: boolean;
  isExactMatchRequired?: boolean;
  labels?: string[];
  aliases?: string[];
  description?: string;
}

/**
 * Unified schema for all MSR Event Agent content types.
 * Each item has a `contentType` property to distinguish between types.
 */
export const MSR_API_CONTENT_SCHEMA: SchemaProperty[] = [
  // Common fields
  {
    name: "contentType",
    type: "String",
    isSearchable: false,
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    aliases: ["type", "category"],
    description: "The type of MSR content: event, session, person, publication, project, or video.",
  },
  {
    name: "title",
    type: "String",
    isSearchable: true,
    isRetrievable: true,
    isQueryable: true,
    labels: ["title"],
    description: "The primary title or name of the content item.",
  },
  {
    name: "description",
    type: "String",
    isSearchable: true,
    isRetrievable: false,
    isQueryable: false,
    description: "A summary or abstract of the content item (used for full-text search only).",
  },
  {
    name: "url",
    type: "String",
    isRetrievable: true,
    labels: ["url"],
    description: "The canonical URL linking directly to the item.",
  },
  {
    name: "iconUrl",
    type: "String",
    isRetrievable: true,
    labels: ["iconUrl"],
    description: "URL to the icon or thumbnail image for the content item.",
  },
  {
    name: "lastModifiedDateTime",
    type: "DateTime",
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    labels: ["lastModifiedDateTime"],
    description: "The date and time this item was last updated.",
  },
  {
    name: "createdBy",
    type: "String",
    isSearchable: true,
    isRetrievable: true,
    isQueryable: true,
    labels: ["createdBy"],
    aliases: ["author", "owner", "submittedBy"],
    description: "The primary author, organizer, or creator of this content item.",
  },

  // Event-specific
  {
    name: "startDate",
    type: "DateTime",
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    labels: ["createdDateTime"],
    description: "The start date of the event.",
  },
  {
    name: "endDate",
    type: "DateTime",
    isRetrievable: true,
    isQueryable: true,
    description: "The end date of the event.",
  },
  {
    name: "location",
    type: "String",
    isSearchable: false,
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    aliases: ["venue", "place", "city"],
    description: "The physical or virtual location where the event takes place.",
  },

  // Session-specific
  {
    name: "speakers",
    type: "StringCollection",
    isSearchable: true,
    isRetrievable: true,
    isQueryable: true,
    aliases: ["presenters", "panelists"],
    description: "The speakers or presenters for this session.",
  },
  {
    name: "startTime",
    type: "DateTime",
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    description: "The start time of the session.",
  },

  // Person-specific
  {
    name: "personName",
    type: "String",
    isSearchable: true,
    isRetrievable: true,
    isQueryable: true,
    aliases: ["name", "researcher", "speaker"],
    description: "The full name of the person.",
  },
  {
    name: "role",
    type: "String",
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    aliases: ["position", "jobTitle"],
    description: "The person's role or title (e.g., Principal Researcher, Keynote Speaker).",
  },
  {
    name: "researchAreas",
    type: "StringCollection",
    isSearchable: false,
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    aliases: ["topics", "interests", "fields"],
    description: "Research areas or topics of expertise.",
  },

  // Publication-specific
  {
    name: "authors",
    type: "StringCollection",
    isSearchable: true,
    isRetrievable: true,
    isQueryable: true,
    labels: ["authors"],
    aliases: ["contributors", "coauthors"],
    description: "All authors who contributed to the publication.",
  },
  {
    name: "publicationDate",
    type: "DateTime",
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    description: "The date the publication was published or released.",
  },

  // Project / Video shared
  {
    name: "tags",
    type: "StringCollection",
    isSearchable: false,
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    isExactMatchRequired: true,
    aliases: ["labels", "categories", "keywords"],
    description: "Descriptive tags or categories associated with the content item.",
  },
  {
    name: "status",
    type: "String",
    isRetrievable: true,
    isQueryable: true,
    isRefinable: true,
    aliases: ["state", "projectStatus"],
    description: "The current status of the project (e.g., active, completed).",
  },
];

/** Connection configuration for the Graph external connection. */
export function getConnectionConfig() {
  return {
    id: process.env.CONNECTION_ID ?? "msrApiEventContent",
    name: process.env.CONNECTION_NAME ?? "MSR Event Agent Content",
    description:
      process.env.CONNECTION_DESCRIPTION ??
      "Events, sessions, people, publications, projects, and videos from the MSR Event Agent API. Contains event schedules, session details, speaker profiles, research publications, and project information. Used by conference attendees, researchers, and organizers to discover MSR events and content.",
    contentCategory: "research",
  };
}
