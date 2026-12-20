// Leitura e validação de arquivos CSV / JSON de partidas. Roda no navegador (pré-visualização)
// e as mesmas regras são reaplicadas no servidor antes de salvar.
import { matchInputSchema, type MatchInput } from "./schemas";
import { canonicalAgent, canonicalMap, GAME_MODES, roleOfAgent, ROLES, type GameMode, type Role } from "./valorant";

export const MAX_IMPORT_ROWS = 500;
export const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024;

export type ImportField =
  | "played_at" | "map" | "agent" | "role" | "game_mode" | "result"
  | "kills" | "deaths" | "assists" | "headshot_pct" | "acs" | "adr" | "notes";

export const REQUIRED_FIELDS: ImportField[] = ["played_at", "map", "agent", "result", "kills", "deaths", "assists"];
export const FIELD_LABELS: Record<ImportField, string> = {
  played_at: "data",
  map: "mapa",
  agent: "agente",
  role: "funcao",
  game_mode: "modo",
  result: "resultado",
  kills: "abates",
  deaths: "mortes",
  assists: "assistencias",
  headshot_pct: "hs",
  acs: "acs",
  adr: "adr",
  notes: "notas",
};

const ALIASES: Record<ImportField, string[]> = {
  played_at: ["data", "date", "played_at", "datahora", "data_hora", "datetime"],
  map: ["mapa", "map"],
  agent: ["agente", "agent"],
  role: ["funcao", "role", "classe"],
  game_mode: ["modo", "mode", "game_mode", "modo_de_jogo"],
  result: ["resultado", "result"],
  kills: ["abates", "kills", "k"],
  deaths: ["mortes", "deaths", "d"],
  assists: ["assistencias", "assists", "a"],
  headshot_pct: ["hs", "hs%", "headshot", "headshot_pct", "headshots", "hs_pct"],
  acs: ["acs"],
  adr: ["adr"],
  notes: ["notas", "notes", "observacoes", "obs"],
};

function normalizeHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "_");
}
function fieldForHeader(header: string): ImportField | null {
  const n = normalizeHeader(header);
  for (const field of Object.keys(ALIASES) as ImportField[]) {
    if (ALIASES[field].includes(n)) return field;
  }
  return null;
}

/** Leitor de CSV com suporte a aspas, vírgula ou ponto e vírgula como separador. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

export interface FieldError {
  field: ImportField | "arquivo";
  message: string;
}
export interface ImportRow {
  line: number;
  raw: Partial<Record<ImportField, string>>;
  value: MatchInput | null;
  errors: FieldError[];
  duplicate: "none" | "existing" | "file";
}
export interface ParsedImport {
  fileError: string | null;
  missingColumns: ImportField[];
  unknownColumns: string[];
  rows: ImportRow[];
}

/** Aceita ISO, AAAA-MM-DD, DD/MM/AAAA e DD/MM/AAAA HH:mm. Sem horário, usa meio-dia local. */
export function parseDateInput(input: string): Date | null {
  const s = input.trim();
  if (!s) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return validDate(Number(m[1]), Number(m[2]), Number(m[3]), 12, 0);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(s);
  if (m) return validDate(Number(m[3]), Number(m[2]), Number(m[1]), m[4] ? Number(m[4]) : 12, m[5] ? Number(m[5]) : 0);
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s)) {
    const d = new Date(s.replace(" ", "T"));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}
function validDate(y: number, mo: number, d: number, h: number, mi: number): Date | null {
  const date = new Date(y, mo - 1, d, h, mi);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  if (h > 23 || mi > 59) return null;
  return date;
}

const RESULT_MAP: Record<string, "win" | "loss" | "draw"> = {
  win: "win", w: "win", v: "win", vitoria: "win", victory: "win",
  loss: "loss", l: "loss", d: "loss", derrota: "loss", defeat: "loss", lose: "loss",
  draw: "draw", e: "draw", empate: "draw", tie: "draw",
};
const ROLE_MAP: Record<string, Role> = {
  duelist: "duelist", duelista: "duelist",
  initiator: "initiator", iniciador: "initiator",
  controller: "controller", controlador: "controller",
  sentinel: "sentinel", sentinela: "sentinel",
};
const MODE_MAP: Record<string, GameMode> = {
  competitive: "competitive", competitivo: "competitive", ranked: "competitive", ranqueada: "competitive",
  unrated: "unrated", sem_classificacao: "unrated", casual: "unrated",
  premier: "premier",
  swiftplay: "swiftplay", frenetico: "swiftplay",
  spike_rush: "spike_rush", disputa_da_spike: "spike_rush",
  deathmatch: "deathmatch", "mata-mata": "deathmatch", mata_mata: "deathmatch",
  team_deathmatch: "team_deathmatch", "mata-mata_em_equipe": "team_deathmatch", tdm: "team_deathmatch",
  custom: "custom", personalizado: "custom",
};

