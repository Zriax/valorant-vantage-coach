import { createFileRoute } from "@tanstack/react-router";

import { PendingPage } from "@/components/app/pending-page";

export const Route = createFileRoute("/_authenticated/app/coach")({
  head: () => ({ meta: [{ title: "AI Coach — THE COACH" }] }),
  component: () => <PendingPage title="AI Coach" description="A conexão com o modelo de IA foi testada; falta a tela de conversa." />,
});
