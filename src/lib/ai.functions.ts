import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import { AI_MODEL, aiConfigured, requestJson, type AiTurn } from "./ai.server";
import { analystReportSchema, BASIS, proposedPlanSchema, type AiFailure, type ProposedPlan } from "./ai-types";
import { MAX_PLAN_EXERCISES, MAX_PLAN_MINUTES } from "./schemas";
import { buildAnalystStats, MIN_MATCHES_FOR_ANALYSIS, type StatMatch } from "./stats";
import { DIFFICULTIES, EXERCISE_CATEGORY_VALUES } from "./valorant";

type Db = SupabaseClient<Database>;

async function loadMatches(supabase: Db, userId: string): Promise<StatMatch[]> {
  const all: StatMatch[] = [];
  const PAGE = 1000;
  while (all.length < 3000) {
    const { data, error } = await supabase
      .from("matches")
      .select("id, played_at, map, agent, role, game_mode, result, kills, deaths, assists, kd, headshot_pct, acs, adr")
      .eq("user_id", userId)
      .order("played_at", { ascending: false })
      .order("id", { ascending: true })
      .range(all.length, all.length + PAGE - 1);
    if (error) throw new Error(`Não foi possível ler suas partidas: ${error.message}`);
    const rows = data ?? [];
    if (rows.length === 0) break;
    all.push(...rows);
  }
  return all;
}

export const getAiStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ configured: aiConfigured() }));

const findingSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "detail", "basis"],
  properties: { title: { type: "string" }, detail: { type: "string" }, basis: { type: "string", enum: [...BASIS] } },
};
const ANALYST_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "data_limitations", "strengths", "weaknesses", "trends", "priorities", "next_steps"],
  properties: {
    summary: { type: "string" },
    data_limitations: { type: "array", items: { type: "string" } },
    strengths: { type: "array", items: findingSchema },
    weaknesses: { type: "array", items: findingSchema },
    trends: { type: "array", items: findingSchema },
    priorities: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "reason", "action"],
        properties: { title: { type: "string" }, reason: { type: "string" }, action: { type: "string" } },
      },
    },
    next_steps: { type: "array", items: { type: "string" } },
  },
};

const ANALYST_INSTRUCTIONS = `Você é o AI ANALYST do THE COACH, um analista de desempenho de Valorant. Responda em português do Brasil.
Você recebe um JSON com o perfil do jogador e estatísticas calculadas a partir das partidas que ele salvou. Esses são os ÚNICOS dados que existem.
Regras obrigatórias:
- Nunca invente números, partidas, rounds, posicionamento, economia ou qualquer coisa que não esteja no JSON. Você não viu nenhuma partida.
- Cite os números exatos do JSON ao afirmar algo.
- Cada item de strengths, weaknesses e trends tem um campo "basis":
  measured_fact = número lido direto dos dados; statistical_observation = comparação ou padrão entre números (diga o tamanho da amostra);
  ai_interpretation = sua leitura do que os números podem significar (deixe claro que é hipótese); recommendation = sugestão de ação.
- Grupos com "reliable": false têm poucas partidas: não tire conclusões deles, apenas cite a limitação.
- Se "trend" for null, não fale em melhora ou queda recente: diga em data_limitations que faltam partidas para tendência.
- Liste em data_limitations tudo que limita a análise (poucas partidas, HS%/ACS/ADR ausentes, um só mapa ou agente etc.).
- priorities deve ter exatamente 3 itens, do mais importante ao menos importante, cada um com motivo baseado nos dados e uma ação concreta e moderada.
- next_steps: de 3 a 5 passos curtos e práticos.
- summary: de 2 a 4 frases.`;

export type AnalystResult = { ok: true; id: string } | AiFailure;

