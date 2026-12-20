import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, BrainCircuit, Crosshair, Dumbbell, Flame, Percent, Plus, Swords, Target, Trophy, Zap } from "lucide-react";
import { useMemo } from "react";

import { PerformanceChart, TrendChart } from "@/components/app/charts";
import { ResultBadge } from "@/components/app/match-bits";
import { PageHeader, Panel } from "@/components/app/page-header";
import { SimpleSelect } from "@/components/app/simple-select";
import { StatCard } from "@/components/app/stat-card";
import { EmptyState, ErrorState, LoadingBlock, StatGridSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useUser } from "@/hooks/use-user";
import { analystReportSchema } from "@/lib/ai-types";
import { fetchAccount, fetchAllMatches, fetchPlans, fetchReports, fetchSessions, qk } from "@/lib/data";
import { fmtDate, fmtDateTime, fmtDuration, fmtNumber, fmtPct, fmtShortDate } from "@/lib/format";
import { buildSeries, compareRecent, filterByRange, rollingSeries, sortChronological, summarize } from "@/lib/stats";
import { rankLabel } from "@/lib/valorant";

const RANGES = [
  { value: "7", label: "Últimos 7 dias" },
  { value: "30", label: "Últimos 30 dias" },
  { value: "90", label: "Últimos 90 dias" },
  { value: "all", label: "Todo o período" },
] as const;
type RangeValue = (typeof RANGES)[number]["value"];

export const Route = createFileRoute("/_authenticated/app/dashboard")({
  validateSearch: (s: Record<string, unknown>): { range?: RangeValue } => {
    const r = s["range"];
    return RANGES.some((x) => x.value === r) ? { range: r as RangeValue } : {};
  },
  head: () => ({ meta: [{ title: "Dashboard — THE COACH" }] }),
  component: DashboardPage,
});

const shortDay = (label: string | number) => fmtShortDate(`${label}T12:00:00`);

