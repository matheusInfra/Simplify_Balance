"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, PieChart } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { formatBRL } from "@/lib/currency";
import type { InventoryItemDTO } from "@/types/inventory";

interface CategorySummaryAccordionProps {
  items: InventoryItemDTO[];
  totalCost: number;
  totalSale: number;
}

/**
 * Painel recolhível/expansível no topo da tela de contagem exibindo
 * o valor total acumulado da sessão e os totais agrupados por categoria.
 */
export function CategorySummaryAccordion({
  items,
  totalCost,
  totalSale,
}: CategorySummaryAccordionProps) {
  const [expanded, setExpanded] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        color: string;
        skus: number;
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
        skus: 0,
        units: 0,
        cost: 0,
      };
      curr.skus += 1;
      curr.units += item.quantity;
      curr.cost += item.quantity * item.unitCost;
      map.set(catId, curr);
    }

    const list = Array.from(map.values())
      .map((entry) => ({
        ...entry,
        pct: totalUnits > 0 ? Math.round((entry.units / totalUnits) * 100) : 0,
      }))
      .sort((a, b) => b.cost - a.cost || b.units - a.units);

    return list;
  }, [items]);

  if (items.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <PieChart className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-800">
              Resumo da Sessão ({grouped.length}{" "}
              {grouped.length === 1 ? "categoria" : "categorias"})
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums truncate">
              Custo:{" "}
              <strong className="text-slate-900">{formatBRL(totalCost)}</strong>
              {totalSale > 0 && (
                <>
                  {" "}
                  • Venda:{" "}
                  <strong className="text-emerald-700">
                    {formatBRL(totalSale)}
                  </strong>
                </>
              )}
            </p>
          </div>
        </div>

        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400">
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-4 py-3 space-y-2.5 bg-slate-50/40">
          {grouped.map((cat) => (
            <div key={cat.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge color={cat.color} className="py-0 text-[11px]">
                    {cat.name}
                  </Badge>
                  <span className="text-slate-500 tabular-nums">
                    {cat.units} un ({cat.pct}%)
                  </span>
                </div>
                <span className="font-bold text-slate-800 tabular-nums shrink-0">
                  {formatBRL(cat.cost)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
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
      )}
    </section>
  );
}
