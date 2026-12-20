import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  delta,
  deltaLabel,
  accent = false,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  /** Diferença em relação ao período anterior. null = sem dados suficientes. */
  delta?: number | null;
  deltaLabel?: string;
  accent?: boolean;
}) {
  const hasDelta = delta !== undefined && delta !== null;
  const DeltaIcon = !hasDelta || delta === 0 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className={cn("panel relative overflow-hidden p-4", accent && "border-primary/40")}>
      {accent && <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-primary" />}
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow truncate">{label}</span>
        {Icon && <Icon className="size-4 shrink-0 text-primary" />}
      </div>
      <div className="stat-number mt-2 truncate text-2xl text-foreground">{value}</div>
      <div className="mt-1 flex min-h-4 items-center gap-1.5 text-xs text-muted-foreground">
        {hasDelta && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 font-medium",
              delta > 0 ? "text-success" : delta < 0 ? "text-destructive" : "text-muted-foreground",
            )}
          >
            <DeltaIcon className="size-3" />
            {deltaLabel}
          </span>
        )}
        {hint && <span className="truncate">{hint}</span>}
      </div>
    </div>
  );
}
