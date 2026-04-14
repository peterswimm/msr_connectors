/**
 * Authenticated Microsoft Graph client factory.
 *
 * Uses DefaultAzureCredential so it works with managed identity in Azure
 * and with environment variables / Azure CLI locally.
 */

import { TokenCredentialAuthenticationProvider } from "@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials/index.js";
import { DefaultAzureCredential } from "@azure/identity";
import { Client } from "@microsoft/microsoft-graph-client";

export interface GraphClientOptions {
  scopes?: string[];
}

/**
 * Creates an authenticated Microsoft Graph client.
 *
 * @param options.scopes - OAuth scopes (defaults to `["https://graph.microsoft.com/.default"]`)
 */
export function createGraphClient(options?: GraphClientOptions): Client {
  const scopes = options?.scopes ?? ["https://graph.microsoft.com/.default"];
  const credential = new DefaultAzureCredential();
  const authProvider = new TokenCredentialAuthenticationProvider(credential, {
    scopes,
  });

  return Client.initWithMiddleware({ authProvider });
}
