"use client";

import { Bot, MessageSquare, Plus } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Routes } from "@/lib/routes";

export default function CopilotPage() {
  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight flex items-center gap-3">
            <Bot className="w-8 h-8 text-primary" />
            AI Copilot History
          </h1>
          <p className="text-muted-foreground mt-1">Review saved Explanations, Auto-Fixes, and Oracle conversation logs.</p>
        </div>
      </div>

      <Card className="border-border-subtle bg-surface/50 min-h-[500px] flex items-center justify-center">
        <EmptyState 
          icon={<MessageSquare className="w-12 h-12 text-muted-foreground/50" />}
          title="No AI conversations yet"
          description="Generate an explanation or remediation during an investigation to build your AI history."
          action={
            <Link href={Routes.investigate()}>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Start an Investigation
              </Button>
            </Link>
          }
        />
      </Card>
    </div>
  );
}
