"use client";

import { useState, useRef } from "react";
import { 
  ShieldCheck, 
  Home, 
  FolderGit2, 
  Search, 
  ShieldAlert, 
  BarChart2, 
  Bot, 
  Bell, 
  Settings, 
  LogOut, 
  PanelLeftClose, 
  PanelLeftOpen,
  Activity,
  Server
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { NavigationMenu, NavigationItem } from "@/components/ui/navigation";
import { createClient } from "@/lib/supabase/client";
import { Routes } from "@/lib/routes";
import { GlobalSearch } from "@/components/ui/global-search";
import { LiveBackground } from "@/components/ui/live-background";
import { ThemeToggle } from "@/components/ui/theme-toggle";

interface ClientDashboardLayoutProps {
  children: React.ReactNode;
  user: any;
}

export default function ClientDashboardLayout({ children, user }: ClientDashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  
  const sidebarRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLDivElement>(null);

  const links: Array<{ href: string; label: string; icon: React.ReactNode; group?: string; disabled?: boolean; badge?: string }> = [
    // Security Group
    { href: Routes.dashboard(), label: "Overview", icon: <Home className="w-4 h-4" />, group: "Security" },
    { href: Routes.repositoriesList(), label: "Repositories", icon: <FolderGit2 className="w-4 h-4" />, group: "Security" },
    { href: Routes.investigations(), label: "Investigations", icon: <Search className="w-4 h-4" />, group: "Security" },
    { href: Routes.findings(), label: "Findings", icon: <ShieldAlert className="w-4 h-4" />, group: "Security" },
    { href: Routes.guardrails(), label: "Runtime Guardrails", icon: <ShieldCheck className="w-4 h-4" />, group: "Security" },
    { href: Routes.redTeam(), label: "DAST Red-Team", icon: <Activity className="w-4 h-4" />, group: "Security" },
    { href: Routes.compliance(), label: "Compliance", icon: <ShieldCheck className="w-4 h-4" />, group: "Security" },
    
    // Workspace Group
    { href: Routes.analytics(), label: "Analytics", icon: <BarChart2 className="w-4 h-4" />, group: "Workspace" },
    { href: Routes.riskMap(), label: "Risk Map", icon: <Activity className="w-4 h-4" />, group: "Workspace" },
    { href: Routes.copilot(), label: "AI Copilot", icon: <Bot className="w-4 h-4" />, group: "Workspace" },
    
    // Administration Group
    { href: Routes.notifications(), label: "Notifications", icon: <Bell className="w-4 h-4" />, group: "Administration" },
    { href: Routes.settings(), label: "Settings", icon: <Settings className="w-4 h-4" />, group: "Administration" },
    { href: "/dashboard/admin/health", label: "Health", icon: <Activity className="w-4 h-4" />, group: "Administration" },
    { href: "/dashboard/admin/queue", label: "Queue", icon: <Server className="w-4 h-4" />, group: "Administration" },
  ];

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Error logging out:", error);
    } finally {
      // Clean up legacy mock cookie just in case it exists from previous state
      document.cookie = 'proofsec_auth=; Max-Age=0; path=/';
      
      // Force clear Supabase local storage keys
      if (typeof window !== 'undefined') {
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('sb-')) {
            localStorage.removeItem(key);
          }
        });
      }
      
      // Force a hard redirect to completely clear client-side state and cache
      window.location.href = "/login";
    }
  };

  const getInitials = (name: string) => {
    if (!name) return "?";
    return name.substring(0, 2).toUpperCase();
  };

  const avatarUrl = user?.user_metadata?.avatar_url;
  const fullName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || "User";
  const email = user?.email || "";

  const isResultsRoute = pathname?.startsWith("/dashboard/results/");

  return (
    <div className="flex h-[100dvh] bg-background text-foreground overflow-hidden selection:bg-surface-active">
      {/* Sidebar */}
      <aside 
        ref={sidebarRef}
        className={cn(
          "border-r border-border-subtle bg-surface/50 flex flex-col transition-all duration-[var(--animate-duration-panel)] ease-[var(--animate-ease-spring)] relative z-20 shrink-0",
          isSidebarOpen ? "w-[240px]" : "w-[52px]"
        )}
      >
        <div className={cn("flex items-center border-b border-border-subtle h-11 shrink-0", isSidebarOpen ? "px-3 justify-between" : "px-1 justify-center gap-0.5")}>
          {isSidebarOpen ? (
            <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
              <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>ProofSec <span className="text-muted-foreground font-normal">XAI</span></span>
            </Link>
          ) : (
            <Link href="/" title="ProofSec XAI">
              <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
            </Link>
          )}
          
          <div className="flex items-center gap-1 shrink-0">
            {isSidebarOpen && <ThemeToggle className="w-7 h-7" />}
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
              title={isSidebarOpen ? "Close sidebar" : "Open sidebar"}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex-1 px-1.5 py-2 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <NavigationMenu ref={navRef}>
            {links.map((link, i) => {
              const isActive = pathname === link.href || pathname.startsWith(link.href + "/");
              const isGroupStart = i > 0 && link.group && link.group !== links[i - 1].group;
              
              return (
                <div key={link.label}>
                  {isGroupStart && (
                    <div className={cn(
                      "mt-6 mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground/70 transition-all duration-300",
                      isSidebarOpen ? "px-4" : "px-0 text-center opacity-0 h-0 overflow-hidden"
                    )}>
                      {link.group}
                    </div>
                  )}
                  <NavigationItem 
                    href={link.href}
                    active={isActive && link.href !== "/dashboard" || (link.href === "/dashboard" && pathname === "/dashboard")} 
                    icon={link.icon} 
                    title={!isSidebarOpen ? link.label : undefined}
                    disabled={link.disabled}
                    badge={link.badge}
                    isSidebarOpen={isSidebarOpen}
                  >
                    {isSidebarOpen && link.label}
                  </NavigationItem>
                </div>
              );
            })}
          </NavigationMenu>
        </div>

        {/* User Profile & Logout section */}
        <div className="p-3 border-t border-border-subtle flex flex-col gap-2">
          {/* User Profile Bubble */}
          <Link href={Routes.settings()}>
            <div className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg transition-colors overflow-hidden",
              isSidebarOpen ? "hover:bg-surface-hover" : "justify-center"
            )}>
              <div className="relative shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-surface-active border border-border-subtle overflow-hidden">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs font-semibold">{getInitials(fullName)}</span>
                )}
              </div>
              
              {isSidebarOpen && (
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium truncate">{fullName}</span>
                  <span className="text-xs text-muted-foreground truncate">{email}</span>
                </div>
              )}
            </div>
          </Link>

          {/* Logout Button */}
          <button 
            title={!isSidebarOpen ? "Logout" : undefined}
            onClick={handleLogout}
            disabled={isLoggingOut}
            className={cn(
              "group flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring hover:bg-[var(--accent-critical)]/10 text-[var(--accent-critical)] w-full whitespace-nowrap",
              isSidebarOpen ? "gap-3 justify-start" : "justify-center",
              isLoggingOut && "opacity-50 cursor-not-allowed"
            )}
          >
            <LogOut className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5" />
            {isSidebarOpen && <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={cn(
        "flex-1 min-w-0 min-h-0 relative text-foreground",
        isResultsRoute ? "overflow-hidden bg-background" : "overflow-y-auto overflow-x-hidden bg-background"
      )}>
        {!isResultsRoute && <LiveBackground subtle />}
        <GlobalSearch />
        <div className={cn(
          "relative z-10 w-full",
          isResultsRoute ? "h-full p-0 overflow-hidden" : "p-4 sm:p-6 lg:p-8"
        )}>
          {children}
        </div>
      </main>
    </div>
  );
}
