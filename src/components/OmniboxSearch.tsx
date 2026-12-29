"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Hash,
  PackagePlus,
  ScanBarcode,
  Search,
  Usb,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { inventoryApi } from "@/services/inventory-api";
import {
  getCatalogCache,
  searchProductsInCatalog,
} from "@/lib/offline-store";
import type { ProductDTO, ScannerMode } from "@/types/inventory";

interface OmniboxSearchProps {
  scannerMode: ScannerMode;
  onScannerModeChange: (mode: ScannerMode) => void;
  externalScannerMode: boolean;
  onExternalScannerModeChange: (enabled: boolean) => void;
  focusLockPaused?: boolean;
  countedByProductId: Map<string, number>;
  onSelectProduct: (product: ProductDTO) => void;
  onSubmitCode: (code: string) => Promise<void>;
  onQuickCreate: (code: string) => void;
}

/**
 * Omnibox protagonista da contagem: busca por EAN, código interno (INT-XXXX) ou nome,
 * com controles compactos de modo de entrada e leitor USB/Bluetooth.
 */
export function OmniboxSearch({
  scannerMode,
  onScannerModeChange,
  externalScannerMode,
  onExternalScannerModeChange,
  focusLockPaused = false,
  countedByProductId,
  onSelectProduct,
  onSubmitCode,
  onQuickCreate,
}: OmniboxSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<ProductDTO[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!externalScannerMode || focusLockPaused) return;
    inputRef.current?.focus();
  }, [externalScannerMode, focusLockPaused]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const offlineNow =
          typeof navigator !== "undefined" && !navigator.onLine;
        if (offlineNow) {
          const cached = await getCatalogCache();
          if (!cancelled) {
            setSuggestions(searchProductsInCatalog(cached, trimmed).slice(0, 7));
          }
          return;
        }
        const res = await inventoryApi.listProducts({ q: trimmed });
        if (!cancelled) {
          setSuggestions(res.slice(0, 7));
        }
      } catch {
        try {
          const cached = await getCatalogCache();
          if (!cancelled) {
            setSuggestions(searchProductsInCatalog(cached, trimmed).slice(0, 7));
          }
        } catch {
          if (!cancelled) setSuggestions([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSuggestions([]);
    setQuery("");
    await onSubmitCode(trimmed);
    if (!focusLockPaused) {
      inputRef.current?.focus();
    }
  }

  function handleBlur() {
    if (externalScannerMode && !focusLockPaused) {
      setTimeout(() => {
        if (document.activeElement?.tagName === "BODY") {
          inputRef.current?.focus();
        }
      }, 120);
    }
  }

  return (
    <section className="space-y-2">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <ScanBarcode
            className={`pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 ${
              externalScannerMode ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onBlur={handleBlur}
            placeholder={
              externalScannerMode
                ? "Leitor USB/Bluetooth ativo — bipe agora..."
                : "Bipe EAN, código interno ou busque pelo nome..."
            }
            autoFocus
            className={`h-11 w-full rounded-xl border bg-white pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:text-base ${
              externalScannerMode
                ? "border-blue-400 ring-2 ring-blue-500/15"
                : "border-slate-200 hover:border-slate-300"
            }`}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSuggestions([]);
                inputRef.current?.focus();
              }}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <Button
          type="submit"
          size="md"
          className="h-11 shrink-0 px-3.5"
          aria-label="Buscar código ou produto"
        >
          <Search className="h-4 w-4" />
          <span className="hidden sm:inline">Buscar</span>
        </Button>
      </form>

      {/* Linha de controles compacta (sem caixa extra) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5">
          <button
            type="button"
            onClick={() => onScannerModeChange("continuous")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              scannerMode === "continuous"
                ? "bg-white text-emerald-700 shadow-2xs font-semibold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Zap className="h-3 w-3" />
            Contínuo (+1)
          </button>
          <button
            type="button"
            onClick={() => onScannerModeChange("quantity")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              scannerMode === "quantity"
                ? "bg-white text-blue-700 shadow-2xs font-semibold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Hash className="h-3 w-3" />
            Quantidade
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !externalScannerMode;
            onExternalScannerModeChange(next);
            if (next) {
              setTimeout(() => inputRef.current?.focus(), 20);
            }
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
            externalScannerMode
              ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
              : "text-slate-500 hover:bg-slate-200/60 hover:text-slate-800"
          }`}
        >
          <Usb className="h-3.5 w-3.5" />
          <span>Leitor Externo</span>
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              externalScannerMode ? "bg-blue-600" : "bg-slate-300"
            }`}
          />
        </button>
      </div>

      {/* Sugestões em tempo real */}
      {query.trim().length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-100">
          {loading ? (
            <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-slate-500">
              <Search className="h-3.5 w-3.5 animate-pulse" />
              Buscando no catálogo...
            </div>
          ) : suggestions.length > 0 ? (
            suggestions.map((prod) => {
              const alreadyQty = countedByProductId.get(prod.id);
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSuggestions([]);
                    onSelectProduct(prod);
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {prod.name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      {prod.category && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: prod.category.color }}
                          />
                          {prod.category.name}
                        </span>
                      )}
                      {(prod.ean || prod.internalCode) && (
                        <span className="font-mono text-[11px]">
                          · {prod.ean ?? prod.internalCode}
                        </span>
                      )}
                    </div>
                  </div>

                  {alreadyQty !== undefined ? (
                    <span className="shrink-0 text-xs font-semibold text-blue-600 tabular-nums">
                      {alreadyQty} un
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs font-medium text-emerald-700">
                      + Contar
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <p className="text-xs text-slate-600 truncate">
                Não encontrado: <strong>&ldquo;{query.trim()}&rdquo;</strong>
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const code = query.trim();
                  setQuery("");
                  setSuggestions([]);
                  onQuickCreate(code);
                }}
              >
                <PackagePlus className="h-3.5 w-3.5" />
                Criar agora
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
