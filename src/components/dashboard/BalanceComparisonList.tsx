"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  GitCompareArrows,
  History,
} from "lucide-react";
import { formatBRL } from "@/lib/currency";
import type {
  BalanceTimelineEntryDTO,
  InventorySummaryDTO,
} from "@/types/inventory";

interface BalanceComparisonListProps {
  timeline: BalanceTimelineEntryDTO[];
  allInventories: InventorySummaryDTO[];
}

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function DeltaBadge({
  value,
  formatted,
  pct,
}: {
  value: number;
  formatted: string;
  pct?: number | null;
}) {
  const isPos = value > 0;
  const isNeg = value < 0;
  const style = isPos
    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : isNeg
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : "bg-slate-100 text-slate-600 border-slate-200";

  const sign = isPos ? "+" : "";
  const pctStr =
    pct !== null && pct !== undefined
      ? ` (${pct > 0 ? "+" : ""}${pct.toFixed(1)}%)`
      : "";

  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-bold tabular-nums ${style}`}
    >
      {sign}
      {formatted}
      {pctStr}
    </span>
  );
}

export function BalanceComparisonList({
  timeline,
  allInventories,
}: BalanceComparisonListProps) {
  const [compareOpen, setCompareOpen] = useState(false);
  const [leftId, setLeftId] = useState<string>(() =>
    timeline.length >= 2 ? timeline[1].id : (allInventories[1]?.id ?? "")
  );
  const [rightId, setRightId] = useState<string>(() =>
    timeline.length >= 1 ? timeline[0].id : (allInventories[0]?.id ?? "")
  );

  const sideBySide = useMemo(() => {
    const a = allInventories.find((i) => i.id === leftId);
    const b = allInventories.find((i) => i.id === rightId);
    if (!a || !b) return null;

    const unitsDelta = b.totalUnits - a.totalUnits;
    const unitsPct = a.totalUnits > 0 ? (unitsDelta / a.totalUnits) * 100 : null;
    const costDelta = Math.round((b.totalCost - a.totalCost) * 100) / 100;
    const costPct = a.totalCost > 0 ? (costDelta / a.totalCost) * 100 : null;
    const saleDelta = Math.round((b.totalSale - a.totalSale) * 100) / 100;
    const salePct = a.totalSale > 0 ? (saleDelta / a.totalSale) * 100 : null;

    return { a, b, unitsDelta, unitsPct, costDelta, costPct, saleDelta, salePct };
  }, [allInventories, leftId, rightId]);

  return (
    <section className="space-y-4">
      {/* Comparativo Lado a Lado (2 inventários quaisquer) */}
      {allInventories.length >= 2 && (
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={() => setCompareOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer sm:px-5"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <GitCompareArrows className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Comparar dois balanços lado a lado
                </h2>
                <p className="text-xs text-slate-500">
                  Escolha qualquer par de sessões para analisar a variação
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-blue-600">
              {compareOpen ? "Recolher" : "Comparar"}
            </span>
          </button>

          {compareOpen && (
            <div className="border-t border-slate-100 p-4 sm:p-5 space-y-4 bg-slate-50/40">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-600">
                    Balanço A (Antes)
                  </label>
                  <select
                    value={leftId}
                    onChange={(e) => setLeftId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {allInventories.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.name} ({formatDate(inv.closedAt ?? inv.createdAt)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-600">
                    Balanço B (Depois)
                  </label>
                  <select
                    value={rightId}
                    onChange={(e) => setRightId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {allInventories.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.name} ({formatDate(inv.closedAt ?? inv.createdAt)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {sideBySide && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Unidades
                    </span>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900 tabular-nums">
                      <span>{sideBySide.a.totalUnits} un</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      <span>{sideBySide.b.totalUnits} un</span>
                    </p>
                    <DeltaBadge
                      value={sideBySide.unitsDelta}
                      formatted={`${sideBySide.unitsDelta} un`}
                      pct={sideBySide.unitsPct}
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Valor em Custo
                    </span>
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-900 tabular-nums">
                      <span>{formatBRL(sideBySide.a.totalCost)}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      <span>{formatBRL(sideBySide.b.totalCost)}</span>
                    </p>
                    <DeltaBadge
                      value={sideBySide.costDelta}
                      formatted={formatBRL(sideBySide.costDelta)}
                      pct={sideBySide.costPct}
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Potencial de Venda
                    </span>
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-900 tabular-nums">
                      <span>{formatBRL(sideBySide.a.totalSale)}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      <span>{formatBRL(sideBySide.b.totalSale)}</span>
                    </p>
                    <DeltaBadge
                      value={sideBySide.saleDelta}
                      formatted={formatBRL(sideBySide.saleDelta)}
                      pct={sideBySide.salePct}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Histórico Cronológico — Antes e Depois */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Histórico de Balanços — Antes e Depois
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            {timeline.length}{" "}
            {timeline.length === 1 ? "finalizado" : "finalizados"}
          </span>
        </div>

        {timeline.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            Finalize pelo menos um inventário para acompanhar a evolução dos
            balanços aqui.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {timeline.map((entry) => (
              <Link
                key={entry.id}
                href={`/inventories/${entry.id}`}
                className="group block py-4 first:pt-2 last:pb-1 hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{formatDate(entry.date)}</span>
                      <span>•</span>
                      <span className="tabular-nums">
                        {entry.totalItems} SKUs
                      </span>
                    </div>
                    <h3 className="mt-0.5 text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                      {entry.name}
                    </h3>
                  </div>

                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-300 group-hover:text-blue-500 transition-colors" />
                </div>

                {entry.previous ? (
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-200/70 space-y-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Unidades (vs. balanço anterior)
                      </span>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 tabular-nums">
                          {entry.previous.totalUnits} un
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <strong className="text-slate-900">
                            {entry.totalUnits} un
                          </strong>
                        </span>
                        <DeltaBadge
                          value={entry.previous.unitsDelta}
                          formatted={`${entry.previous.unitsDelta} un`}
                          pct={entry.previous.unitsDeltaPct}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-200/70 space-y-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Patrimônio Custo (vs. anterior)
                      </span>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 tabular-nums">
                          {formatBRL(entry.previous.totalCost)}
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <strong className="text-slate-900">
                            {formatBRL(entry.totalCost)}
                          </strong>
                        </span>
                        <DeltaBadge
                          value={entry.previous.costDelta}
                          formatted={formatBRL(entry.previous.costDelta)}
                          pct={entry.previous.costDeltaPct}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-500 tabular-nums">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                      Balanço base inicial
                    </span>
                    <span>
                      <strong className="text-slate-800">
                        {entry.totalUnits} un
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      Custo:{" "}
                      <strong className="text-slate-800">
                        {formatBRL(entry.totalCost)}
                      </strong>
                    </span>
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
