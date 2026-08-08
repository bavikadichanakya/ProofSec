/**
 * Core GitHub Provider Module
 * 
 * Future-ready for GitHub App Integration. 
 * Currently accepts OAuth tokens (provider_token), but designed to seamlessly
 * swap to App Installation Tokens without changing the consuming API layer.
 */

export const GITHUB_API_URL = "https://api.github.com";

export interface GitHubRequestOptions extends RequestInit {
  token: string;
}

/**
 * Standardized fetch wrapper for all GitHub API calls.
 */
export async function fetchGitHubAPI<T>(endpoint: string, options: GitHubRequestOptions): Promise<T> {
  const { token, headers, ...rest } = options;
  
  const res = await fetch(`${GITHUB_API_URL}${endpoint}`, {
    ...rest,
    next: { revalidate: 60 }, // Cache for 60 seconds
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...headers,
    }
  });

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
