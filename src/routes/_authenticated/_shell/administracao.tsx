import { createFileRoute } from "@tanstack/react-router";
import { hasAnyRole } from "@/lib/me";
import { useMe } from "@/hooks/useMe";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/common/PageHeader";
import { UsersPanel } from "@/components/admin/UsersPanel";
import { InvitesPanel } from "@/components/admin/InvitesPanel";
import { AiPolicyPanel } from "@/components/admin/AiPolicyPanel";

export const Route = createFileRoute("/_authenticated/_shell/administracao")({
  head: () => ({
    meta: [
      { title: "Administração — Product Launch Hub" },
      { name: "description", content: "Usuários, papéis, níveis de acesso, convites e política de uso de inteligência artificial." },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const me = useMe();
  // Hiding the screen is a courtesy; the database returns nothing here to anyone but a superadmin.
  if (!hasAnyRole(me, "superadmin")) {
    return (
      <div className="mx-auto mt-12 max-w-md rounded-lg border bg-card p-8 text-center">
        <h1 className="text-lg font-semibold">Área restrita</h1>
        <p className="mt-2 text-sm text-muted-foreground">A administração de usuários e acessos é exclusiva do superadmin.</p>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Administração" description="O superadmin administra contas e acessos, mas não aprova decisões de negócio." />
      <Tabs defaultValue="usuarios">
        <TabsList>
          <TabsTrigger value="usuarios">Usuários</TabsTrigger>
          <TabsTrigger value="convites">Convites</TabsTrigger>
          <TabsTrigger value="ia">Inteligência artificial</TabsTrigger>
        </TabsList>
        <TabsContent value="usuarios" className="rounded-lg border bg-card">
          <UsersPanel />
        </TabsContent>
        <TabsContent value="convites" className="rounded-lg border bg-card">
          <InvitesPanel />
        </TabsContent>
        <TabsContent value="ia" className="rounded-lg border bg-card">
          <AiPolicyPanel />
        </TabsContent>
      </Tabs>
    </>
  );
}
