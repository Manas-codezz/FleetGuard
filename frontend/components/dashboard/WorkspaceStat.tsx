import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

export function WorkspaceStat({ title, value, note, icon: Icon, color = "text-primary-light" }: {
  title: string;
  value: ReactNode;
  note: string;
  icon: LucideIcon;
  color?: string;
}) {
  return (
    <Card padding="none" className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-text-secondary">{title}</p>
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-background-elevated", color)}><Icon size={17} aria-hidden /></span>
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-text-secondary">{note}</p>
    </Card>
  );
}
