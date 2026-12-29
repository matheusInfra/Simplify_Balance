"use client";

import React from "react";
import { PieChart } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { formatBRL } from "@/lib/currency";
import type { CategoryDistributionDTO } from "@/types/inventory";

interface CategoryDistributionProps {
  categories: CategoryDistributionDTO[];
}

export function CategoryDistribution({
  categories,
}: CategoryDistributionProps) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <PieChart className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Distribuição por Categoria
          </h2>
        </div>
        <span className="text-xs text-slate-400">
          {categories.length}{" "}
          {categories.length === 1 ? "categoria" : "categorias"}
        </span>
      </div>

      {categories.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">
          Nenhum item contado neste inventário.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {categories.map((cat) => (
            <div key={cat.id} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge color={cat.color}>{cat.name}</Badge>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {cat.units} un • {cat.percentage.toFixed(1)}%
                  </span>
                </div>

                <div className="text-right tabular-nums">
                  <span className="text-sm font-bold text-slate-900">
                    {formatBRL(cat.totalCost)}
                  </span>
                  <span className="ml-1.5 text-[11px] text-slate-400">
                    ({cat.skus} {cat.skus === 1 ? "SKU" : "SKUs"})
                  </span>
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(cat.percentage, 2)}%`,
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
