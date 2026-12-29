"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Clock, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { CountHistoryDTO, ItemDTO } from "@/types/inventory";

interface HistoryModalProps {
  item: ItemDTO | null;
  onClose: () => void;
}

function formatDateTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistoryModal({ item, onClose }: HistoryModalProps) {
  const [entries, setEntries] = useState<CountHistoryDTO[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!item) return;

    let cancelled = false;
    setLoading(true);
    fetch(`/api/history?itemId=${encodeURIComponent(item.id)}&limit=30`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setEntries(data);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item]);

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title={item ? `Histórico — ${item.name}` : "Histórico"}
      description={
        item
          ? `Estoque atual: ${item.quantity} ${item.unit}${item.ean ? ` • EAN ${item.ean}` : ""}`
          : undefined
      }
    >
      {loading ? (
        <div className="flex items-center justify-center py-10 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin mr-2" />
          <span className="text-sm">Carregando histórico...</span>
        </div>
      ) : entries.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">
          Nenhuma movimentação registrada ainda.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {entries.map((entry) => {
            const isPositive = entry.delta > 0;
            const isNegative = entry.delta < 0;

            return (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">
                    {entry.reason || "Ajuste de contagem"}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-3 w-3 shrink-0" />
                    <span>{formatDateTime(entry.createdAt)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="flex items-center gap-1 text-xs text-slate-500 tabular-nums">
                    {entry.previousQuantity}
                    <ArrowRight className="h-3 w-3" />
                    <strong className="text-slate-900">
                      {entry.newQuantity}
                    </strong>
                  </span>
                  <span
                    className={`min-w-[3rem] rounded-lg px-2 py-1 text-center text-xs font-bold tabular-nums ${
                      isPositive
                        ? "bg-emerald-50 text-emerald-700"
                        : isNegative
                          ? "bg-rose-50 text-rose-700"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {isPositive ? `+${entry.delta}` : entry.delta}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
