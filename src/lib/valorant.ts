// Dados de referência do Valorant. Rótulos em pt-BR; as chaves são o que vai para o banco.
export const ROLES = ["duelist", "initiator", "controller", "sentinel"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = {
  duelist: "Duelista",
  initiator: "Iniciador",
  controller: "Controlador",
  sentinel: "Sentinela",
};

export const AGENTS: { name: string; role: Role }[] = [
  { name: "Jett", role: "duelist" },
  { name: "Phoenix", role: "duelist" },
  { name: "Raze", role: "duelist" },
  { name: "Reyna", role: "duelist" },
  { name: "Yoru", role: "duelist" },
  { name: "Neon", role: "duelist" },
  { name: "Iso", role: "duelist" },
  { name: "Waylay", role: "duelist" },
  { name: "Sova", role: "initiator" },
  { name: "Breach", role: "initiator" },
  { name: "Skye", role: "initiator" },
  { name: "KAY/O", role: "initiator" },
  { name: "Fade", role: "initiator" },
  { name: "Gekko", role: "initiator" },
  { name: "Tejo", role: "initiator" },
  { name: "Brimstone", role: "controller" },
  { name: "Viper", role: "controller" },
  { name: "Omen", role: "controller" },
  { name: "Astra", role: "controller" },
  { name: "Harbor", role: "controller" },
  { name: "Clove", role: "controller" },
  { name: "Sage", role: "sentinel" },
  { name: "Cypher", role: "sentinel" },
  { name: "Killjoy", role: "sentinel" },
  { name: "Chamber", role: "sentinel" },
  { name: "Deadlock", role: "sentinel" },
  { name: "Vyse", role: "sentinel" },
  { name: "Veto", role: "sentinel" },
];
export const AGENT_NAMES = AGENTS.map((a) => a.name);

export function roleOfAgent(agent: string): Role | null {
  const found = AGENTS.find((a) => a.name.toLowerCase() === agent.trim().toLowerCase());
  return found ? found.role : null;
}
export function canonicalAgent(agent: string): string {
  const found = AGENTS.find((a) => a.name.toLowerCase() === agent.trim().toLowerCase());
  return found ? found.name : agent.trim();
}

export const MAPS = [
  "Abyss",
  "Ascent",
  "Bind",
  "Breeze",
  "Corrode",
  "Fracture",
  "Haven",
  "Icebox",
  "Lotus",
  "Pearl",
  "Split",
  "Sunset",
] as const;
export function canonicalMap(map: string): string {
  const found = MAPS.find((m) => m.toLowerCase() === map.trim().toLowerCase());
  return found ?? map.trim();
}

export const GAME_MODES = [
  "competitive",
  "unrated",
  "premier",
  "swiftplay",
  "spike_rush",
  "deathmatch",
  "team_deathmatch",
  "custom",
] as const;
export type GameMode = (typeof GAME_MODES)[number];
export const GAME_MODE_LABELS: Record<GameMode, string> = {
  competitive: "Competitivo",
  unrated: "Sem classificação",
  premier: "Premier",
  swiftplay: "Frenético",
  spike_rush: "Disputa da Spike",
  deathmatch: "Mata-mata",
  team_deathmatch: "Mata-mata em equipe",
  custom: "Personalizado",
};

export const RESULTS = ["win", "loss", "draw"] as const;
export type MatchResult = (typeof RESULTS)[number];
export const RESULT_LABELS: Record<MatchResult, string> = {
  win: "Vitória",
  loss: "Derrota",
  draw: "Empate",
};

const TIERS: [string, string][] = [
  ["iron", "Ferro"],
  ["bronze", "Bronze"],
  ["silver", "Prata"],
  ["gold", "Ouro"],
  ["platinum", "Platina"],
  ["diamond", "Diamante"],
  ["ascendant", "Ascendente"],
  ["immortal", "Imortal"],
];
export const RANKS: { value: string; label: string }[] = [
  ...TIERS.flatMap(([key, label]) =>
    [1, 2, 3].map((n) => ({ value: `${key}_${n}`, label: `${label} ${n}` })),
  ),
  { value: "radiant", label: "Radiante" },
];
export function rankLabel(value: string | null | undefined): string {
  if (!value) return "Não informado";
  return RANKS.find((r) => r.value === value)?.label ?? value;
}

export const REGIONS = [
  { value: "br", label: "Brasil" },
  { value: "latam", label: "América Latina" },
  { value: "na", label: "América do Norte" },
  { value: "eu", label: "Europa" },
  { value: "ap", label: "Ásia-Pacífico" },
  { value: "kr", label: "Coreia" },
] as const;
export const REGION_VALUES = REGIONS.map((r) => r.value);
export function regionLabel(value: string | null | undefined): string {
  return REGIONS.find((r) => r.value === value)?.label ?? value ?? "—";
}

export const EXPERIENCE_LEVELS = [
  { value: "lt_6m", label: "Menos de 6 meses" },
  { value: "6m_1y", label: "De 6 meses a 1 ano" },
  { value: "1y_2y", label: "De 1 a 2 anos" },
  { value: "2y_4y", label: "De 2 a 4 anos" },
  { value: "gt_4y", label: "Mais de 4 anos" },
] as const;
export const EXPERIENCE_VALUES = EXPERIENCE_LEVELS.map((e) => e.value);
export function experienceLabel(value: string | null | undefined): string {
  return EXPERIENCE_LEVELS.find((e) => e.value === value)?.label ?? value ?? "—";
}

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Leve",
  medium: "Moderado",
  hard: "Intenso",
};

export const EXERCISE_CATEGORIES = [
  { value: "aim", label: "Mira" },
  { value: "crosshair", label: "Posicionamento de mira" },
  { value: "movement", label: "Movimentação" },
  { value: "decision", label: "Tomada de decisão" },
  { value: "agent", label: "Treino de agente" },
  { value: "warmup", label: "Aquecimento" },
  { value: "review", label: "Revisão" },
] as const;
export const EXERCISE_CATEGORY_VALUES = EXERCISE_CATEGORIES.map((c) => c.value);
export function exerciseCategoryLabel(value: string): string {
  return EXERCISE_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
export const WEEKDAY_LONG = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
] as const;

export const TIMESTAMP_CATEGORIES = [
  { value: "note", label: "Anotação" },
  { value: "mistake", label: "Erro" },
  { value: "good", label: "Boa jogada" },
  { value: "positioning", label: "Posicionamento" },
  { value: "utility", label: "Uso de habilidade" },
  { value: "decision", label: "Decisão" },
] as const;
export function timestampCategoryLabel(value: string): string {
  return TIMESTAMP_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export const RIOT_ID_REGEX = /^(.{3,16})#([A-Za-z0-9]{3,5})$/;
export function parseRiotId(input: string): { name: string; tag: string } | null {
  const m = RIOT_ID_REGEX.exec(input.trim());
  if (!m || !m[1] || !m[2]) return null;
  const name = m[1].trim();
  if (name.length < 3 || name.includes("#")) return null;
  return { name, tag: m[2] };
}
export function trackerProfileUrl(name: string, tag: string): string {
  return `https://tracker.gg/valorant/profile/riot/${encodeURIComponent(`${name}#${tag}`)}/overview`;
}
