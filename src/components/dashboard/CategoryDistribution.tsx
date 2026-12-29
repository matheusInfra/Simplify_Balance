"use client";

import React from "react";
import { formatBRL } from "@/lib/currency";
import type { CategoryDistributionDTO } from "@/types/inventory";

interface CategoryDistributionProps {
  categories: CategoryDistributionDTO[];
}

export function CategoryDistribution({
  categories,
}: CategoryDistributionProps) {
  return (
    <section className="rounded-xl border border-slate-200/80 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
        <h2 className="text-sm font-semibold text-slate-900">
          Distribuição por Categoria
        </h2>
        <span className="text-xs text-slate-400 tabular-nums">
          {categories.length}
        </span>
      </div>

      {categories.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-400">
          Nenhum item contado neste inventário.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {categories.map((cat) => (
            <div key={cat.id} className="px-5 py-3 space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate text-sm font-medium text-slate-800">
                    {cat.name}
                  </span>
                  <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                    {cat.units} un · {cat.percentage.toFixed(1)}%
                  </span>
                </div>

                <span className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">
                  {formatBRL(cat.totalCost)}
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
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
