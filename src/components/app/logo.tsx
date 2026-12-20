import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden="true">
      <rect width="64" height="64" rx="12" className="fill-primary/15" />
      <path d="M14 16h36l-6 10H30l-4 6 4 6h14l6 10H14l10-16z" className="fill-primary" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <div className="min-w-0 leading-none">
        <div className="font-display text-base font-bold tracking-[0.14em] text-foreground">THE COACH</div>
        {!compact && (
          <div className="mt-1 truncate text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Valorant Performance
          </div>
        )}
      </div>
    </div>
  );
}
