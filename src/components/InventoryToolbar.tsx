"use client";

import React, { useMemo } from "react";
import { ArrowUpDown, Eye, EyeOff, Filter, Loader2 } from "lucide-react";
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
  pendingSyncCount?: number;
  isClosed?: boolean;
  blindCount?: boolean;
  onToggleBlindCount?: () => void;
}

/**
 * Barra flat de filtros rápidos e ordenação posicionada diretamente acima da lista.
 * Sem container/card extra e sem repetir a contagem total já exibida no cabeçalho.
 */
export function InventoryToolbar({
  items,
  filter,
  onFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  sort,
  onSortChange,
  pendingSyncCount = 0,
  isClosed = false,
  blindCount = false,
  onToggleBlindCount,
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
    <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
      {/* Pílulas de filtro rápido */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
        <button
          type="button"
          onClick={() => onFilterChange("all")}
          className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
            filter === "all"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-200/70"
          }`}
        >
          Todos
        </button>

        <button
          type="button"
          onClick={() => onFilterChange("pending")}
          className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
            filter === "pending"
              ? "bg-amber-600 text-white"
              : pendingCount > 0
                ? "text-amber-800 bg-amber-50 hover:bg-amber-100"
                : "text-slate-500 hover:bg-slate-200/70"
          }`}
        >
          Pendentes ({pendingCount})
        </button>

        {hasHistory && !(blindCount && !isClosed) && (
          <button
            type="button"
            onClick={() => onFilterChange("divergent")}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
              filter === "divergent"
                ? "bg-rose-600 text-white"
                : divergentCount > 0
                  ? "text-rose-700 bg-rose-50 hover:bg-rose-100"
                  : "text-slate-500 hover:bg-slate-200/70"
            }`}
          >
            Divergentes ({divergentCount})
          </button>
        )}

        {hasHistory && !isClosed && onToggleBlindCount && (
          <button
            type="button"
            onClick={onToggleBlindCount}
            title="Contagem cega: oculta o saldo anterior durante a bipagem e revela na conferência final"
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              blindCount
                ? "bg-slate-900 text-white"
                : "text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
            }`}
          >
            {blindCount ? (
              <EyeOff className="h-3 w-3" />
            ) : (
              <Eye className="h-3 w-3" />
            )}
            <span>{blindCount ? "Cega: ON" : "Cega"}</span>
          </button>
        )}

        {pendingSyncCount > 0 && (
          <span className="ml-1 inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-blue-600">
            <Loader2 className="h-3 w-3 animate-spin" />
            Salvando ({pendingSyncCount})
          </span>
        )}
      </div>

      {/* Seletores compactos: Categoria + Ordenação */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <div className="relative">
          <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
          <select
            aria-label="Filtrar por categoria"
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-7 pr-2.5 text-xs font-medium text-slate-700 hover:border-slate-300 focus:border-blue-500 focus:outline-none sm:w-auto"
          >
            <option value="">Categoria</option>
            {availableCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
          <select
            aria-label="Ordenar itens"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as InventorySortMode)}
            className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-7 pr-2.5 text-xs font-medium text-slate-700 hover:border-slate-300 focus:border-blue-500 focus:outline-none sm:w-auto"
          >
            <option value="recent">Últimos bipados</option>
            <option value="value_desc">Maior valor</option>
            <option value="category">Por categoria</option>
            <option value="alpha">A–Z</option>
          </select>
        </div>
      </div>
    </div>
  );
}