/** Gera um relatório do AI Analyst com as partidas salvas e guarda no banco. */
export const generateAnalystReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AnalystResult> => {
    const { supabase, userId } = context;
    if (!aiConfigured()) return { ok: false, kind: "not_configured", message: "O serviço de IA não está configurado neste projeto." };

    const matches = await loadMatches(supabase, userId);
    if (matches.length < MIN_MATCHES_FOR_ANALYSIS) {
      return {
        ok: false,
        kind: "insufficient_data",
        message: `São necessárias pelo menos ${MIN_MATCHES_FOR_ANALYSIS} partidas salvas para uma análise. Você tem ${matches.length}.`,
      };
    }
    const account = await supabase
      .from("player_accounts")
      .select("current_rank, main_agent, preferred_role, improvement_goal, experience, region")
      .eq("user_id", userId)
      .maybeSingle();
    if (account.error) throw new Error(`Não foi possível ler seu perfil: ${account.error.message}`);

    const stats = buildAnalystStats(matches);
    const ai = await requestJson({
      instructions: ANALYST_INSTRUCTIONS,
      turns: [{ role: "user", content: JSON.stringify({ perfil_informado_pelo_jogador: account.data, estatisticas: stats }) }],
      schemaName: "analyst_report",
      schema: ANALYST_JSON_SCHEMA,
    });
    if (!ai.ok) return ai;

    let parsed: unknown;
    try {
      parsed = JSON.parse(ai.text);
    } catch {
      return { ok: false, kind: "failed", message: "A IA devolveu um relatório em formato inválido. Tente novamente." };
    }
    const report = analystReportSchema.safeParse(parsed);
    if (!report.success) return { ok: false, kind: "failed", message: "A IA devolveu um relatório incompleto. Tente novamente." };

    const saved = await supabase
      .from("ai_reports")
      .insert({
        user_id: userId,
        model: AI_MODEL,
        match_count: stats.generatedFrom.matchCount,
        period_from: stats.generatedFrom.periodFrom,
        period_to: stats.generatedFrom.periodTo,
        stats: stats as unknown as NonNullable<Json>,
        report: report.data as unknown as NonNullable<Json>,
      })
      .select("id")
      .single();
    if (saved.error || !saved.data) throw new Error(`O relatório foi gerado, mas não pôde ser salvo: ${saved.error?.message ?? "sem resposta"}`);
    return { ok: true, id: saved.data.id };
  });

const COACH_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "proposed_plan"],
  properties: {
    reply: { type: "string" },
    proposed_plan: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["title", "objective", "difficulty", "weekdays", "rationale", "exercises"],
          properties: {
            title: { type: "string" },
            objective: { type: "string" },
            difficulty: { type: "string", enum: [...DIFFICULTIES] },
            weekdays: { type: "array", items: { type: "integer" } },
            rationale: { type: "string" },
            exercises: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["name", "category", "duration_minutes", "instructions"],
                properties: {
                  name: { type: "string" },
                  category: { type: "string", enum: [...EXERCISE_CATEGORY_VALUES] },
                  duration_minutes: { type: "integer" },
                  instructions: { type: "string" },
                },
              },
            },
          },
        },
      ],
    },
  },
};

const COACH_INSTRUCTIONS = `Você é o AI COACH do THE COACH, um treinador pessoal de Valorant. Responda em português do Brasil, direto e prático, em Markdown simples.
A primeira mensagem traz um JSON "contexto_do_jogador" com o perfil, o último relatório do AI Analyst, estatísticas das partidas salvas, planos de treino e sessões recentes. Esses são os ÚNICOS dados que você tem.
Regras obrigatórias:
- Nunca finja ter visto partidas, replays, rounds ou qualquer dado que não esteja no contexto. Se faltar informação, diga o que falta e pergunte.
- Quando houver dados relevantes, baseie o conselho neles e cite os números; não dê conselho genérico.
- Leve em conta as sessões de treino anteriores: o que foi concluído, abandonado e as notas do jogador.
- Não recomende treino em excesso: sessões de no máximo ${MAX_PLAN_MINUTES} minutos, no máximo ${MAX_PLAN_EXERCISES} exercícios, com dias de descanso na semana.
- Só fale de treino e revisão depois do jogo. Nada de trapaça, leitura de memória, overlays ou vantagem em tempo real.
- Campo "reply": sua resposta ao jogador.
- Campo "proposed_plan": preencha SOMENTE quando o jogador pedir um plano de treino ou quando um plano ajudar claramente; caso contrário use null. weekdays usa 0=domingo ... 6=sábado. category deve ser uma das opções permitidas. Quando preencher, resuma o plano também em "reply".`;

function sanitizePlan(raw: unknown): ProposedPlan | null {
  const parsed = proposedPlanSchema.safeParse(raw);
  if (!parsed.success) return null;
  const exercises: ProposedPlan["exercises"] = [];
  let total = 0;
  for (const e of parsed.data.exercises) {
    const minutes = Math.min(120, Math.max(1, e.duration_minutes));
    if (exercises.length >= MAX_PLAN_EXERCISES || total + minutes > MAX_PLAN_MINUTES) break;
    if (e.name.trim().length < 2) continue;
    exercises.push({ ...e, name: e.name.trim().slice(0, 120), instructions: e.instructions.slice(0, 2000), duration_minutes: minutes });
    total += minutes;
  }
  if (exercises.length === 0 || parsed.data.title.trim().length < 2) return null;
  return {
    ...parsed.data,
    title: parsed.data.title.trim().slice(0, 120),
    objective: (parsed.data.objective.trim() || parsed.data.title.trim()).slice(0, 500),
    weekdays: [...new Set(parsed.data.weekdays)].sort((a, b) => a - b),
    exercises,
  };
}

