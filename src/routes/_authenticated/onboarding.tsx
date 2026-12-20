import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/app/logo";
import { SimpleSelect } from "@/components/app/simple-select";
import { FieldError } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUser } from "@/hooks/use-user";
import { fetchProfile, qk, saveAccount, updateProfile } from "@/lib/data";
import { errorMessage } from "@/lib/format";
import { playerAccountSchema } from "@/lib/schemas";
import { AGENTS, EXPERIENCE_LEVELS, parseRiotId, RANKS, REGIONS, ROLE_LABELS, roleOfAgent, ROLES, type Role } from "@/lib/valorant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/onboarding")({
  beforeLoad: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData({
      queryKey: qk.profile(context.user.id),
      queryFn: () => fetchProfile(context.user.id),
    });
    if (profile.onboarding_completed) throw redirect({ to: "/app/dashboard" });
  },
  head: () => ({ meta: [{ title: "Configurar perfil — THE COACH" }, { name: "robots", content: "noindex" }] }),
  component: OnboardingPage,
});

const STEPS = ["Riot ID", "Região", "Rank", "Agente", "Função", "Objetivo", "Experiência"] as const;
const UNKNOWN_RANK = "unknown";

function OnboardingPage() {
  const user = useUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [riotId, setRiotId] = useState("");
  const [region, setRegion] = useState("br");
  const [rank, setRank] = useState(UNKNOWN_RANK);
  const [agent, setAgent] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [goal, setGoal] = useState("");
  const [experience, setExperience] = useState("");
  const [error, setError] = useState<string>();

  const save = useMutation({
    mutationFn: async () => {
      const parsedId = parseRiotId(riotId);
      if (!parsedId) throw new Error("Riot ID inválido");
      const parsed = playerAccountSchema.safeParse({
        riot_name: parsedId.name,
        riot_tag: parsedId.tag,
        region,
        current_rank: rank === UNKNOWN_RANK ? null : rank,
        main_agent: agent,
        preferred_agents: [agent],
        preferred_role: role,
        improvement_goal: goal,
        experience,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos");
      await saveAccount(user.id, parsed.data);
      await updateProfile(user.id, { onboarding_completed: true });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: qk.profile(user.id) });
      await queryClient.invalidateQueries({ queryKey: qk.account(user.id) });
      toast.success("Perfil configurado. Bem-vindo ao THE COACH!");
      await navigate({ to: "/app/dashboard", replace: true });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  function validateStep(): string | undefined {
    switch (step) {
      case 0:
        return parseRiotId(riotId) ? undefined : "Use o formato Nome#TAG, por exemplo Jogador#BR1 (tag com 3 a 5 letras ou números).";
      case 1:
        return region ? undefined : "Escolha sua região.";
      case 3:
        return agent ? undefined : "Escolha seu agente principal.";
      case 4:
        return role ? undefined : "Escolha sua função preferida.";
      case 5:
        return goal.trim().length >= 3 ? (goal.trim().length > 500 ? "Use no máximo 500 caracteres." : undefined) : "Conte em poucas palavras o que você quer melhorar.";
      case 6:
        return experience ? undefined : "Escolha sua experiência competitiva.";
      default:
        return undefined;
    }
  }

  function next() {
    const problem = validateStep();
    setError(problem);
    if (problem) return;
    if (step === STEPS.length - 1) save.mutate();
    else setStep((s) => s + 1);
  }

  return (
    <div className="grid-backdrop flex min-h-screen flex-col items-center px-4 py-10">
      <Logo className="mb-8" />
      <div className="panel w-full max-w-xl p-6 sm:p-8">
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
            <span className="eyebrow text-primary">
              Passo {step + 1} de {STEPS.length}
            </span>
            <span>{STEPS[step]}</span>
          </div>
          <div className="flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label="Progresso do cadastro">
            {STEPS.map((s, i) => (
              <div key={s} className={cn("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-muted")} />
            ))}
          </div>
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <div className="min-h-56">
            {step === 0 && (
              <div>
                <h1 className="text-xl font-semibold">Qual é o seu Riot ID?</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">É o nome que aparece no jogo, com a tag depois do #.</p>
                <Label htmlFor="riot-id" className="mt-5 block">
                  Riot ID
                </Label>
                <Input id="riot-id" className="mt-1.5" placeholder="Nome#TAG" value={riotId} maxLength={22} autoFocus autoComplete="off" aria-invalid={Boolean(error)} onChange={(e) => setRiotId(e.target.value)} />
                <div className="mt-4 flex gap-2.5 rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
                  <span>
                    Nunca pedimos senha, código ou cookie da Riot. O Riot ID fica marcado como <strong className="text-foreground">não verificado</strong> até
                    existir uma conexão oficial autorizada.
                  </span>
                </div>
              </div>
            )}
            {step === 1 && (
              <div>
                <h1 className="text-xl font-semibold">Em qual região você joga?</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">Usada para montar o link do seu perfil público e a sincronização.</p>
                <Label htmlFor="region" className="mt-5 block">
                  Região
                </Label>
                <SimpleSelect id="region" className="mt-1.5" value={region} onChange={setRegion} options={REGIONS} />
              </div>
            )}
            {step === 2 && (
              <div>
                <h1 className="text-xl font-semibold">Qual é o seu rank atual?</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">Opcional. Se não souber, deixe como está e atualize depois.</p>
                <Label htmlFor="rank" className="mt-5 block">
                  Rank
                </Label>
                <SimpleSelect id="rank" className="mt-1.5" value={rank} onChange={setRank} options={[{ value: UNKNOWN_RANK, label: "Não sei / sem rank" }, ...RANKS]} />
              </div>
            )}
            {step === 3 && (
              <div>
                <h1 className="text-xl font-semibold">Qual é o seu agente principal?</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">O agente com que você mais joga.</p>
                <Label htmlFor="agent" className="mt-5 block">
                  Agente principal
                </Label>
                <SimpleSelect
                  id="agent"
                  className="mt-1.5"
                  value={agent}
                  placeholder="Escolha um agente"
                  onChange={(v) => {
                    setAgent(v);
                    const r = roleOfAgent(v);
                    if (r && !role) setRole(r);
                  }}
                  options={AGENTS.map((a) => ({ value: a.name, label: `${a.name} · ${ROLE_LABELS[a.role]}` }))}
                />
              </div>
            )}
            {step === 4 && (
              <fieldset>
                <legend className="text-xl font-semibold">Qual função você prefere?</legend>
                <p className="mt-1.5 text-sm text-muted-foreground">Pode ser diferente da função do seu agente principal.</p>
                <div className="mt-5 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Função preferida">
                  {ROLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={role === r}
                      onClick={() => setRole(r)}
                      className={cn(
                        "flex items-center justify-between rounded-md border px-4 py-3 text-left text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
                        role === r ? "border-primary bg-primary/10 text-foreground" : "border-border bg-muted/30 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                      )}
                    >
                      {ROLE_LABELS[r]}
                      {role === r && <Check className="size-4 text-primary" />}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            {step === 5 && (
              <div>
                <h1 className="text-xl font-semibold">O que você mais quer melhorar?</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">O AI Coach usa este objetivo para montar seus treinos.</p>
                <Label htmlFor="goal" className="mt-5 block">
                  Objetivo principal
                </Label>
                <Textarea id="goal" className="mt-1.5 min-h-28" value={goal} maxLength={500} placeholder="Ex.: subir para Platina melhorando minha mira e minhas decisões no pós-plant." aria-invalid={Boolean(error)} onChange={(e) => setGoal(e.target.value)} />
                <p className="mt-1 text-right text-xs text-muted-foreground">{goal.length}/500</p>
              </div>
            )}
            {step === 6 && (
              <div>
                <h1 className="text-xl font-semibold">Há quanto tempo você joga competitivo?</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">Uma estimativa já ajuda a calibrar as recomendações.</p>
                <Label htmlFor="experience" className="mt-5 block">
                  Experiência competitiva
                </Label>
                <SimpleSelect id="experience" className="mt-1.5" value={experience} placeholder="Escolha uma opção" onChange={setExperience} options={EXPERIENCE_LEVELS} />
              </div>
            )}
            <FieldError message={error} />
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-5">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 0 || save.isPending}
              onClick={() => {
                setError(undefined);
                setStep((s) => Math.max(0, s - 1));
              }}
            >
              <ArrowLeft />
              Voltar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Loader2 className="animate-spin" />}
              {step === STEPS.length - 1 ? "Concluir" : "Continuar"}
              {step < STEPS.length - 1 && <ArrowRight />}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
