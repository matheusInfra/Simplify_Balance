"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Info,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { formatBRL } from "@/lib/currency";
import { computeCloseReview } from "@/lib/inventory-calculations";
import type { InventoryDetailDTO } from "@/types/inventory";

interface CloseInventoryReviewModalProps {
  open: boolean;
  inventory: InventoryDetailDTO;
  closingBusy: boolean;
  onClose: () => void;
  onConfirmClose: () => Promise<void>;
}

function DeltaPill({
  value,
  text,
  pct,
}: {
  value: number;
  text: string;
  pct?: number | null;
}) {
  const cls =
    value > 0
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : value < 0
        ? "bg-rose-50 text-rose-700 border-rose-200"
        : "bg-slate-100 text-slate-600 border-slate-200";
  const sign = value > 0 ? "+" : "";
  const pctStr =
    pct !== null && pct !== undefined
      ? ` (${pct > 0 ? "+" : ""}${pct.toFixed(1)}%)`
      : "";
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-bold tabular-nums ${cls}`}
    >
      {sign}
      {text}
      {pctStr}
    </span>
  );
}

/**
 * Tela/Modal de Conferência Pré-Encerramento (full-screen no mobile, modal largo no desktop).
 * - Cenário A (com previousQty): comparativo Antes vs. Depois, alertas de pendentes/divergentes e toggle de conferência.
 * - Cenário B (balanço único): resumo consolidado, mini-resumo por categoria, alertas informativos e lista completa.
 */
export function CloseInventoryReviewModal({
  open,
  inventory,
  closingBusy,
  onClose,
  onConfirmClose,
}: CloseInventoryReviewModalProps) {
  const review = useMemo(
    () => computeCloseReview(inventory.items),
    [inventory.items]
  );

  const hasIssues = review.pendingCount > 0 || review.divergentCount > 0;
  const [listMode, setListMode] = useState<"issues" | "all">("issues");

  useEffect(() => {
    if (!open) return;
    setListMode(review.hasHistory && hasIssues ? "issues" : "all");
  }, [open, review.hasHistory, hasIssues]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !closingBusy) onClose();
    };
    document.addEventListener("keydown", handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, closingBusy, onClose]);

  const visibleRows = useMemo(() => {
    if (!review.hasHistory || listMode === "all") {
      return review.rows;
    }
    return review.rows.filter(
      (r) => r.status === "pending" || r.status === "divergent"
    );
  }, [review, listMode]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px]"
        onClick={() => {
          if (!closingBusy) onClose();
        }}
      />

      <div className="relative z-10 flex h-[100dvh] w-full flex-col bg-slate-50 sm:h-auto sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-2xl overflow-hidden">
        {/* Header fixo */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="review-modal-title"
                className="text-base font-bold text-slate-900 sm:text-lg truncate"
              >
                Conferência Pré-Encerramento
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {inventory.name} — revise os números antes de travar o balanço.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={closingBusy}
            onClick={onClose}
            aria-label="Fechar conferência"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 sm:px-6">
          {review.hasHistory ? (
            /* === CENÁRIO A: BALANÇO COM HISTÓRICO (previousQty) === */
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Unidades Totais
                  </span>
                  <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900 tabular-nums">
                    <span className="text-slate-500">{review.prevUnits}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span>{review.totalUnits} un</span>
                  </p>
                  <DeltaPill
                    value={review.unitsDelta}
                    text={`${review.unitsDelta} un`}
                  />
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Valor em Custo
                  </span>
                  <p className="flex flex-wrap items-center gap-1 text-sm font-bold text-slate-900 tabular-nums">
                    <span className="text-slate-500">
                      {formatBRL(review.prevCost)}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span>{formatBRL(review.totalCost)}</span>
                  </p>
                  <DeltaPill
                    value={review.costDelta}
                    text={formatBRL(review.costDelta)}
                    pct={review.costDeltaPct}
                  />
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Valor em Venda
                  </span>
                  <p className="flex flex-wrap items-center gap-1 text-sm font-bold text-slate-900 tabular-nums">
                    <span className="text-slate-500">
                      {formatBRL(review.prevSale)}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span className="text-emerald-700">
                      {formatBRL(review.totalSale)}
                    </span>
                  </p>
                  <DeltaPill
                    value={review.saleDelta}
                    text={formatBRL(review.saleDelta)}
                  />
                </div>
              </div>

              {/* Alertas de Atenção (não bloqueantes) */}
              {hasIssues ? (
                <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <p className="leading-relaxed">
                    Atenção antes de encerrar:{" "}
                    {review.pendingCount > 0 && (
                      <strong>
                        {review.pendingCount}{" "}
                        {review.pendingCount === 1
                          ? "item pendente (Qtd = 0)"
                          : "itens pendentes (Qtd = 0)"}
                      </strong>
                    )}
                    {review.pendingCount > 0 && review.divergentCount > 0 && " e "}
                    {review.divergentCount > 0 && (
                      <strong>
                        {review.divergentCount}{" "}
                        {review.divergentCount === 1
                          ? "item com divergência"
                          : "itens com divergência"}
                      </strong>
                    )}
                    . Você pode voltar para ajustar ou confirmar mesmo assim.
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Todos os itens batem com o balanço anterior e não há itens
                    pendentes.
                  </span>
                </div>
              )}

              {/* Lista de Conferência com Toggle */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Lista de Conferência ({visibleRows.length})
                  </span>
                  <div className="inline-flex rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setListMode("issues")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        listMode === "issues"
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Divergentes e Pendentes (
                      {review.pendingCount + review.divergentCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setListMode("all")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        listMode === "all"
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Todos ({review.rows.length})
                    </button>
                  </div>
                </div>

                {visibleRows.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Nenhum item divergente ou pendente encontrado.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {visibleRows.map((row) => (
                      <li
                        key={row.item.id}
                        className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {row.item.product.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {row.item.product.category ? (
                              <Badge
                                color={row.item.product.category.color}
                                className="py-0 text-[10px]"
                              >
                                {row.item.product.category.name}
                              </Badge>
                            ) : (
                              <Badge
                                variant="neutral"
                                className="py-0 text-[10px]"
                              >
                                Sem categoria
                              </Badge>
                            )}
                            {row.status === "pending" && (
                              <Badge variant="warning" className="py-0 text-[10px]">
                                Pendente
                              </Badge>
                            )}
                            {row.status === "new" && (
                              <Badge variant="neutral" className="py-0 text-[10px]">
                                Novo item
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 tabular-nums">
                            {row.item.previousQty !== null ? (
                              <>
                                <span className="text-slate-400">
                                  {row.item.previousQty}
                                </span>
                                <ArrowRight className="h-3 w-3 text-slate-400" />
                                <strong className="text-slate-900">
                                  {row.item.quantity} un
                                </strong>
                              </>
                            ) : (
                              <strong className="text-slate-900">
                                {row.item.quantity} un
                              </strong>
                            )}
                          </span>

                          {row.delta !== null && row.delta !== 0 && (
                            <span
                              className={`min-w-[2.5rem] rounded-md px-1.5 py-0.5 text-center text-xs font-bold tabular-nums ${
                                row.delta > 0
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {row.delta > 0 ? `+${row.delta}` : row.delta}
                            </span>
                          )}

                          <span
                            className={`min-w-[5.5rem] text-right text-xs font-bold tabular-nums ${
                              row.costImpact > 0
                                ? "text-emerald-700"
                                : row.costImpact < 0
                                  ? "text-rose-700"
                                  : "text-slate-500"
                            }`}
                          >
                            {row.costImpact > 0 ? "+" : ""}
                            {formatBRL(row.costImpact)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            /* === CENÁRIO B: BALANÇO ÚNICO (sem previousQty) === */
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    SKUs / Unids
                  </span>
                  <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">
                    {review.totalUnits} un
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {review.totalItems} SKUs
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Custo Total
                  </span>
                  <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatBRL(review.totalCost)}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Venda Potencial
                  </span>
                  <p className="mt-1 text-lg font-extrabold text-emerald-700 tabular-nums">
                    {formatBRL(review.totalSale)}
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                    Lucro Bruto Est.
                  </span>
                  <p className="mt-1 text-lg font-extrabold text-emerald-800 tabular-nums">
                    {formatBRL(review.estimatedProfit)}
                  </p>
                  {review.marginPct !== null && (
                    <p className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                      Margem {review.marginPct.toFixed(1)}%
                    </p>
                  )}
                </div>
              </div>

              {/* Mini-resumo por categoria */}
              {review.categoryBreakdown.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Resumo por Categoria
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {review.categoryBreakdown.map((cat) => (
                      <div
                        key={cat.id}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-semibold text-slate-800">
                          {cat.name}
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {cat.units} un • {formatBRL(cat.totalCost)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Alertas Informativos (não bloqueantes) */}
              {(review.pendingCount > 0 || review.unpricedCount > 0) && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <div className="space-y-0.5">
                    {review.pendingCount > 0 && (
                      <p>
                        Existem{" "}
                        <strong>
                          {review.pendingCount}{" "}
                          {review.pendingCount === 1
                            ? "item com quantidade zerada"
                            : "itens com quantidade zerada"}
                        </strong>
                        .
                      </p>
                    )}
                    {review.unpricedCount > 0 && (
                      <p>
                        <strong>
                          {review.unpricedCount}{" "}
                          {review.unpricedCount === 1
                            ? "item está"
                            : "itens estão"}
                        </strong>{" "}
                        sem preço de custo ou venda preenchido (R$ 0,00).
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Lista completa */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-100 px-4 py-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Itens Contados ({review.rows.length})
                  </span>
                </div>

                {review.rows.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Nenhum item registrado nesta sessão.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {review.rows.map((row) => (
                      <li
                        key={row.item.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {row.item.product.name}
                          </p>
                          <div className="mt-0.5">
                            {row.item.product.category ? (
                              <Badge
                                color={row.item.product.category.color}
                                className="py-0 text-[10px]"
                              >
                                {row.item.product.category.name}
                              </Badge>
                            ) : (
                              <Badge
                                variant="neutral"
                                className="py-0 text-[10px]"
                              >
                                Sem categoria
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0 tabular-nums">
                          <p className="text-sm font-bold text-slate-900">
                            {row.item.quantity} un
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatBRL(row.lineCost)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>

        {/* Rodapé Fixo */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-3.5 pb-safe sm:flex-row sm:items-center sm:justify-end sm:px-6">
          <Button
            variant="secondary"
            size="lg"
            onClick={onClose}
            disabled={closingBusy}
            className="w-full sm:w-auto"
          >
            Voltar e Ajustar
          </Button>
          <Button
            variant="success"
            size="lg"
            onClick={onConfirmClose}
            loading={closingBusy}
            className="w-full sm:w-auto"
          >
            <CheckCircle2 className="h-5 w-5" />
            Confirmar e Encerrar Balanço
          </Button>
        </div>
      </div>
    </div>
  );
}
