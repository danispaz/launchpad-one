import type { ProductWithUnit } from "@/lib/products";

/** Portfolio filters kept in the address so a filtered view can be shared and reloaded. */
export interface PortfolioSearch {
  q?: string;
  bu?: string;
  owner?: string;
  stage?: string;
  priority?: string;
  health?: string;
  novo?: string;
}

const KEYS = ["q", "bu", "owner", "stage", "priority", "health"] as const;
export type PortfolioFilterKey = (typeof KEYS)[number];

export function parsePortfolioSearch(search: Record<string, unknown>): PortfolioSearch {
  const result: PortfolioSearch = {};
  for (const key of KEYS) {
    const value = search[key];
    if (typeof value === "string" && value) result[key] = value;
  }
  if (search["novo"] === "1" || search["novo"] === 1) result.novo = "1";
  return result;
}

export function hasActiveFilters(search: PortfolioSearch): boolean {
  return KEYS.some((key) => Boolean(search[key]));
}

export function filterProducts(products: ProductWithUnit[], search: PortfolioSearch): ProductWithUnit[] {
  const term = (search.q ?? "").toLocaleLowerCase("pt-BR");
  return products.filter(
    (p) =>
      (!search.bu || p.business_unit_id === search.bu) &&
      (!search.owner || p.owner_display === search.owner) &&
      (!search.stage || p.lifecycle_stage === search.stage) &&
      (!search.priority || p.priority === search.priority) &&
      (!search.health || p.health === search.health) &&
      (!term ||
        [p.name, p.short_name ?? "", p.business_units?.name ?? "", p.owner_display ?? "", p.category]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(term)),
  );
}
