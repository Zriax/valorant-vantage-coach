// Chamada à API HenrikDev pelo conector do projeto. Só roda no servidor: as chaves nunca vão ao navegador.
import type { HenrikMatch } from "./henrikdev";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/udc_henrikdev_valorant_api";

export function henrikConfigured(): boolean {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["UDC_HENRIKDEV_VALORANT_API_API_KEY"]);
}

export type HenrikFetchResult = { ok: true; matches: HenrikMatch[] } | { ok: false; error: string };

export async function fetchHenrikMatches(region: string, name: string, tag: string, start: number): Promise<HenrikFetchResult> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["UDC_HENRIKDEV_VALORANT_API_API_KEY"];
  if (!lovableKey || !connectionKey) return { ok: false, error: "A sincronização HenrikDev não está configurada neste projeto." };

  const url = `${GATEWAY_URL}/valorant/v4/matches/${encodeURIComponent(region)}/pc/${encodeURIComponent(name)}/${encodeURIComponent(tag)}?size=10&start=${start}`;
  let response: Response;
  try {
    response = await fetch(url, { headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connectionKey } });
  } catch (e) {
    console.error("[henrikdev] network error", e);
    return { ok: false, error: "Não foi possível falar com a API HenrikDev. Tente novamente em instantes." };
  }
  if (!response.ok) {
    const body = await response.text();
    console.error(`[henrikdev] request failed [${response.status}]: ${body.slice(0, 500)}`);
    if (response.status === 404) return { ok: false, error: "A HenrikDev não encontrou este Riot ID nesta região. Confira nome, tag e região no seu perfil." };
    if (response.status === 429) return { ok: false, error: "Limite de consultas da HenrikDev atingido. Aguarde um minuto e tente de novo." };
    if (response.status === 401 || response.status === 403) return { ok: false, error: "A chave da HenrikDev foi recusada. Ela pode ter sido revogada ou trocada." };
    return { ok: false, error: `A API HenrikDev respondeu com erro ${response.status}. Tente novamente mais tarde.` };
  }
  const json = (await response.json()) as { data?: unknown; errors?: unknown };
  if (!Array.isArray(json.data)) {
    console.error("[henrikdev] unexpected body", JSON.stringify(json).slice(0, 500));
    return { ok: false, error: "A API HenrikDev devolveu uma resposta inesperada." };
  }
  return { ok: true, matches: json.data as HenrikMatch[] };
}