async function coachContext(supabase: Db, userId: string): Promise<string> {
  const [account, report, plans, sessions, matches] = await Promise.all([
    supabase.from("player_accounts").select("riot_name, region, current_rank, main_agent, preferred_agents, preferred_role, improvement_goal, experience").eq("user_id", userId).maybeSingle(),
    supabase.from("ai_reports").select("created_at, match_count, report").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("training_plans").select("title, objective, difficulty, weekdays, training_exercises(name, category, duration_minutes)").eq("user_id", userId).eq("archived", false).order("created_at", { ascending: false }).limit(10),
    supabase.from("training_sessions").select("plan_title, status, started_at, elapsed_seconds, rating, notes, session_exercise_progress(name, completed)").eq("user_id", userId).order("started_at", { ascending: false }).limit(10),
    loadMatches(supabase, userId),
  ]);
  for (const r of [account, report, plans, sessions]) {
    if (r.error) throw new Error(`Não foi possível montar o contexto do coach: ${r.error.message}`);
  }
  const stats = buildAnalystStats(matches);
  return JSON.stringify({
    contexto_do_jogador: {
      perfil_informado_pelo_jogador: account.data,
      ultimo_relatorio_do_analyst: report.data ?? "nenhum relatório gerado ainda",
      estatisticas_das_partidas_salvas:
        matches.length === 0
          ? "nenhuma partida salva"
          : { total: stats.generatedFrom, geral: stats.overall, consistencia: stats.consistency, tendencia: stats.trend, por_agente: stats.byAgent.slice(0, 6), por_mapa: stats.byMap.slice(0, 8), ultimas_partidas: stats.lastMatches.slice(-8) },
      planos_de_treino_ativos: plans.data ?? [],
      sessoes_de_treino_recentes: (sessions.data ?? []).map((s) => ({
        plano: s.plan_title,
        status: s.status,
        inicio: s.started_at,
        minutos: Math.round(s.elapsed_seconds / 60),
        nota: s.rating,
        anotacoes: s.notes,
        exercicios_concluidos: s.session_exercise_progress.filter((e) => e.completed).length,
        exercicios_total: s.session_exercise_progress.length,
      })),
    },
  });
}

export type CoachResult = { ok: true } | AiFailure;

/** Envia uma mensagem ao AI Coach, guarda a pergunta e a resposta na conversa. */
export const sendCoachMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ conversationId: z.string().uuid(), message: z.string().trim().min(1).max(4000) }).parse(d))
  .handler(async ({ data, context }): Promise<CoachResult> => {
    const { supabase, userId } = context;
    if (!aiConfigured()) return { ok: false, kind: "not_configured", message: "O serviço de IA não está configurado neste projeto." };

    const conversation = await supabase.from("coach_conversations").select("id").eq("id", data.conversationId).eq("user_id", userId).maybeSingle();
    if (conversation.error) throw new Error(`Não foi possível abrir a conversa: ${conversation.error.message}`);
    if (!conversation.data) return { ok: false, kind: "failed", message: "Conversa não encontrada." };

    const history = await supabase
      .from("coach_messages")
      .select("role, content")
      .eq("conversation_id", data.conversationId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (history.error) throw new Error(`Não foi possível ler a conversa: ${history.error.message}`);

    const saveUser = await supabase.from("coach_messages").insert({ conversation_id: data.conversationId, user_id: userId, role: "user", content: data.message });
    if (saveUser.error) throw new Error(`Não foi possível salvar sua mensagem: ${saveUser.error.message}`);

    const turns: AiTurn[] = [
      { role: "user", content: await coachContext(supabase, userId) },
      ...[...(history.data ?? [])].reverse().map((m): AiTurn => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content })),
      { role: "user", content: data.message },
    ];
    const ai = await requestJson({ instructions: COACH_INSTRUCTIONS, turns, schemaName: "coach_reply", schema: COACH_JSON_SCHEMA });
    if (!ai.ok) return ai;

    let reply = "";
    let plan: ProposedPlan | null = null;
    try {
      const parsed = JSON.parse(ai.text) as { reply?: unknown; proposed_plan?: unknown };
      reply = typeof parsed.reply === "string" ? parsed.reply.trim() : "";
      plan = parsed.proposed_plan ? sanitizePlan(parsed.proposed_plan) : null;
    } catch {
      return { ok: false, kind: "failed", message: "A IA devolveu uma resposta em formato inválido. Tente novamente." };
    }
    if (!reply) return { ok: false, kind: "failed", message: "A IA devolveu uma resposta vazia. Tente novamente." };

    const saveAssistant = await supabase.from("coach_messages").insert({
      conversation_id: data.conversationId,
      user_id: userId,
      role: "assistant",
      content: reply,
      proposed_plan: plan as unknown as Json,
    });
    if (saveAssistant.error) throw new Error(`A resposta foi gerada, mas não pôde ser salva: ${saveAssistant.error.message}`);
    const touch = await supabase.from("coach_conversations").update({ updated_at: new Date().toISOString() }).eq("id", data.conversationId);
    if (touch.error) console.error("[coach] conversation not touched", touch.error.message);
    return { ok: true };
  });
