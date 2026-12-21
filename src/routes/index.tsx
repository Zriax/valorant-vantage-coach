import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Bot, BrainCircuit, Dumbbell, FileUp, Lock, ShieldCheck, RefreshCw, Swords } from "lucide-react";

import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "THE COACH — Your Personal Valorant Performance Coach" },
      {
        name: "description",
        content: "Registre suas partidas de Valorant, receba análises de IA baseadas nos seus números reais e treine com um plano personalizado.",
      },
      { property: "og:title", content: "THE COACH — Your Personal Valorant Performance Coach" },
      {
        property: "og:description",
        content: "Registre suas partidas de Valorant, receba análises de IA baseadas nos seus números reais e treine com um plano personalizado.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Swords, title: "Histórico de partidas", text: "Registre cada partida com mapa, agente, K/D/A, HS%, ACS e ADR. Filtre, ordene e edite quando quiser." },
  { icon: BarChart3, title: "Desempenho real", text: "Gráficos de K/D, taxa de vitória e headshot calculados só com o que você salvou. Nada de números inventados." },
  { icon: BrainCircuit, title: "AI Analyst", text: "Um relatório que separa fato medido, observação estatística, interpretação e recomendação." },
  { icon: Bot, title: "AI Coach", text: "Converse com um treinador que conhece seu perfil, seus relatórios e seu histórico de treino." },
  { icon: Dumbbell, title: "Planos de treino", text: "Monte rotinas com exercícios, cronômetro, pausa e retomada, e acompanhe a semana no calendário." },
  { icon: RefreshCw, title: "Partidas automáticas", text: "Sincronize suas partidas recentes pelo Riot ID, sem digitar nada, e veja os números atualizados." },
];

const PRINCIPLES = [
  { icon: Lock, title: "Seus dados são só seus", text: "Cada conta é isolada. Ninguém vê partidas, relatórios ou treinos de outro jogador." },
  { icon: FileUp, title: "Entrada flexível", text: "Digite, importe CSV ou JSON com pré-visualização, ou sincronize as partidas recentes pelo seu Riot ID." },
  { icon: ShieldCheck, title: "Análise depois do jogo", text: "Sem overlays, sem leitura de memória, sem vantagem em tempo real. Só revisão e treino." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo compact />
          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/auth">Entrar</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/auth">Criar conta</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="grid-backdrop border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <div className="eyebrow mb-5 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-primary">
              Your Personal Valorant Performance Coach
            </div>
            <h1 className="max-w-3xl text-4xl font-bold leading-[1.08] sm:text-6xl">
              Entenda seu jogo. <span className="text-gradient">Treine com método.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
              O THE COACH transforma suas partidas de Valorant em análise e plano de treino. Um analista de IA estuda seus números; um
              treinador de IA diz o que fazer com eles.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="shadow-glow">
                <Link to="/auth">
                  Começar agora
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#recursos">Ver recursos</a>
              </Button>
            </div>
          </div>
        </section>

        <section id="recursos" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="eyebrow text-primary">Recursos</div>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Tudo em um painel só</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="panel p-5 transition-colors hover:border-primary/40">
                <div className="flex size-9 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
                  <f.icon className="size-4" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-3">
            {PRINCIPLES.map((p) => (
              <div key={p.title}>
                <p.icon className="size-5 text-primary" />
                <h3 className="mt-3 text-base font-semibold">{p.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-20">
          <h2 className="text-2xl font-semibold sm:text-3xl">Pronto para evoluir com dados de verdade?</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">Crie sua conta, configure seu perfil em sete perguntas e registre sua primeira partida.</p>
          <Button asChild size="lg" className="mt-7">
            <Link to="/auth">
              Criar conta gratuita
              <ArrowRight />
            </Link>
          </Button>
        </section>
      </main>

      <footer className="border-t border-border px-4 py-6 text-center text-[11px] leading-relaxed text-muted-foreground sm:px-6">
        THE COACH não é endossado pela Riot Games e não reflete as opiniões da Riot Games ou de qualquer pessoa oficialmente envolvida na
        produção ou gestão de propriedades da Riot Games. VALORANT e Riot Games são marcas registradas da Riot Games, Inc.
      </footer>
    </div>
  );
}
