import { fetchGitHubAPI } from "./provider";

export interface GitHubRepository {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
    avatar_url: string;
  };
  private: boolean;
  html_url: string;
  description: string;
  fork: boolean;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  size: number;
  stargazers_count: number;
  language: string;
  default_branch: string;
}

/**
 * Fetch a specific repository's details.
 */
export async function getRepository(token: string, owner: string, repo: string): Promise<GitHubRepository> {
  return fetchGitHubAPI<GitHubRepository>(`/repos/${owner}/${repo}`, { token });
}

/**
 * List repositories accessible by the provided token.
 * 
 * Note: When migrating to GitHub Apps, if this is called with an Installation Token, 
 * it will fetch all repositories that the App is installed on.
 */
export async function listRepositories(token: string, perPage = 100, page = 1): Promise<GitHubRepository[]> {
  // Using user/repos for OAuth. 
  // For GitHub Apps, this would need to switch to /installation/repositories if using installation tokens.
  return fetchGitHubAPI<GitHubRepository[]>(`/user/repos?per_page=${perPage}&page=${page}&sort=updated`, { token });
}
