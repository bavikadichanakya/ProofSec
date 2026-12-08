import { fetchGitHubAPI } from "./provider";

export interface GitHubBranch {
  name: string;
  commit: {
    sha: string;
    url: string;
  };
  protected: boolean;
}

/**
 * List all branches for a repository.
 */
export async function listBranches(token: string, owner: string, repo: string, perPage = 100, page = 1): Promise<GitHubBranch[]> {
  return fetchGitHubAPI<GitHubBranch[]>(`/repos/${owner}/${repo}/branches?per_page=${perPage}&page=${page}`, { token });
}

/**
 * Get a specific branch by name.
 */
export async function getBranch(token: string, owner: string, repo: string, branchName: string): Promise<GitHubBranch> {
  return fetchGitHubAPI<GitHubBranch>(`/repos/${owner}/${repo}/branches/${branchName}`, { token });
}
