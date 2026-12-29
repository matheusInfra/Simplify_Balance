"use client";

import React from "react";
import { formatBRL } from "@/lib/currency";
import { getItemDivergenceInfo } from "@/lib/inventory-calculations";
import type { InventoryItemDTO } from "@/types/inventory";

interface CountedItemCardProps {
  item: InventoryItemDTO;
  readOnly?: boolean;
  blindMode?: boolean;
  highlighted?: boolean;
  onSelect?: (item: InventoryItemDTO) => void;
}

/**
 * Linha limpa de item contado (máx. 2 linhas, sem bordas/cards repetidos).
 * Esquerda: Nome + metadado discreto (ponto da categoria · código · subtotal).
 * Direita: Quantidade em destaque (`tabular-nums`) + indicador sutil de divergência.
 */
export function CountedItemCard({
  item,
  readOnly = false,
  blindMode = false,
  highlighted = false,
  onSelect,
}: CountedItemCardProps) {
  const { product } = item;
  const lineCost = item.quantity * item.unitCost;
  const hasPrev = item.previousQty !== null && item.previousQty !== undefined;
  const divergence = getItemDivergenceInfo(item);
  const code = product.ean ?? product.internalCode;

  const content = (
    <div
      className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
        highlighted
          ? "bg-emerald-50/80"
          : readOnly
            ? ""
            : "hover:bg-slate-50/80 active:bg-slate-100/80"
      }`}
    >
      {/* Esquerda: 2 linhas limpas */}
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="truncate text-sm font-medium text-slate-900">
          {product.name}
        </p>

        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-400">
          {product.category && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: product.category.color }}
              />
              <span className="truncate max-w-[120px]">
                {product.category.name}
              </span>
            </span>
          )}

          {code && (
            <>
              {product.category && <span className="text-slate-300">·</span>}
              <span className="font-mono text-[11px]">{code}</span>
            </>
          )}

          {lineCost > 0 && (
            <>
              {(product.category || code) && (
                <span className="text-slate-300">·</span>
              )}
              <span className="tabular-nums text-slate-500">
                {formatBRL(lineCost)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Direita: Quantidade em destaque + indicador sutil de divergência */}
      <div className="flex flex-col items-end shrink-0 pl-2">
        <div className="flex items-baseline gap-1">
          <span
            className={`text-xl font-bold leading-none tabular-nums ${
              highlighted
                ? "text-emerald-700"
                : item.quantity === 0
                  ? "text-slate-400"
                  : "text-slate-900"
            }`}
          >
            {item.quantity}
          </span>
          <span className="text-[11px] text-slate-400">un</span>
        </div>

        {hasPrev && !blindMode && (
          <div className="mt-1 flex items-center gap-1 text-[11px] tabular-nums">
            <span className="text-slate-400">Ant {item.previousQty}</span>
            <span className="text-slate-300">·</span>
            {divergence.status === "pending" && (
              <span className="font-semibold text-amber-600">Pendente</span>
            )}
            {divergence.status === "matched" && (
              <span className="font-semibold text-emerald-600">Igual</span>
            )}
            {divergence.status === "divergent" && divergence.delta !== null && (
              <span
                className={`font-semibold ${
                  divergence.delta > 0 ? "text-blue-600" : "text-rose-600"
                }`}
              >
                {divergence.delta > 0
                  ? `+${divergence.delta}`
                  : divergence.delta}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (readOnly || !onSelect) {
    return <div>{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="block w-full text-left cursor-pointer focus:outline-none focus-visible:bg-blue-50/40"
    >
      {content}
    </button>
  );
}
