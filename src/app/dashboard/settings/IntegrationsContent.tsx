"use client";

import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { GitBranch, Key, MessageSquare, Plus, Trash2, Send, Eye, EyeOff, Loader2, RefreshCw } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { formatDistanceToNow } from "date-fns";

export function IntegrationsContent() {
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [webhooks, setWebhooks] = useState<any[]>([]);
  
  // API Key Form
  const [newKeyName, setNewKeyName] = useState("");
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [creatingKey, setCreatingKey] = useState(false);

  // Webhook Form
  const [newWebhookName, setNewWebhookName] = useState("");
  const [newWebhookUrl, setNewWebhookUrl] = useState("");
  const [creatingWebhook, setCreatingWebhook] = useState(false);

  // GitHub App
  const handleReplayWebhook = async (id: string, hasPayload: boolean) => {
    if (!hasPayload) {
      toast({ title: "No Payload", description: "This webhook has not been triggered yet.", variant: "warning" });
      return;
    }
    try {
      const res = await fetch("/api/settings/webhooks/replay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookId: id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Replay failed");
      
      if (data.status === "success") {
        toast({ title: "Success", description: "Webhook replayed successfully.", variant: "success" });
      } else {
        toast({ title: "Failed", description: "Webhook delivery failed.", variant: "error" });
      }
      
      // Refresh list
      fetch("/api/settings/webhooks").then(r => r.json()).then(d => setWebhooks(d.webhooks || []));
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "error" });
    }
  };

  const [githubConfig, setGithubConfig] = useState<any>(null);

  const { toast } = useToast();

  useEffect(() => {
    fetchIntegrations();
  }, []);

  const fetchIntegrations = async () => {
    try {
      const [keysRes, hooksRes, githubRes] = await Promise.all([
        fetch("/api/settings/apikeys"),
        fetch("/api/settings/webhooks"),
        fetch("/api/settings/github")
      ]);
      
      if (keysRes.ok) {
        const kData = await keysRes.json();
        setApiKeys(kData.apiKeys || []);
      }
      if (hooksRes.ok) {
        const hData = await hooksRes.json();
        setWebhooks(hData.webhooks || []);
      }
      if (githubRes.ok) {
        const gData = await githubRes.json();
        setGithubConfig(gData);
      }
    } catch (error) {
      console.error("Failed to load integrations", error);
    }
  };

  const handleGenerateKey = async () => {
    if (!newKeyName.trim()) return toast({ title: "Name Required", description: "Please provide a name for the API Key.", variant: "error" });
    
    setCreatingKey(true);
    try {
      const res = await fetch("/api/settings/apikeys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKeyName })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setGeneratedKey(data.plainTextKey);
      setNewKeyName("");
      fetchIntegrations();
      toast({ title: "API Key Generated", description: "Save this key now. It will not be shown again.", variant: "success" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "error" });
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    try {
      const res = await fetch(`/api/settings/apikeys?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to revoke key");
      fetchIntegrations();
      toast({ title: "Revoked", description: "API Key revoked successfully.", variant: "info" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "error" });
    }
  };

  const handleAddWebhook = async () => {
    if (!newWebhookName.trim() || !newWebhookUrl.trim()) {
      return toast({ title: "Required Fields", description: "Name and URL are required.", variant: "error" });
    }
    
    setCreatingWebhook(true);
    try {
      const res = await fetch("/api/settings/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newWebhookName, url: newWebhookUrl })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setNewWebhookName("");
      setNewWebhookUrl("");
      fetchIntegrations();
      toast({ title: "Webhook Added", description: "Webhook registered successfully.", variant: "success" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "error" });
    } finally {
      setCreatingWebhook(false);
    }
  };

  const handleRemoveWebhook = async (id: string) => {
    try {
      const res = await fetch(`/api/settings/webhooks?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete webhook");
      fetchIntegrations();
      toast({ title: "Deleted", description: "Webhook removed.", variant: "info" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "error" });
    }
  };

  const handleTestWebhook = async (id: string) => {
    try {
      const res = await fetch("/api/settings/webhooks/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookId: id })
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      
      if (data.success) {
        toast({ title: "Success", description: "Test payload delivered successfully.", variant: "success" });
      } else {
        toast({ title: "Failed", description: "Webhook delivery failed.", variant: "error" });
      }
      fetchIntegrations();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Integrations & API</h2>
        <p className="text-muted-foreground text-sm">Manage API Keys, Webhooks, and GitHub App connections.</p>
      </div>
      <Separator />
      
      {/* GitHub App */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><GitBranch className="w-5 h-5" /> GitHub App Configuration</CardTitle>
          <CardDescription>Install the ProofSec XAI app on your GitHub organizations or personal repositories.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4 p-4 border rounded-lg bg-surface/30">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium text-sm">ProofSec GitHub App</div>
                <div className="text-xs text-muted-foreground">Required for automated pull request scanning and commit annotations.</div>
              </div>
              {githubConfig?.appUrl && githubConfig?.appId && githubConfig?.clientId && githubConfig?.webhookSecret ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-emerald-500 flex items-center gap-1">✔ Installed</span>
                  <Button size="sm" onClick={() => window.open(githubConfig.appUrl, "_blank")}>Configure</Button>
                </div>
              ) : (
                <Button size="sm" disabled title="Configuration missing">⚠ Configuration Missing</Button>
              )}
            </div>
            
            {githubConfig && (!githubConfig.appUrl || !githubConfig.appId || !githubConfig.clientId || !githubConfig.webhookSecret) && (
              <div className="text-xs text-destructive bg-destructive/10 p-3 rounded space-y-1">
                <div className="font-medium mb-2">Missing Environment Variables:</div>
                {!githubConfig.appUrl && <div>• NEXT_PUBLIC_GITHUB_APP_URL (Installation URL)</div>}
                {!githubConfig.appId && <div>• NEXT_PUBLIC_GITHUB_APP_ID (App ID)</div>}
                {!githubConfig.clientId && <div>• GITHUB_CLIENT_ID</div>}
                {!githubConfig.webhookSecret && <div>• GITHUB_WEBHOOK_SECRET</div>}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* API Keys */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Key className="w-5 h-5" /> CLI & CI/CD API Keys</CardTitle>
          <CardDescription>Generate API keys to authenticate headless workers and CLI tools.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1 space-y-1">
              <Label>Key Name</Label>
              <Input placeholder="e.g. GitHub Actions Worker" value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} />
            </div>
            <Button onClick={handleGenerateKey} disabled={creatingKey}>
              {creatingKey ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
              Generate Key
            </Button>
          </div>

          {generatedKey && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg space-y-2 mt-4">
              <div className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Save your new API Key</div>
              <div className="text-xs text-muted-foreground">This is the only time it will be shown. Please copy it now.</div>
              <div className="flex items-center gap-2 mt-2">
                <code className="flex-1 p-2 bg-background border rounded font-mono text-sm">{generatedKey}</code>
                <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(generatedKey); toast({title:"Copied", variant:"success"}) }}>Copy</Button>
              </div>
            </div>
          )}

          <div className="mt-6 space-y-3">
            {apiKeys.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-4 border border-dashed rounded-lg">No API keys generated yet.</div>
            ) : (
              apiKeys.map((key) => (
                <div key={key.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-surface/50 transition-colors">
                  <div>
                    <div className="font-medium text-sm flex items-center gap-2">{key.name} <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">•••• {key.lastFour}</span></div>
                    <div className="text-xs text-muted-foreground mt-1">Created {formatDistanceToNow(new Date(key.createdAt))} ago</div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => handleRevokeKey(key.id)} className="text-destructive hover:text-destructive hover:bg-destructive/10"><Trash2 className="w-4 h-4" /></Button>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Webhooks */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><MessageSquare className="w-5 h-5" /> Slack & Discord Webhooks</CardTitle>
          <CardDescription>Broadcast vulnerability notifications to DevSecOps triage channels.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-[1fr_2fr_auto] items-end gap-3">
            <div className="space-y-1">
              <Label>Label</Label>
              <Input placeholder="e.g. Discord #security" value={newWebhookName} onChange={(e) => setNewWebhookName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Payload URL</Label>
              <Input placeholder="https://hooks.slack.com/..." value={newWebhookUrl} onChange={(e) => setNewWebhookUrl(e.target.value)} />
            </div>
            <Button onClick={handleAddWebhook} disabled={creatingWebhook}>
              {creatingWebhook ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
              Add Webhook
            </Button>
          </div>

          <div className="mt-6 space-y-3">
            {webhooks.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-4 border border-dashed rounded-lg">No webhooks configured.</div>
            ) : (
              webhooks.map((hook) => (
                <div key={hook.id} className="flex items-center justify-between p-4 border rounded-lg bg-surface/20">
                  <div className="space-y-1">
                    <div className="font-medium text-sm">{hook.name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{hook.url}</div>
                    <div className="flex items-center gap-3 mt-2 text-xs">
                      {hook.lastDeliveryAt ? (
                        <>
                          <span className={hook.lastDeliveryStatus === 'success' ? 'text-emerald-500 font-medium' : 'text-destructive font-medium'}>
                            {hook.lastDeliveryStatus === 'success' ? '✔ Delivered' : '✖ Failed'}
                          </span>
                          {hook.lastResponseCode && (
                            <span className="font-mono bg-muted px-1.5 py-0.5 rounded">{hook.lastResponseCode}</span>
                          )}
                          {hook.lastDurationMs && (
                            <span className="text-muted-foreground">{hook.lastDurationMs} ms</span>
                          )}
                          <span className="text-muted-foreground">• {formatDistanceToNow(new Date(hook.lastDeliveryAt))} ago</span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">No deliveries yet</span>
                      )}
                      {hook.failureCount > 0 && (
                        <span className="text-destructive bg-destructive/10 px-1.5 py-0.5 rounded font-medium ml-2">{hook.failureCount} Failures</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleTestWebhook(hook.id)}><Send className="w-3 h-3 mr-2" /> Test</Button>
                    <Button variant="outline" size="sm" disabled={!hook.lastPayload} onClick={() => handleReplayWebhook(hook.id, !!hook.lastPayload)}><RefreshCw className="w-3 h-3 mr-2" /> Replay</Button>
                    <Button variant="ghost" size="sm" onClick={() => handleRemoveWebhook(hook.id)} className="text-destructive hover:text-destructive hover:bg-destructive/10"><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
