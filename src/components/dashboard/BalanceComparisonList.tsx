"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  ChevronRight,
  GitCompareArrows,
} from "lucide-react";
import { formatBRL } from "@/lib/currency";
import { computeSideBySideComparison } from "@/lib/inventory-calculations";
import type {
  BalanceTimelineEntryDTO,
  InventorySummaryDTO,
} from "@/types/inventory";

interface BalanceComparisonListProps {
  timeline: BalanceTimelineEntryDTO[];
  /** Apenas balanços encerrados (CLOSED) podem ser comparados lado a lado */
  closedInventories: InventorySummaryDTO[];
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

function InlineDelta({
  value,
  formatted,
  pct,
}: {
  value: number;
  formatted: string;
  pct?: number | null;
}) {
  const color =
    value > 0
      ? "text-emerald-600"
      : value < 0
        ? "text-rose-600"
        : "text-slate-400";
  const sign = value > 0 ? "+" : "";
  const pctStr =
    pct !== null && pct !== undefined
      ? ` (${pct > 0 ? "+" : ""}${pct.toFixed(1)}%)`
      : "";

  return (
    <span className={`text-xs font-semibold tabular-nums ${color}`}>
      {sign}
      {formatted}
      {pctStr}
    </span>
  );
}

/**
 * Histórico analítico limpo (Antes vs. Depois) exclusivamente entre balanços CLOSED.
 * Garante seleção mutuamente exclusiva (nunca permite comparar o mesmo balanço consigo mesmo),
 * oferece inversão rápida em 1 clique e alerta caso a ordem cronológica esteja invertida.
 */
export function BalanceComparisonList({
  timeline,
  closedInventories,
}: BalanceComparisonListProps) {
  const [compareOpen, setCompareOpen] = useState(false);
  const [leftId, setLeftId] = useState<string>(() =>
    closedInventories.length >= 2 ? closedInventories[1].id : ""
  );
  const [rightId, setRightId] = useState<string>(() =>
    closedInventories.length >= 1 ? closedInventories[0].id : ""
  );

  // Sincronização defensiva: garante 2 IDs válidos e distintos caso a lista mude
  useEffect(() => {
    if (closedInventories.length < 2) {
      setLeftId("");
      setRightId(closedInventories[0]?.id ?? "");
      return;
    }

    const validIds = new Set(closedInventories.map((i) => i.id));
    const nextRight = validIds.has(rightId)
      ? rightId
      : closedInventories[0].id;
    let nextLeft = validIds.has(leftId) ? leftId : closedInventories[1].id;

    if (nextLeft === nextRight) {
      const alternative = closedInventories.find((i) => i.id !== nextRight);
      nextLeft = alternative?.id ?? "";
    }

    if (nextLeft !== leftId) setLeftId(nextLeft);
    if (nextRight !== rightId) setRightId(nextRight);
  }, [closedInventories, leftId, rightId]);

  const sideBySide = useMemo(() => {
    const a = closedInventories.find((i) => i.id === leftId);
    const b = closedInventories.find((i) => i.id === rightId);
    return computeSideBySideComparison(a, b);
  }, [closedInventories, leftId, rightId]);

  const canCompare = closedInventories.length >= 2;

  function handleSelectLeft(nextId: string) {
    if (nextId === rightId) return;
    setLeftId(nextId);
  }

  function handleSelectRight(nextId: string) {
    if (nextId === leftId) return;
    setRightId(nextId);
  }

  function handleSwap() {
    setLeftId(rightId);
    setRightId(leftId);
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Histórico de Balanços
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">
            {timeline.length}
          </span>
        </div>

        {canCompare ? (
          <button
            type="button"
            onClick={() => setCompareOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            {compareOpen ? "Fechar comparador" : "Comparar dois balanços"}
          </button>
        ) : (
          timeline.length === 1 && (
            <span className="text-[11px] text-slate-400">
              Finalize mais 1 balanço para comparar períodos
            </span>
          )
        )}
      </div>

      {/* Comparador sob demanda (somente balanços CLOSED e distintos) */}
      {compareOpen && canCompare && (
        <div className="border-b border-slate-200/80 bg-slate-50/60">
          <div className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1 min-w-0">
              <label
                htmlFor="compare-left"
                className="block text-[11px] font-medium uppercase tracking-wider text-slate-400"
              >
                Antes (Finalizado)
              </label>
              <select
                id="compare-left"
                value={leftId}
                onChange={(e) => handleSelectLeft(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {closedInventories.map((inv) => {
                  const takenByRight = inv.id === rightId;
                  return (
                    <option
                      key={inv.id}
                      value={inv.id}
                      disabled={takenByRight}
                    >
                      {inv.name} ({formatDate(inv.closedAt ?? inv.createdAt)})
                      {takenByRight ? " — selecionado em Depois" : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwap}
              title="Inverter Antes e Depois"
              aria-label="Inverter balanços comparados"
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer sm:self-auto"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span className="sm:hidden">Inverter</span>
            </button>

            <div className="flex-1 space-y-1 min-w-0">
              <label
                htmlFor="compare-right"
                className="block text-[11px] font-medium uppercase tracking-wider text-slate-400"
              >
                Depois (Finalizado)
              </label>
              <select
                id="compare-right"
                value={rightId}
                onChange={(e) => handleSelectRight(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {closedInventories.map((inv) => {
                  const takenByLeft = inv.id === leftId;
                  return (
                    <option key={inv.id} value={inv.id} disabled={takenByLeft}>
                      {inv.name} ({formatDate(inv.closedAt ?? inv.createdAt)})
                      {takenByLeft ? " — selecionado em Antes" : ""}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {sideBySide?.isChronologicallyInverted && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/80 bg-amber-50/80 px-5 py-2 text-xs text-amber-900">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                O balanço em <strong>Antes</strong> é mais recente que o de{" "}
                <strong>Depois</strong>.
              </span>
              <button
                type="button"
                onClick={handleSwap}
                className="font-semibold text-amber-800 underline hover:text-amber-950 cursor-pointer"
              >
                Inverter ordem
              </button>
            </div>
          )}

          {sideBySide && (
            <div className="grid grid-cols-1 divide-y divide-slate-200/70 border-t border-slate-200/70 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
              <div className="px-5 py-3 space-y-0.5">
                <span className="text-[11px] text-slate-400">Unidades</span>
                <p className="flex items-center gap-1 text-xs font-semibold text-slate-800 tabular-nums">
                  <span>{sideBySide.a.totalUnits}</span>
                  <ArrowRight className="h-3 w-3 text-slate-400" />
                  <span>{sideBySide.b.totalUnits} un</span>
                </p>
                <InlineDelta
                  value={sideBySide.unitsDelta}
                  formatted={`${sideBySide.unitsDelta} un`}
                  pct={sideBySide.unitsPct}
                />
              </div>

              <div className="px-5 py-3 space-y-0.5">
                <span className="text-[11px] text-slate-400">Custo</span>
                <p className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-800 tabular-nums">
                  <span>{formatBRL(sideBySide.a.totalCost)}</span>
                  <ArrowRight className="h-3 w-3 text-slate-400" />
                  <span>{formatBRL(sideBySide.b.totalCost)}</span>
                </p>
                <InlineDelta
                  value={sideBySide.costDelta}
                  formatted={formatBRL(sideBySide.costDelta)}
                  pct={sideBySide.costPct}
                />
              </div>

              <div className="px-5 py-3 space-y-0.5">
                <span className="text-[11px] text-slate-400">Venda</span>
                <p className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-800 tabular-nums">
                  <span>{formatBRL(sideBySide.a.totalSale)}</span>
                  <ArrowRight className="h-3 w-3 text-slate-400" />
                  <span>{formatBRL(sideBySide.b.totalSale)}</span>
                </p>
                <InlineDelta
                  value={sideBySide.saleDelta}
                  formatted={formatBRL(sideBySide.saleDelta)}
                  pct={sideBySide.salePct}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Lista analítica limpa */}
      {timeline.length === 0 ? (
        <p className="py-10 text-center text-xs text-slate-400">
          Finalize pelo menos um inventário para acompanhar a evolução aqui.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {timeline.map((entry) => (
            <Link
              key={entry.id}
              href={`/inventories/${entry.id}`}
              className="group flex flex-col gap-2 px-5 py-3.5 hover:bg-slate-50/80 transition-colors sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                  {entry.name}
                </p>
                <p className="text-xs text-slate-400 tabular-nums">
                  {formatDate(entry.date)} · {entry.totalItems} SKUs
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end sm:gap-6 shrink-0">
                <div className="space-y-0.5 sm:text-right">
                  <p className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 tabular-nums">
                    {entry.previous ? (
                      <>
                        <span className="text-slate-400">
                          {entry.previous.totalUnits}
                        </span>
                        <ArrowRight className="h-3 w-3 text-slate-300" />
                        <strong className="font-semibold text-slate-900">
                          {entry.totalUnits} un
                        </strong>
                      </>
                    ) : (
                      <strong className="font-semibold text-slate-900">
                        {entry.totalUnits} un
                      </strong>
                    )}
                  </p>
                  <div className="block">
                    {entry.previous ? (
                      <InlineDelta
                        value={entry.previous.unitsDelta}
                        formatted={`${entry.previous.unitsDelta} un`}
                      />
                    ) : (
                      <span className="text-[11px] text-slate-400">Base</span>
                    )}
                  </div>
                </div>

                <div className="space-y-0.5 text-right min-w-[7.5rem]">
                  <p className="inline-flex items-center justify-end gap-1 text-xs font-medium text-slate-700 tabular-nums">
                    {entry.previous ? (
                      <>
                        <span className="hidden text-slate-400 md:inline">
                          {formatBRL(entry.previous.totalCost)}
                        </span>
                        <ArrowRight className="hidden h-3 w-3 text-slate-300 md:inline" />
                        <strong className="font-semibold text-slate-900">
                          {formatBRL(entry.totalCost)}
                        </strong>
                      </>
                    ) : (
                      <strong className="font-semibold text-slate-900">
                        {formatBRL(entry.totalCost)}
                      </strong>
                    )}
                  </p>
                  <div className="block">
                    {entry.previous ? (
                      <InlineDelta
                        value={entry.previous.costDelta}
                        formatted={formatBRL(entry.previous.costDelta)}
                        pct={entry.previous.costDeltaPct}
                      />
                    ) : (
                      <span className="text-[11px] text-slate-400">Custo</span>
                    )}
                  </div>
                </div>

                <ChevronRight className="hidden h-4 w-4 text-slate-300 group-hover:text-slate-600 sm:block" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
