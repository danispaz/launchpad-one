import { useState } from "react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useIsMobile } from "@/hooks/use-mobile";
import { AppTopBar } from "@/components/layout/AppTopBar";
import { AppSidebar } from "@/components/layout/AppSidebar";

// Frame of the account and administration pages; the hub has its own frame.
export const Route = createFileRoute("/_authenticated/_shell")({
  component: ShellLayout,
});

function ShellLayout() {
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
        <main className="min-w-0 flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
