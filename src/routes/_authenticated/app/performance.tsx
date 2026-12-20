import { createFileRoute } from "@tanstack/react-router";

import { PendingPage } from "@/components/app/pending-page";

export const Route = createFileRoute("/_authenticated/app/performance")({
  head: () => ({ meta: [{ title: "Desempenho — THE COACH" }] }),
  component: () => <PendingPage title="Desempenho" description="Os cálculos por mapa, agente e tendência já existem; falta a tela com os gráficos." />,
});
