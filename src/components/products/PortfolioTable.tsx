import { Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import type { ProductWithUnit } from "@/lib/products";
import { filterProducts, hasActiveFilters, type PortfolioFilterKey, type PortfolioSearch } from "@/lib/portfolio-filters";
import { CATEGORY_LABELS, formatDate, HEALTH_LABELS, labelOf, PRIORITY_LABELS, STAGE_LABELS } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NativeSelect } from "@/components/common/fields";
import { ClassificationBadge, HealthBadge, PlainBadge } from "@/components/common/badges";

export interface PortfolioTableProps {
  products: ProductWithUnit[];
  search: PortfolioSearch;
  onFilterChange: (key: PortfolioFilterKey, value: string) => void;
  onClear: () => void;
}

export function ProductMark({ product }: { product: Pick<ProductWithUnit, "name" | "short_name"> }) {
  const initials = (product.short_name || product.name).split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return (
    <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-foreground text-[10px] font-semibold text-background">
      {initials}
    </span>
  );
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (value: string) => void }) {
  return (
    <NativeSelect aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="h-8 w-auto min-w-32 text-xs">
      <option value="">{label}</option>
      {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </NativeSelect>
  );
}

export function PortfolioTable({ products, search, onFilterChange, onClear }: PortfolioTableProps) {
  const rows = filterProducts(products, search);
  const units = new Map(products.flatMap((p) => (p.business_unit_id && p.business_units ? [[p.business_unit_id, p.business_units.name] as [string, string]] : [])));
  const owners = [...new Set(products.flatMap((p) => (p.owner_display ? [p.owner_display] : [])))].sort();

  return (
    <div className="rounded-lg border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <label className="relative">
          <span className="sr-only">Buscar produto</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={search.q ?? ""}
            onChange={(event) => onFilterChange("q", event.target.value)}
            placeholder="Buscar produto…"
            className="h-8 w-48 rounded-md border border-input bg-card pl-8 pr-2 text-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <FilterSelect label="Unidade" value={search.bu ?? ""} options={[...units.entries()]} onChange={(v) => onFilterChange("bu", v)} />
        <FilterSelect label="Responsável" value={search.owner ?? ""} options={owners.map((o) => [o, o])} onChange={(v) => onFilterChange("owner", v)} />
        <FilterSelect label="Estágio" value={search.stage ?? ""} options={Object.entries(STAGE_LABELS)} onChange={(v) => onFilterChange("stage", v)} />
        <FilterSelect label="Prioridade" value={search.priority ?? ""} options={Object.entries(PRIORITY_LABELS)} onChange={(v) => onFilterChange("priority", v)} />
        <FilterSelect label="Status" value={search.health ?? ""} options={Object.entries(HEALTH_LABELS)} onChange={(v) => onFilterChange("health", v)} />
        {hasActiveFilters(search) && (
          <Button variant="ghost" size="sm" onClick={onClear} className="h-8 text-xs">
            <X className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Limpar filtros
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted-foreground">
          {products.length === 0 ? "Nenhum produto disponível para o seu acesso." : "Nenhum produto corresponde aos filtros."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <Table className="text-[13px]">
            <TableHeader>
              <TableRow>
                <TableHead>Produto</TableHead>
                <TableHead>Unidade de negócio</TableHead>
                <TableHead>Responsável</TableHead>
                <TableHead>Estágio</TableHead>
                <TableHead>Saúde</TableHead>
                <TableHead>Prioridade</TableHead>
                <TableHead>Lançamento</TableHead>
                <TableHead>Classificação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="min-w-64 py-2">
                    <div className="flex items-center gap-2.5">
                      <ProductMark product={p} />
                      <div className="min-w-0">
                        <Link to="/produtos/$id" params={{ id: p.id }} className="font-medium text-foreground underline-offset-2 hover:text-primary hover:underline">
                          {p.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {labelOf(CATEGORY_LABELS, p.category)}
                          {p.is_demo && <span className="ml-1.5 rounded bg-muted px-1 text-[10px] font-semibold tracking-wide">DEMO</span>}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{p.business_units?.name ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{p.owner_display ?? "—"}</TableCell>
                  <TableCell><PlainBadge>{labelOf(STAGE_LABELS, p.lifecycle_stage)}</PlainBadge></TableCell>
                  <TableCell><HealthBadge value={p.health} /></TableCell>
                  <TableCell>{labelOf(PRIORITY_LABELS, p.priority)}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">{formatDate(p.launch_date)}</TableCell>
                  <TableCell><ClassificationBadge level={p.classification} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
