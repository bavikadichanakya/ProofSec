import { GITHUB_API_URL } from "./app";
import { generateAppJWT } from "./auth";

interface InstallationTokenResponse {
  token: string;
  expires_at: string;
  permissions: Record<string, string>;
  repository_selection: string;
}

/**
 * Fetches an installation access token using the GitHub App JWT.
 * This token is used to interact with repositories that have installed the app.
 */
export async function getInstallationToken(installationId: string): Promise<string> {
  const jwt = generateAppJWT();
  
  const response = await fetch(`${GITHUB_API_URL}/app/installations/${installationId}/access_tokens`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${jwt}`,
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "ProofSec-XAI",
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Failed to fetch installation token: ${response.status} ${response.statusText} - ${errorBody}`);
  }

  const data = (await response.json()) as InstallationTokenResponse;
  return data.token;
}

/**
 * Validates whether an installation exists and returns its details
 */
export async function getInstallationDetails(installationId: string) {
  const jwt = generateAppJWT();
  
  const response = await fetch(`${GITHUB_API_URL}/app/installations/${installationId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${jwt}`,
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "ProofSec-XAI",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch installation details: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Uninstalls the GitHub App for a given installation ID.
 */
export async function uninstallGitHubApp(installationId: string) {
  const jwt = generateAppJWT();
  
  const response = await fetch(`${GITHUB_API_URL}/app/installations/${installationId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${jwt}`,
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "ProofSec-XAI",
    },
  });

  if (!response.ok) {
    // 404 might mean it's already deleted
    if (response.status === 404) return;
    const errorBody = await response.text();
    throw new Error(`Failed to uninstall GitHub App: ${response.status} ${response.statusText} - ${errorBody}`);
  }
}
