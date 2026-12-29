"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Hash,
  PackagePlus,
  ScanBarcode,
  Search,
  Usb,
  X,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { inventoryApi } from "@/services/inventory-api";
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
  onOpenScanner: () => void;
  onQuickCreate: (code: string) => void;
}

/**
 * Omnibox: campo único no topo para buscar por EAN, Código Interno (INT-XXXX) ou Nome,
 * acompanhado do botão de Câmera, alternador Contínuo (+1)/Quantidade e
 * Modo Leitor Externo (USB/Bluetooth) com foco travado automático.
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
  onOpenScanner,
  onQuickCreate,
}: OmniboxSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<ProductDTO[]>([]);
  const [loading, setLoading] = useState(false);

  // Mantém o foco automático no campo quando o Modo Leitor Externo está ativo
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
        const res = await inventoryApi.listProducts({ q: trimmed });
        if (!cancelled) {
          setSuggestions(res.slice(0, 7));
        }
      } catch {
        if (!cancelled) setSuggestions([]);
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
    <section
      className={`space-y-2.5 rounded-2xl border bg-white p-3.5 shadow-xs sm:p-4 transition-colors ${
        externalScannerMode
          ? "border-blue-300 ring-2 ring-blue-500/15"
          : "border-slate-200/90"
      }`}
    >
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <ScanBarcode
            className={`pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 ${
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
                : "Bipe EAN, INT-0001 ou busque pelo nome..."
            }
            autoFocus
            className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-9 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <Button
          type="button"
          size="lg"
          onClick={onOpenScanner}
          className="h-12 shrink-0 px-4"
          aria-label="Abrir scanner de câmera"
          title="Abrir câmera para ler código de barras"
        >
          <Camera className="h-5 w-5" />
          <span className="hidden sm:inline">Scanner</span>
        </Button>
      </form>

      {/* Alternadores: Modo Contínuo/Quantidade + Modo Leitor Externo */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => onScannerModeChange("continuous")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              scannerMode === "continuous"
                ? "bg-emerald-600 text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Contínuo (+1)
          </button>
          <button
            type="button"
            onClick={() => onScannerModeChange("quantity")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              scannerMode === "quantity"
                ? "bg-blue-600 text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Hash className="h-3.5 w-3.5" />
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
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            externalScannerMode
              ? "border-blue-300 bg-blue-50 text-blue-700"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Usb className="h-3.5 w-3.5" />
          <span>Leitor Externo</span>
          <span
            className={`rounded px-1 py-0.5 text-[10px] font-bold uppercase ${
              externalScannerMode
                ? "bg-blue-600 text-white"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            {externalScannerMode ? "ON" : "OFF"}
          </span>
        </button>
      </div>

      {/* Sugestões em tempo real */}
      {query.trim().length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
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
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {prod.name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      {prod.category && (
                        <Badge
                          color={prod.category.color}
                          className="py-0 text-[10px]"
                        >
                          {prod.category.name}
                        </Badge>
                      )}
                      {prod.ean && (
                        <span className="font-mono text-[11px] text-slate-400">
                          {prod.ean}
                        </span>
                      )}
                      {prod.internalCode && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {prod.internalCode}
                        </span>
                      )}
                    </div>
                  </div>

                  {alreadyQty !== undefined ? (
                    <span className="shrink-0 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 tabular-nums">
                      {alreadyQty} cont.
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs font-semibold text-emerald-700">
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
