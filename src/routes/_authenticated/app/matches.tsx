import { createFileRoute } from "@tanstack/react-router";

import { PendingPage } from "@/components/app/pending-page";

export const Route = createFileRoute("/_authenticated/app/matches")({
  validateSearch: (s: Record<string, unknown>): { new?: boolean } => (s["new"] === true || s["new"] === "true" ? { new: true } : {}),
  head: () => ({ meta: [{ title: "Histórico de Partidas — THE COACH" }] }),
  component: () => <PendingPage title="Histórico de Partidas" description="O banco de dados, a importação CSV/JSON e a sincronização pela HenrikDev já estão prontos no servidor; falta a tela para usá-los." />,
});
