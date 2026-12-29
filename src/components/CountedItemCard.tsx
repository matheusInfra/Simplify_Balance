"use client";

import React from "react";
import { Badge } from "@/components/ui/Badge";
import { formatBRL } from "@/lib/currency";
import type { InventoryItemDTO } from "@/types/inventory";

interface CountedItemCardProps {
  item: InventoryItemDTO;
  readOnly?: boolean;
  highlighted?: boolean;
  onSelect?: (item: InventoryItemDTO) => void;
}

export function CountedItemCard({
  item,
  readOnly = false,
  highlighted = false,
  onSelect,
}: CountedItemCardProps) {
  const { product } = item;
  const lineCost = item.quantity * item.unitCost;

  const content = (
    <div
      className={`flex items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3.5 transition-all ${
        highlighted
          ? "border-emerald-400 bg-emerald-50/60 ring-2 ring-emerald-200"
          : readOnly
            ? "border-slate-200/80"
            : "border-slate-200/90 hover:border-blue-300 active:scale-[0.99] shadow-2xs"
      }`}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate text-sm font-semibold text-slate-900 sm:text-base">
          {product.name}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {product.category ? (
            <Badge color={product.category.color} className="py-0 text-[11px]">
              {product.category.name}
            </Badge>
          ) : (
            <Badge variant="neutral" className="py-0 text-[11px]">
              Sem categoria
            </Badge>
          )}

          {product.ean ? (
            <span className="font-mono text-[11px] text-slate-400">
              {product.ean}
            </span>
          ) : product.internalCode ? (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
              {product.internalCode}
            </span>
          ) : null}

          {lineCost > 0 && (
            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
              • {formatBRL(lineCost)}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col items-end shrink-0 pl-2">
        <span
          className={`text-2xl font-extrabold leading-none tabular-nums ${
            highlighted
              ? "text-emerald-700"
              : item.quantity === 0
                ? "text-slate-400"
                : "text-slate-900"
          }`}
        >
          {item.quantity}
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          {item.quantity === 1 ? "unid." : "unids."}
        </span>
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
      className="block w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-2xl"
    >
      {content}
    </button>
  );
}
