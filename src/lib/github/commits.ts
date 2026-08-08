import { fetchGitHubAPI } from "./provider";

export interface GitHubCommit {
  sha: string;
  node_id: string;
  commit: {
    author: {
      name: string;
      email: string;
      date: string;
    };
    message: string;
  };
  html_url: string;
}

/**
 * List commits on a repository.
 */
export async function listCommits(token: string, owner: string, repo: string, sha?: string, perPage = 100, page = 1): Promise<GitHubCommit[]> {
  const shaQuery = sha ? `&sha=${sha}` : "";
  return fetchGitHubAPI<GitHubCommit[]>(`/repos/${owner}/${repo}/commits?per_page=${perPage}&page=${page}${shaQuery}`, { token });
}

/**
 * Get a specific commit.
 */
export async function getCommit(token: string, owner: string, repo: string, ref: string): Promise<GitHubCommit> {
  return fetchGitHubAPI<GitHubCommit>(`/repos/${owner}/${repo}/commits/${ref}`, { token });
}