function parseNumber(raw: string): number | null {
  const s = raw.trim().replace("%", "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function validateRow(raw: Partial<Record<ImportField, string>>, line: number): ImportRow {
  const errors: FieldError[] = [];
  const get = (f: ImportField) => (raw[f] ?? "").toString().trim();

  for (const f of REQUIRED_FIELDS) {
    if (get(f) === "") errors.push({ field: f, message: `Campo "${FIELD_LABELS[f]}" vazio` });
  }

  const date = get("played_at") ? parseDateInput(get("played_at")) : null;
  if (get("played_at") && !date) {
    errors.push({ field: "played_at", message: `Data "${get("played_at")}" inválida. Use AAAA-MM-DD ou DD/MM/AAAA` });
  } else if (date && date.getTime() > Date.now() + 24 * 3600 * 1000) {
    errors.push({ field: "played_at", message: "A data está no futuro" });
  }

  const resultKey = normalizeHeader(get("result"));
  const result = RESULT_MAP[resultKey];
  if (get("result") && !result) {
    errors.push({ field: "result", message: `Resultado "${get("result")}" inválido. Use vitoria, derrota ou empate` });
  }

  const agent = canonicalAgent(get("agent"));
  let role: Role | undefined;
  if (get("role")) {
    role = ROLE_MAP[normalizeHeader(get("role"))];
    if (!role) errors.push({ field: "role", message: `Função "${get("role")}" inválida. Use ${ROLES.join(", ")}` });
  } else if (agent) {
    role = roleOfAgent(agent) ?? undefined;
    if (!role) errors.push({ field: "role", message: `Agente "${agent}" desconhecido: informe a coluna "funcao"` });
  }

  let mode: GameMode | undefined = "competitive";
  if (get("game_mode")) {
    mode = MODE_MAP[normalizeHeader(get("game_mode"))];
    if (!mode) errors.push({ field: "game_mode", message: `Modo "${get("game_mode")}" inválido. Use ${GAME_MODES.join(", ")}` });
  }

  const num = (f: ImportField, integer: boolean): number | null => {
    const rawValue = get(f);
    if (rawValue === "") return null;
    const n = parseNumber(rawValue);
    if (n === null) return null;
    if (Number.isNaN(n)) {
      errors.push({ field: f, message: `"${rawValue}" não é um número em "${FIELD_LABELS[f]}"` });
      return null;
    }
    if (integer && !Number.isInteger(n)) {
      errors.push({ field: f, message: `"${FIELD_LABELS[f]}" deve ser um número inteiro` });
      return null;
    }
    return n;
  };
  const kills = num("kills", true);
  const deaths = num("deaths", true);
  const assists = num("assists", true);
  const hs = num("headshot_pct", false);
  const acs = num("acs", false);
  const adr = num("adr", false);

  let value: MatchInput | null = null;
  if (errors.length === 0 && date && result && role && mode && kills !== null && deaths !== null && assists !== null) {
    const parsed = matchInputSchema.safeParse({
      played_at: date.toISOString(),
      map: canonicalMap(get("map")),
      agent,
      role,
      game_mode: mode,
      result,
      kills,
      deaths,
      assists,
      headshot_pct: hs,
      acs,
      adr,
      notes: get("notes") || null,
    });
    if (parsed.success) value = parsed.data;
    else {
      for (const issue of parsed.error.issues) {
        const field = (issue.path[0] as ImportField | undefined) ?? "arquivo";
        errors.push({ field, message: issue.message });
      }
    }
  }
  return { line, raw, value, errors, duplicate: "none" };
}

/** Chave de duplicidade: mesmo dia, mapa, agente, resultado e K / D / A. */
export function duplicateKey(m: {
  played_at: string; map: string; agent: string; result: string; kills: number; deaths: number; assists: number;
}): string {
  const d = new Date(m.played_at);
  const day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  return [day, m.map.toLowerCase(), m.agent.toLowerCase(), m.result, m.kills, m.deaths, m.assists].join("|");
}

export function markDuplicates(rows: ImportRow[], existingKeys: Set<string>): ImportRow[] {
  const seen = new Set<string>();
  return rows.map((row) => {
    if (!row.value) return row;
    const key = duplicateKey(row.value);
    if (existingKeys.has(key)) return { ...row, duplicate: "existing" as const };
    if (seen.has(key)) return { ...row, duplicate: "file" as const };
    seen.add(key);
    return { ...row, duplicate: "none" as const };
  });
}

function fromRecords(records: Record<string, unknown>[], headers: string[], firstLine: number): ParsedImport {
  const mapping = new Map<string, ImportField>();
  const unknownColumns: string[] = [];
  for (const h of headers) {
    const f = fieldForHeader(h);
    if (f) mapping.set(h, f);
    else if (h.trim() !== "") unknownColumns.push(h);
  }
  const present = new Set(mapping.values());
  const missingColumns = REQUIRED_FIELDS.filter((f) => !present.has(f));
  if (missingColumns.length > 0) {
    return {
      fileError: `Colunas obrigatórias ausentes: ${missingColumns.map((f) => FIELD_LABELS[f]).join(", ")}`,
      missingColumns,
      unknownColumns,
      rows: [],
    };
  }
  if (records.length === 0) return { fileError: "O arquivo não tem nenhuma partida", missingColumns: [], unknownColumns, rows: [] };
  if (records.length > MAX_IMPORT_ROWS) {
    return { fileError: `O arquivo tem ${records.length} linhas. O máximo por importação é ${MAX_IMPORT_ROWS}`, missingColumns: [], unknownColumns, rows: [] };
  }
  const rows = records.map((rec, i) => {
    const raw: Partial<Record<ImportField, string>> = {};
    for (const [header, field] of mapping) {
      const v = rec[header];
      if (v !== undefined && v !== null) raw[field] = String(v);
    }
    return validateRow(raw, firstLine + i);
  });
  return { fileError: null, missingColumns: [], unknownColumns, rows };
}

export function parseCsvImport(text: string): ParsedImport {
  const table = parseCsv(text);
  const headers = table[0];
  if (!headers) return { fileError: "O arquivo CSV está vazio", missingColumns: [], unknownColumns: [], rows: [] };
  const records = table.slice(1).map((cells) => {
    const rec: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      rec[h] = cells[i] ?? "";
    });
    return rec;
  });
  return fromRecords(records, headers, 2);
}

