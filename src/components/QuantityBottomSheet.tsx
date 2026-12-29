"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Minus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { ProductDTO } from "@/types/inventory";

interface QuantityBottomSheetProps {
  open: boolean;
  product: ProductDTO | null;
  existingQuantity: number | null;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (payload: {
    productId: string;
    mode: "add" | "set";
    quantity: number;
  }) => Promise<void>;
  onRemove?: (productId: string) => Promise<void>;
}

/**
 * Bottom Sheet otimizado para a zona do polegar no celular.
 * Implementa a Proteção contra Sobrescrita (Modo Soma padrão quando o item
 * já foi contado no inventário atual, com opção explícita de Substituir).
 */
export function QuantityBottomSheet({
  open,
  product,
  existingQuantity,
  busy = false,
  onClose,
  onConfirm,
  onRemove,
}: QuantityBottomSheetProps) {
  const alreadyCounted = existingQuantity !== null && existingQuantity > 0;

  const [mode, setMode] = useState<"add" | "set">("add");
  const [inputValue, setInputValue] = useState("1");

  useEffect(() => {
    if (!open || !product) return;
    if (alreadyCounted) {
      // Proteção contra sobrescrita: padrão é SOMAR
      setMode("add");
      setInputValue("1");
    } else {
      setMode("set");
      setInputValue("1");
    }
  }, [open, product, alreadyCounted]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open || !product) return null;

  const parsedNum = Number.parseInt(inputValue, 10);
  const numericVal = Number.isFinite(parsedNum) ? parsedNum : 0;

  const currentQty = existingQuantity ?? 0;
  const resultingTotal =
    mode === "add" ? Math.max(0, currentQty + numericVal) : Math.max(0, numericVal);

  function bump(delta: number) {
    setInputValue((prev) => {
      const n = Number.parseInt(prev, 10);
      const safe = Number.isFinite(n) ? n : 0;
      const min = mode === "add" ? -currentQty : 0;
      return String(Math.max(min, safe + delta));
    });
  }

  function switchMode(nextMode: "add" | "set") {
    setMode(nextMode);
    if (nextMode === "set") {
      setInputValue(String(currentQty));
    } else {
      setInputValue("1");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    if (mode === "set" && numericVal < 0) return;
    if (mode === "add" && currentQty + numericVal < 0) return;

    await onConfirm({
      productId: product.id,
      mode,
      quantity: numericVal,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200/80 pb-safe animate-in slide-in-from-bottom duration-150">
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <span className="h-1.5 w-11 rounded-full bg-slate-200" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3 border-b border-slate-100">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {product.category && (
                <Badge color={product.category.color} className="py-0 text-[11px]">
                  {product.category.name}
                </Badge>
              )}
              {product.ean && (
                <span className="font-mono text-[11px] text-slate-400">
                  {product.ean}
                </span>
              )}
            </div>
            <h2
              id="sheet-title"
              className="text-base font-bold text-slate-900 leading-snug"
            >
              {product.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          {/* Proteção contra Sobrescrita */}
          {alreadyCounted && (
            <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5">
              <div className="flex items-center gap-2 text-amber-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                <p className="text-xs font-semibold">
                  Já constam{" "}
                  <span className="font-extrabold tabular-nums">
                    {currentQty} {currentQty === 1 ? "unidade" : "unidades"}
                  </span>{" "}
                  neste inventário.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/80 p-1 border border-amber-200/70">
                <button
                  type="button"
                  onClick={() => switchMode("add")}
                  className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    mode === "add"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  + Somar ao atual
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("set")}
                  className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    mode === "set"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  = Substituir total
                </button>
              </div>
            </div>
          )}

          {/* Thumb-Zone Stepper Controls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => bump(-1)}
                disabled={busy || (mode === "set" ? numericVal <= 0 : currentQty + numericVal <= 0)}
                aria-label="Diminuir 1"
                className="flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 active:scale-95 disabled:opacity-40 transition-all cursor-pointer"
              >
                <Minus className="h-6 w-6" />
              </button>

              <div className="flex-1">
                <input
                  type="number"
                  inputMode="numeric"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Quantidade"
                  className="h-14 w-full rounded-2xl border-2 border-slate-200 bg-white text-center text-3xl font-extrabold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <button
                type="button"
                onClick={() => bump(1)}
                disabled={busy}
                aria-label="Aumentar 1"
                className="flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95 disabled:opacity-40 transition-all shadow-xs cursor-pointer"
              >
                <Plus className="h-6 w-6" />
              </button>
            </div>

            {/* Quick increments */}
            <div className="grid grid-cols-4 gap-2">
              {[-5, +5, +10, +24].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => bump(step)}
                  className="h-10 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 hover:bg-slate-100 active:scale-95 tabular-nums cursor-pointer"
                >
                  {step > 0 ? `+${step}` : step}
                </button>
              ))}
            </div>
          </div>

          {/* Live Resulting Preview */}
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs border border-slate-200/70">
            <span className="font-medium text-slate-500">
              {alreadyCounted
                ? mode === "add"
                  ? `${currentQty} ${numericVal >= 0 ? "+" : "-"} ${Math.abs(numericVal)} = Novo total`
                  : "Novo total substituído"
                : "Total a registrar"}
            </span>
            <span className="text-base font-extrabold text-blue-700 tabular-nums">
              {resultingTotal} {resultingTotal === 1 ? "un" : "uns"}
            </span>
          </div>

          {/* Primary Confirm Action */}
          <div className="flex items-center gap-2 pt-1">
            {alreadyCounted && onRemove && (
              <Button
                type="button"
                variant="secondary"
                size="lg"
                disabled={busy}
                onClick={() => onRemove(product.id)}
                className="px-3.5 text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                title="Remover item deste inventário"
                aria-label="Remover item deste inventário"
              >
                <Trash2 className="h-5 w-5" />
              </Button>
            )}

            <Button
              type="submit"
              size="lg"
              loading={busy}
              className="flex-1 h-13 text-base"
            >
              <Check className="h-5 w-5" />
              Confirmar
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
