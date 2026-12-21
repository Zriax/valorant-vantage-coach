// Acesso aos dados do jogador pelo navegador. Tudo passa pelas regras de acesso do banco:
// cada consulta só enxerga as linhas do usuário logado.
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import type { MatchInput, PlayerAccountInput, SnapshotInput, TrainingPlanInput } from "./schemas";

export type Profile = Tables<"profiles">;
export type PlayerAccount = Tables<"player_accounts">;
export type Match = Tables<"matches">;
export type Snapshot = Tables<"performance_snapshots">;
export type AiReportRow = Tables<"ai_reports">;
export type Conversation = Tables<"coach_conversations">;
export type CoachMessage = Tables<"coach_messages">;
export type TrainingPlan = Tables<"training_plans"> & { training_exercises: Tables<"training_exercises">[] };
export type TrainingSession = Tables<"training_sessions">;
export type SessionExercise = Tables<"session_exercise_progress">;
export type SessionWithExercises = TrainingSession & { session_exercise_progress: SessionExercise[] };

export const qk = {
  profile: (uid: string) => ["profile", uid] as const,
  account: (uid: string) => ["account", uid] as const,
  matches: (uid: string) => ["matches", uid] as const,
  snapshots: (uid: string) => ["snapshots", uid] as const,
  reports: (uid: string) => ["reports", uid] as const,
  conversations: (uid: string) => ["conversations", uid] as const,
  messages: (conversationId: string) => ["messages", conversationId] as const,
  plans: (uid: string) => ["plans", uid] as const,
  sessions: (uid: string) => ["sessions", uid] as const,
  session: (id: string) => ["session", id] as const,
};

function fail(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

// ---------- perfil ----------
export async function fetchProfile(uid: string): Promise<Profile> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
  fail(error, "Não foi possível carregar o perfil");
  if (data) return data;
  // Conta criada antes do perfil existir: cria agora.
  const created = await supabase.from("profiles").insert({ id: uid }).select("*").single();
  fail(created.error, "Não foi possível criar o perfil");
  return created.data as Profile;
}
export async function updateProfile(uid: string, patch: { display_name?: string | null; onboarding_completed?: boolean }): Promise<void> {
  const { error } = await supabase.from("profiles").update(patch).eq("id", uid);
  fail(error, "Não foi possível salvar o perfil");
}
export async function fetchAccount(uid: string): Promise<PlayerAccount | null> {
  const { data, error } = await supabase.from("player_accounts").select("*").eq("user_id", uid).maybeSingle();
  fail(error, "Não foi possível carregar a conta de jogador");
  return data;
}
export async function saveAccount(uid: string, input: PlayerAccountInput): Promise<void> {
  const { error } = await supabase.from("player_accounts").upsert({ user_id: uid, ...input }, { onConflict: "user_id" });
  fail(error, "Não foi possível salvar a conta de jogador");
}

// ---------- partidas ----------
const PAGE = 1000;
const MAX_MATCHES = 10000;
export async function fetchAllMatches(uid: string): Promise<Match[]> {
  const all: Match[] = [];
  for (let from = 0; from < MAX_MATCHES; from += PAGE) {
    const { data, error } = await supabase
      .from("matches")
      .select("*")
      .eq("user_id", uid)
      .order("played_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    fail(error, "Não foi possível carregar as partidas");
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length === 0) break;
    if (rows.length < PAGE) {
      // Página curta pode ser o limite do projeto: só para quando vier vazia ou menor que o pedido de fato.
      const next = await supabase.from("matches").select("id", { count: "exact", head: true }).eq("user_id", uid);
      if ((next.count ?? all.length) <= all.length) break;
      from = all.length - PAGE;
    }
  }
  return all;
}
export async function createMatch(uid: string, input: MatchInput): Promise<void> {
  const { error } = await supabase.from("matches").insert({ user_id: uid, source: "manual", ...input });
  fail(error, "Não foi possível salvar a partida");
}
export async function updateMatch(id: string, input: MatchInput): Promise<void> {
  const { data, error } = await supabase.from("matches").update(input).eq("id", id).select("id");
  fail(error, "Não foi possível atualizar a partida");
  if (!data || data.length === 0) throw new Error("Partida não encontrada");
}
export async function deleteMatch(id: string): Promise<void> {
  const { data, error } = await supabase.from("matches").delete().eq("id", id).select("id");
  fail(error, "Não foi possível excluir a partida");
  if (!data || data.length === 0) throw new Error("Partida não encontrada");
}

