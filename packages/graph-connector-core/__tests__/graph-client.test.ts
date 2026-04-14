import { describe, it, expect, vi } from "vitest";

vi.mock("@azure/identity", () => ({
  DefaultAzureCredential: vi.fn(),
}));

vi.mock(
  "@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials/index.js",
  () => ({
    TokenCredentialAuthenticationProvider: vi.fn(),
  }),
);

vi.mock("@microsoft/microsoft-graph-client", () => ({
  Client: {
    initWithMiddleware: vi.fn(() => ({ api: vi.fn() })),
  },
}));

import { createGraphClient } from "../src/graph-client.js";
import { Client } from "@microsoft/microsoft-graph-client";

describe("createGraphClient", () => {
  it("returns a Graph Client instance", () => {
    const client = createGraphClient();
    expect(Client.initWithMiddleware).toHaveBeenCalled();
    expect(client).toBeDefined();
    expect(client).toHaveProperty("api");
  });

  it("accepts custom scopes", () => {
    createGraphClient({ scopes: ["https://custom/.default"] });
    expect(Client.initWithMiddleware).toHaveBeenCalled();
  });
});
