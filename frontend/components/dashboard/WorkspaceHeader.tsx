"use client";

import { ArrowDownRight, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";

export function WorkspaceHeader({ title, description, demo = false }: {
  title: readonly [string, string];
  description: readonly [string, string];
  demo?: boolean;
}) {
  const { tr } = useWorkspace();

  return (
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-5">
      <div className="min-w-0">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-primary-light">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
          {tr("Fleet & road safety", "बेड़ा और सड़क सुरक्षा")}
        </p>
        <h1 tabIndex={-1} className="text-[1.85rem] font-semibold leading-tight tracking-tight sm:text-4xl">
          {tr(...title)}
        </h1>
        <p className="mt-2 text-sm text-text-secondary">{tr(...description)}</p>
      </div>
      <div className="mt-1 hidden flex-wrap gap-2 sm:flex">
        <Badge className="gap-1.5 border-0 bg-primary/10 text-xs font-semibold text-primary-light">
          <MapPin size={13} aria-hidden />{tr("Madhya Pradesh, India", "मध्य प्रदेश, भारत")}
        </Badge>
        {demo && (
          <Badge className="gap-1.5 border-0 bg-background-elevated text-xs font-semibold text-text-secondary">
            <ArrowDownRight size={13} aria-hidden />{tr("Demo workspace", "डेमो कार्यक्षेत्र")}
          </Badge>
        )}
      </div>
    </header>
  );
}
