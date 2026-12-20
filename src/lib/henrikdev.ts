// Conversão das partidas devolvidas pela API HenrikDev (não oficial) para o formato do THE COACH.
// Funções puras: a chamada à API fica em henrikdev.server.ts.
import { canonicalAgent, canonicalMap, roleOfAgent, type GameMode, type MatchResult, type Role } from "./valorant";

export interface HenrikMatch {
  metadata: {
    match_id: string;
    map: { name: string };
    started_at: string;
    is_completed: boolean;
    queue: { id: string; name?: string | null };
  };
  players: {
    name: string;
    tag: string;
    team_id: string;
    agent: { name: string };
    stats: {
      score: number;
      kills: number;
      deaths: number;
      assists: number;
      headshots: number;
      bodyshots: number;
      legshots: number;
      damage: { dealt: number };
    };
  }[];
  teams: { team_id: string; won: boolean; rounds: { won: number; lost: number } }[];
}

export interface SyncedMatch {
  external_id: string;
  played_at: string;
  map: string;
  agent: string;
  role: Role;
  game_mode: GameMode;
  result: MatchResult;
  kills: number;
  deaths: number;
  assists: number;
  headshot_pct: number | null;
  acs: number | null;
  adr: number | null;
  rounds_won: number;
  rounds_lost: number;
}

const QUEUE_MODES: Record<string, GameMode> = {
  competitive: "competitive",
  unrated: "unrated",
  premier: "premier",
  swiftplay: "swiftplay",
  spikerush: "spike_rush",
  hurm: "team_deathmatch",
  custom: "custom",
};

const round1 = (v: number) => Math.round(v * 10) / 10;

export type MapResult = { ok: true; match: SyncedMatch } | { ok: false; reason: string };

export function mapHenrikMatch(m: HenrikMatch, riotName: string, riotTag: string): MapResult {
  if (!m.metadata.is_completed) return { ok: false, reason: "partida não concluída" };
  const mode = QUEUE_MODES[m.metadata.queue.id.toLowerCase()];
  if (!mode) return { ok: false, reason: `modo "${m.metadata.queue.name ?? m.metadata.queue.id}" sem equipes ou não suportado` };
  const player = m.players.find(
    (p) => p.name.trim().toLowerCase() === riotName.trim().toLowerCase() && p.tag.trim().toLowerCase() === riotTag.trim().toLowerCase(),
  );
  if (!player) return { ok: false, reason: "jogador não encontrado na partida" };
  const team = m.teams.find((t) => t.team_id === player.team_id);
  if (!team) return { ok: false, reason: "equipe do jogador não encontrada" };
  const rounds = team.rounds.won + team.rounds.lost;
  if (rounds <= 0) return { ok: false, reason: "partida sem rounds" };
  const agent = canonicalAgent(player.agent.name);
  const role = roleOfAgent(agent);
  if (!role) return { ok: false, reason: `agente "${agent}" ainda não cadastrado no THE COACH` };
  const anyoneWon = m.teams.some((t) => t.won);
  const result: MatchResult = team.won ? "win" : anyoneWon ? "loss" : "draw";
  const shots = player.stats.headshots + player.stats.bodyshots + player.stats.legshots;
  return {
    ok: true,
    match: {
      external_id: m.metadata.match_id,
      played_at: new Date(m.metadata.started_at).toISOString(),
      map: canonicalMap(m.metadata.map.name),
      agent,
      role,
      game_mode: mode,
      result,
      kills: player.stats.kills,
      deaths: player.stats.deaths,
      assists: player.stats.assists,
      headshot_pct: shots > 0 ? round1((player.stats.headshots / shots) * 100) : null,
      acs: Math.min(1000, round1(player.stats.score / rounds)),
      adr: Math.min(1000, round1(player.stats.damage.dealt / rounds)),
      rounds_won: team.rounds.won,
      rounds_lost: team.rounds.lost,
    },
  };
}
