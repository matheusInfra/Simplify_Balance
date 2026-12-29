"use client";

import React from "react";
import { formatBRL } from "@/lib/currency";
import type { DashboardDataDTO } from "@/types/inventory";

interface DashboardKpisProps {
  selected: NonNullable<DashboardDataDTO["selectedInventory"]>;
}

/**
 * Faixa unificada de KPIs (sem caixas decorativas de ícones nem textos redundantes).
 */
export function DashboardKpis({ selected }: DashboardKpisProps) {
  return (
    <section className="grid grid-cols-1 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
      <div className="px-5 py-4">
        <span className="text-xs font-medium text-slate-500">
          Estoque contado
        </span>
        <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {selected.totalUnits}{" "}
          <span className="text-sm font-medium text-slate-400">un</span>
        </p>
        <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
          {selected.totalItems} {selected.totalItems === 1 ? "SKU" : "SKUs"}
        </p>
      </div>

      <div className="px-5 py-4">
        <span className="text-xs font-medium text-slate-500">
          Patrimônio (Custo)
        </span>
        <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {formatBRL(selected.totalCost)}
        </p>
      </div>

      <div className="px-5 py-4">
        <span className="text-xs font-medium text-slate-500">
          Potencial (Venda)
        </span>
        <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {formatBRL(selected.totalSale)}
        </p>
        <p className="mt-0.5 text-xs tabular-nums">
          <span className="text-slate-400">Lucro est. </span>
          <span
            className={`font-semibold ${
              selected.estimatedProfit >= 0
                ? "text-emerald-600"
                : "text-rose-600"
            }`}
          >
            {formatBRL(selected.estimatedProfit)}
            {selected.marginPct !== null
              ? ` · ${selected.marginPct.toFixed(1)}%`
              : ""}
          </span>
        </p>
      </div>
    </section>
  );
}
