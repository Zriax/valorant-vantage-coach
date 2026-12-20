import { createFileRoute } from "@tanstack/react-router";

import { PendingPage } from "@/components/app/pending-page";

export const Route = createFileRoute("/_authenticated/app/training")({
  head: () => ({ meta: [{ title: "Planos de Treino — THE COACH" }] }),
  component: () => <PendingPage title="Planos de Treino" description="As tabelas de planos, exercícios e sessões já existem; falta a tela." />,
});
