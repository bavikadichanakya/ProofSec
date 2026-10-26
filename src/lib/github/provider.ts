/**
 * Core GitHub Provider Module
 * 
 * Future-ready for GitHub App Integration. 
 * Currently accepts OAuth tokens (provider_token), but designed to seamlessly
 * swap to App Installation Tokens without changing the consuming API layer.
 */

export const GITHUB_API_URL = "https://api.github.com";

export interface GitHubRequestOptions extends RequestInit {
  token?: string | null;
}

/**
 * Standardized fetch wrapper for all GitHub API calls.
 */
export async function fetchGitHubAPI<T>(endpoint: string, options: GitHubRequestOptions = {}): Promise<T> {
  const { token, headers, ...rest } = options;
  
  const reqHeaders: any = {
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    ...headers,
  };

  if (token && token !== "none") {
    reqHeaders["Authorization"] = `Bearer ${token}`;
  }

  let res = await fetch(`${GITHUB_API_URL}${endpoint}`, {
    ...rest,
    next: { revalidate: 60 }, // Cache for 60 seconds
    headers: reqHeaders
  });

  // Fallback to unauthenticated request for public repositories if token is invalid
  if (res.status === 401 && token && token !== "none") {
    delete reqHeaders["Authorization"];
    res = await fetch(`${GITHUB_API_URL}${endpoint}`, {
      ...rest,
      next: { revalidate: 60 },
      headers: reqHeaders
    });
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(`GitHub API Error: ${res.status} ${res.statusText} - ${errorData.message || 'Unknown'}`);
  }

  // Handle 204 No Content
  if (res.status === 204) {
    return {} as T;
  }

  return res.json();
}
