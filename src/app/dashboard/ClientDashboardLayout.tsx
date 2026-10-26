"use client";

import { useState } from "react";
import { 
  Home, 
  FolderGit2, 
  Search, 
  ShieldAlert, 
  BarChart2, 
  Bot, 
  Bell, 
  Settings, 
  LogOut, 
  Activity,
  Server
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Routes } from "@/lib/routes";
import { GlobalSearch } from "@/components/ui/global-search";
import MegaMenuNavbar from "@/components/ui/mega-menu-navbar";
import StarryBackground from "@/components/ui/starry-background";
import ConsentModal from "@/components/ui/consent-modal";
import { usePathname } from "next/navigation";

interface ClientDashboardLayoutProps {
  children: React.ReactNode;
  user: any;
}

export default function ClientDashboardLayout({ children, user }: ClientDashboardLayoutProps) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  
  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Error logging out:", error);
    } finally {
      document.cookie = 'proofsec_auth=; Max-Age=0; path=/';
      
      if (typeof window !== 'undefined') {
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('sb-')) {
            localStorage.removeItem(key);
          }
        });
      }
      
      window.location.href = "/";
    }
  };

  const getInitials = (name: string) => {
    if (!name) return "?";
    return name.substring(0, 2).toUpperCase();
  };

  const avatarUrl = user?.user_metadata?.avatar_url;
  const fullName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || "User";

  const securityLinks = [
    { title: "Overview", href: Routes.dashboard(), icon: Home, description: "Dashboard and general summary" },
    { title: "Repositories", href: Routes.repositoriesList(), icon: FolderGit2, description: "Manage source code repos" },
    { title: "Investigations", href: Routes.investigations(), icon: Search, description: "Active security scans" },
    { title: "Findings", href: Routes.findings(), icon: ShieldAlert, description: "Vulnerabilities and issues" },
  ];

  const workspaceLinks = [
    { title: "Analytics", href: Routes.analytics(), icon: BarChart2, description: "Metrics and trends" },
    { title: "Risk Map", href: Routes.riskMap(), icon: Activity, description: "Visual threat modeling" },
    { title: "AI Copilot", href: Routes.copilot(), icon: Bot, description: "Smart security assistant" },
  ];

  const adminGroups = [
    {
      title: "System",
      links: [
        { title: "Notifications", href: Routes.notifications(), icon: Bell },
        { title: "Settings", href: Routes.settings(), icon: Settings },
      ]
    },
    {
      title: "Infrastructure",
      links: [
        { title: "Health", href: "/dashboard/admin/health", icon: Activity },
        { title: "Queue", href: "/dashboard/admin/queue", icon: Server },
      ]
    }
  ];

  const UserMenu = (
    <div className="flex items-center gap-3">
      <Link href={Routes.settings()} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
        <div className="relative shrink-0 flex items-center justify-center w-7 h-7 rounded-full bg-surface-active border border-border-subtle overflow-hidden">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
          ) : (
            <span className="text-[10px] font-semibold text-foreground">{getInitials(fullName)}</span>
          )}
        </div>
        <div className="flex flex-col min-w-0 hidden md:flex">
          <span className="text-xs font-medium text-foreground truncate">{fullName}</span>
        </div>
      </Link>
      
      <button 
        onClick={handleLogout}
        disabled={isLoggingOut}
        className={cn(
          "p-2 rounded-md text-muted-foreground hover:bg-[var(--accent-critical)]/10 hover:text-[var(--accent-critical)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isLoggingOut && "opacity-50 cursor-not-allowed"
        )}
        title="Logout"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  );

  const pathname = usePathname();
  const isInvestigationView = pathname?.includes("/investigate") || pathname?.includes("/results");

  return (
    <div className="flex flex-col h-screen text-foreground overflow-hidden selection:bg-surface-active relative">
      <StarryBackground />
      <ConsentModal />
      <MegaMenuNavbar 
        brandName="ProofSec XAI"
        brandHref={Routes.dashboard()}
        features={securityLinks}
        useCases={workspaceLinks}
        resourceGroups={adminGroups}
        rightContent={UserMenu}
      />

      <main className="flex-1 overflow-y-auto overflow-x-hidden relative flex flex-col">
        <GlobalSearch />
        <div className="absolute top-0 w-full h-[150px] bg-gradient-to-b from-primary/5 to-transparent pointer-events-none -z-10" />
        <div className={`w-full flex-1 relative z-10 flex flex-col min-h-0 ${isInvestigationView ? 'p-0' : 'p-4 sm:p-8'}`}>
          {children}
        </div>
      </main>
    </div>
  );
}
