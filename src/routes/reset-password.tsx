import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AuthLayout } from "@/components/app/auth-layout";
import { FieldError, LoadingBlock } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { passwordSchema } from "@/lib/schemas";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — THE COACH" },
      { name: "description", content: "Defina uma nova senha para sua conta no THE COACH." },
      { property: "og:title", content: "Nova senha — THE COACH" },
      { property: "og:description", content: "Defina uma nova senha para sua conta no THE COACH." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const isRecoveryLink = window.location.hash.includes("type=recovery") || window.location.search.includes("code=");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (session && isRecoveryLink)) setState("ready");
    });
    const timer = window.setTimeout(() => {
      void supabase.auth.getSession().then(({ data: s }) => {
        setState((prev) => (prev === "ready" ? prev : s.session && isRecoveryLink ? "ready" : "invalid"));
      });
    }, 1500);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) next.password = parsed.error.issues[0]?.message ?? "Senha inválida";
    if (password !== confirm) next.confirm = "As senhas não são iguais";
    setErrors(next);
    if (next.password || next.confirm) return;
    setPending(true);
    const { error } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (error) {
      setErrors({ form: `Não foi possível salvar a nova senha: ${error.message}` });
      return;
    }
    toast.success("Senha atualizada!");
    await navigate({ to: "/app/dashboard", replace: true });
  }

  return (
    <AuthLayout title="Definir nova senha" description="Escolha uma senha nova para sua conta.">
      {state === "checking" && <LoadingBlock label="Validando o link…" className="py-6" />}
      {state === "invalid" && (
        <div className="text-center">
          <p className="text-sm text-muted-foreground">Este link de recuperação é inválido ou já expirou.</p>
          <Button asChild variant="outline" className="mt-5 w-full">
            <Link to="/forgot-password">Pedir um novo link</Link>
          </Button>
        </div>
      )}
      {state === "ready" && (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <Label htmlFor="password">Nova senha</Label>
            <Input id="password" type="password" className="mt-1.5" autoComplete="new-password" value={password} aria-invalid={Boolean(errors.password)} onChange={(e) => setPassword(e.target.value)} />
            <FieldError message={errors.password} />
          </div>
          <div>
            <Label htmlFor="confirm">Repita a nova senha</Label>
            <Input id="confirm" type="password" className="mt-1.5" autoComplete="new-password" value={confirm} aria-invalid={Boolean(errors.confirm)} onChange={(e) => setConfirm(e.target.value)} />
            <FieldError message={errors.confirm} />
          </div>
          {errors.form && (
            <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errors.form}
            </div>
          )}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Salvar nova senha
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
