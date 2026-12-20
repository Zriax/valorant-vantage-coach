import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/app/app-shell";
import { useUser } from "@/hooks/use-user";
import { fetchAccount, fetchProfile, qk } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/app")({
  beforeLoad: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData({
      queryKey: qk.profile(context.user.id),
      queryFn: () => fetchProfile(context.user.id),
    });
    if (!profile.onboarding_completed) throw redirect({ to: "/onboarding" });
  },
  component: AppLayout,
});

function AppLayout() {
  const user = useUser();
  const account = useQuery({ queryKey: qk.account(user.id), queryFn: () => fetchAccount(user.id) });
  const riotId = account.data ? `${account.data.riot_name}#${account.data.riot_tag}` : null;
  return (
    <AppShell email={user.email} riotId={riotId}>
      <Outlet />
    </AppShell>
  );
}
