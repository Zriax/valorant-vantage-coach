import { createFileRoute } from "@tanstack/react-router";

import { PendingPage } from "@/components/app/pending-page";

export const Route = createFileRoute("/_authenticated/app/vod")({
  head: () => ({ meta: [{ title: "VOD Review — THE COACH" }] }),
  component: () => <PendingPage title="VOD Review" description="O armazenamento privado de vídeos já existe; falta a tela de envio e revisão." />,
});
