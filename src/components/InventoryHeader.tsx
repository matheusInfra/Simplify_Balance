"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Lock,
  LockOpen,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { inventoryApi } from "@/services/inventory-api";
import { formatBRL } from "@/lib/currency";
import type { PdfReportFilter } from "@/lib/pdf-report-data";
import type { InventoryDetailDTO } from "@/types/inventory";

interface InventoryHeaderProps {
  inventory: InventoryDetailDTO;
  isClosed: boolean;
  duplicateBusy: boolean;
  pdfBusy?: boolean;
  showCategories: boolean;
  onToggleCategories: () => void;
  onDuplicate: () => void;
  onDownloadPdf?: (filter: PdfReportFilter) => void;
  onOpenCloseReview: () => void;
  onOpenReopen: () => void;
  onOpenDelete: () => void;
}

/**
 * Cabeçalho flat da área de contagem — fonte única das métricas da sessão
 * (SKUs, unidades e valor de custo) com expansão sob demanda por categoria.
 */
export function InventoryHeader({
  inventory,
  isClosed,
  duplicateBusy,
  pdfBusy = false,
  showCategories,
  onToggleCategories,
  onDuplicate,
  onDownloadPdf,
  onOpenCloseReview,
  onOpenReopen,
  onOpenDelete,
}: InventoryHeaderProps) {
  const hasDivergences = inventory.items.some(
    (it) => it.previousQty !== null && it.quantity !== it.previousQty
  );

  return (
    <header className="border-b border-slate-200/80 pb-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2.5 min-w-0">
          <Link
            href="/"
            aria-label="Voltar para inventários"
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isClosed ? "bg-slate-300" : "bg-emerald-500"
                }`}
              />
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                {inventory.name}
              </h1>
              {isClosed && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  <Lock className="h-3 w-3" />
                  Finalizado
                </span>
              )}
            </div>

            {/* Fonte única de métricas da sessão + toggle progressivo por categoria */}
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
              <span>
                <strong className="font-semibold text-slate-800">
                  {inventory.totalItems}
                </strong>{" "}
                {inventory.totalItems === 1 ? "SKU" : "SKUs"}
              </span>
              <span className="text-slate-300">·</span>
              <span>
                <strong className="font-semibold text-slate-800">
                  {inventory.totalUnits}
                </strong>{" "}
                un
              </span>
              {inventory.totalCost > 0 && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="font-semibold text-slate-800">
                    {formatBRL(inventory.totalCost)}
                  </span>
                </>
              )}

              {inventory.items.length > 0 && (
                <>
                  <span className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={onToggleCategories}
                    aria-expanded={showCategories}
                    className="inline-flex items-center gap-0.5 font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <span>Por categoria</span>
                    {showCategories ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Ações da sessão */}
        <div className="flex flex-wrap items-center gap-1.5 pl-10 sm:pl-0 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            loading={duplicateBusy}
            onClick={onDuplicate}
            title="Criar nova contagem zerada preservando quantidades anteriores"
            className="text-slate-600"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicar
          </Button>

          {isClosed ? (
            <>
              <Button variant="ghost" size="sm" onClick={onOpenReopen}>
                <LockOpen className="h-3.5 w-3.5" />
                Reabrir
              </Button>
              <a href={inventoryApi.getExportCsvUrl(inventory.id)} download>
                <Button variant="secondary" size="sm">
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </Button>
              </a>
              {onDownloadPdf && hasDivergences && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pdfBusy}
                  onClick={() => onDownloadPdf("divergences")}
                  title="Baixar PDF contendo somente itens divergentes e pendentes"
                >
                  <FileText className="h-3.5 w-3.5" />
                  PDF Divergências
                </Button>
              )}
              {onDownloadPdf && (
                <Button
                  size="sm"
                  loading={pdfBusy}
                  onClick={() => onDownloadPdf("all")}
                  title="Baixar Relatório Executivo completo em PDF"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Relatório PDF
                </Button>
              )}
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={onOpenDelete}
                title="Excluir inventário em andamento"
                aria-label="Excluir inventário"
                className="h-9 w-9 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              <Button
                variant="success"
                size="sm"
                onClick={onOpenCloseReview}
                className="flex-1 sm:flex-none"
              >
                <CheckCircle2 className="h-4 w-4" />
                Finalizar
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
