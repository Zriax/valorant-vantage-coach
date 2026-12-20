import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database, TablesInsert } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { riotConfigured } from "./data-sources/riot.server";
import { mapHenrikMatch } from "./henrikdev";
import { fetchHenrikMatches, henrikConfigured } from "./henrikdev.server";
import { duplicateKey, MAX_IMPORT_ROWS } from "./import-matches";
import { matchInputSchema } from "./schemas";

type Db = SupabaseClient<Database>;

async function existingMatchKeys(supabase: Db, userId: string): Promise<{ keys: Set<string>; externalIds: Set<string> }> {
  const keys = new Set<string>();
  const externalIds = new Set<string>();
  const PAGE = 1000;
  let offset = 0;
  for (;;) {
    const { data, error } = await supabase
      .from("matches")
      .select("id, played_at, map, agent, result, kills, deaths, assists, external_id")
      .eq("user_id", userId)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(`Não foi possível ler as partidas existentes: ${error.message}`);
    const rows = data ?? [];
    for (const r of rows) {
      keys.add(duplicateKey(r));
      if (r.external_id) externalIds.add(r.external_id);
    }
    if (rows.length === 0) break;
    offset += rows.length;
    if (offset >= 20000) break;
  }
  return { keys, externalIds };
}

/** Salva as partidas de um arquivo já revisado. As regras de validação e de duplicidade são reaplicadas aqui. */
export const importMatches = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        fileName: z.string().trim().min(1).max(200),
        fileType: z.enum(["csv", "json"]),
        totalRows: z.number().int().min(1).max(MAX_IMPORT_ROWS),
        rows: z.array(matchInputSchema).min(1).max(MAX_IMPORT_ROWS),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { keys } = await existingMatchKeys(supabase, userId);
    const fresh = data.rows.filter((row) => {
      const key = duplicateKey(row);
      if (keys.has(key)) return false;
      keys.add(key);
      return true;
    });
    if (fresh.length === 0) return { imported: 0, skipped: data.rows.length };

    const batch = await supabase
      .from("import_batches")
      .insert({ user_id: userId, file_name: data.fileName, file_type: data.fileType, total_rows: data.totalRows })
      .select("id")
      .single();
    if (batch.error || !batch.data) throw new Error(`Não foi possível registrar a importação: ${batch.error?.message ?? "sem resposta"}`);

    const insert = await supabase.from("matches").insert(
      fresh.map((row) => ({ ...row, user_id: userId, source: data.fileType, import_batch_id: batch.data.id })),
    );
    if (insert.error) {
      await supabase.from("import_batches").delete().eq("id", batch.data.id);
      throw new Error(`Não foi possível salvar as partidas: ${insert.error.message}`);
    }
    const skipped = data.totalRows - fresh.length;
    const upd = await supabase.from("import_batches").update({ imported_rows: fresh.length, skipped_rows: skipped }).eq("id", batch.data.id);
    if (upd.error) console.error("[import] batch counters not updated", upd.error.message);
    return { imported: fresh.length, skipped: data.rows.length - fresh.length };
  });

export const getIntegrationStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ henrikdev: henrikConfigured(), riot: riotConfigured() }));

export type SyncResult =
  | { ok: true; fetched: number; imported: number; alreadySaved: number; ignored: { reason: string; count: number }[] }
  | { ok: false; error: string };

/** Busca as partidas recentes do Riot ID cadastrado pela API HenrikDev e salva as que ainda não existem. */
export const syncHenrikMatches = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pages: z.number().int().min(1).max(3), confirmOwnership: z.literal(true) }).parse(d))
  .handler(async ({ data, context }): Promise<SyncResult> => {
    const { supabase, userId } = context;
    if (!henrikConfigured()) return { ok: false, error: "A sincronização HenrikDev não está configurada neste projeto." };

    const account = await supabase.from("player_accounts").select("riot_name, riot_tag, region").eq("user_id", userId).maybeSingle();
    if (account.error) return { ok: false, error: `Não foi possível ler seu perfil: ${account.error.message}` };
    if (!account.data) return { ok: false, error: "Cadastre seu Riot ID no perfil antes de sincronizar." };

    const { keys, externalIds } = await existingMatchKeys(supabase, userId);
    const ignored = new Map<string, number>();
    const toInsert: TablesInsert<"matches">[] = [];
    let fetched = 0;
    let alreadySaved = 0;

    for (let page = 0; page < data.pages; page++) {
      const result = await fetchHenrikMatches(account.data.region, account.data.riot_name, account.data.riot_tag, page * 10);
      if (!result.ok) {
        if (page === 0) return { ok: false, error: result.error };
        break;
      }
      fetched += result.matches.length;
      for (const raw of result.matches) {
        const mapped = mapHenrikMatch(raw, account.data.riot_name, account.data.riot_tag);
        if (!mapped.ok) {
          ignored.set(mapped.reason, (ignored.get(mapped.reason) ?? 0) + 1);
          continue;
        }
        const key = duplicateKey(mapped.match);
        if (externalIds.has(mapped.match.external_id) || keys.has(key)) {
          alreadySaved++;
          continue;
        }
        externalIds.add(mapped.match.external_id);
        keys.add(key);
        toInsert.push({ ...mapped.match, user_id: userId, source: "henrikdev", notes: null });
      }
      if (result.matches.length < 10) break;
    }

    if (toInsert.length > 0) {
      const insert = await supabase.from("matches").insert(toInsert);
      if (insert.error) return { ok: false, error: `As partidas foram encontradas, mas não puderam ser salvas: ${insert.error.message}` };
    }
    return {
      ok: true,
      fetched,
      imported: toInsert.length,
      alreadySaved,
      ignored: [...ignored.entries()].map(([reason, count]) => ({ reason, count })),
    };
  });