// ---------- registros de carreira (Tracker.gg) ----------
export async function fetchSnapshots(uid: string): Promise<Snapshot[]> {
  const { data, error } = await supabase
    .from("performance_snapshots")
    .select("*")
    .eq("user_id", uid)
    .order("captured_on", { ascending: false })
    .limit(200);
  fail(error, "Não foi possível carregar os registros");
  return data ?? [];
}
export async function createSnapshot(uid: string, input: SnapshotInput): Promise<void> {
  const { error } = await supabase.from("performance_snapshots").insert({ user_id: uid, source: "tracker_manual", ...input });
  fail(error, "Não foi possível salvar o registro");
}
export async function deleteSnapshot(id: string): Promise<void> {
  const { error } = await supabase.from("performance_snapshots").delete().eq("id", id);
  fail(error, "Não foi possível excluir o registro");
}

// ---------- relatórios e coach ----------
export async function fetchReports(uid: string): Promise<AiReportRow[]> {
  const { data, error } = await supabase
    .from("ai_reports")
    .select("*")
    .eq("user_id", uid)
    .order("created_at", { ascending: false })
    .limit(30);
  fail(error, "Não foi possível carregar os relatórios");
  return data ?? [];
}
export async function fetchReport(id: string): Promise<AiReportRow | null> {
  const { data, error } = await supabase.from("ai_reports").select("*").eq("id", id).maybeSingle();
  fail(error, "Não foi possível carregar o relatório");
  return data;
}
export async function deleteReport(id: string): Promise<void> {
  const { error } = await supabase.from("ai_reports").delete().eq("id", id);
  fail(error, "Não foi possível excluir o relatório");
}
export async function fetchConversations(uid: string): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from("coach_conversations")
    .select("*")
    .eq("user_id", uid)
    .order("updated_at", { ascending: false })
    .limit(100);
  fail(error, "Não foi possível carregar as conversas");
  return data ?? [];
}
export async function createConversation(uid: string, title: string): Promise<Conversation> {
  const { data, error } = await supabase.from("coach_conversations").insert({ user_id: uid, title }).select("*").single();
  fail(error, "Não foi possível criar a conversa");
  return data as Conversation;
}
export async function deleteConversation(id: string): Promise<void> {
  const { error } = await supabase.from("coach_conversations").delete().eq("id", id);
  fail(error, "Não foi possível excluir a conversa");
}
export async function fetchMessages(conversationId: string): Promise<CoachMessage[]> {
  const { data, error } = await supabase
    .from("coach_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(500);
  fail(error, "Não foi possível carregar as mensagens");
  return data ?? [];
}

// ---------- treinos ----------
export async function fetchPlans(uid: string): Promise<TrainingPlan[]> {
  const { data, error } = await supabase
    .from("training_plans")
    .select("*, training_exercises(*)")
    .eq("user_id", uid)
    .eq("archived", false)
    .order("created_at", { ascending: false })
    .limit(200);
  fail(error, "Não foi possível carregar os planos");
  return (data ?? []).map((p) => ({
    ...p,
    training_exercises: [...p.training_exercises].sort((a, b) => a.position - b.position),
  }));
}
export async function savePlan(
  uid: string,
  input: TrainingPlanInput,
  options: { id?: string; source?: "manual" | "ai_coach" } = {},
): Promise<string> {
  const base = { title: input.title, objective: input.objective, difficulty: input.difficulty, weekdays: input.weekdays };
  let planId = options.id;
  if (planId) {
    const { error } = await supabase.from("training_plans").update(base).eq("id", planId);
    fail(error, "Não foi possível atualizar o plano");
    const del = await supabase.from("training_exercises").delete().eq("plan_id", planId);
    fail(del.error, "Não foi possível atualizar os exercícios");
  } else {
    const { data, error } = await supabase
      .from("training_plans")
      .insert({ user_id: uid, source: options.source ?? "manual", ...base })
      .select("id")
      .single();
    fail(error, "Não foi possível criar o plano");
    planId = (data as { id: string }).id;
  }
  const rows: TablesInsert<"training_exercises">[] = input.exercises.map((e, i) => ({
    plan_id: planId as string,
    user_id: uid,
    position: i,
    name: e.name,
    category: e.category,
    duration_minutes: e.duration_minutes,
    instructions: e.instructions,
  }));
  const ins = await supabase.from("training_exercises").insert(rows);
  if (ins.error) {
    if (!options.id) await supabase.from("training_plans").delete().eq("id", planId);
    fail(ins.error, "Não foi possível salvar os exercícios");
  }
  return planId;
}
export async function deletePlan(id: string): Promise<void> {
  const { error } = await supabase.from("training_plans").delete().eq("id", id);
  fail(error, "Não foi possível excluir o plano");
}
export async function fetchSessions(uid: string): Promise<SessionWithExercises[]> {
  const { data, error } = await supabase
    .from("training_sessions")
    .select("*, session_exercise_progress(*)")
    .eq("user_id", uid)
    .order("started_at", { ascending: false })
    .limit(300);
  fail(error, "Não foi possível carregar as sessões");
  return data ?? [];
}
export async function fetchSession(id: string): Promise<SessionWithExercises | null> {
  const { data, error } = await supabase
    .from("training_sessions")
    .select("*, session_exercise_progress(*)")
    .eq("id", id)
    .maybeSingle();
  fail(error, "Não foi possível carregar a sessão");
  if (!data) return null;
  return { ...data, session_exercise_progress: [...data.session_exercise_progress].sort((a, b) => a.position - b.position) };
}
export async function startSession(uid: string, plan: TrainingPlan): Promise<string> {
  const { data, error } = await supabase
    .from("training_sessions")
    .insert({ user_id: uid, plan_id: plan.id, plan_title: plan.title, status: "in_progress", last_resumed_at: new Date().toISOString() })
    .select("id")
    .single();
  fail(error, "Não foi possível iniciar a sessão");
  const sessionId = (data as { id: string }).id;
  const rows: TablesInsert<"session_exercise_progress">[] = plan.training_exercises.map((e, i) => ({
    session_id: sessionId,
    user_id: uid,
    position: i,
    name: e.name,
    category: e.category,
    duration_minutes: e.duration_minutes,
    instructions: e.instructions,
  }));
  const ins = await supabase.from("session_exercise_progress").insert(rows);
  if (ins.error) {
    await supabase.from("training_sessions").delete().eq("id", sessionId);
    fail(ins.error, "Não foi possível preparar os exercícios da sessão");
  }
  return sessionId;
}
/** Tempo decorrido de uma sessão, contando o trecho em andamento. */
export function sessionElapsed(s: Pick<TrainingSession, "elapsed_seconds" | "last_resumed_at" | "status">, now = Date.now()): number {
  if (s.status !== "in_progress" || !s.last_resumed_at) return s.elapsed_seconds;
  return s.elapsed_seconds + Math.max(0, Math.floor((now - new Date(s.last_resumed_at).getTime()) / 1000));
}
export async function pauseSession(s: TrainingSession): Promise<void> {
  const { error } = await supabase
    .from("training_sessions")
    .update({ status: "paused", elapsed_seconds: sessionElapsed(s), last_resumed_at: null })
    .eq("id", s.id);
  fail(error, "Não foi possível pausar a sessão");
}
export async function resumeSession(s: TrainingSession): Promise<void> {
  const { error } = await supabase
    .from("training_sessions")
    .update({ status: "in_progress", last_resumed_at: new Date().toISOString() })
    .eq("id", s.id);
  fail(error, "Não foi possível retomar a sessão");
}
export async function finishSession(
  s: TrainingSession,
  input: { notes: string | null; rating: number | null; status: "completed" | "abandoned" },
): Promise<void> {
  const { error } = await supabase
    .from("training_sessions")
    .update({
      status: input.status,
      elapsed_seconds: sessionElapsed(s),
      last_resumed_at: null,
      finished_at: new Date().toISOString(),
      notes: input.notes,
      rating: input.rating,
    })
    .eq("id", s.id);
  fail(error, "Não foi possível encerrar a sessão");
}
export async function setExerciseCompleted(id: string, completed: boolean): Promise<void> {
  const { error } = await supabase
    .from("session_exercise_progress")
    .update({ completed, completed_at: completed ? new Date().toISOString() : null })
    .eq("id", id);
  fail(error, "Não foi possível atualizar o exercício");
}
export async function deleteSession(id: string): Promise<void> {
  const { error } = await supabase.from("training_sessions").delete().eq("id", id);
  fail(error, "Não foi possível excluir a sessão");
}
