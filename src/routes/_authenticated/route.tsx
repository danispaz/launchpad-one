import { useState } from "react";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { ShieldOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meQueryOptions } from "@/lib/me";
import { useMe } from "@/hooks/useMe";
import { useIsMobile } from "@/hooks/use-mobile";
import { AppTopBar } from "@/components/layout/AppTopBar";
import { AppSidebar } from "@/components/layout/AppSidebar";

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
  component: AuthenticatedLayout,
});

function PendingAccess() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-lg border bg-card p-8 text-center">
      <ShieldOff className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <h1 className="mt-4 text-lg font-semibold">Acesso ainda não liberado</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Sua conta não tem um papel atribuído. Peça ao administrador do sistema para liberar o seu acesso.
      </p>
    </div>
  );
}

function AuthenticatedLayout() {
  const me = useMe();
  const isMobile = useIsMobile();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <AppTopBar onToggleMenu={() => (isMobile ? setMobileOpen((open) => !open) : setCollapsed((value) => !value))} />
      <div className="flex min-h-screen pt-14">
        {mobileOpen && (
          <button type="button" aria-label="Fechar menu" className="fixed inset-0 top-14 z-20 bg-foreground/30 md:hidden" onClick={() => setMobileOpen(false)} />
        )}
        <AppSidebar collapsed={collapsed} mobileOpen={mobileOpen} onNavigate={() => setMobileOpen(false)} />
        <main className="min-w-0 flex-1 p-4 md:p-6">{me.roles.length === 0 ? <PendingAccess /> : <Outlet />}</main>
      </div>
    </div>
  );
}
