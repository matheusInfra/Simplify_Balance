"use client";

import React from "react";
import { Boxes, DollarSign, TrendingUp } from "lucide-react";
import { formatBRL } from "@/lib/currency";
import type { DashboardDataDTO } from "@/types/inventory";

interface DashboardKpisProps {
  selected: NonNullable<DashboardDataDTO["selectedInventory"]>;
}

export function DashboardKpis({ selected }: DashboardKpisProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {/* KPI 1: SKUs + Unidades */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Estoque Contado
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Boxes className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
          {selected.totalUnits}{" "}
          <span className="text-sm font-semibold text-slate-500">unidades</span>
        </p>
        <p className="mt-1 text-xs text-slate-500 tabular-nums">
          <strong className="text-slate-700">{selected.totalItems}</strong>{" "}
          {selected.totalItems === 1 ? "item distinto (SKU)" : "itens distintos (SKUs)"}
        </p>
      </div>

      {/* KPI 2: Patrimônio a Preço de Custo */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Patrimônio (Custo)
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <DollarSign className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
          {formatBRL(selected.totalCost)}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Baseado no snapshot de custo da contagem
        </p>
      </div>

      {/* KPI 3: Potencial de Venda + Lucro Bruto Estimado */}
      <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Potencial (Venda)
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <TrendingUp className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2 text-2xl font-extrabold text-emerald-700 tabular-nums">
          {formatBRL(selected.totalSale)}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500">Lucro bruto est.:</span>
          <span
            className={`rounded-md px-1.5 py-0.5 font-bold tabular-nums ${
              selected.estimatedProfit >= 0
                ? "bg-emerald-50 text-emerald-700"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            {formatBRL(selected.estimatedProfit)}
            {selected.marginPct !== null
              ? ` (${selected.marginPct.toFixed(1)}%)`
              : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
