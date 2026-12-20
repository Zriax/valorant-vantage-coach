import { createFileRoute } from "@tanstack/react-router";

import { PendingPage } from "@/components/app/pending-page";

export const Route = createFileRoute("/_authenticated/app/settings")({
  head: () => ({ meta: [{ title: "Perfil e Configurações — THE COACH" }] }),
  component: () => <PendingPage title="Perfil e Configurações" description="Seu perfil foi salvo no onboarding; falta a tela para editá-lo." />,
});
