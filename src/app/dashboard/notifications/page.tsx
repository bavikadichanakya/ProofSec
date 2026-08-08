"use client";

import { Bell } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";

export default function NotificationsPage() {
  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight flex items-center gap-3">
            <Bell className="w-8 h-8 text-primary" />
            Notifications
          </h1>
          <p className="text-muted-foreground mt-1">Review alerts, scan completions, and critical vulnerability updates.</p>
        </div>
      </div>

      <Card className="border-border-subtle bg-surface/50 min-h-[500px] flex items-center justify-center p-6">
        <EmptyState 
          icon={<Bell className="w-12 h-12 text-muted-foreground/50" />}
          title="Notifications are not available yet"
          description={"Future notifications include:\n\n• Investigation completed\n• Critical findings detected\n• GitHub synchronization\n• Pull Request scan completed"}
        />
      </Card>
    </div>
  );
}
