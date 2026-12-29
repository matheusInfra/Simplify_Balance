"use client";

import React, { useMemo } from "react";
import { formatBRL } from "@/lib/currency";
import type { InventoryItemDTO } from "@/types/inventory";

interface CategorySummaryAccordionProps {
  open: boolean;
  items: InventoryItemDTO[];
  totalCost: number;
  totalSale: number;
}

/**
 * Painel sob demanda (Progressive Disclosure) com a distribuição por categoria.
 * Só ocupa espaço na tela quando o usuário clica em "Por categoria" no cabeçalho.
 */
export function CategorySummaryAccordion({
  open,
  items,
  totalCost,
  totalSale,
}: CategorySummaryAccordionProps) {
  const grouped = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        color: string;
        units: number;
        cost: number;
      }
    >();

    let totalUnits = 0;
    for (const item of items) {
      totalUnits += item.quantity;
      const catId = item.product.category?.id ?? "uncategorized";
      const catName = item.product.category?.name ?? "Sem categoria";
      const catColor = item.product.category?.color ?? "#64748b";

      const curr = map.get(catId) ?? {
        id: catId,
        name: catName,
        color: catColor,
        units: 0,
        cost: 0,
      };
      curr.units += item.quantity;
      curr.cost += item.quantity * item.unitCost;
      map.set(catId, curr);
    }

    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        pct: totalUnits > 0 ? Math.round((entry.units / totalUnits) * 100) : 0,
      }))
      .sort((a, b) => b.cost - a.cost || b.units - a.units);
  }, [items]);

  if (!open || items.length === 0) return null;

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 space-y-3">
      <div className="space-y-2.5">
        {grouped.map((cat) => (
          <div key={cat.id} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="truncate font-medium text-slate-800">
                  {cat.name}
                </span>
                <span className="shrink-0 text-slate-400 tabular-nums">
                  {cat.units} un · {cat.pct}%
                </span>
              </div>
              <span className="shrink-0 font-semibold text-slate-800 tabular-nums">
                {formatBRL(cat.cost)}
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(cat.pct, 2)}%`,
                  backgroundColor: cat.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {totalSale > 0 && (
        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500 tabular-nums">
          <span>
            Potencial de venda:{" "}
            <strong className="font-semibold text-emerald-700">
              {formatBRL(totalSale)}
            </strong>
          </span>
          <span>
            Lucro est.:{" "}
            <strong className="font-semibold text-slate-800">
              {formatBRL(totalSale - totalCost)}
            </strong>
          </span>
        </div>
      )}
    </section>
  );
}
