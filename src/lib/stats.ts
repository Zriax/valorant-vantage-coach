// Cálculos puros sobre partidas salvas. Nada aqui inventa valores: sem dados, o resultado é null.
import type { MatchResult } from "./valorant";

export interface StatMatch {
  id: string;
  played_at: string;
  map: string;
  agent: string;
  role: string;
  game_mode: string;
  result: string;
  kills: number;
  deaths: number;
  assists: number;
  kd: number | null;
  headshot_pct: number | null;
  acs: number | null;
  adr: number | null;
}

/** K/D de uma partida. Com zero mortes, vale o número de abates. */
export function calcKd(kills: number, deaths: number): number {
  if (deaths <= 0) return kills;
  return Math.round((kills / deaths) * 100) / 100;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
export function stdDev(values: number[]): number | null {
  if (values.length < 2) return null;
  const m = mean(values) ?? 0;
  const variance = values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}
function present(values: (number | null)[]): number[] {
  return values.filter((v): v is number => v !== null && v !== undefined && !Number.isNaN(v));
}
const round = (v: number | null, d = 2): number | null =>
  v === null ? null : Math.round(v * 10 ** d) / 10 ** d;

export interface Summary {
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number | null;
  avgKd: number | null;
  avgKills: number | null;
  avgDeaths: number | null;
  avgAssists: number | null;
  avgHeadshot: number | null;
  avgAcs: number | null;
  avgAdr: number | null;
}

export function matchKd(m: StatMatch): number {
  return m.kd ?? calcKd(m.kills, m.deaths);
}

export function summarize(matches: StatMatch[]): Summary {
  const n = matches.length;
  const wins = matches.filter((m) => m.result === ("win" satisfies MatchResult)).length;
  const losses = matches.filter((m) => m.result === ("loss" satisfies MatchResult)).length;
  return {
    matches: n,
    wins,
    losses,
    draws: n - wins - losses,
    winRate: n === 0 ? null : round((wins / n) * 100, 1),
    avgKd: round(mean(matches.map(matchKd)), 2),
    avgKills: round(mean(matches.map((m) => m.kills)), 1),
    avgDeaths: round(mean(matches.map((m) => m.deaths)), 1),
    avgAssists: round(mean(matches.map((m) => m.assists)), 1),
    avgHeadshot: round(mean(present(matches.map((m) => m.headshot_pct))), 1),
    avgAcs: round(mean(present(matches.map((m) => m.acs))), 1),
    avgAdr: round(mean(present(matches.map((m) => m.adr))), 1),
  };
}

export function sortChronological<T extends { played_at: string }>(matches: T[]): T[] {
  return [...matches].sort((a, b) => new Date(a.played_at).getTime() - new Date(b.played_at).getTime());
}

export function filterByRange<T extends { played_at: string }>(
  matches: T[],
  from: Date | null,
  to: Date | null,
): T[] {
  return matches.filter((m) => {
    const t = new Date(m.played_at).getTime();
    if (from && t < from.getTime()) return false;
    if (to && t > to.getTime()) return false;
    return true;
  });
}

export interface SeriesPoint extends Summary {
  key: string;
  date: string;
}

function dayKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function weekStart(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (copy.getDay() + 6) % 7; // segunda = 0
  copy.setDate(copy.getDate() - dow);
  return copy;
}

/** Agrupa as partidas por dia ou por semana, em ordem cronológica. */
export function buildSeries(matches: StatMatch[], granularity: "day" | "week"): SeriesPoint[] {
  const buckets = new Map<string, StatMatch[]>();
  for (const m of sortChronological(matches)) {
    const d = new Date(m.played_at);
    const key = granularity === "day" ? dayKey(d) : dayKey(weekStart(d));
    const list = buckets.get(key);
    if (list) list.push(m);
    else buckets.set(key, [m]);
  }
  return [...buckets.entries()].map(([key, list]) => ({ key, date: key, ...summarize(list) }));
}

/** Média móvel por partida: cada ponto é a média das últimas `window` partidas até ali. */
export function rollingSeries(
  matches: StatMatch[],
  window = 5,
): { index: number; date: string; kd: number | null; winRate: number | null; headshot: number | null; acs: number | null }[] {
  const sorted = sortChronological(matches);
  return sorted.map((m, i) => {
    const slice = sorted.slice(Math.max(0, i - window + 1), i + 1);
    const s = summarize(slice);
    return { index: i + 1, date: m.played_at, kd: s.avgKd, winRate: s.winRate, headshot: s.avgHeadshot, acs: s.avgAcs };
  });
}

export interface GroupStat extends Summary {
  key: string;
}
export function groupStats(matches: StatMatch[], by: "agent" | "map" | "role" | "game_mode"): GroupStat[] {
  const groups = new Map<string, StatMatch[]>();
  for (const m of matches) {
    const key = m[by];
    const list = groups.get(key);
    if (list) list.push(m);
    else groups.set(key, [m]);
  }
  return [...groups.entries()]
    .map(([key, list]) => ({ key, ...summarize(list) }))
    .sort((a, b) => b.matches - a.matches);
}

export interface TrendComparison {
  sampleSize: number;
  recent: Summary;
  previous: Summary;
  delta: { kd: number | null; winRate: number | null; headshot: number | null; acs: number | null; adr: number | null };
}

/** Compara as N partidas mais recentes com as N anteriores. Precisa de pelo menos 2N partidas. */
export function compareRecent(matches: StatMatch[], maxWindow = 10): TrendComparison | null {
  const sorted = sortChronological(matches);
  const n = Math.min(maxWindow, Math.floor(sorted.length / 2));
  if (n < 3) return null;
  const recent = summarize(sorted.slice(-n));
  const previous = summarize(sorted.slice(-2 * n, -n));
  const diff = (a: number | null, b: number | null, d = 2) => (a === null || b === null ? null : round(a - b, d));
  return {
    sampleSize: n,
    recent,
    previous,
    delta: {
      kd: diff(recent.avgKd, previous.avgKd),
      winRate: diff(recent.winRate, previous.winRate, 1),
      headshot: diff(recent.avgHeadshot, previous.avgHeadshot, 1),
      acs: diff(recent.avgAcs, previous.avgAcs, 1),
      adr: diff(recent.avgAdr, previous.avgAdr, 1),
    },
  };
}

export const MIN_MATCHES_FOR_ANALYSIS = 5;
export const MIN_MATCHES_PER_GROUP = 3;
export const MIN_MATCHES_FOR_TREND = 6;

export interface AnalystStats {
  generatedFrom: { matchCount: number; periodFrom: string | null; periodTo: string | null };
  sufficiency: {
    enoughForAnalysis: boolean;
    enoughForTrend: boolean;
    minMatchesForAnalysis: number;
    minMatchesPerGroup: number;
    missingHeadshotData: number;
    missingAcsData: number;
    missingAdrData: number;
  };
  overall: Summary;
  consistency: {
    kdStdDev: number | null;
    acsStdDev: number | null;
    killsStdDev: number | null;
    bestKd: number | null;
    worstKd: number | null;
  };
  trend: TrendComparison | null;
  byAgent: (GroupStat & { reliable: boolean })[];
  byMap: (GroupStat & { reliable: boolean })[];
  byRole: (GroupStat & { reliable: boolean })[];
  byMode: GroupStat[];
  lastMatches: {
    date: string;
    map: string;
    agent: string;
    result: string;
    kills: number;
    deaths: number;
    assists: number;
    kd: number;
    headshot_pct: number | null;
    acs: number | null;
    adr: number | null;
  }[];
}

/** Monta os números que o AI Analyst recebe. Tudo aqui vem das partidas salvas. */
export function buildAnalystStats(matches: StatMatch[]): AnalystStats {
  const sorted = sortChronological(matches);
  const kds = sorted.map(matchKd);
  const withGroupFlag = (g: GroupStat) => ({ ...g, reliable: g.matches >= MIN_MATCHES_PER_GROUP });
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  return {
    generatedFrom: {
      matchCount: sorted.length,
      periodFrom: first ? first.played_at : null,
      periodTo: last ? last.played_at : null,
    },
    sufficiency: {
      enoughForAnalysis: sorted.length >= MIN_MATCHES_FOR_ANALYSIS,
      enoughForTrend: sorted.length >= MIN_MATCHES_FOR_TREND,
      minMatchesForAnalysis: MIN_MATCHES_FOR_ANALYSIS,
      minMatchesPerGroup: MIN_MATCHES_PER_GROUP,
      missingHeadshotData: sorted.filter((m) => m.headshot_pct === null).length,
      missingAcsData: sorted.filter((m) => m.acs === null).length,
      missingAdrData: sorted.filter((m) => m.adr === null).length,
    },
    overall: summarize(sorted),
    consistency: {
      kdStdDev: round(stdDev(kds), 2),
      acsStdDev: round(stdDev(present(sorted.map((m) => m.acs))), 1),
      killsStdDev: round(stdDev(sorted.map((m) => m.kills)), 1),
      bestKd: kds.length ? Math.max(...kds) : null,
      worstKd: kds.length ? Math.min(...kds) : null,
    },
    trend: compareRecent(sorted),
    byAgent: groupStats(sorted, "agent").map(withGroupFlag),
    byMap: groupStats(sorted, "map").map(withGroupFlag),
    byRole: groupStats(sorted, "role").map(withGroupFlag),
    byMode: groupStats(sorted, "game_mode"),
    lastMatches: sorted.slice(-15).map((m) => ({
      date: m.played_at,
      map: m.map,
      agent: m.agent,
      result: m.result,
      kills: m.kills,
      deaths: m.deaths,
      assists: m.assists,
      kd: matchKd(m),
      headshot_pct: m.headshot_pct,
      acs: m.acs,
      adr: m.adr,
    })),
  };
}
