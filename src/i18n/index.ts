import { ptBR, type MessageKey } from "./pt-BR";

export const DEFAULT_LOCALE = "pt-BR";
const dictionaries: Record<string, Record<MessageKey, string>> = { "pt-BR": ptBR };

export function t(key: MessageKey, locale: string = DEFAULT_LOCALE): string {
  const dict = dictionaries[locale] ?? ptBR;
  return dict[key];
}
export type { MessageKey };