function DashboardPage() {
  const user = useUser();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const range: RangeValue = search.range ?? "30";

  const account = useQuery({ queryKey: qk.account(user.id), queryFn: () => fetchAccount(user.id) });
  const matches = useQuery({ queryKey: qk.matches(user.id), queryFn: () => fetchAllMatches(user.id) });
  const reports = useQuery({ queryKey: qk.reports(user.id), queryFn: () => fetchReports(user.id) });
  const plans = useQuery({ queryKey: qk.plans(user.id), queryFn: () => fetchPlans(user.id) });
  const sessions = useQuery({ queryKey: qk.sessions(user.id), queryFn: () => fetchSessions(user.id) });

  const inRange = useMemo(() => {
    const all = matches.data ?? [];
    if (range === "all") return all;
    const from = new Date(Date.now() - Number(range) * 24 * 3600 * 1000);
    return filterByRange(all, from, null);
  }, [matches.data, range]);

  const summary = useMemo(() => summarize(inRange), [inRange]);
  const trend = useMemo(() => compareRecent(inRange), [inRange]);
  const rolling = useMemo(() => rollingSeries(inRange, 5).map((p) => ({ ...p, label: String(p.index) })), [inRange]);
  const daily = useMemo(() => buildSeries(inRange, inRange.length > 0 && range === "all" ? "week" : "day"), [inRange, range]);
  const recent = useMemo(() => sortChronological(inRange).reverse().slice(0, 6), [inRange]);
  const matchLabel = (label: string | number) => `Partida ${label}`;

  const latestReport = reports.data?.[0];
  const parsedReport = latestReport ? analystReportSchema.safeParse(latestReport.report) : null;

  const week = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const done = (sessions.data ?? []).filter((s) => s.status === "completed" && new Date(s.started_at) >= start);
    const plannedDays = new Set((plans.data ?? []).flatMap((p) => p.weekdays)).size;
    const doneDays = new Set(done.map((s) => new Date(s.started_at).getDay())).size;
    return { sessions: done.length, seconds: done.reduce((a, s) => a + s.elapsed_seconds, 0), plannedDays, doneDays };
  }, [sessions.data, plans.data]);

  const trendHint = trend ? `últimas ${trend.sampleSize} vs ${trend.sampleSize} anteriores` : undefined;
  const sign = (v: number, d: number, suffix = "") => `${v > 0 ? "+" : ""}${fmtNumber(v, d)}${suffix}`;

  return (
    <>
      <PageHeader
        eyebrow="Visão geral"
        title="Dashboard"
        description="Tudo aqui é calculado a partir das partidas que você salvou."
        actions={
          <>
            <SimpleSelect
              ariaLabel="Período"
              className="w-44"
              value={range}
              onChange={(v) => void navigate({ to: ".", search: (prev) => ({ ...prev, range: v as RangeValue }) })}
              options={RANGES}
            />
            <Button asChild>
              <Link to="/app/matches" search={{ new: true }}>
                <Plus />
                Nova partida
              </Link>
            </Button>
          </>
        }
      />

      {matches.isPending ? (
        <StatGridSkeleton count={7} />
      ) : matches.isError ? (
        <Panel>
          <ErrorState error={matches.error} onRetry={() => void matches.refetch()} />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            <StatCard label="Rank atual" value={rankLabel(account.data?.current_rank)} hint="informado por você" icon={Trophy} accent />
            <StatCard label="Partidas" value={fmtNumber(summary.matches)} hint={range === "all" ? "no total" : "no período"} icon={Swords} />
            <StatCard
              label="Taxa de vitória"
              value={fmtPct(summary.winRate)}
              icon={Percent}
              delta={trend?.delta.winRate ?? null}
              {...(trend?.delta.winRate != null ? { deltaLabel: sign(trend.delta.winRate, 1, " pp") } : {})}
              {...(summary.matches > 0 ? { hint: `${summary.wins}V ${summary.losses}D ${summary.draws}E` } : { hint: "sem partidas" })}
            />
            <StatCard
              label="K/D médio"
              value={fmtNumber(summary.avgKd, 2)}
              icon={Crosshair}
              delta={trend?.delta.kd ?? null}
              {...(trend?.delta.kd != null ? { deltaLabel: sign(trend.delta.kd, 2) } : {})}
            />
            <StatCard
              label="Headshot"
              value={fmtPct(summary.avgHeadshot)}
              icon={Target}
              delta={trend?.delta.headshot ?? null}
              {...(trend?.delta.headshot != null ? { deltaLabel: sign(trend.delta.headshot, 1, " pp") } : {})}
            />
            <StatCard
              label="ACS médio"
              value={fmtNumber(summary.avgAcs, 1)}
              icon={Zap}
              delta={trend?.delta.acs ?? null}
              {...(trend?.delta.acs != null ? { deltaLabel: sign(trend.delta.acs, 1) } : {})}
            />
            <StatCard
              label="ADR médio"
              value={fmtNumber(summary.avgAdr, 1)}
              icon={Flame}
              delta={trend?.delta.adr ?? null}
              {...(trend?.delta.adr != null ? { deltaLabel: sign(trend.delta.adr, 1) } : {})}
            />
          </div>
          {trendHint && <p className="mt-2 text-xs text-muted-foreground">Variações: {trendHint} do período.</p>}

          {inRange.length === 0 ? (
            <Panel className="mt-6">
              <EmptyState
                icon={Activity}
                title={(matches.data?.length ?? 0) === 0 ? "Você ainda não tem partidas" : "Nenhuma partida neste período"}
                description={
                  (matches.data?.length ?? 0) === 0
                    ? "Registre sua primeira partida, importe um arquivo ou sincronize pelo seu Riot ID. Os gráficos aparecem assim que houver dados."
                    : "Escolha um período maior para ver seus gráficos."
                }
                action={
                  <Button asChild>
                    <Link to="/app/matches" search={{ new: true }}>
                      <Plus />
                      Registrar partida
                    </Link>
                  </Button>
                }
              />
            </Panel>
          ) : (
            <>
              <div className="mt-6 grid gap-4 lg:grid-cols-3">
                <Panel title="Progressão do K/D" description="Média móvel das últimas 5 partidas">
                  <TrendChart data={rolling} xKey="label" yKey="kd" name="K/D" labelFormatter={matchLabel} />
                </Panel>
                <Panel title="Progressão da taxa de vitória" description="Média móvel das últimas 5 partidas">
                  <TrendChart data={rolling} xKey="label" yKey="winRate" name="Vitórias" color="var(--chart-2)" suffix="%" digits={1} domain={[0, 100]} labelFormatter={matchLabel} />
                </Panel>
                <Panel title="Progressão do headshot" description="Média móvel das últimas 5 partidas">
                  {rolling.some((p) => p.headshot !== null) ? (
                    <TrendChart data={rolling} xKey="label" yKey="headshot" name="HS%" color="var(--chart-3)" suffix="%" digits={1} labelFormatter={matchLabel} />
                  ) : (
                    <p className="py-16 text-center text-sm text-muted-foreground">Nenhuma partida do período tem HS% registrado.</p>
                  )}
                </Panel>
              </div>
              <Panel
                className="mt-4"
                title="Desempenho ao longo do tempo"
                description={`ACS e ADR médios por ${range === "all" ? "semana" : "dia"}, com o número de partidas`}
              >
                <PerformanceChart data={daily} labelFormatter={shortDay} />
              </Panel>
            </>
          )}
        </>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel
          title="Desempenho recente"
          bodyClassName="p-0"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/matches">Ver todas</Link>
            </Button>
          }
        >
          {matches.isPending ? (
            <LoadingBlock />
          ) : recent.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Sem partidas no período.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((m) => (
                <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {m.agent} · {m.map}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {fmtDate(m.played_at)} · {m.kills}/{m.deaths}/{m.assists} · K/D {fmtNumber(m.kd, 2)}
                    </div>
                  </div>
                  <ResultBadge result={m.result} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Progresso de treino"
          description="Semana atual"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/training">Abrir treinos</Link>
            </Button>
          }
        >
          {sessions.isPending || plans.isPending ? (
            <LoadingBlock className="py-8" />
          ) : sessions.isError ? (
            <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
          ) : (plans.data?.length ?? 0) === 0 && (sessions.data?.length ?? 0) === 0 ? (
            <EmptyState
              className="py-6"
              icon={Dumbbell}
              title="Nenhum plano de treino"
              description="Crie um plano ou peça um ao AI Coach para começar a acompanhar sua rotina."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link to="/app/training">Criar plano</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span className="text-muted-foreground">Dias treinados</span>
                  <span className="stat-number text-foreground">
                    {week.doneDays}
                    {week.plannedDays > 0 ? ` / ${week.plannedDays}` : ""}
                  </span>
                </div>
                <Progress value={week.plannedDays > 0 ? Math.min(100, (week.doneDays / week.plannedDays) * 100) : week.doneDays > 0 ? 100 : 0} aria-label="Dias treinados na semana" />
                {week.plannedDays === 0 && <p className="mt-1.5 text-xs text-muted-foreground">Nenhum dia da semana marcado nos seus planos.</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <div className="eyebrow">Sessões concluídas</div>
                  <div className="stat-number mt-1 text-xl">{week.sessions}</div>
                </div>
                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <div className="eyebrow">Tempo treinado</div>
                  <div className="stat-number mt-1 text-xl">{fmtDuration(week.seconds)}</div>
                </div>
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title="Últimas recomendações da IA"
          description={latestReport ? `Relatório de ${fmtDateTime(latestReport.created_at)}` : "AI Analyst"}
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/analyst">Abrir analista</Link>
            </Button>
          }
        >
          {reports.isPending ? (
            <LoadingBlock className="py-8" />
          ) : reports.isError ? (
            <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
          ) : !latestReport || !parsedReport?.success ? (
            <EmptyState
              className="py-6"
              icon={BrainCircuit}
              title="Nenhum relatório ainda"
              description="Gere um relatório no AI Analyst para ver aqui suas três prioridades de melhoria."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link to="/app/analyst">Ir para o AI Analyst</Link>
                </Button>
              }
            />
          ) : parsedReport.data.priorities.length === 0 ? (
            <p className="text-sm text-muted-foreground">{parsedReport.data.summary}</p>
          ) : (
            <ol className="space-y-3">
              {parsedReport.data.priorities.slice(0, 3).map((p, i) => (
                <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                  <span className="stat-number flex size-6 items-center justify-center rounded-sm border border-primary/40 bg-primary/10 text-xs text-primary">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-foreground">{p.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{p.action}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </>
  );
}
