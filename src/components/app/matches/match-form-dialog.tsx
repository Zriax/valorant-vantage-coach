import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SimpleSelect } from "@/components/app/simple-select";
import { FieldError } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUser } from "@/hooks/use-user";
import { createMatch, qk, updateMatch, type Match } from "@/lib/data";
import { errorMessage, fmtNumber, toDateTimeLocal } from "@/lib/format";
import { matchInputSchema } from "@/lib/schemas";
import { calcKd } from "@/lib/stats";
import { AGENTS, GAME_MODE_LABELS, GAME_MODES, MAPS, RESULT_LABELS, RESULTS, ROLE_LABELS, roleOfAgent, ROLES } from "@/lib/valorant";

const AGENT_OPTIONS = AGENTS.map((a) => ({ value: a.name, label: a.name })).sort((a, b) => a.label.localeCompare(b.label));
const MAP_OPTIONS = MAPS.map((m) => ({ value: m, label: m }));
const ROLE_OPTIONS = ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));
const MODE_OPTIONS = GAME_MODES.map((m) => ({ value: m, label: GAME_MODE_LABELS[m] }));
const RESULT_OPTIONS = RESULTS.map((r) => ({ value: r, label: RESULT_LABELS[r] }));

/** Texto digitado -> número, aceitando vírgula. Vazio vira null; inválido vira NaN para a validação acusar. */
function toNumber(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (t === "") return null;
  return Number(t);
}

type Fields = Record<"played_at" | "map" | "agent" | "role" | "game_mode" | "result" | "kills" | "deaths" | "assists" | "headshot_pct" | "acs" | "adr" | "notes", string>;

function initial(match: Match | null): Fields {
  const s = (v: number | null) => (v === null ? "" : String(v));
  return {
    played_at: toDateTimeLocal(match ? match.played_at : new Date()),
    map: match?.map ?? "",
    agent: match?.agent ?? "",
    role: match?.role ?? "",
    game_mode: match?.game_mode ?? "competitive",
    result: match?.result ?? "",
    kills: match ? String(match.kills) : "",
    deaths: match ? String(match.deaths) : "",
    assists: match ? String(match.assists) : "",
    headshot_pct: s(match?.headshot_pct ?? null),
    acs: s(match?.acs ?? null),
    adr: s(match?.adr ?? null),
    notes: match?.notes ?? "",
  };
}

