import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meQueryOptions } from "@/lib/me";
import { useMe } from "@/hooks/useMe";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated")({
  // The session lives in the browser, so this gate cannot run on the server.
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    // An account with a verified authenticator must finish the second step before entering.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") throw redirect({ to: "/auth" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(meQueryOptions),
  component: AuthenticatedGate,
});

function PendingAccess() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md rounded-lg border bg-card p-8 text-center">
        <ShieldOff className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <h1 className="mt-4 text-lg font-semibold">Acesso ainda não liberado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sua conta não tem um papel atribuído. Peça ao administrador do sistema para liberar o seu acesso.
        </p>
        <Button variant="outline" className="mt-6" onClick={() => void handleSignOut()}>
          Sair
        </Button>
      </div>
    </div>
  );
}

/** Signed-in area: the hub itself, and the account/administration pages inside `_shell`. */
function AuthenticatedGate() {
  const me = useMe();
  return me.roles.length === 0 ? <PendingAccess /> : <Outlet />;
}
