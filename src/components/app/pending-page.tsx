import { Construction } from "lucide-react";

import { PageHeader, Panel } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/states";

/** Tela ainda não construída. Mostra isso com clareza em vez de fingir que funciona. */
export function PendingPage({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader eyebrow="Em construção" title={title} />
      <Panel>
        <EmptyState icon={Construction} title="Esta tela ainda não foi construída" description={description} />
      </Panel>
    </>
  );
}
