import { z } from "zod";
import {
  DIFFICULTIES,
  EXERCISE_CATEGORY_VALUES,
  EXPERIENCE_VALUES,
  GAME_MODES,
  REGION_VALUES,
  RESULTS,
  ROLES,
  RANKS,
} from "./valorant";

const optionalStat = (max: number, label: string) =>
  z
    .number({ error: `${label} deve ser um número` })
    .min(0, `${label} não pode ser negativo`)
    .max(max, `${label} deve ser no máximo ${max}`)
    .nullable();

export const matchInputSchema = z.object({
  played_at: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Data inválida"),
  map: z.string().trim().min(2, "Informe o mapa").max(30, "Mapa muito longo"),
  agent: z.string().trim().min(2, "Informe o agente").max(30, "Agente muito longo"),
  role: z.enum(ROLES, { error: "Função inválida" }),
  game_mode: z.enum(GAME_MODES, { error: "Modo de jogo inválido" }),
  result: z.enum(RESULTS, { error: "Resultado inválido" }),
  kills: z.number({ error: "Abates deve ser um número" }).int("Abates deve ser inteiro").min(0, "Abates não pode ser negativo").max(150, "Abates deve ser no máximo 150"),
  deaths: z.number({ error: "Mortes deve ser um número" }).int("Mortes deve ser inteiro").min(0, "Mortes não pode ser negativo").max(150, "Mortes deve ser no máximo 150"),
  assists: z.number({ error: "Assistências deve ser um número" }).int("Assistências deve ser inteiro").min(0, "Assistências não pode ser negativo").max(150, "Assistências deve ser no máximo 150"),
  headshot_pct: optionalStat(100, "HS%"),
  acs: optionalStat(1000, "ACS"),
  adr: optionalStat(1000, "ADR"),
  notes: z.string().trim().max(2000, "Notas com no máximo 2000 caracteres").nullable(),
});
export type MatchInput = z.infer<typeof matchInputSchema>;

export const playerAccountSchema = z.object({
  riot_name: z.string().trim().min(3, "Nome com pelo menos 3 caracteres").max(16, "Nome com no máximo 16 caracteres"),
  riot_tag: z.string().trim().regex(/^[A-Za-z0-9]{3,5}$/, "A tag tem de 3 a 5 letras ou números"),
  region: z.enum(REGION_VALUES as [string, ...string[]], { error: "Escolha a região" }),
  current_rank: z
    .string()
    .refine((v) => RANKS.some((r) => r.value === v), "Rank inválido")
    .nullable(),
  main_agent: z.string().trim().min(2, "Escolha o agente principal").max(30),
  preferred_agents: z.array(z.string().trim().min(2).max(30)).max(5, "Escolha até 5 agentes"),
  preferred_role: z.enum(ROLES, { error: "Escolha a função" }),
  improvement_goal: z.string().trim().min(3, "Descreva seu objetivo").max(500, "Objetivo com no máximo 500 caracteres"),
  experience: z.enum(EXPERIENCE_VALUES as [string, ...string[]], { error: "Escolha sua experiência" }),
});
export type PlayerAccountInput = z.infer<typeof playerAccountSchema>;

export const snapshotSchema = z.object({
  captured_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  rank: z.string().nullable(),
  matches_played: z.number().int().min(0, "Não pode ser negativo").max(100000).nullable(),
  win_rate: optionalStat(100, "Taxa de vitória"),
  kd: optionalStat(50, "K/D"),
  headshot_pct: optionalStat(100, "HS%"),
  acs: optionalStat(1000, "ACS"),
  adr: optionalStat(1000, "ADR"),
  notes: z.string().trim().max(1000).nullable(),
});
export type SnapshotInput = z.infer<typeof snapshotSchema>;

export const exerciseSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao exercício").max(120),
  category: z.enum(EXERCISE_CATEGORY_VALUES as [string, ...string[]]),
  duration_minutes: z.number().int().min(1, "Mínimo de 1 minuto").max(120, "Máximo de 120 minutos"),
  instructions: z.string().trim().max(2000).nullable(),
});
export type ExerciseInput = z.infer<typeof exerciseSchema>;

/** Limite para evitar recomendações de treino excessivas. */
export const MAX_PLAN_MINUTES = 120;
export const MAX_PLAN_EXERCISES = 8;

export const trainingPlanSchema = z
  .object({
    title: z.string().trim().min(2, "Dê um título ao plano").max(120),
    objective: z.string().trim().min(2, "Descreva o objetivo").max(500),
    difficulty: z.enum(DIFFICULTIES),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    exercises: z.array(exerciseSchema).min(1, "Adicione pelo menos um exercício").max(MAX_PLAN_EXERCISES, `No máximo ${MAX_PLAN_EXERCISES} exercícios por plano`),
  })
  .refine((p) => p.exercises.reduce((a, e) => a + e.duration_minutes, 0) <= MAX_PLAN_MINUTES, {
    message: `A sessão não deve passar de ${MAX_PLAN_MINUTES} minutos no total`,
    path: ["exercises"],
  });
export type TrainingPlanInput = z.infer<typeof trainingPlanSchema>;

export const emailSchema = z.string().trim().email("E-mail inválido").max(255);
export const passwordSchema = z.string().min(8, "A senha precisa de pelo menos 8 caracteres").max(72, "Senha muito longa");
