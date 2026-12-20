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
export type Vod = Tables<"vod_reviews">;
export type VodTimestamp = Tables<"vod_timestamps">;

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
  vods: (uid: string) => ["vods", uid] as const,
  vod: (id: string) => ["vod", id] as const,
  vodTimestamps: (id: string) => ["vod-timestamps", id] as const,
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

// ---------- VOD ----------
export const VOD_BUCKET = "vods";
export const VOD_MAX_BYTES = 500 * 1024 * 1024;
export const VOD_MIME_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

export async function fetchVods(uid: string): Promise<Vod[]> {
  const { data, error } = await supabase
    .from("vod_reviews")
    .select("*")
    .eq("user_id", uid)
    .order("created_at", { ascending: false })
    .limit(200);
  fail(error, "Não foi possível carregar as gravações");
  return data ?? [];
}
export async function fetchVod(id: string): Promise<Vod | null> {
  const { data, error } = await supabase.from("vod_reviews").select("*").eq("id", id).maybeSingle();
  fail(error, "Não foi possível carregar a gravação");
  return data;
}
export async function vodSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(VOD_BUCKET).createSignedUrl(path, 3600);
  if (error || !data) throw new Error(`Não foi possível abrir o vídeo: ${error?.message ?? "sem resposta"}`);
  return data.signedUrl;
}
/** Envia o arquivo para a pasta privada do jogador, informando o progresso. */
export async function uploadVodFile(uid: string, file: File, onProgress: (pct: number) => void): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Sua sessão expirou. Entre novamente.");
  const ext = (file.name.split(".").pop() ?? "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
  const path = `${uid}/${crypto.randomUUID()}.${ext}`;
  const base = import.meta.env["VITE_SUPABASE_URL"] as string;
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${base}/storage/v1/object/${VOD_BUCKET}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else {
        let msg = `erro ${xhr.status}`;
        try {
          const body = JSON.parse(xhr.responseText) as { message?: string; error?: string };
          msg = body.message ?? body.error ?? msg;
        } catch {
          /* resposta sem JSON */
        }
        reject(new Error(`O envio falhou: ${msg}`));
      }
    };
    xhr.onerror = () => reject(new Error("O envio falhou por um problema de conexão"));
    xhr.send(file);
  });
  return path;
}
export async function createVod(
  uid: string,
  input: { title: string; storage_path: string; file_name: string; file_size: number; mime_type: string; match_id: string | null; notes: string | null },
): Promise<string> {
  const { data, error } = await supabase.from("vod_reviews").insert({ user_id: uid, ...input }).select("id").single();
  if (error) {
    await supabase.storage.from(VOD_BUCKET).remove([input.storage_path]);
    fail(error, "Não foi possível registrar a gravação");
  }
  return (data as { id: string }).id;
}
export async function updateVod(
  id: string,
  patch: { title?: string; notes?: string | null; match_id?: string | null; review_status?: "pending" | "in_review" | "reviewed" },
): Promise<void> {
  const { error } = await supabase.from("vod_reviews").update(patch).eq("id", id);
  fail(error, "Não foi possível salvar a revisão");
}
export async function deleteVod(vod: Pick<Vod, "id" | "storage_path">): Promise<void> {
  const rm = await supabase.storage.from(VOD_BUCKET).remove([vod.storage_path]);
  if (rm.error) throw new Error(`Não foi possível apagar o arquivo: ${rm.error.message}`);
  const { error } = await supabase.from("vod_reviews").delete().eq("id", vod.id);
  fail(error, "Não foi possível excluir a gravação");
}
export async function fetchVodTimestamps(vodId: string): Promise<VodTimestamp[]> {
  const { data, error } = await supabase
    .from("vod_timestamps")
    .select("*")
    .eq("vod_id", vodId)
    .order("time_seconds", { ascending: true })
    .limit(500);
  fail(error, "Não foi possível carregar as marcações");
  return data ?? [];
}
export async function addVodTimestamp(uid: string, vodId: string, input: { time_seconds: number; category: string; note: string }): Promise<void> {
  const { error } = await supabase.from("vod_timestamps").insert({ user_id: uid, vod_id: vodId, ...input });
  fail(error, "Não foi possível salvar a marcação");
}
export async function deleteVodTimestamp(id: string): Promise<void> {
  const { error } = await supabase.from("vod_timestamps").delete().eq("id", id);
  fail(error, "Não foi possível excluir a marcação");
}
