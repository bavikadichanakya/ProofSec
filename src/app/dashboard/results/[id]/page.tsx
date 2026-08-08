import { InvestigationWorkspace } from "@/components/workspace/InvestigationWorkspace";

export const metadata = {
  title: "ProofSec XAI — Application Security Investigation Workspace",
  description: "Unified Application Security Investigation Workspace combining high-performance IDE code browsing, vulnerability highlighting, and conversational AI diagnostics.",
};

export default function ResultsPage() {
  return <InvestigationWorkspace />;
}
