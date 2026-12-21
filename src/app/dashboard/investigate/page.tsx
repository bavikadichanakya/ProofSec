"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UploadCloud, Link as LinkIcon, Search, Lock, Globe, Clock, ChevronRight, GitBranch, Terminal } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { Routes } from "@/lib/routes";
import { useToast } from "@/components/ui/toast";
import { SpotlightCard } from "@/components/ui/motion-primitives";

const Github = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width={props.width || "24"}
    height={props.height || "24"}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.2c3-.3 6-1.5 6-6.5 0-1.4-.5-2.5-1.5-3.5.1-.3.6-1.6-.1-3.5 0 0-1.2-.4-3.9 1.5a13.8 13.8 0 0 0-7 0C3.9 1.4 2.7 1.8 2.7 1.8a10.5 10.5 0 0 0-.1 3.5c-1 1-1.5 2.1-1.5 3.5 0 5 3 6.2 6 6.5a4.8 4.8 0 0 0-1 3.2v4" />
  </svg>
);

export default function InvestigatePage() {
  const [activeTab, setActiveTab] = useState("github");
  const [repositories, setRepositories] = useState<any[]>([]);
  const [isLoadingRepos, setIsLoadingRepos] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [importingRepoId, setImportingRepoId] = useState<number | null>(null);
  const [pasteUrl, setPasteUrl] = useState("");
  const [isUploadingZip, setIsUploadingZip] = useState(false);
  
  const router = useRouter();
  const { toast } = useToast();

  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  // Stable refs used as in-memory caches (no SSR issues)
  const cachedRepos = useRef<any[] | null>(null);
  const fetchPromise = useRef<Promise<any[]> | null>(null);

  useEffect(() => {
    async function loadGitHubRepos() {
      if (!hasSupabase) {
        setIsLoadingRepos(false);
        return;
      }

      const supabase = createClient();
      if (cachedRepos.current) {
        setRepositories(cachedRepos.current);
        setIsLoadingRepos(false);
        return;
      }
      
      if (fetchPromise.current) {
        setIsLoadingRepos(true);
        const repos = await fetchPromise.current;
        setRepositories(repos);
        setIsLoadingRepos(false);
        return;
      }

      setIsLoadingRepos(true);
      const { data } = await supabase.auth.getSession();
      
      if (data.session?.provider_token) {
        fetchPromise.current = fetch("/api/github/repositories?sort=updated&per_page=100")
          .then(res => res.ok ? res.json() : [])
          .catch(e => {
            console.error("Failed to fetch GitHub repos", e);
            return [];
          });
          
        const repos = await fetchPromise.current;
        cachedRepos.current = repos;
        setRepositories(repos);
      }
      setIsLoadingRepos(false);
    }
    
    loadGitHubRepos();
  }, [hasSupabase]);

  const filteredRepos = useMemo(() => {
    if (!searchQuery) return repositories;
    const lower = searchQuery.toLowerCase();
    return repositories.filter(repo => repo.name.toLowerCase().includes(lower));
  }, [repositories, searchQuery]);

  const importRepository = async (repoData: any) => {
    setIsImporting(true);
    console.log("[Frontend] Repository Import Payload:", repoData);
    
    try {
      const res = await fetch("/api/repositories/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(repoData)
      });
      
      console.log("[Frontend] API Response Status:", res.status, res.statusText);
      
      if (res.ok) {
        const data = await res.json();
        console.log("[Frontend] Import Success:", data);
        router.push(Routes.investigateConfigure(data.repository.id, data.repository.owner, data.repository.name));
      } else {
        let errData: any = {};
        let errorText = "";
        try {
          errData = await res.json();
        } catch (jsonErr) {
          errorText = await res.text().catch(() => "Failed to read response body");
          errData = { error: errorText || "Invalid JSON response from server" };
        }
        
        console.error("[Frontend] Import Failed", {
          status: res.status,
          statusText: res.statusText,
          data: errData
        });
        
        const errorMessage = errData.error || errData.message || res.statusText;
        toast({ variant: "error", title: "Import Failed", description: `${errorMessage} (HTTP ${res.status})` });
        setIsImporting(false);
        setImportingRepoId(null);
      }
    } catch (e: any) {
      console.error("[Frontend] Import Exception:", { message: e.message, stack: e.stack, payload: repoData });
      toast({ variant: "error", title: "Import Error", description: e.message || "An unexpected error occurred." });
      setIsImporting(false);
      setImportingRepoId(null);
    }
  };

  const handleSelectRepo = (repo: any) => {
    setImportingRepoId(repo.id);
    importRepository({
      owner: repo.owner.login,
      name: repo.name,
      isPrivate: repo.private,
      defaultBranch: repo.default_branch,
      language: repo.language,
      githubRepoId: repo.id
    });
  };

  const handlePasteUrl = () => {
    try {
      const url = new URL(pasteUrl);
      const parts = url.pathname.split("/").filter(Boolean);
      if (url.hostname === "github.com" && parts.length >= 2) {
        importRepository({
          owner: parts[0],
          name: parts[1],
          isPrivate: false,
          defaultBranch: "main" // fallback
        });
      } else {
        toast({ variant: "error", title: "Invalid GitHub URL", description: "Please enter a valid github.com repository URL." });
      }
    } catch (e) {
      toast({ variant: "error", title: "Invalid URL", description: "Please enter a valid URL." });
    }
  };

  const handleZipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      toast({ variant: "error", title: "Invalid File", description: "Please select a .zip archive." });
      return;
    }

    setIsUploadingZip(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/investigations/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ variant: "error", title: "ZIP Scan Failed", description: data.error || "Upload failed." });
        return;
      }

      toast({
        variant: "success",
        title: "ZIP Scan Complete",
        description: `Detected ${data.findingsCount ?? 0} finding(s) in ${file.name}.`,
      });
      if (data.investigationId) {
        router.push(Routes.investigationResult(data.investigationId));
      }
    } catch {
      toast({ variant: "error", title: "Upload Error", description: "Failed to upload and scan ZIP archive." });
    } finally {
      setIsUploadingZip(false);
      e.target.value = "";
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-heading font-semibold tracking-tight text-foreground">New Investigation</h1>
        <p className="text-muted-foreground mt-1 text-[15px]">Select a target repository to begin the security analysis.</p>
      </div>

      <SpotlightCard>
        <Card className="border-0 bg-transparent shadow-none">
          <CardHeader className="bg-surface/50 border-b border-border-subtle">
            <CardTitle>Import Source</CardTitle>
            <CardDescription>Choose how you want to import your codebase.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Tabs defaultValue="github" className="w-full" onValueChange={setActiveTab}>
              <div className="p-4 border-b border-border-subtle">
                <TabsList className="grid w-full grid-cols-3 p-1 bg-surface-active rounded-lg border border-border-subtle">
                  <TabsTrigger value="github" className="rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"><Github className="w-4 h-4 mr-2" /> Import from GitHub</TabsTrigger>
                  <TabsTrigger value="url" className="rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"><LinkIcon className="w-4 h-4 mr-2" /> Paste GitHub URL</TabsTrigger>
                  <TabsTrigger value="upload" className="rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"><UploadCloud className="w-4 h-4 mr-2" /> Upload ZIP</TabsTrigger>
                </TabsList>
              </div>
              
              <TabsContent value="github" className="m-0 p-4 space-y-4">
                {isLoadingRepos ? (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
                    <p>Fetching repositories from GitHub...</p>
                  </div>
                ) : repositories.length > 0 ? (
                  <>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input 
                        placeholder="Search your GitHub repositories..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 bg-background/50"
                      />
                    </div>
                    <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar opacity-100 transition-opacity" style={{ opacity: isImporting ? 0.5 : 1, pointerEvents: isImporting ? 'none' : 'auto' }}>
                      {filteredRepos.map(repo => (
                        <div 
                          key={repo.id}
                          onClick={() => handleSelectRepo(repo)}
                          className="group flex items-center justify-between p-4 rounded-xl border border-border-subtle bg-surface hover:bg-surface-hover hover:border-border hover:shadow-sm transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-4">
                            <div className="p-2 rounded-lg bg-background border border-border-subtle shadow-sm">
                              <Terminal className="w-5 h-5 text-foreground" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold tracking-tight">{repo.name}</h4>
                                {repo.private ? (
                                  <span className="flex items-center text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-surface-active text-muted-foreground border border-border-subtle"><Lock className="w-3 h-3 mr-1" /> Private</span>
                                ) : (
                                  <span className="flex items-center text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-surface-active text-muted-foreground border border-border-subtle"><Globe className="w-3 h-3 mr-1" /> Public</span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 font-medium">
                                <span className="flex items-center">{repo.owner.login}</span>
                                <span className="text-muted-foreground/30">•</span>
                                <span className="flex items-center"><GitBranch className="w-3.5 h-3.5 mr-1" /> {repo.default_branch}</span>
                                {repo.language && (
                                  <>
                                    <span className="text-muted-foreground/30">•</span>
                                    <span className="flex items-center">
                                      <span className="w-2 h-2 rounded-full bg-primary/80 mr-1.5" />
                                      {repo.language}
                                    </span>
                                  </>
                                )}
                                <span className="text-muted-foreground/30">•</span>
                                <span className="flex items-center"><Clock className="w-3.5 h-3.5 mr-1" /> {formatDistanceToNow(new Date(repo.updated_at), { addSuffix: true })}</span>
                              </div>
                            </div>
                          </div>
                          <Button variant="ghost" size="icon" className="group-hover:translate-x-1 transition-transform text-muted-foreground" disabled={isImporting}>
                            {importingRepoId === repo.id ? (
                              <div className="w-4 h-4 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                            ) : (
                              <ChevronRight className="w-5 h-5" />
                            )}
                          </Button>
                        </div>
                      ))}
                      
                      {filteredRepos.length === 0 && (
                        <div className="text-center py-8 text-muted-foreground">
                          No repositories match your search.
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Github className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
                    <h3 className="text-lg font-semibold tracking-tight text-foreground mb-1">Session Expired</h3>
                    <p className="text-sm text-muted-foreground max-w-md mb-6">
                      Your GitHub OAuth session expired. Re-authenticate to list your repositories, or paste a public URL.
                    </p>
                    <Button
                      onClick={() => {
                        if (!hasSupabase) return;
                        createClient().auth.signInWithOAuth({ provider: 'github' });
                      }}
                    >
                      <Github className="w-4 h-4 mr-2" />
                      Reconnect GitHub
                    </Button>
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="url" className="m-0 p-4">
                <div className="flex flex-col items-center justify-center py-12 px-4 text-center border-2 border-dashed border-border-subtle rounded-xl bg-surface-active/30">
                  <Globe className="w-12 h-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold tracking-tight text-foreground mb-1">Analyze Public Repository</h3>
                  <p className="text-sm text-muted-foreground mb-6">Paste any public GitHub repository URL to instantly import and analyze it.</p>
                  
                  <div className="flex w-full max-w-md items-center space-x-2">
                    <Input 
                      type="url" 
                      placeholder="https://github.com/facebook/react" 
                      className="bg-background" 
                      value={pasteUrl}
                      onChange={(e) => setPasteUrl(e.target.value)}
                    />
                    <Button type="button" onClick={handlePasteUrl} disabled={isImporting || !pasteUrl}>
                      {isImporting ? "Importing..." : "Import"}
                    </Button>
                  </div>
                </div>
              </TabsContent>
              
              <TabsContent value="upload" className="m-0 p-4">
                <div className="border-2 border-dashed border-border-subtle bg-surface-active/30 rounded-xl p-16 text-center hover:bg-surface-hover hover:border-border transition-colors duration-[var(--animate-duration-hover)] cursor-pointer relative group">
                  <input 
                    type="file" 
                    onChange={handleZipUpload}
                    disabled={isUploadingZip}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-wait"
                    accept=".zip"
                  />
                  <UploadCloud className="w-12 h-12 mx-auto text-muted-foreground mb-4 group-hover:scale-110 transition-transform duration-[var(--animate-duration-hover)] ease-[var(--animate-ease-spring)]" />
                  <h3 className="text-lg font-semibold tracking-tight mb-1 text-foreground">
                    {isUploadingZip ? "Scanning ZIP Archive..." : "Upload ZIP Archive"}
                  </h3>
                  <p className="text-[15px] text-muted-foreground">
                    Select a .zip file (max 20 MB) for direct Semgrep + Gemini analysis.
                  </p>
                  <Button variant="secondary" disabled={isUploadingZip} className="mt-6 pointer-events-none">
                    {isUploadingZip ? "Scanning..." : "Browse Files"}
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </SpotlightCard>
    </div>
  );
}
