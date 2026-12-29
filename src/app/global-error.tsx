"use client";

import React from "react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-dvh items-center justify-center bg-slate-50 p-4 font-sans text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm space-y-4">
          <h1 className="text-lg font-bold text-slate-900">
            Simplify Balance — Recuperação de Erro
          </h1>
          <p className="text-sm text-slate-600">
            Houve uma falha crítica ao renderizar a aplicação. Seus registros já
            salvos permanecem intactos.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            Recarregar aplicativo
          </button>
        </div>
      </body>
    </html>
  );
}
