"use client";

import React from "react";
import Link from "next/link";
import {
  Calendar,
  ChevronRight,
  Lock,
  Layers,
  Package,
  PlayCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { InventorySummaryDTO } from "@/types/inventory";

interface InventoryCardProps {
  inventory: InventorySummaryDTO;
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

export function InventoryCard({ inventory }: InventoryCardProps) {
  const isOpen = inventory.status === "OPEN";

  return (
    <Link
      href={`/inventories/${inventory.id}`}
      className={`group block rounded-2xl border bg-white p-4 shadow-2xs transition-all active:scale-[0.99] ${
        isOpen
          ? "border-blue-200/90 hover:border-blue-300 hover:shadow-sm"
          : "border-slate-200/80 hover:border-slate-300"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {isOpen ? (
              <Badge variant="success">
                <PlayCircle className="h-3 w-3" />
                Em andamento
              </Badge>
            ) : (
              <Badge variant="neutral">
                <Lock className="h-3 w-3" />
                Finalizado
              </Badge>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Calendar className="h-3 w-3" />
              {formatDate(inventory.closedAt ?? inventory.createdAt)}
            </span>
          </div>

          <h3 className="truncate text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
            {inventory.name}
          </h3>
        </div>

        <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-500" />
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
          <Layers className="h-4 w-4 text-slate-400 shrink-0" />
          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">
              Itens distintos
            </span>
            <span className="block text-sm font-bold text-slate-900 tabular-nums">
              {inventory.totalItems}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
          <Package className="h-4 w-4 text-blue-500 shrink-0" />
          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">
              Unidades contadas
            </span>
            <span className="block text-sm font-bold text-blue-700 tabular-nums">
              {inventory.totalUnits}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
