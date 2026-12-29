"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Simplify Balance Error Boundary:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <AlertTriangle className="h-6 w-6" />
      </div>

      <div className="space-y-1">
        <h2 className="text-base font-bold text-slate-900">
          Ocorreu um erro inesperado na tela
        </h2>
        <p className="text-xs leading-relaxed text-slate-500">
          Seus dados já salvos continuam seguros. Tente recarregar esta visão ou
          volte para a tela inicial.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button onClick={reset}>
          <RotateCcw className="h-4 w-4" />
          Tentar novamente
        </Button>
        <Link href="/">
          <Button variant="secondary" className="w-full sm:w-auto">
            <Home className="h-4 w-4" />
            Meus Inventários
          </Button>
        </Link>
      </div>
    </div>
  );
}
