"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  LockOpen,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { inventoryApi } from "@/services/inventory-api";
import { formatBRL } from "@/lib/currency";
import type { InventoryDetailDTO } from "@/types/inventory";

interface InventoryHeaderProps {
  inventory: InventoryDetailDTO;
  isClosed: boolean;
  duplicateBusy: boolean;
  onDuplicate: () => void;
  onOpenCloseReview: () => void;
  onOpenReopen: () => void;
  onOpenDelete: () => void;
}

export function InventoryHeader({
  inventory,
  isClosed,
  duplicateBusy,
  onDuplicate,
  onOpenCloseReview,
  onOpenReopen,
  onOpenDelete,
}: InventoryHeaderProps) {
  return (
    <header className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 min-w-0">
          <Link
            href="/"
            aria-label="Voltar para inventários"
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
                {inventory.name}
              </h1>
              {isClosed ? (
                <Badge variant="neutral">
                  <Lock className="h-3 w-3" />
                  Finalizado
                </Badge>
              ) : (
                <Badge variant="success">Em andamento</Badge>
              )}
            </div>

            <p className="mt-0.5 text-xs font-medium text-slate-500 tabular-nums">
              <strong className="text-slate-800">{inventory.totalItems}</strong>{" "}
              {inventory.totalItems === 1 ? "item" : "itens"} •{" "}
              <strong className="text-blue-700">{inventory.totalUnits}</strong>{" "}
              {inventory.totalUnits === 1 ? "unidade" : "unidades"}
              {inventory.totalCost > 0 && (
                <>
                  {" "}
                  •{" "}
                  <strong className="text-slate-800">
                    {formatBRL(inventory.totalCost)}
                  </strong>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={duplicateBusy}
            onClick={onDuplicate}
            title="Criar nova contagem zerada preservando quantidades anteriores"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicar
          </Button>

          {isClosed ? (
            <>
              <Button variant="secondary" size="sm" onClick={onOpenReopen}>
                <LockOpen className="h-3.5 w-3.5" />
                Reabrir
              </Button>
              <a
                href={inventoryApi.getExportCsvUrl(inventory.id)}
                download
                className="flex-1 sm:flex-none"
              >
                <Button size="sm" className="w-full sm:w-auto">
                  <Download className="h-3.5 w-3.5" />
                  Exportar CSV
                </Button>
              </a>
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
                Finalizar Inventário
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
