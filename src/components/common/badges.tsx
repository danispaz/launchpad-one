import { cn } from "@/lib/utils";
import { classificationLabel, HEALTH_LABELS, labelOf } from "@/lib/domain";

const chip = "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium";

export function DemoBadge({ className }: { className?: string }) {
  return <span className={cn(chip, "border border-border bg-muted text-muted-foreground", className)}>Dados demonstrativos</span>;
}

export function ClassificationBadge({ level, className }: { level: number; className?: string }) {
  return (
    <span className={cn(chip, level >= 3 ? "bg-foreground text-background" : "bg-secondary text-secondary-foreground", className)}>
      {classificationLabel(level)}
    </span>
  );
}

const healthClass: Record<string, string> = {
  saudavel: "bg-success text-success-foreground",
  atencao: "bg-warning text-warning-foreground",
  critico: "bg-critical text-critical-foreground",
};

export function HealthBadge({ value }: { value: string }) {
  return <span className={cn(chip, healthClass[value] ?? "bg-muted text-muted-foreground")}>{labelOf(HEALTH_LABELS, value)}</span>;
}

export function PlainBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn(chip, "bg-secondary text-secondary-foreground", className)}>{children}</span>;
}
