"use client";

import React from "react";
import { AlertTriangle, CloudOff, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface OfflineSyncBarProps {
  outboxCount: number;
  isOnline: boolean;
  syncing: boolean;
  conflictError: string | null;
  onSyncNow: () => void;
  onDiscardConflict?: () => void;
}

/**
 * Barra discreta exibida quando existem bips salvos localmente no IndexedDB
 * aguardando envio ao servidor (Outbox Pattern).
 */
export function OfflineSyncBar({
  outboxCount,
  isOnline,
  syncing,
  conflictError,
  onSyncNow,
  onDiscardConflict,
}: OfflineSyncBarProps) {
  if (outboxCount === 0 && !conflictError) return null;

  const hasConflict = Boolean(conflictError);

  return (
    <section
      className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
        hasConflict
          ? "border-rose-200 bg-rose-50 text-rose-900"
          : "border-amber-200 bg-amber-50/90 text-amber-950"
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {hasConflict ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        ) : (
          <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        )}

        <div className="min-w-0 space-y-0.5">
          <p className="font-bold">
            {outboxCount}{" "}
            {outboxCount === 1
              ? "alteração salva offline aguardando envio"
              : "alterações salvas offline aguardando envio"}
          </p>
          <p className="leading-relaxed opacity-90">
            {conflictError
              ? `Sincronização pausada: ${conflictError}`
              : isOnline
                ? "Conexão detectada — clique para sincronizar agora."
                : "Você pode continuar bipando normalmente; enviaremos tudo assim que a rede voltar."}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {hasConflict && onDiscardConflict && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onDiscardConflict}
            disabled={syncing}
            className="text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Limpar fila
          </Button>
        )}

        {isOnline && (
          <Button
            size="sm"
            loading={syncing}
            onClick={onSyncNow}
            className="shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {syncing ? "Sincronizando..." : "Sincronizar agora"}
          </Button>
        )}
      </div>
    </section>
  );
}
