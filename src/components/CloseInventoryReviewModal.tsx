"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Info,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { inventoryApi } from "@/services/inventory-api";
import { formatBRL } from "@/lib/currency";
import { computeCloseReview } from "@/lib/inventory-calculations";
import type { PdfReportFilter } from "@/lib/pdf-report-data";
import type { InventoryDetailDTO } from "@/types/inventory";

interface CloseInventoryReviewModalProps {
  open: boolean;
  inventory: InventoryDetailDTO;
  closingBusy: boolean;
  pdfBusy?: boolean;
  onClose: () => void;
  onConfirmClose: () => Promise<InventoryDetailDTO | null>;
  onDownloadPdf: (
    filter: PdfReportFilter,
    closedInventory: InventoryDetailDTO
  ) => Promise<void>;
}

function SemanticDelta({
  value,
  text,
  pct,
}: {
  value: number;
  text: string;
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
      {text}
      {pctStr}
    </span>
  );
}

/**
 * Conferência Pré-Encerramento em superfície branca única e leitura linear:
 * 1. Faixa de Resumo Comparativo/Consolidado -> 2. Alertas (se houver) ->
 * 3. Lista limpa de conferência -> 4. Rodapé fixo de ação.
 */
export function CloseInventoryReviewModal({
  open,
  inventory,
  closingBusy,
  pdfBusy = false,
  onClose,
  onConfirmClose,
  onDownloadPdf,
}: CloseInventoryReviewModalProps) {
  const [closedResult, setClosedResult] = useState<InventoryDetailDTO | null>(
    null
  );
  const activeInventory = closedResult ?? inventory;

  const review = useMemo(
    () => computeCloseReview(activeInventory.items),
    [activeInventory.items]
  );

  const hasIssues = review.pendingCount > 0 || review.divergentCount > 0;
  const [listMode, setListMode] = useState<"issues" | "all">("issues");
  const isBusy = closingBusy || pdfBusy;

  useEffect(() => {
    if (!open) {
      setClosedResult(null);
      return;
    }
    setListMode(review.hasHistory && hasIssues ? "issues" : "all");
  }, [open, review.hasHistory, hasIssues]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isBusy) onClose();
    };
    document.addEventListener("keydown", handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, isBusy, onClose]);

  const handleConfirm = async () => {
    const closed = await onConfirmClose();
    if (closed) {
      setClosedResult(closed);
    }
  };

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
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px]"
        onClick={() => {
          if (!isBusy) onClose();
        }}
      />

      {closedResult ? (
        <div className="relative z-10 flex w-full max-w-lg flex-col rounded-none bg-white sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-2xl overflow-hidden">
          {/* Cabeçalho pós-encerramento */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
            <div className="min-w-0">
              <h2
                id="review-modal-title"
                className="text-base font-bold text-slate-900 truncate"
              >
                Balanço Encerrado
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {closedResult.name}
              </p>
            </div>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={onClose}
              aria-label="Concluir"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          {/* Corpo de sucesso + emissão imediata do PDF */}
          <div className="px-5 py-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Operação finalizada e congelada com sucesso!
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Gere agora o relatório executivo em PDF com detalhamento item
                  a item, custos, vendas e quadro de conferência.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-slate-200/80 rounded-xl border border-slate-200/80 bg-slate-50/70 text-center tabular-nums">
              <div className="px-3 py-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Contados
                </span>
                <span className="mt-0.5 block text-sm font-bold text-slate-900">
                  {review.totalUnits} un
                </span>
                <span className="text-[11px] text-slate-400">
                  {review.totalItems} SKUs
                </span>
              </div>
              <div className="px-3 py-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Custo Total
                </span>
                <span className="mt-0.5 block text-sm font-bold text-slate-900">
                  {formatBRL(review.totalCost)}
                </span>
              </div>
              <div className="px-3 py-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Venda Potencial
                </span>
                <span className="mt-0.5 block text-sm font-bold text-slate-900">
                  {formatBRL(review.totalSale)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <Button
                variant="primary"
                size="md"
                loading={pdfBusy}
                onClick={() => onDownloadPdf("all", closedResult)}
                className="w-full"
              >
                <FileText className="h-4 w-4" />
                Baixar Relatório PDF Completo
              </Button>

              <div className="flex flex-col gap-2 sm:flex-row">
                {review.hasHistory && hasIssues && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={pdfBusy}
                    onClick={() => onDownloadPdf("divergences", closedResult)}
                    className="flex-1"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    PDF Só Divergências
                  </Button>
                )}

                <a
                  href={inventoryApi.getExportCsvUrl(closedResult.id)}
                  download
                  className="flex-1"
                >
                  <Button variant="secondary" size="sm" className="w-full">
                    <Download className="h-3.5 w-3.5" />
                    Exportar CSV
                  </Button>
                </a>
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200/80 bg-slate-50/50 px-5 py-3">
            <Button
              variant="ghost"
              size="sm"
              disabled={pdfBusy}
              onClick={onClose}
            >
              Concluir
            </Button>
          </div>
        </div>
      ) : (
      <div className="relative z-10 flex h-[100dvh] w-full flex-col bg-white sm:h-auto sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-2xl overflow-hidden">
        {/* 1. Cabeçalho fixo */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h2
              id="review-modal-title"
              className="text-base font-bold text-slate-900 truncate"
            >
              Conferência Pré-Encerramento
            </h2>
            <p className="text-xs text-slate-500 truncate">{inventory.name}</p>
          </div>

          <button
            type="button"
            disabled={closingBusy}
            onClick={onClose}
            aria-label="Fechar conferência"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Corpo rolável contínuo (sem caixas aninhadas) */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {/* 2. Faixa de Resumo */}
          {review.hasHistory ? (
            <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
              <div className="px-4 py-3.5 sm:px-6 space-y-1">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Unidades
                </span>
                <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900 tabular-nums">
                  <span className="font-medium text-slate-400">
                    {review.prevUnits}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                  <span>{review.totalUnits} un</span>
                </p>
                <SemanticDelta
                  value={review.unitsDelta}
                  text={`${review.unitsDelta} un`}
                />
              </div>

              <div className="px-4 py-3.5 sm:px-6 space-y-1">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Custo Total
                </span>
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-900 tabular-nums">
                  <span className="font-medium text-slate-400">
                    {formatBRL(review.prevCost)}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                  <span>{formatBRL(review.totalCost)}</span>
                </p>
                <SemanticDelta
                  value={review.costDelta}
                  text={formatBRL(review.costDelta)}
                  pct={review.costDeltaPct}
                />
              </div>

              <div className="px-4 py-3.5 sm:px-6 space-y-1">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Venda Potencial
                </span>
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-900 tabular-nums">
                  <span className="font-medium text-slate-400">
                    {formatBRL(review.prevSale)}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                  <span>{formatBRL(review.totalSale)}</span>
                </p>
                <SemanticDelta
                  value={review.saleDelta}
                  text={formatBRL(review.saleDelta)}
                />
              </div>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-4 sm:divide-y-0">
                <div className="px-4 py-3.5 sm:px-5">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Estoque
                  </span>
                  <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                    {review.totalUnits} un
                  </p>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {review.totalItems} SKUs
                  </span>
                </div>

                <div className="px-4 py-3.5 sm:px-5">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Custo
                  </span>
                  <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                    {formatBRL(review.totalCost)}
                  </p>
                </div>

                <div className="px-4 py-3.5 sm:px-5">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Venda
                  </span>
                  <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                    {formatBRL(review.totalSale)}
                  </p>
                </div>

                <div className="px-4 py-3.5 sm:px-5">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Lucro Est.
                  </span>
                  <p className="mt-1 text-base font-bold text-emerald-700 tabular-nums">
                    {formatBRL(review.estimatedProfit)}
                  </p>
                  {review.marginPct !== null && (
                    <span className="text-[11px] font-medium text-emerald-600 tabular-nums">
                      {review.marginPct.toFixed(1)}% margem
                    </span>
                  )}
                </div>
              </div>

              {review.categoryBreakdown.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs sm:px-6">
                  {review.categoryBreakdown.map((cat) => (
                    <span
                      key={cat.id}
                      className="inline-flex items-center gap-1.5 tabular-nums text-slate-600"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <strong className="font-medium text-slate-800">
                        {cat.name}
                      </strong>
                      <span className="text-slate-400">
                        {cat.units} un · {formatBRL(cat.totalCost)}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. Alerta discreto (somente quando existem pendências/divergências/sem preço) */}
          {review.hasHistory && hasIssues && (
            <div className="flex items-start gap-2.5 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 sm:px-6">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <p>
                {review.pendingCount > 0 && (
                  <strong>
                    {review.pendingCount}{" "}
                    {review.pendingCount === 1
                      ? "pendente (Qtd = 0)"
                      : "pendentes (Qtd = 0)"}
                  </strong>
                )}
                {review.pendingCount > 0 && review.divergentCount > 0 && " · "}
                {review.divergentCount > 0 && (
                  <strong>
                    {review.divergentCount}{" "}
                    {review.divergentCount === 1
                      ? "item divergente"
                      : "itens divergentes"}
                  </strong>
                )}
                . Revise abaixo ou volte para ajustar antes de encerrar.
              </p>
            </div>
          )}

          {!review.hasHistory &&
            (review.pendingCount > 0 || review.unpricedCount > 0) && (
              <div className="flex items-start gap-2.5 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 sm:px-6">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <p>
                  {review.pendingCount > 0 && (
                    <span>
                      <strong>{review.pendingCount}</strong>{" "}
                      {review.pendingCount === 1
                        ? "item com quantidade 0"
                        : "itens com quantidade 0"}
                    </span>
                  )}
                  {review.pendingCount > 0 && review.unpricedCount > 0 && " · "}
                  {review.unpricedCount > 0 && (
                    <span>
                      <strong>{review.unpricedCount}</strong>{" "}
                      {review.unpricedCount === 1
                        ? "item sem preço (R$ 0,00)"
                        : "itens sem preço (R$ 0,00)"}
                    </span>
                  )}
                  .
                </p>
              </div>
            )}

          {/* 4. Lista de Conferência */}
          <div>
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white/95 px-4 py-2.5 backdrop-blur-xs sm:px-6">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Conferência ({visibleRows.length})
              </span>

              {review.hasHistory && (
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setListMode("issues")}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                      listMode === "issues"
                        ? "bg-white text-slate-900 shadow-2xs font-semibold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Divergentes e Pendentes (
                    {review.pendingCount + review.divergentCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setListMode("all")}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                      listMode === "all"
                        ? "bg-white text-slate-900 shadow-2xs font-semibold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Todos ({review.rows.length})
                  </button>
                </div>
              )}
            </div>

            {visibleRows.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">
                {review.hasHistory
                  ? "Nenhuma divergência ou pendência encontrada."
                  : "Nenhum item registrado nesta sessão."}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visibleRows.map((row) => (
                  <li
                    key={row.item.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {row.item.product.name}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        {row.item.product.category && (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor: row.item.product.category.color,
                              }}
                            />
                            {row.item.product.category.name}
                          </span>
                        )}
                        {row.status === "pending" && (
                          <span className="font-medium text-amber-600">
                            · Pendente
                          </span>
                        )}
                        {row.status === "new" && review.hasHistory && (
                          <span className="text-blue-600 font-medium">
                            · Novo
                          </span>
                        )}
                      </div>
                    </div>

                    {review.hasHistory ? (
                      <div className="flex items-center gap-3 shrink-0 tabular-nums text-xs">
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          {row.item.previousQty !== null ? (
                            <>
                              <span className="text-slate-400">
                                {row.item.previousQty}
                              </span>
                              <ArrowRight className="h-3 w-3 text-slate-300" />
                              <strong className="text-slate-900">
                                {row.item.quantity}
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
                            className={`min-w-[2.2rem] text-right font-semibold ${
                              row.delta > 0 ? "text-blue-600" : "text-rose-600"
                            }`}
                          >
                            {row.delta > 0 ? `+${row.delta}` : row.delta}
                          </span>
                        )}

                        <span
                          className={`min-w-[5.2rem] text-right font-semibold ${
                            row.costImpact > 0
                              ? "text-emerald-700"
                              : row.costImpact < 0
                                ? "text-rose-600"
                                : "text-slate-400"
                          }`}
                        >
                          {row.costImpact > 0 ? "+" : ""}
                          {formatBRL(row.costImpact)}
                        </span>
                      </div>
                    ) : (
                      <div className="text-right shrink-0 tabular-nums">
                        <span className="block text-sm font-semibold text-slate-900">
                          {row.item.quantity} un
                        </span>
                        <span className="block text-xs text-slate-400">
                          {formatBRL(row.lineCost)}
                        </span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Rodapé fixo */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200/80 bg-white px-4 py-3 pb-safe sm:flex-row sm:items-center sm:justify-end sm:px-6">
          <Button
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={closingBusy}
            className="w-full sm:w-auto"
          >
            Voltar e Ajustar
          </Button>
          <Button
            variant="success"
            size="md"
            onClick={handleConfirm}
            loading={closingBusy}
            className="w-full sm:w-auto"
          >
            <CheckCircle2 className="h-4 w-4" />
            Confirmar e Encerrar Balanço
          </Button>
        </div>
      </div>
      )}
    </div>
  );
}
