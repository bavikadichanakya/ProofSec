import { fetchGitHubAPI } from "./provider";

/**
 * Gets a redirect URL to download a tarball (.tar.gz) archive of the repository at a specific ref.
 * Note: The GitHub API returns a 302 Found redirect to a temporary URL.
 * The fetch wrapper will follow redirects automatically, but if we just want the URL,
 * we have to use standard fetch with redirect: "manual".
 */
export async function getArchiveLink(token: string, owner: string, repo: string, ref: string): Promise<string> {
  const url = `https://api.github.com/repos/${owner}/${repo}/tarball/${ref}`;
  
  const res = await fetch(url, {
    method: "GET",
    redirect: "manual", // Don't download the actual zip into memory, just get the URL
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    }
  });

  if (res.status === 302 || res.status === 301) {
    const location = res.headers.get("location");
    if (!location) throw new Error("GitHub Archive API did not return a location header.");
    return location;
  }

  // Sometimes fetch handles the redirect transparently and gives a 200 stream,
  // but we specified manual redirect. If it fails, throw.
  throw new Error(`Failed to get archive link: ${res.status}`);
}

export async function getZipballLink(token: string, owner: string, repo: string, ref: string): Promise<string> {
  const url = `https://api.github.com/repos/${owner}/${repo}/zipball/${ref}`;
  
  const res = await fetch(url, {
    method: "GET",
    redirect: "manual",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    }
  });

  if (res.status === 302 || res.status === 301) {
    const location = res.headers.get("location");
    if (!location) throw new Error("GitHub Archive API did not return a location header.");
    return location;
  }

  throw new Error(`Failed to get zipball link: ${res.status}`);
}