function MatchForm({ match, onDone }: { match: Match | null; onDone: () => void }) {
  const user = useUser();
  const queryClient = useQueryClient();
  const [f, setF] = useState<Fields>(() => initial(match));
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});
  const set = (key: keyof Fields) => (value: string) => setF((prev) => ({ ...prev, [key]: value }));

  const save = useMutation({
    mutationFn: async () => {
      const date = new Date(f.played_at);
      const parsed = matchInputSchema.safeParse({
        played_at: Number.isNaN(date.getTime()) ? "" : date.toISOString(),
        map: f.map,
        agent: f.agent,
        role: f.role,
        game_mode: f.game_mode,
        result: f.result,
        kills: toNumber(f.kills) ?? Number.NaN,
        deaths: toNumber(f.deaths) ?? Number.NaN,
        assists: toNumber(f.assists) ?? Number.NaN,
        headshot_pct: toNumber(f.headshot_pct),
        acs: toNumber(f.acs),
        adr: toNumber(f.adr),
        notes: f.notes.trim() === "" ? null : f.notes,
      });
      if (!parsed.success) {
        const next: Partial<Record<keyof Fields, string>> = {};
        for (const issue of parsed.error.issues) {
          const key = issue.path[0] as keyof Fields | undefined;
          if (key && !next[key]) next[key] = issue.message;
        }
        setErrors(next);
        throw new Error("Corrija os campos destacados.");
      }
      setErrors({});
      if (parsed.data.played_at > new Date(Date.now() + 5 * 60 * 1000).toISOString()) {
        setErrors({ played_at: "A data não pode estar no futuro" });
        throw new Error("Corrija os campos destacados.");
      }
      if (match) await updateMatch(match.id, parsed.data);
      else await createMatch(user.id, parsed.data);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: qk.matches(user.id) });
      toast.success(match ? "Partida atualizada." : "Partida salva.");
      onDone();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const k = toNumber(f.kills);
  const d = toNumber(f.deaths);
  const kd = k !== null && d !== null && !Number.isNaN(k) && !Number.isNaN(d) ? calcKd(k, d) : null;

  const numberField = (key: keyof Fields, label: string, placeholder: string, optional = false) => (
    <div>
      <Label htmlFor={`m-${key}`}>
        {label}
        {optional && <span className="ml-1 font-normal text-muted-foreground">(opcional)</span>}
      </Label>
      <Input id={`m-${key}`} inputMode="decimal" className="mt-1.5" placeholder={placeholder} value={f[key]} aria-invalid={Boolean(errors[key])} onChange={(e) => set(key)(e.target.value)} />
      <FieldError message={errors[key]} />
    </div>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="m-played_at">Data e hora</Label>
          <Input id="m-played_at" type="datetime-local" className="mt-1.5" value={f.played_at} aria-invalid={Boolean(errors.played_at)} onChange={(e) => set("played_at")(e.target.value)} />
          <FieldError message={errors.played_at} />
        </div>
        <div>
          <Label htmlFor="m-map">Mapa</Label>
          <SimpleSelect id="m-map" className="mt-1.5 w-full" value={f.map} onChange={set("map")} options={MAP_OPTIONS} invalid={Boolean(errors.map)} />
          <FieldError message={errors.map} />
        </div>
        <div>
          <Label htmlFor="m-agent">Agente</Label>
          <SimpleSelect
            id="m-agent"
            className="mt-1.5 w-full"
            value={f.agent}
            onChange={(v) => setF((prev) => ({ ...prev, agent: v, role: roleOfAgent(v) ?? prev.role }))}
            options={AGENT_OPTIONS}
            invalid={Boolean(errors.agent)}
          />
          <FieldError message={errors.agent} />
        </div>
        <div>
          <Label htmlFor="m-role">Função</Label>
          <SimpleSelect id="m-role" className="mt-1.5 w-full" value={f.role} onChange={set("role")} options={ROLE_OPTIONS} invalid={Boolean(errors.role)} />
          <FieldError message={errors.role} />
        </div>
        <div>
          <Label htmlFor="m-game_mode">Modo de jogo</Label>
          <SimpleSelect id="m-game_mode" className="mt-1.5 w-full" value={f.game_mode} onChange={set("game_mode")} options={MODE_OPTIONS} invalid={Boolean(errors.game_mode)} />
          <FieldError message={errors.game_mode} />
        </div>
        <div>
          <Label htmlFor="m-result">Resultado</Label>
          <SimpleSelect id="m-result" className="mt-1.5 w-full" value={f.result} onChange={set("result")} options={RESULT_OPTIONS} invalid={Boolean(errors.result)} />
          <FieldError message={errors.result} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {numberField("kills", "Abates", "0")}
        {numberField("deaths", "Mortes", "0")}
        {numberField("assists", "Assistências", "0")}
      </div>
      <p className="text-xs text-muted-foreground">
        K/D calculado: <span className="stat-number text-foreground">{kd === null ? "—" : fmtNumber(kd, 2)}</span>
        {d === 0 && kd !== null && " (sem mortes: vale o número de abates)"}
      </p>
      <div className="grid grid-cols-3 gap-4">
        {numberField("headshot_pct", "HS%", "0–100", true)}
        {numberField("acs", "ACS", "0–1000", true)}
        {numberField("adr", "ADR", "0–1000", true)}
      </div>
      <div>
        <Label htmlFor="m-notes">
          Notas<span className="ml-1 font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Textarea id="m-notes" className="mt-1.5" rows={3} maxLength={2000} value={f.notes} onChange={(e) => set("notes")(e.target.value)} />
        <FieldError message={errors.notes} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={save.isPending} onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {match ? "Salvar alterações" : "Salvar partida"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function MatchFormDialog({ open, onOpenChange, match }: { open: boolean; onOpenChange: (open: boolean) => void; match: Match | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{match ? "Editar partida" : "Nova partida"}</DialogTitle>
          <DialogDescription>Informe os números do placar final. O K/D é calculado automaticamente.</DialogDescription>
        </DialogHeader>
        {open && <MatchForm key={match?.id ?? "new"} match={match} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
