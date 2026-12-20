import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AuthLayout } from "@/components/app/auth-layout";
import { FieldError } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { emailSchema, passwordSchema } from "@/lib/schemas";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — THE COACH" },
      { name: "description", content: "Entre ou crie sua conta no THE COACH para acompanhar seu desempenho no Valorant." },
      { property: "og:title", content: "Entrar — THE COACH" },
      { property: "og:description", content: "Entre ou crie sua conta no THE COACH para acompanhar seu desempenho no Valorant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (m.includes("user already registered")) return "Já existe uma conta com este e-mail. Use a aba Entrar.";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (m.includes("password") && (m.includes("weak") || m.includes("pwned") || m.includes("leaked")))
    return "Esta senha é fraca ou apareceu em vazamentos. Escolha outra.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Sem conexão com o servidor. Verifique sua internet.";
  return message;
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [pending, setPending] = useState(false);
  const [confirmSentTo, setConfirmSentTo] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/app/dashboard", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) next.email = parsedEmail.error.issues[0]?.message ?? "E-mail inválido";
    if (mode === "signup") {
      const parsedPassword = passwordSchema.safeParse(password);
      if (!parsedPassword.success) next.password = parsedPassword.error.issues[0]?.message ?? "Senha inválida";
    } else if (!password) next.password = "Informe sua senha";
    setErrors(next);
    if (!parsedEmail.success || next.password) return;

    setPending(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: parsedEmail.data, password });
        if (error) throw error;
        toast.success("Bem-vindo de volta!");
        await navigate({ to: "/app/dashboard", replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: parsedEmail.data,
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim().slice(0, 60) } },
        });
        if (error) throw error;
        if (data.session) {
          toast.success("Conta criada!");
          await navigate({ to: "/onboarding", replace: true });
        } else {
          setConfirmSentTo(parsedEmail.data);
        }
      }
    } catch (err) {
      setErrors({ form: translateAuthError(err instanceof Error ? err.message : "Não foi possível concluir. Tente novamente.") });
    } finally {
      setPending(false);
    }
  }

  if (confirmSentTo) {
    return (
      <AuthLayout title="Confirme seu e-mail" description="Falta só um passo para ativar sua conta.">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
            <MailCheck className="size-6" />
          </div>
          <p className="text-sm text-muted-foreground">
            Enviamos um link de confirmação para <span className="font-medium text-foreground">{confirmSentTo}</span>. Abra o
            e-mail, clique no link e depois entre com sua senha.
          </p>
          <Button
            variant="outline"
            className="mt-6 w-full"
            onClick={() => {
              setConfirmSentTo(null);
              setMode("login");
              setPassword("");
            }}
          >
            Ir para o login
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={mode === "login" ? "Entrar na sua conta" : "Criar sua conta"}
      description={mode === "login" ? "Acesse seu painel de desempenho." : "Leva menos de um minuto. Depois você configura seu perfil de jogador."}
      footer={
        <Link to="/" className="hover:text-foreground">
          Voltar para o início
        </Link>
      }
    >
      <Tabs
        value={mode}
        onValueChange={(v) => {
          setMode(v === "signup" ? "signup" : "login");
          setErrors({});
        }}
      >
        <TabsList className="mb-5 grid w-full grid-cols-2">
          <TabsTrigger value="login">Entrar</TabsTrigger>
          <TabsTrigger value="signup">Criar conta</TabsTrigger>
        </TabsList>
      </Tabs>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {mode === "signup" && (
          <div>
            <Label htmlFor="name">Como quer ser chamado (opcional)</Label>
            <Input id="name" className="mt-1.5" value={name} maxLength={60} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        <div>
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            className="mt-1.5"
            value={email}
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            onChange={(e) => setEmail(e.target.value)}
          />
          <FieldError message={errors.email} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Senha</Label>
            {mode === "login" && (
              <Link to="/forgot-password" className="text-xs text-primary hover:underline">
                Esqueci minha senha
              </Link>
            )}
          </div>
          <Input
            id="password"
            type="password"
            className="mt-1.5"
            value={password}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            aria-invalid={Boolean(errors.password)}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === "signup" && !errors.password && <p className="mt-1 text-xs text-muted-foreground">Mínimo de 8 caracteres.</p>}
          <FieldError message={errors.password} />
        </div>
        {errors.form && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errors.form}
          </div>
        )}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {mode === "login" ? "Entrar" : "Criar conta"}
        </Button>
        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
          Nunca pedimos sua senha da Riot. O THE COACH usa apenas uma conta própria.
        </p>
      </form>
    </AuthLayout>
  );
}
