import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, FileUp, Pencil, Plus, RefreshCw, Swords, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { ResultBadge, sourceLabel } from "@/components/app/match-bits";
import { ImportDialog } from "@/components/app/matches/import-dialog";
import { MatchFormDialog } from "@/components/app/matches/match-form-dialog";
import { SyncDialog } from "@/components/app/matches/sync-dialog";
import { PageHeader, Panel } from "@/components/app/page-header";
import { SimpleSelect } from "@/components/app/simple-select";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUser } from "@/hooks/use-user";
import { deleteMatch, fetchAccount, fetchAllMatches, qk, type Match } from "@/lib/data";
import { errorMessage, fmtDateTime, fmtNumber, fmtPct } from "@/lib/format";
import { getIntegrationStatus } from "@/lib/matches.functions";
import { matchKd, summarize } from "@/lib/stats";
import { GAME_MODE_LABELS, RESULT_LABELS, RESULTS, ROLE_LABELS, type GameMode, type MatchResult, type Role } from "@/lib/valorant";

const SORTS = [
  { value: "date_desc", label: "Mais recentes" },
  { value: "date_asc", label: "Mais antigas" },
  { value: "kd", label: "Maior K/D" },
  { value: "acs", label: "Maior ACS" },
  { value: "adr", label: "Maior ADR" },
  { value: "hs", label: "Maior HS%" },
  { value: "kills", label: "Mais abates" },
] as const;
type SortKey = (typeof SORTS)[number]["value"];
type MatchSearch = { new?: boolean; map?: string; agent?: string; result?: MatchResult; from?: string; to?: string; sort?: SortKey; page?: number };
type LooseSearch = { [K in keyof MatchSearch]?: MatchSearch[K] | undefined };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function clean(s: LooseSearch): MatchSearch {
  const out: MatchSearch = {};
  if (s.new) out.new = true;
  if (s.map) out.map = s.map;
  if (s.agent) out.agent = s.agent;
  if (s.result) out.result = s.result;
  if (s.from) out.from = s.from;
  if (s.to) out.to = s.to;
  if (s.sort && s.sort !== "date_desc") out.sort = s.sort;
  if (s.page && s.page > 1) out.page = s.page;
  return out;
}

export const Route = createFileRoute("/_authenticated/app/matches")({
  validateSearch: (s: Record<string, unknown>): MatchSearch => {
    const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.slice(0, 40) : undefined);
    const date = (v: unknown) => (typeof v === "string" && DATE_RE.test(v) ? v : undefined);
    const result = RESULTS.find((r) => r === s["result"]);
    const sort = SORTS.find((x) => x.value === s["sort"])?.value;
    const page = Number(s["page"]);
    return clean({
      new: s["new"] === true || s["new"] === "true",
      map: str(s["map"]),
      agent: str(s["agent"]),
      result,
      from: date(s["from"]),
      to: date(s["to"]),
      sort,
      page: Number.isInteger(page) ? page : undefined,
    });
  },
  head: () => ({ meta: [{ title: "Histórico de Partidas — THE COACH" }] }),
  component: MatchesPage,
});

const ALL = "all";
const PAGE_SIZE = 20;
const nullsLast = (a: number | null, b: number | null) => (b ?? -1) - (a ?? -1);

