import Link from "next/link";
import { LiveBackground } from "@/components/ui/live-background";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { BlurFade, SpotlightCard } from "@/components/ui/motion-primitives";

export default function SetupPage() {
  return (
    <main className="relative min-h-screen bg-background text-foreground flex items-center justify-center p-6 overflow-hidden">
      <LiveBackground />
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>
      <BlurFade className="relative z-10 max-w-lg w-full">
        <SpotlightCard className="p-8 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-amber-500">
              Configuration Required
            </p>
            <h1 className="text-2xl font-heading font-semibold tracking-tight">
              Supabase Environment Keys Missing
            </h1>
            <p className="text-sm text-muted-foreground">
              ProofSec XAI requires <code className="text-foreground">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="text-foreground">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable authentication and dashboard persistence.
            </p>
          </div>

          <div className="rounded-lg bg-surface border border-border p-4 text-xs font-mono text-foreground space-y-1">
            <div>cp .env.example .env</div>
            <div className="text-muted-foreground">
              # Fill in GEMINI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-full bg-foreground px-5 py-2 text-sm font-medium text-background hover:opacity-90 transition-opacity"
            >
              Back to Home
            </Link>
          </div>
        </SpotlightCard>
      </BlurFade>
    </main>
  );
}
