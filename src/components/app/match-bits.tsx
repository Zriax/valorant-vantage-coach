import { RESULT_LABELS, type MatchResult } from "@/lib/valorant";
import { cn } from "@/lib/utils";

export function ResultBadge({ result, className }: { result: string; className?: string }) {
  const label = RESULT_LABELS[result as MatchResult] ?? result;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        result === "win" && "border-success/40 bg-success/10 text-success",
        result === "loss" && "border-destructive/40 bg-destructive/10 text-destructive",
        result === "draw" && "border-warning/40 bg-warning/10 text-warning",
        className,
      )}
    >
      {label}
    </span>
  );
}

const SOURCE_LABELS: Record<string, string> = {
  manual: "Manual",
  csv: "CSV",
  json: "JSON",
  henrikdev: "HenrikDev",
  riot_api: "Riot",
};
export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}