function MatchesPage() {
  const user = useUser();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const statusFn = useServerFn(getIntegrationStatus);

  const matches = useQuery({ queryKey: qk.matches(user.id), queryFn: () => fetchAllMatches(user.id) });
  const account = useQuery({ queryKey: qk.account(user.id), queryFn: () => fetchAccount(user.id) });
  const integrations = useQuery({ queryKey: ["integration-status"], queryFn: () => statusFn(), staleTime: 5 * 60 * 1000 });

  const [editing, setEditing] = useState<Match | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [deleting, setDeleting] = useState<Match | null>(null);

  const update = (patch: LooseSearch) => void navigate({ to: ".", search: (prev) => clean({ ...prev, page: undefined, ...patch }), replace: true });
  const showForm = formOpen || search.new === true;
  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    if (search.new) update({ new: undefined, page: search.page });
  };

  const all = useMemo(() => matches.data ?? [], [matches.data]);
  const mapOptions = useMemo(() => [{ value: ALL, label: "Todos os mapas" }, ...[...new Set(all.map((m) => m.map))].sort().map((v) => ({ value: v, label: v }))], [all]);
  const agentOptions = useMemo(() => [{ value: ALL, label: "Todos os agentes" }, ...[...new Set(all.map((m) => m.agent))].sort().map((v) => ({ value: v, label: v }))], [all]);
  const resultOptions = [{ value: ALL, label: "Todos os resultados" }, ...RESULTS.map((r) => ({ value: r, label: RESULT_LABELS[r] }))];

  const filtered = useMemo(() => {
    const from = search.from ? new Date(`${search.from}T00:00:00`).getTime() : null;
    const to = search.to ? new Date(`${search.to}T23:59:59.999`).getTime() : null;
    const list = all.filter((m) => {
      if (search.map && m.map !== search.map) return false;
      if (search.agent && m.agent !== search.agent) return false;
      if (search.result && m.result !== search.result) return false;
      const t = new Date(m.played_at).getTime();
      if (from !== null && t < from) return false;
      if (to !== null && t > to) return false;
      return true;
    });
    const byDate = (a: Match, b: Match) => new Date(b.played_at).getTime() - new Date(a.played_at).getTime();
    const sort = search.sort ?? "date_desc";
    return [...list].sort((a, b) => {
      const primary =
        sort === "date_asc" ? -byDate(a, b)
        : sort === "kd" ? matchKd(b) - matchKd(a)
        : sort === "acs" ? nullsLast(a.acs, b.acs)
        : sort === "adr" ? nullsLast(a.adr, b.adr)
        : sort === "hs" ? nullsLast(a.headshot_pct, b.headshot_pct)
        : sort === "kills" ? b.kills - a.kills
        : byDate(a, b);
      return primary !== 0 ? primary : byDate(a, b);
    });
  }, [all, search.map, search.agent, search.result, search.from, search.to, search.sort]);

  const summary = useMemo(() => summarize(filtered), [filtered]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, search.page ?? 1), pageCount);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasFilters = Boolean(search.map || search.agent || search.result || search.from || search.to);

  const remove = useMutation({
    mutationFn: (id: string) => deleteMatch(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: qk.matches(user.id) });
      toast.success("Partida excluída.");
      setDeleting(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const riotId = account.data ? `${account.data.riot_name}#${account.data.riot_tag}` : null;
  const syncReady = integrations.data?.henrikdev === true;

  return (
    <>
      <PageHeader
        eyebrow="Partidas"
        title="Histórico de Partidas"
        description="Registre, importe ou sincronize suas partidas. Tudo o que o app calcula sai daqui."
        actions={
          <>
            <Button
              variant="outline"
              disabled={!syncReady}
              title={syncReady ? undefined : integrations.isPending ? "Verificando a sincronização…" : "A sincronização não está configurada neste projeto."}
              onClick={() => setSyncOpen(true)}
            >
              <RefreshCw />
              Sincronizar
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <FileUp />
              Importar
            </Button>
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus />
              Nova partida
            </Button>
          </>
        }
      />

      <Panel bodyClassName="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <Label htmlFor="f-map" className="text-xs text-muted-foreground">Mapa</Label>
            <SimpleSelect id="f-map" className="mt-1 w-full" value={search.map ?? ALL} onChange={(v) => update({ map: v === ALL ? undefined : v })} options={mapOptions} />
          </div>
          <div>
            <Label htmlFor="f-agent" className="text-xs text-muted-foreground">Agente</Label>
            <SimpleSelect id="f-agent" className="mt-1 w-full" value={search.agent ?? ALL} onChange={(v) => update({ agent: v === ALL ? undefined : v })} options={agentOptions} />
          </div>
          <div>
            <Label htmlFor="f-result" className="text-xs text-muted-foreground">Resultado</Label>
            <SimpleSelect id="f-result" className="mt-1 w-full" value={search.result ?? ALL} onChange={(v) => update({ result: RESULTS.find((r) => r === v) })} options={resultOptions} />
          </div>
          <div>
            <Label htmlFor="f-from" className="text-xs text-muted-foreground">De</Label>
            <Input id="f-from" type="date" className="mt-1" value={search.from ?? ""} {...(search.to ? { max: search.to } : {})} onChange={(e) => update({ from: e.target.value || undefined })} />
          </div>
          <div>
            <Label htmlFor="f-to" className="text-xs text-muted-foreground">Até</Label>
            <Input id="f-to" type="date" className="mt-1" value={search.to ?? ""} {...(search.from ? { min: search.from } : {})} onChange={(e) => update({ to: e.target.value || undefined })} />
          </div>
          <div>
            <Label htmlFor="f-sort" className="text-xs text-muted-foreground">Ordenar por</Label>
            <SimpleSelect id="f-sort" className="mt-1 w-full" value={search.sort ?? "date_desc"} onChange={(v) => update({ sort: SORTS.find((x) => x.value === v)?.value })} options={SORTS} />
          </div>
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" className="mt-3 text-muted-foreground" onClick={() => update({ map: undefined, agent: undefined, result: undefined, from: undefined, to: undefined })}>
            <X />
            Limpar filtros
          </Button>
        )}
      </Panel>

      <Panel
        className="mt-4"
        bodyClassName="p-0"
        title="Partidas"
        {...(matches.data
          ? {
              description:
                filtered.length === 0
                  ? "Nenhuma partida na seleção"
                  : `${filtered.length} ${filtered.length === 1 ? "partida" : "partidas"} · ${fmtPct(summary.winRate)} de vitória · K/D médio ${fmtNumber(summary.avgKd, 2)}`,
            }
          : {})}
      >
        {matches.isPending ? (
          <LoadingBlock />
        ) : matches.isError ? (
          <ErrorState error={matches.error} onRetry={() => void matches.refetch()} />
        ) : all.length === 0 ? (
          <EmptyState
            icon={Swords}
            title="Você ainda não tem partidas"
            description="Sincronize pelo seu Riot ID, importe um arquivo ou registre uma partida à mão."
            action={
              <>
                {syncReady && (
                  <Button onClick={() => setSyncOpen(true)}>
                    <RefreshCw />
                    Sincronizar partidas
                  </Button>
                )}
                <Button variant={syncReady ? "outline" : "default"} onClick={() => setFormOpen(true)}>
                  <Plus />
                  Registrar partida
                </Button>
              </>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState icon={Swords} title="Nenhuma partida com esses filtros" description="Mude ou limpe os filtros para ver suas partidas." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[60rem] text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    {["Data", "Mapa", "Agente", "Modo", "Resultado", "K / D / A", "K/D", "HS%", "ACS", "ADR", "Origem"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                    ))}
                    <th scope="col" className="px-4 py-3 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible.map((m) => (
                    <tr key={m.id} className="transition-colors hover:bg-accent/30">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDateTime(m.played_at)}</td>
                      <td className="px-4 py-3 font-medium text-foreground">{m.map}</td>
                      <td className="px-4 py-3">
                        <div className="text-foreground">{m.agent}</div>
                        <div className="text-xs text-muted-foreground">{ROLE_LABELS[m.role as Role] ?? m.role}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{GAME_MODE_LABELS[m.game_mode as GameMode] ?? m.game_mode}</td>
                      <td className="px-4 py-3">
                        <ResultBadge result={m.result} />
                        {m.rounds_won !== null && m.rounds_lost !== null && <span className="stat-number ml-2 text-xs text-muted-foreground">{m.rounds_won}:{m.rounds_lost}</span>}
                      </td>
                      <td className="stat-number px-4 py-3 whitespace-nowrap">{m.kills} / {m.deaths} / {m.assists}</td>
                      <td className="stat-number px-4 py-3 text-foreground">{fmtNumber(matchKd(m), 2)}</td>
                      <td className="stat-number px-4 py-3">{fmtPct(m.headshot_pct)}</td>
                      <td className="stat-number px-4 py-3">{fmtNumber(m.acs, 0)}</td>
                      <td className="stat-number px-4 py-3">{fmtNumber(m.adr, 0)}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{sourceLabel(m.source)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" aria-label={`Editar partida de ${fmtDateTime(m.played_at)}`} onClick={() => { setEditing(m); setFormOpen(true); }}>
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label={`Excluir partida de ${fmtDateTime(m.played_at)}`} onClick={() => setDeleting(m)}>
                            <Trash2 />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pageCount > 1 && (
              <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-muted-foreground">
                <span>Página {page} de {pageCount}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>
                    <ChevronLeft />
                    Anterior
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => update({ page: page + 1 })}>
                    Próxima
                    <ChevronRight />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Panel>

      <MatchFormDialog open={showForm} onOpenChange={(o) => (o ? setFormOpen(true) : closeForm())} match={editing} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} existing={all} />
      <SyncDialog open={syncOpen} onOpenChange={setSyncOpen} riotId={riotId} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Excluir esta partida?"
        description={deleting ? `${deleting.agent} em ${deleting.map}, ${fmtDateTime(deleting.played_at)}. Esta ação não pode ser desfeita.` : ""}
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}
