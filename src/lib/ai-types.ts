import { z } from "zod";
import { DIFFICULTIES, EXERCISE_CATEGORY_VALUES } from "./valorant";

export const BASIS = ["measured_fact", "statistical_observation", "ai_interpretation", "recommendation"] as const;
export type Basis = (typeof BASIS)[number];
export const BASIS_LABELS: Record<Basis, string> = {
  measured_fact: "Fato medido",
  statistical_observation: "Observação estatística",
  ai_interpretation: "Interpretação da IA",
  recommendation: "Recomendação",
};

const finding = z.object({ title: z.string(), detail: z.string(), basis: z.enum(BASIS) });
export const analystReportSchema = z.object({
  summary: z.string(),
  data_limitations: z.array(z.string()),
  strengths: z.array(finding),
  weaknesses: z.array(finding),
  trends: z.array(finding),
  priorities: z.array(z.object({ title: z.string(), reason: z.string(), action: z.string() })),
  next_steps: z.array(z.string()),
});
export type AnalystReport = z.infer<typeof analystReportSchema>;
export type Finding = z.infer<typeof finding>;

export const proposedPlanSchema = z.object({
  title: z.string(),
  objective: z.string(),
  difficulty: z.enum(DIFFICULTIES),
  weekdays: z.array(z.number().int().min(0).max(6)),
  rationale: z.string(),
  exercises: z.array(
    z.object({
      name: z.string(),
      category: z.enum(EXERCISE_CATEGORY_VALUES as [string, ...string[]]),
      duration_minutes: z.number().int(),
      instructions: z.string(),
    }),
  ),
});
export type ProposedPlan = z.infer<typeof proposedPlanSchema>;

/** Estado devolvido pelas funções de IA quando algo impede a resposta. */
export type AiFailure = {
  ok: false;
  kind: "not_configured" | "no_credits" | "rate_limited" | "insufficient_data" | "failed";
  message: string;
};
