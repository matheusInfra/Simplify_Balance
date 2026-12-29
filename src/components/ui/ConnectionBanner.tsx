"use client";

import React from "react";
import { Wifi, WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

export function ConnectionBanner() {
  const { isOnline, justReconnected } = useOnlineStatus();

  if (isOnline && !justReconnected) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sticky top-0 z-50 flex items-center justify-center gap-2 px-4 py-2 text-center text-xs font-semibold shadow-sm transition-colors ${
        !isOnline
          ? "bg-amber-600 text-white"
          : "bg-emerald-600 text-white"
      }`}
    >
      {!isOnline ? (
        <>
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>
            Modo offline ativo — bips serão salvos neste aparelho e
            sincronizados ao reconectar.
          </span>
        </>
      ) : (
        <>
          <Wifi className="h-3.5 w-3.5 shrink-0" />
          <span>Conexão restabelecida — sincronizando alterações...</span>
        </>
      )}
    </div>
  );
}
