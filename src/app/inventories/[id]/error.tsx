"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function InventorySessionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Inventory Session Error Boundary:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
        <AlertTriangle className="h-6 w-6" />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-base font-bold text-slate-900">
          Falha temporária na tela de contagem
        </h2>
        <p className="text-xs leading-relaxed text-slate-600">
          Fique tranquilo: todos os bips já confirmados continuam salvos nesta
          sessão. Recarregue a contagem para retomar de onde parou.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button onClick={reset}>
          <RotateCcw className="h-4 w-4" />
          Retomar contagem
        </Button>
        <Link href="/">
          <Button variant="secondary" className="w-full sm:w-auto">
            <ArrowLeft className="h-4 w-4" />
            Voltar aos Inventários
          </Button>
        </Link>
      </div>
    </div>
  );
}
