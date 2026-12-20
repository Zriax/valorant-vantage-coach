import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Bot,
  BrainCircuit,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Swords,
  Video,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { t, type MessageKey } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/format";

const NAV: { to: string; label: MessageKey; icon: LucideIcon }[] = [
  { to: "/app/dashboard", label: "nav.dashboard", icon: LayoutDashboard },
  { to: "/app/performance", label: "nav.performance", icon: BarChart3 },
  { to: "/app/matches", label: "nav.matches", icon: Swords },
  { to: "/app/analyst", label: "nav.analyst", icon: BrainCircuit },
  { to: "/app/coach", label: "nav.coach", icon: Bot },
  { to: "/app/training", label: "nav.training", icon: Dumbbell },
  { to: "/app/vod", label: "nav.vod", icon: Video },
  { to: "/app/settings", label: "nav.settings", icon: Settings },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-0.5">
      {NAV.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          {...(onNavigate ? { onClick: onNavigate } : {})}
          className="group relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
          activeProps={{
            className: "bg-sidebar-accent text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary",
            "aria-current": "page",
          }}
        >
          <item.icon className="size-4 shrink-0 group-aria-[current=page]:text-primary" />
          <span className="truncate">{t(item.label)}</span>
        </Link>
      ))}
    </nav>
  );
}

function UserBlock({ email, riotId }: { email: string; riotId: string | null }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    setPending(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await navigate({ to: "/auth", replace: true });
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível sair. Tente novamente."));
      setPending(false);
    }
  }

  return (
    <div className="border-t border-sidebar-border p-3">
      <div className="mb-2 min-w-0 px-1">
        <div className="truncate text-sm font-medium text-foreground">{riotId ?? "Jogador"}</div>
        <div className="truncate text-xs text-muted-foreground">{email}</div>
      </div>
      <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" disabled={pending} onClick={handleSignOut}>
        <LogOut />
        {t("common.signOut")}
      </Button>
    </div>
  );
}

export function AppShell({ email, riotId, children }: { email: string; riotId: string | null; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="px-5 py-5">
          <Link to="/app/dashboard" aria-label="THE COACH — Dashboard">
            <Logo />
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          <NavList />
        </div>
        <UserBlock email={email} riotId={riotId} />
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <Link to="/app/dashboard" aria-label="THE COACH — Dashboard">
            <Logo compact />
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Abrir menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-72 flex-col gap-0 border-sidebar-border bg-sidebar p-0">
              <SheetTitle className="px-5 py-5">
                <Logo />
              </SheetTitle>
              <SheetDescription className="sr-only">Menu de navegação</SheetDescription>
              <div className="flex-1 overflow-y-auto px-3 pb-4">
                <NavList onNavigate={() => setOpen(false)} />
              </div>
              <UserBlock email={email} riotId={riotId} />
            </SheetContent>
          </Sheet>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        <footer className="border-t border-border px-4 py-4 text-center text-[11px] leading-relaxed text-muted-foreground sm:px-6">
          THE COACH não é endossado pela Riot Games e não reflete as opiniões da Riot Games. VALORANT é marca registrada da
          Riot Games, Inc.
        </footer>
      </div>
    </div>
  );
}
