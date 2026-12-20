import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthLayout } from "@/components/app/auth-layout";
import { FieldError } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { emailSchema } from "@/lib/schemas";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Recuperar senha — THE COACH" },
      { name: "description", content: "Receba um link por e-mail para criar uma nova senha no THE COACH." },
      { property: "og:title", content: "Recuperar senha — THE COACH" },
      { property: "og:description", content: "Receba um link por e-mail para criar uma nova senha no THE COACH." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "E-mail inválido");
      return;
    }
    setError(undefined);
    setPending(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setPending(false);
    if (err) {
      setError(
        err.message.toLowerCase().includes("rate limit")
          ? "Muitas tentativas. Aguarde alguns minutos e tente de novo."
          : `Não foi possível enviar o e-mail: ${err.message}`,
      );
      return;
    }
    setSent(true);
  }

  return (
    <AuthLayout
      title="Recuperar senha"
      description="Informe seu e-mail e enviaremos um link para criar uma nova senha."
      footer={
        <Link to="/auth" className="hover:text-foreground">
          Voltar para o login
        </Link>
      }
    >
      {sent ? (
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
            <MailCheck className="size-6" />
          </div>
          <p className="text-sm text-muted-foreground">
            Se existir uma conta com <span className="font-medium text-foreground">{email.trim()}</span>, o link de recuperação
            chegará em instantes. Confira também a caixa de spam.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" className="mt-1.5" autoComplete="email" value={email} aria-invalid={Boolean(error)} onChange={(e) => setEmail(e.target.value)} />
            <FieldError message={error} />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Enviar link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
