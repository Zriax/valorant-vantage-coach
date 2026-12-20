import { createFileRoute } from "@tanstack/react-router";

import { PendingPage } from "@/components/app/pending-page";

export const Route = createFileRoute("/_authenticated/app/analyst")({
  head: () => ({ meta: [{ title: "AI Analyst — THE COACH" }] }),
  component: () => <PendingPage title="AI Analyst" description="A conexão com o modelo de IA foi testada; falta a geração e a exibição dos relatórios." />,
});
