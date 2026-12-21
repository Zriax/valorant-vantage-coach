import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SimpleSelect } from "@/components/app/simple-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUser } from "@/hooks/use-user";
import { qk } from "@/lib/data";
import { syncHenrikMatches, type SyncResult } from "@/lib/matches.functions";

const PAGE_OPTIONS = [
  { value: "1", label: "Últimas 10 partidas" },
  { value: "2", label: "Últimas 20 partidas" },
  { value: "3", label: "Últimas 30 partidas" },
];

export function SyncDialog({ open, onOpenChange, riotId }: { open: boolean; onOpenChange: (open: boolean) => void; riotId: string | null }) {
  const user = useUser();
  const queryClient = useQueryClient();
  const syncFn = useServerFn(syncHenrikMatches);
  const [confirmed, setConfirmed] = useState(false);
  const [pages, setPages] = useState("1");
  const [result, setResult] = useState<SyncResult | null>(null);

  const sync = useMutation({
    mutationFn: () => syncFn({ data: { pages: Number(pages), confirmOwnership: true } }),
    onSuccess: async (r) => {
      setResult(r);
      if (r.ok) {
        await queryClient.invalidateQueries({ queryKey: qk.matches(user.id) });
        toast.success(r.imported > 0 ? `${r.imported} ${r.imported === 1 ? "partida nova salva" : "partidas novas salvas"}.` : "Nenhuma partida nova encontrada.");
      }
    },
    onError: () => setResult({ ok: false, error: "A sincronização falhou. Tente novamente em instantes." }),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (sync.isPending) return;
        if (!o) setResult(null);
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Sincronizar partidas</DialogTitle>
          <DialogDescription>
            Busca suas partidas recentes pelo Riot ID {riotId ? <strong className="text-foreground">{riotId}</strong> : "do seu perfil"} e salva as que ainda não existem.
          </DialogDescription>
        </DialogHeader>

        <p className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-muted-foreground">
          Esta busca usa a HenrikDev, um serviço de terceiros não oficial. Ela pode ficar fora do ar ou mudar sem aviso. Partidas de mata-mata individual não entram.
        </p>

        <div>
          <label htmlFor="sync-pages" className="mb-1.5 block text-sm font-medium text-foreground">
            Quantas partidas buscar
          </label>
          <SimpleSelect id="sync-pages" className="w-full" value={pages} onChange={setPages} options={PAGE_OPTIONS} />
        </div>

        <div className="flex items-start gap-2.5">
          <Checkbox id="sync-own" className="mt-0.5" checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} />
          <label htmlFor="sync-own" className="text-sm text-muted-foreground">
            Confirmo que este Riot ID é a minha conta.
          </label>
        </div>

        {result && !result.ok && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {result.error}
          </p>
        )}
        {result?.ok && (
          <div role="status" className="rounded-md border border-success/40 bg-success/10 p-3 text-sm">
            <div className="flex items-center gap-2 font-medium text-success">
              <CheckCircle2 className="size-4" />
              Sincronização concluída
            </div>
            <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
              <li>{result.fetched} partidas encontradas</li>
              <li>{result.imported} novas salvas</li>
              <li>{result.alreadySaved} já estavam salvas</li>
              {result.ignored.map((i) => (
                <li key={i.reason}>
                  {i.count} ignoradas: {i.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={sync.isPending} onClick={() => { setResult(null); onOpenChange(false); }}>
            Fechar
          </Button>
          <Button type="button" disabled={!confirmed || sync.isPending} onClick={() => sync.mutate()}>
            {sync.isPending ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {sync.isPending ? "Buscando…" : "Sincronizar agora"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
