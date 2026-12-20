import { useRouteContext } from "@tanstack/react-router";

/** Usuário logado. Só pode ser usado em páginas dentro da área protegida. */
export function useUser(): { id: string; email: string } {
  return useRouteContext({ from: "/_authenticated" }).user;
}
