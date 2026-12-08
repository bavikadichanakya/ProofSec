import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Routes } from "@/lib/routes";

export default async function RepositoryInvestigationsPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const repository = await prisma.repository.findUnique({
    where: { id: params.id },
    include: {
      investigations: {
        orderBy: { createdAt: "desc" },
        include: {
          branch: true,
          commit: true,
          scans: {
            include: {
              occurrences: true
            }
          }
        }
      }
    }
  });

  if (!repository) {
    notFound();
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-heading font-semibold tracking-tight text-foreground">
            Investigations for {repository.owner}/{repository.name}
          </h1>
          <p className="text-muted-foreground mt-1">Review historical security scans for this repository.</p>
        </div>
        <Link href={Routes.investigateConfigure(repository.id, repository.owner, repository.name)} className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md font-medium text-sm">
          New Investigation
        </Link>
      </div>

      <div className="border border-border-subtle rounded-xl overflow-hidden bg-surface">
        {repository.investigations.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            No investigations found.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-active/50 border-b border-border-subtle text-muted-foreground text-xs uppercase font-semibold">
              <tr>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Branch</th>
                <th className="px-6 py-4">Commit</th>
                <th className="px-6 py-4">Findings</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {repository.investigations.map((inv) => {
                const totalFindings = inv.scans.reduce((acc, scan) => acc + scan.occurrences.length, 0);
                
                return (
                  <tr key={inv.id} className="hover:bg-surface-hover transition-colors group">
                    <td className="px-6 py-4 font-medium">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] uppercase font-bold tracking-wider ${
                        inv.status === 'COMPLETED' ? 'bg-green-500/10 text-green-500 border border-green-500/20' :
                        inv.status === 'FAILED' ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
                        'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                      }`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-muted-foreground">{inv.branch.name}</td>
                    <td className="px-6 py-4 font-mono text-muted-foreground">{inv.commit.sha.substring(0, 7)}</td>
                    <td className="px-6 py-4">
                      {inv.status === 'COMPLETED' ? (
                        <span className="font-semibold">{totalFindings} findings</span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {formatDistanceToNow(new Date(inv.createdAt), { addSuffix: true })}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link 
                        href={Routes.investigationResult(inv.id)}
                        className="text-primary hover:underline font-medium"
                      >
                        View Report
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
