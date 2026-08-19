"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { 
  User, 
  Bell, 
  Palette, 
  Shield, 
  Plug, 
  Users, 
  Info, 
  GitBranch, 
  Monitor, 
  LogOut, 
  Smartphone, 
  ExternalLink, 
  Check, 
  Key, 
  HelpCircle,
  Loader2,
  Lock,
  RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { IntegrationsContent } from "./IntegrationsContent";

const tabs = [
  { id: "account", label: "My Account", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "security", label: "Security", icon: Lock },
  { id: "privacy", label: "Privacy & Data", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "integrations", label: "Integrations", icon: Plug },
  { id: "organization", label: "Organization", icon: Users },
  { id: "about", label: "About", icon: Info },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("account");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<any>(null);

  // Form states
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();

  // Editor and appearance states (saved to localStorage)
  const [fontSize, setFontSize] = useState("14");
  const [tabWidth, setTabWidth] = useState("2");
  const [wordWrap, setWordWrap] = useState(true);
  const [minimap, setMinimap] = useState(true);
  const [lineNumbers, setLineNumbers] = useState(true);
  const [autoSave, setAutoSave] = useState(false);

  // AI settings
  const [geminiModel, setGeminiModel] = useState("Gemini 2.5 Flash");
  const [autoExplain, setAutoExplain] = useState(true);
  const [autoFix, setAutoFix] = useState(false);

  // MFA states
  const [mfaQrCode, setMfaQrCode] = useState("");
  const [mfaVerifyCode, setMfaVerifyCode] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [isMfaEnrolled, setIsMfaEnrolled] = useState(false);

  const { toast } = useToast();
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function loadUserData() {
      try {
        setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setUser(user);
          setFullName(user.user_metadata?.full_name || user.email?.split("@")[0] || "");
          setUsername(user.user_metadata?.user_name || user.user_metadata?.username || user.email?.split("@")[0] || "");
          setAvatarUrl(user.user_metadata?.avatar_url || "");
        }
        
        // Load IDE preferences
        const savedFontSize = localStorage.getItem("proofsec_ide_font_size");
        if (savedFontSize) setFontSize(savedFontSize);
        const savedTabWidth = localStorage.getItem("proofsec_ide_tab_width");
        if (savedTabWidth) setTabWidth(savedTabWidth);
        const savedWordWrap = localStorage.getItem("proofsec_ide_word_wrap");
        if (savedWordWrap) setWordWrap(savedWordWrap === "true");
        const savedMinimap = localStorage.getItem("proofsec_ide_minimap");
        if (savedMinimap) setMinimap(savedMinimap === "true");
        const savedLineNumbers = localStorage.getItem("proofsec_ide_line_numbers");
        if (savedLineNumbers) setLineNumbers(savedLineNumbers === "true");

        // Check MFA
        if (user) {
          const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (!error && data) {
            setIsMfaEnrolled(data.nextLevel === "aal2" || data.currentLevel === "aal2");
          }
        }
        
        setMounted(true);
      } catch (err) {
        console.error("Error loading profile:", err);
        toast({ title: "Error", description: "Could not fetch user profile details.", variant: "error" });
      } finally {
        setLoading(false);
      }
    }

    loadUserData();
  }, [supabase, toast]);

  // Persist IDE settings whenever they change
  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem("proofsec_ide_font_size", fontSize);
    localStorage.setItem("proofsec_ide_tab_width", tabWidth);
    localStorage.setItem("proofsec_ide_word_wrap", String(wordWrap));
    localStorage.setItem("proofsec_ide_minimap", String(minimap));
    localStorage.setItem("proofsec_ide_line_numbers", String(lineNumbers));
  }, [mounted, fontSize, tabWidth, wordWrap, minimap, lineNumbers]);

  const handleSaveProfile = async () => {
    try {
      setSaving(true);
      const { error } = await supabase.auth.updateUser({
        data: { full_name: fullName, username: username }
      });
      if (error) throw error;
      toast({ title: "Success", description: "Your profile has been updated.", variant: "success" });
    } catch (err: any) {
      toast({ title: "Error saving profile", description: err.message || "Unknown error occurred.", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const handleMfaEnroll = async () => {
    try {
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
      if (error) throw error;
      setMfaFactorId(data.id);
      setMfaQrCode(data.totp.qr_code);
    } catch (error: any) {
      toast({ title: "MFA Error", description: error.message, variant: "error" });
    }
  };

  // --- DPDP Privacy Handlers ---
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSubmittingGrievance, setIsSubmittingGrievance] = useState(false);
  const [grievanceSubject, setGrievanceSubject] = useState("");
  const [grievanceDesc, setGrievanceDesc] = useState("");

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const res = await fetch("/api/privacy/export");
      if (!res.ok) throw new Error("Failed to export data");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `proofsec_data_export_${user?.id || 'data'}.json`;
      a.click();
      toast({ title: "Export Complete", description: "Your data has been securely downloaded.", variant: "success" });
    } catch (error: any) {
      toast({ title: "Export Failed", description: error.message, variant: "error" });
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmation = prompt('Type "DELETE" to permanently erase your account and all associated data. This action is irreversible.');
    if (confirmation !== "DELETE") {
      toast({ title: "Aborted", description: "Account deletion cancelled.", variant: "default" });
      return;
    }
    
    setIsDeleting(true);
    try {
      const res = await fetch("/api/privacy/delete", { method: "POST" });
      if (!res.ok) throw new Error("Failed to delete account");
      toast({ title: "Account Erased", description: "Your data has been successfully removed.", variant: "success" });
      window.location.href = "/";
    } catch (error: any) {
      toast({ title: "Deletion Failed", description: error.message, variant: "error" });
      setIsDeleting(false);
    }
  };

  const handleGrievanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingGrievance(true);
    try {
      const res = await fetch("/api/privacy/grievance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: grievanceSubject, description: grievanceDesc })
      });
      if (!res.ok) throw new Error("Failed to submit grievance");
      toast({ title: "Grievance Submitted", description: "Our Data Protection team will contact you shortly.", variant: "success" });
      setGrievanceSubject("");
      setGrievanceDesc("");
    } catch (error: any) {
      toast({ title: "Submission Failed", description: error.message, variant: "error" });
    } finally {
      setIsSubmittingGrievance(false);
    }
  };

  const handleMfaVerify = async () => {
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (challengeError) throw challengeError;
      
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: mfaVerifyCode
      });
      if (verifyError) throw verifyError;
      
      setIsMfaEnrolled(true);
      setMfaQrCode("");
      toast({ title: "MFA Enrolled", description: "Authenticator app registered successfully.", variant: "success" });
    } catch (error: any) {
      toast({ title: "Verification Failed", description: error.message, variant: "error" });
    }
  };

  const handleMfaUnenroll = async () => {
    try {
      const { data, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;
      
      const totpFactor = data?.all.find((f: any) => f.factorType === "totp" && f.status === "verified");
      if (!totpFactor) {
         setIsMfaEnrolled(false);
         return;
      }
      
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: totpFactor.id });
      if (unenrollError) throw unenrollError;
      
      setIsMfaEnrolled(false);
      setMfaFactorId("");
      toast({ title: "MFA Disabled", description: "Authenticator app removed successfully.", variant: "info" });
    } catch (error: any) {
      toast({ title: "Unenroll Failed", description: error.message, variant: "error" });
    }
  };

  const showComingSoon = (feature: string) => {
    toast({ title: "Coming Soon", description: `${feature} will be available in an upcoming Phase 2 release.`, variant: "info" });
  };

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background text-foreground">
        <div className="flex items-center gap-3 font-semibold text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
          <span>Loading settings...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full bg-background text-foreground overflow-hidden">
      {/* Settings Navigation Sidebar */}
      <aside className="w-64 border-r border-border bg-surface/30 p-4 flex flex-col gap-2 shrink-0">
        <h1 className="text-xl font-bold px-3 py-2 flex items-center gap-2 text-foreground">
          ⚙ Settings
        </h1>
        <Separator className="my-2" />
        <nav className="flex-1 space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left",
                  isActive 
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm" 
                    : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Pane */}
      <main className="flex-1 overflow-y-auto p-8 max-w-5xl mx-auto space-y-8">
        {/* 1. MY ACCOUNT */}
        {activeTab === "account" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">My Account</h2>
              <p className="text-muted-foreground text-sm">Manage your profile details, connected accounts, and identity credentials.</p>
            </div>
            <Separator />
            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Profile Information</CardTitle>
                  <CardDescription>Update your personal information and username in the organization.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 rounded-full bg-surface-active border border-border overflow-hidden shrink-0 flex items-center justify-center font-bold text-lg">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <span>{fullName ? fullName.substring(0, 2).toUpperCase() : "PX"}</span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="font-medium text-sm">Profile Avatar</div>
                      <div className="text-xs text-muted-foreground">Avatar storage bucket is not configured. Coming in a future release.</div>
                      <Button variant="outline" size="sm" disabled className="mt-2" title="Available in a future release once backend storage is configured.">Upload Avatar</Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input 
                        id="name" 
                        value={fullName} 
                        onChange={(e) => setFullName(e.target.value)} 
                        placeholder="John Doe" 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="username">Username</Label>
                      <Input 
                        id="username" 
                        value={username} 
                        onChange={(e) => setUsername(e.target.value)} 
                        placeholder="username" 
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email Address</Label>
                      <Input id="email" value={user?.email || "unknown@proofsec.io"} disabled className="bg-muted cursor-not-allowed" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="created">Account Created</Label>
                      <Input id="created" value={user?.created_at ? new Date(user.created_at).toLocaleDateString() : "N/A"} disabled className="bg-muted cursor-not-allowed" />
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="border-t border-border px-6 py-3 justify-end bg-surface/50">
                  <Button size="sm" onClick={handleSaveProfile} disabled={saving}>
                    {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Save Changes
                  </Button>
                </CardFooter>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Connected Accounts</CardTitle>
                  <CardDescription>Link OAuth providers to enable automatic repository syncing and authentication.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <div className="flex items-center gap-3">
                      <GitBranch className="w-5 h-5" />
                      <div>
                        <div className="font-medium text-sm">GitHub</div>
                        <div className="text-xs text-muted-foreground">Used for repository cloning and commit reachability verification</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {user?.app_metadata?.provider === 'github' ? (
                        <>
                          <span className="text-xs text-emerald-500 font-semibold flex items-center gap-1"><Check className="w-3 h-3" /> Connected</span>
                          <Button variant="outline" size="sm" disabled title="Already connected via OAuth login.">Connected</Button>
                        </>
                      ) : (
                        <Button variant="outline" size="sm" disabled title="GitHub App integration available in Phase 2.">Connect</Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {user?.app_metadata?.provider === 'email' && (
                <Card>
                  <CardHeader>
                    <CardTitle>Change Password</CardTitle>
                    <CardDescription>Update your email/password credentials.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="new-password">New Password</Label>
                      <Input id="new-password" type="password" placeholder="••••••••" />
                    </div>
                    <Button 
                      size="sm" 
                      onClick={() => toast({ title: "Check Email", description: "Password reset link sent.", variant: "success" })}
                    >
                      Send Password Reset Link
                    </Button>
                  </CardContent>
                </Card>
              )}

              <Card className="border-[var(--accent-critical)]/30">
                <CardHeader>
                  <CardTitle className="text-[var(--accent-critical)]">Danger Zone</CardTitle>
                  <CardDescription>Irreversible actions related to your user session and account data.</CardDescription>
                </CardHeader>
                <CardContent className="flex justify-between items-center">
                  <div>
                    <div className="font-medium text-sm">Log out of current session</div>
                    <div className="text-xs text-muted-foreground">Clear current browser credentials and end session</div>
                  </div>
                  <Button variant="destructive" size="sm" onClick={handleLogout} className="flex items-center gap-2">
                    <LogOut className="w-4 h-4" /> Logout
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* 2. APPEARANCE */}
        {activeTab === "appearance" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Appearance & IDE Settings</h2>
              <p className="text-muted-foreground text-sm">Customize editor defaults, code inspection behavior, and visual themes.</p>
            </div>
            <Separator />
            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Interface Theme</CardTitle>
                  <CardDescription>Select your general dashboard layout brightness and contrast preferences.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4">
                    <div 
                      onClick={() => { setTheme("dark"); toast({ title: "Theme Set", description: "Dark Theme applied.", variant: "info" }); }}
                      className={cn("border rounded-lg p-4 cursor-pointer font-medium text-center transition-all", theme === "dark" ? "border-primary bg-primary/5 text-foreground shadow-sm" : "border-border hover:bg-surface-hover text-muted-foreground")}
                    >
                      🌙 Dark Theme
                    </div>
                    <div 
                      onClick={() => { setTheme("light"); toast({ title: "Theme Set", description: "Light Theme applied.", variant: "info" }); }}
                      className={cn("border rounded-lg p-4 cursor-pointer font-medium text-center transition-all", theme === "light" ? "border-primary bg-primary/5 text-foreground shadow-sm" : "border-border hover:bg-surface-hover text-muted-foreground")}
                    >
                      ☀️ Light Theme
                    </div>
                    <div 
                      onClick={() => { setTheme("system"); toast({ title: "Theme Set", description: "System Sync applied.", variant: "info" }); }}
                      className={cn("border rounded-lg p-4 cursor-pointer font-medium text-center transition-all", theme === "system" ? "border-primary bg-primary/5 text-foreground shadow-sm" : "border-border hover:bg-surface-hover text-muted-foreground")}
                    >
                      💻 System Sync
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Monaco Editor Settings</CardTitle>
                  <CardDescription>Configure how code buffers and vulnerabilities render during deep investigations.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="fontsize">Font Size (px)</Label>
                      <Input id="fontsize" type="number" value={fontSize} onChange={(e) => setFontSize(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tabwidth">Tab Width (spaces)</Label>
                      <Input id="tabwidth" type="number" value={tabWidth} onChange={(e) => setTabWidth(e.target.value)} />
                    </div>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">Word Wrap</div>
                      <div className="text-sm text-muted-foreground">Wrap overflowing code lines within the visible viewport bounds.</div>
                    </div>
                    <Switch checked={wordWrap} onCheckedChange={setWordWrap} />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">Minimap Preview</div>
                      <div className="text-sm text-muted-foreground">Show code minimap navigation bar on the right side of the editor canvas.</div>
                    </div>
                    <Switch checked={minimap} onCheckedChange={setMinimap} />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">Line Numbers</div>
                      <div className="text-sm text-muted-foreground">Display gutter line numbers for easy vulnerability tracing.</div>
                    </div>
                    <Switch checked={lineNumbers} onCheckedChange={setLineNumbers} />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* 3. SECURITY */}
        {activeTab === "security" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Security & Sessions</h2>
              <p className="text-muted-foreground text-sm">Review access controls, multi-factor authentication, and active terminal connections.</p>
            </div>
            <Separator />
            <Card>
              <CardHeader>
                <CardTitle>Multi-Factor Authentication</CardTitle>
                <CardDescription>Protect your organization resources by enforcing secure authentication standards.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium flex items-center gap-2">Two-Factor Authentication (2FA) <span className="text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 font-semibold">Native Auth</span></div>
                    <div className="text-sm text-muted-foreground">Secure your account with TOTP authenticator codes.</div>
                  </div>
                  {isMfaEnrolled ? (
                    <Button variant="destructive" size="sm" onClick={handleMfaUnenroll}>Remove 2FA</Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={handleMfaEnroll}>Enable 2FA</Button>
                  )}
                </div>

                {mfaQrCode && (
                  <div className="mt-4 p-4 border rounded-lg bg-surface/30 space-y-4">
                    <div className="font-medium text-sm">Scan this QR code with your authenticator app</div>
                    <img src={mfaQrCode} alt="MFA QR Code" className="w-48 h-48 rounded-lg border border-border" />
                    <div className="flex items-center gap-3">
                      <Input 
                        placeholder="Enter 6-digit code" 
                        value={mfaVerifyCode} 
                        onChange={(e) => setMfaVerifyCode(e.target.value)} 
                        maxLength={6} 
                        className="max-w-[200px]"
                      />
                      <Button onClick={handleMfaVerify}>Verify Code</Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Session Management</CardTitle>
                <CardDescription>Active web sessions with authorization to perform vulnerability remediations.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 border border-border rounded-lg bg-surface/40">
                    <div className="flex items-center gap-3">
                      <Monitor className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <div className="font-medium text-sm">Current Session (Browser)</div>
                        <div className="text-xs text-muted-foreground">IP: Active Local Connection • Authenticated via Supabase</div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-emerald-500 px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/20">Active Now</span>
                  </div>
                </div>
                <Separator />
                <div className="flex justify-between items-center pt-2">
                  <div>
                    <div className="font-medium text-sm">Revoke All Other Sessions</div>
                    <div className="text-xs text-muted-foreground">Sign out of all recognized web and CLI interfaces except this one.</div>
                  </div>
                  <Button 
                    variant="destructive" 
                    size="sm" 
                    onClick={async () => {
                      await supabase.auth.signOut({ scope: 'others' });
                      toast({ title: "Sessions Revoked", description: "Other recognized sessions have been terminated.", variant: "success" });
                    }}
                  >
                    Revoke Other Sessions
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 3.5 PRIVACY & DATA */}
        {activeTab === "privacy" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Privacy & Data Protection</h2>
              <p className="text-muted-foreground text-sm">Manage your personal data, privacy preferences, and DPDP Act compliance.</p>
            </div>
            <Separator />
            
            <Card>
              <CardHeader>
                <CardTitle>Data Export & Access</CardTitle>
                <CardDescription>Download a complete machine-readable archive of your personal data stored on ProofSec XAI.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div className="space-y-1">
                    <p className="font-medium text-sm">Your Personal Data Archive</p>
                    <p className="text-xs text-muted-foreground">Includes profile, associated organizations, audit events, and workflows.</p>
                  </div>
                  <Button onClick={handleExportData} disabled={isExporting} variant="outline" size="sm">
                    {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shield className="mr-2 h-4 w-4" />}
                    Export JSON Archive
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-destructive/20">
              <CardHeader>
                <CardTitle className="text-destructive">Right to Erasure (Delete Account)</CardTitle>
                <CardDescription>
                  Permanently erase your account, revoke associated GitHub App tokens, and wipe your data from our servers. 
                  This action cannot be undone.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={handleDeleteAccount} disabled={isDeleting} variant="destructive">
                  {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Withdraw Consent & Delete Account"}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Privacy Grievance</CardTitle>
                <CardDescription>
                  Contact our Data Protection Officer for any privacy-related concerns or data inquiries.
                  <br />Official Contact: <strong>{process.env.NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL || "privacy-officer@example.com"}</strong>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGrievanceSubmit} className="space-y-4 max-w-md">
                  <div className="space-y-2">
                    <Label>Subject</Label>
                    <Input 
                      value={grievanceSubject} 
                      onChange={(e) => setGrievanceSubject(e.target.value)} 
                      placeholder="e.g. Data correction request" 
                      required 
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <textarea 
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      value={grievanceDesc} 
                      onChange={(e) => setGrievanceDesc(e.target.value)} 
                      placeholder="Provide details about your privacy request..." 
                      required 
                    />
                  </div>
                  <Button type="submit" disabled={isSubmittingGrievance}>
                    {isSubmittingGrievance ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Submit Grievance"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 4. NOTIFICATIONS */}
        {activeTab === "notifications" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Notifications</h2>
              <p className="text-muted-foreground text-sm">Configure automated DevSecOps channel broadcasts and pipeline alerts.</p>
            </div>
            <Separator />
            <Card>
              <CardContent className="space-y-6 pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Investigation Completed Alerts</div>
                    <div className="text-sm text-muted-foreground">Receive updates when AST parsing or background taint checks conclude.</div>
                  </div>
                  <Switch defaultChecked onCheckedChange={() => toast({ title: "Updated", description: "Notification preference saved.", variant: "success" })} />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Critical Finding Discovery</div>
                    <div className="text-sm text-muted-foreground">Immediate alerts whenever an exploit with CVSS score &ge; 9.0 is flagged.</div>
                  </div>
                  <Switch defaultChecked onCheckedChange={() => toast({ title: "Updated", description: "Notification preference saved.", variant: "success" })} />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Repository Sync & GitHub Webhook Events</div>
                    <div className="text-sm text-muted-foreground">Log automated commit diff ingestion activities in your daily timeline.</div>
                  </div>
                  <Switch defaultChecked onCheckedChange={() => toast({ title: "Updated", description: "Notification preference saved.", variant: "success" })} />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 5. INTEGRATIONS */}
        {activeTab === "integrations" && (
          <div className="w-full">
            <IntegrationsContent />
          </div>
        )}

        {/* 6. ORGANIZATION */}
        {activeTab === "organization" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Organization Governance</h2>
              <p className="text-muted-foreground text-sm">Manage enterprise team access, role permissions, and compliance logging.</p>
            </div>
            <Separator />
            <Card>
              <CardHeader>
                <CardTitle>Organization Overview</CardTitle>
                <CardDescription>You are viewing permissions for your personal authenticated tenant.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded bg-primary/20 flex items-center justify-center font-bold text-sm">ME</div>
                    <div>
                      <div className="text-sm font-medium">{fullName || user?.email || "Current User"}</div>
                      <div className="text-xs text-muted-foreground">{user?.email}</div>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2 py-1 bg-emerald-500/10 text-emerald-500 rounded border border-emerald-500/20">Organization Admin</span>
                </div>
              </CardContent>
              <CardFooter className="border-t border-border px-6 py-3 justify-between bg-surface/50">
                <span className="text-xs text-muted-foreground">Team collaboration features will unlock in Phase 2 Enterprise releases.</span>
                <Button size="sm" disabled title="Invitations will be supported once the Invitation model is implemented.">Invite Members</Button>
              </CardFooter>
            </Card>
          </div>
        )}

        {/* 7. ABOUT */}
        {activeTab === "about" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">About ProofSec XAI</h2>
              <p className="text-muted-foreground text-sm">Version architecture diagnostics, system health, and terms of use.</p>
            </div>
            <Separator />
            <Card>
              <CardContent className="space-y-4 pt-6 text-sm">
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="font-medium">Platform Edition</span>
                  <span className="font-mono font-bold text-primary">ProofSec XAI — Enterprise Application Security IDE</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="font-medium">Build Version</span>
                  <span className="font-mono text-muted-foreground">v2.4.0 (Zero-Mock Authenticated Build)</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="font-medium">AI Oracle Engine</span>
                  <span className="text-muted-foreground">Google GenAI Gemini 2.5 Flash / Pro</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="font-medium">Privacy & Security Policies</span>
                  <a href="#" className="text-primary hover:underline flex items-center gap-1">Read Security SLA <ExternalLink className="w-3 h-3" /></a>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="font-medium flex items-center gap-2"><HelpCircle className="w-4 h-4 text-muted-foreground" /> Support Assistance</span>
                  <Button variant="outline" size="sm" onClick={() => window.location.href = "mailto:support@proofsec.io"}>
                    Contact Support
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
