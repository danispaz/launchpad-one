import { Logo } from "@/components/layout/Logo";

export function AuthCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex h-14 items-center gap-2.5 bg-topbar px-4 text-topbar-foreground">
        <Logo />
        <span className="text-sm font-semibold">Product Launch Hub</span>
        <span className="hidden text-topbar-muted sm:inline">|</span>
        <span className="hidden text-sm text-topbar-muted sm:inline">Central de Produtos</span>
      </header>
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-lg border bg-card p-6">
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          <div className="mt-5">{children}</div>
        </div>
      </main>
    </div>
  );
}
