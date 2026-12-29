"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Copy } from "lucide-react";
import { formatBRL } from "@/lib/currency";
import type { InventorySummaryDTO } from "@/types/inventory";

interface InventoryCardProps {
  inventory: InventorySummaryDTO;
  duplicating?: boolean;
  onDuplicate?: (inventory: InventorySummaryDTO) => void;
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

/**
 * Linha limpa de inventário (sem card-dentro-de-card nem badges redundantes).
 * Pensada para compor listas divididas por `divide-y`.
 */
export function InventoryCard({
  inventory,
  duplicating = false,
  onDuplicate,
}: InventoryCardProps) {
  const isOpen = inventory.status === "OPEN";

  return (
    <div className="group flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/80 sm:px-5">
      <Link
        href={`/inventories/${inventory.id}`}
        className="min-w-0 flex-1 space-y-1 focus:outline-none"
      >
        {/* Linha 1: Indicador semântico + Nome + Data */}
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${
              isOpen ? "bg-emerald-500" : "bg-slate-300"
            }`}
          />
          <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors sm:text-[15px]">
            {inventory.name}
          </h3>
          <span className="hidden shrink-0 text-xs text-slate-400 sm:inline">
            · {formatDate(inventory.closedAt ?? inventory.createdAt)}
          </span>
        </div>

        {/* Linha 2: Métricas enxutas e alinhadas */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-4 text-xs text-slate-500 tabular-nums">
          <span className="sm:hidden text-slate-400">
            {formatDate(inventory.closedAt ?? inventory.createdAt)} ·
          </span>
          <span>
            <strong className="font-semibold text-slate-700">
              {inventory.totalItems}
            </strong>{" "}
            {inventory.totalItems === 1 ? "SKU" : "SKUs"}
          </span>
          <span className="text-slate-300">·</span>
          <span>
            <strong className="font-semibold text-slate-700">
              {inventory.totalUnits}
            </strong>{" "}
            un
          </span>
          {inventory.totalCost > 0 && (
            <>
              <span className="text-slate-300">·</span>
              <span className="font-medium text-slate-700">
                {formatBRL(inventory.totalCost)}
              </span>
            </>
          )}
        </div>
      </Link>

      {/* Ações discretas à direita */}
      <div className="flex items-center gap-1 shrink-0">
        {onDuplicate && (
          <button
            type="button"
            disabled={duplicating}
            onClick={() => onDuplicate(inventory)}
            title="Duplicar como nova contagem zerada"
            aria-label={`Duplicar ${inventory.name}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {duplicating ? "Duplicando..." : "Duplicar"}
            </span>
          </button>
        )}

        <Link
          href={`/inventories/${inventory.id}`}
          aria-label={`Abrir ${inventory.name}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors group-hover:text-slate-600"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
