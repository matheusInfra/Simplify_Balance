"use client";

import React, { useMemo } from "react";
import { ArrowUpDown, Filter } from "lucide-react";
import type {
  InventoryFilterMode,
  InventoryItemDTO,
  InventorySortMode,
} from "@/types/inventory";

interface InventoryToolbarProps {
  items: InventoryItemDTO[];
  filter: InventoryFilterMode;
  onFilterChange: (filter: InventoryFilterMode) => void;
  categoryFilter: string;
  onCategoryFilterChange: (categoryId: string) => void;
  sort: InventorySortMode;
  onSortChange: (sort: InventorySortMode) => void;
}

/**
 * Barra compacta de Filtros Rápidos e Ordenação logo acima da lista de itens contados.
 */
export function InventoryToolbar({
  items,
  filter,
  onFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  sort,
  onSortChange,
}: InventoryToolbarProps) {
  const { hasHistory, pendingCount, divergentCount, availableCategories } =
    useMemo(() => {
      let hasHist = false;
      let pending = 0;
      let divergent = 0;
      let hasUncategorized = false;
      const catMap = new Map<string, { id: string; name: string }>();

      for (const item of items) {
        if (item.previousQty !== null) {
          hasHist = true;
          if (item.quantity !== item.previousQty) {
            divergent += 1;
          }
        }
        if (item.quantity === 0) {
          pending += 1;
        }
        if (item.product.category) {
          catMap.set(item.product.category.id, {
            id: item.product.category.id,
            name: item.product.category.name,
          });
        } else {
          hasUncategorized = true;
        }
      }

      const cats = Array.from(catMap.values()).sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR")
      );
      if (hasUncategorized) {
        cats.push({ id: "uncategorized", name: "Sem categoria" });
      }

      return {
        hasHistory: hasHist,
        pendingCount: pending,
        divergentCount: divergent,
        availableCategories: cats,
      };
    }, [items]);

  if (items.length === 0) return null;

  return (
    <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs">
      {/* Pílulas de Filtro Rápido com scroll horizontal no mobile */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => onFilterChange("all")}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            filter === "all"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Todos ({items.length})
        </button>

        <button
          type="button"
          onClick={() => onFilterChange("pending")}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            filter === "pending"
              ? "bg-amber-600 text-white"
              : pendingCount > 0
                ? "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                : "bg-slate-100 text-slate-500 hover:bg-slate-200"
          }`}
        >
          Pendentes ({pendingCount})
        </button>

        {hasHistory && (
          <button
            type="button"
            onClick={() => onFilterChange("divergent")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === "divergent"
                ? "bg-rose-600 text-white"
                : divergentCount > 0
                  ? "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                  : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}
          >
            Divergentes ({divergentCount})
          </button>
        )}
      </div>

      {/* Seletores compactos: Categoria + Ordenação */}
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <select
            aria-label="Filtrar por categoria"
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-8 pr-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="">Todas categorias</option>
            {availableCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <select
            aria-label="Ordenar itens"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as InventorySortMode)}
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-8 pr-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="recent">Últimos bipados</option>
            <option value="value_desc">Maior valor total</option>
            <option value="category">Por categoria</option>
            <option value="alpha">A–Z</option>
          </select>
        </div>
      </div>
    </div>
  );
}
