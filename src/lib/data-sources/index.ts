// Camada de fontes de dados. Cada fonte de partidas é um módulo isolado: para ligar uma nova
// (por exemplo a API oficial da Riot), basta implementar a função de servidor correspondente
// e mudar o status aqui.
export type DataSourceId = "manual" | "file_import" | "tracker_manual" | "henrikdev" | "riot_api";

export interface DataSourceInfo {
  id: DataSourceId;
  name: string;
  description: string;
  official: boolean;
  /** enabled = em uso; needs_key = depende de chave no projeto; disabled = aguardando aprovação externa. */
  status: "enabled" | "needs_key" | "disabled";
  note?: string;
}

export const DATA_SOURCES: DataSourceInfo[] = [
  {
    id: "manual",
    name: "Entrada manual",
    description: "Você digita cada partida no Histórico de Partidas.",
    official: true,
    status: "enabled",
  },
  {
    id: "file_import",
    name: "Importação CSV / JSON",
    description: "Envie um arquivo com várias partidas, revise e confirme antes de salvar.",
    official: true,
    status: "enabled",
  },
  {
    id: "tracker_manual",
    name: "Tracker.gg (consulta e digitação)",
    description: "Abra seu perfil público no Tracker.gg e registre os números de carreira que você vê lá.",
    official: true,
    status: "enabled",
    note: "O Tracker.gg bloqueia leitura automática dos perfis, então não há busca automática.",
  },
  {
    id: "henrikdev",
    name: "HenrikDev API (não oficial)",
    description: "Busca suas partidas recentes pelo Riot ID cadastrado.",
    official: false,
    status: "needs_key",
    note: "Serviço de terceiros, não oficial e não feito para produção: pode ficar indisponível ou mudar sem aviso.",
  },
  {
    id: "riot_api",
    name: "API oficial da Riot",
    description: "Login pela Riot (Riot Sign On) e histórico de partidas direto da fonte.",
    official: true,
    status: "disabled",
    note: "Desligada até a Riot aprovar a chave de produção e o cliente de login deste produto.",
  },
];
