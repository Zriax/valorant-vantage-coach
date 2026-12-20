// Dicionário de textos compartilhados. Para adicionar outro idioma, crie um arquivo com as
// mesmas chaves e registre em ./index.ts.
export const ptBR = {
  "app.name": "THE COACH",
  "app.tagline": "Your Personal Valorant Performance Coach",
  "nav.dashboard": "Dashboard",
  "nav.performance": "Desempenho",
  "nav.matches": "Histórico de Partidas",
  "nav.analyst": "AI Analyst",
  "nav.coach": "AI Coach",
  "nav.training": "Planos de Treino",
  "nav.vod": "VOD Review",
  "nav.settings": "Perfil e Configurações",
  "common.save": "Salvar",
  "common.cancel": "Cancelar",
  "common.delete": "Excluir",
  "common.edit": "Editar",
  "common.retry": "Tentar novamente",
  "common.loading": "Carregando…",
  "common.signOut": "Sair",
  "common.confirm": "Confirmar",
  "common.back": "Voltar",
  "error.generic": "Algo deu errado. Tente novamente.",
  "error.load": "Não foi possível carregar os dados.",
} as const;

export type MessageKey = keyof typeof ptBR;
