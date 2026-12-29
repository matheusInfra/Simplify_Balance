"use client";

import React, { useEffect, useState } from "react";
import { Minus, PackagePlus, Plus, TrendingUp } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { Button } from "@/components/ui/Button";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import { calculateMargin, formatBRL } from "@/lib/currency";
import type { CategoryDTO, InventoryItemDTO } from "@/types/inventory";

interface QuickCreateProductModalProps {
  open: boolean;
  inventoryId: string;
  initialCode: string;
  categories: CategoryDTO[];
  onClose: () => void;
  onCreated: (item: InventoryItemDTO) => void;
}

/**
 * Fluxo "Não Achou -> Cria na Hora":
 * Formulário mínimo (Nome, Categoria, Quantidade + Custo/Venda opcionais + EAN preenchido)
 * que cria o Produto no Catálogo Base e já adiciona à contagem atual em 1 clique.
 */
export function QuickCreateProductModal({
  open,
  inventoryId,
  initialCode,
  categories,
  onClose,
  onCreated,
}: QuickCreateProductModalProps) {
  const [name, setName] = useState("");
  const [ean, setEan] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [costPrice, setCostPrice] = useState(0);
  const [salePrice, setSalePrice] = useState(0);
  const [quantity, setQuantity] = useState("1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const trimmed = initialCode.trim();
    const looksLikeBarcode =
      /^[0-9A-Za-z\-]+$/.test(trimmed) && /\d/.test(trimmed);
    setEan(looksLikeBarcode ? trimmed : "");
    setName(looksLikeBarcode ? "" : trimmed);
    setCategoryId("");
    setCostPrice(0);
    setSalePrice(0);
    setQuantity("1");
  }, [open, initialCode]);

  function bump(delta: number) {
    setQuantity((prev) => {
      const n = Number.parseInt(prev, 10);
      const safe = Number.isFinite(n) ? n : 1;
      return String(Math.max(1, safe + delta));
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const created = await inventoryApi.quickCreateAndCount(inventoryId, {
        name: name.trim(),
        ean: ean.trim() || null,
        categoryId: categoryId || null,
        costPrice,
        salePrice,
        quantity: Math.max(1, Number.parseInt(quantity, 10) || 1),
      });
      onCreated(created);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível cadastrar o produto."
      );
    } finally {
      setSaving(false);
    }
  }

  const margin = calculateMargin(costPrice, salePrice);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Produto não encontrado — Criar na hora"
      description="Salva no Catálogo Base e já adiciona à contagem atual em 1 clique."
      maxWidthClass="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <Input
          label="Código EAN (opcional)"
          value={ean}
          onChange={(e) => setEan(e.target.value)}
          placeholder="Vazio gera código interno INT-XXXX"
          className="font-mono"
          inputMode="numeric"
        />

        <Input
          label="Nome do produto *"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex: Suco de Laranja 1L"
          required
          autoFocus
        />

        <div className="space-y-1.5">
          <label
            htmlFor="quick-category"
            className="block text-sm font-medium text-slate-700"
          >
            Categoria
          </label>
          <select
            id="quick-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="">Sem categoria</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <CurrencyInput
            label="Custo unit. (opcional)"
            value={costPrice}
            onChange={setCostPrice}
          />
          <CurrencyInput
            label="Venda unit. (opcional)"
            value={salePrice}
            onChange={setSalePrice}
          />
        </div>

        {margin && (
          <div
            className={`flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium border ${
              margin.profit >= 0
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                : "border-rose-200 bg-rose-50/70 text-rose-800"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5" />
              Margem estimada
            </span>
            <span className="font-bold tabular-nums">
              {formatBRL(margin.profit)} ({margin.marginPct.toFixed(1)}%)
            </span>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">
            Quantidade contada *
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => bump(-1)}
              className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Diminuir"
            >
              <Minus className="h-5 w-5" />
            </button>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="h-12 flex-1 rounded-xl border border-slate-200 bg-white text-center text-xl font-bold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              required
            />
            <button
              type="button"
              onClick={() => bump(1)}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
              aria-label="Aumentar"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            <PackagePlus className="h-4 w-4" />
            Criar e contar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