export function parseJsonImport(text: string): ParsedImport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { fileError: "O arquivo não é um JSON válido", missingColumns: [], unknownColumns: [], rows: [] };
  }
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>)["matches"])
      ? ((data as Record<string, unknown>)["matches"] as unknown[])
      : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>)["partidas"])
        ? ((data as Record<string, unknown>)["partidas"] as unknown[])
        : null;
  if (!list) {
    return { fileError: 'O JSON deve ser uma lista de partidas ou um objeto com a chave "partidas"', missingColumns: [], unknownColumns: [], rows: [] };
  }
  if (list.some((item) => !item || typeof item !== "object" || Array.isArray(item))) {
    return { fileError: "Cada item da lista deve ser um objeto com os campos da partida", missingColumns: [], unknownColumns: [], rows: [] };
  }
  const records = list as Record<string, unknown>[];
  const headers = [...new Set(records.flatMap((r) => Object.keys(r)))];
  return fromRecords(records, headers, 1);
}

export function validateImportFile(file: { name: string; size: number }): { type: "csv" | "json" } | { error: string } {
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext !== "csv" && ext !== "json") return { error: "Formato não aceito. Envie um arquivo .csv ou .json" };
  if (file.size === 0) return { error: "O arquivo está vazio" };
  if (file.size > MAX_IMPORT_FILE_BYTES) return { error: "Arquivo muito grande. O limite é 2 MB" };
  return { type: ext };
}

export const CSV_TEMPLATE =
  "data,mapa,agente,funcao,modo,resultado,abates,mortes,assistencias,hs,acs,adr,notas\n" +
  "2026-01-15 21:30,Ascent,Jett,duelista,competitivo,vitoria,22,14,5,24.5,265,172,Exemplo: apague esta linha\n";
export const JSON_TEMPLATE = JSON.stringify(
  {
    partidas: [
      {
        data: "2026-01-15 21:30",
        mapa: "Ascent",
        agente: "Jett",
        funcao: "duelista",
        modo: "competitivo",
        resultado: "vitoria",
        abates: 22,
        mortes: 14,
        assistencias: 5,
        hs: 24.5,
        acs: 265,
        adr: 172,
        notas: "Exemplo: apague este item",
      },
    ],
  },
  null,
  2,
);
