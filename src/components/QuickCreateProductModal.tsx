"use client";

import React, { useEffect, useState } from "react";
import { Minus, PackagePlus, Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { inventoryApi, ApiError } from "@/services/inventory-api";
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
 * Formulário mínimo (Nome, Categoria, Quantidade + EAN preenchido) que cria
 * o Produto no Catálogo Base e já adiciona à contagem atual em 1 clique.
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
  const [quantity, setQuantity] = useState("1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const looksLikeBarcode = /^[0-9A-Za-z\-]+$/.test(initialCode.trim());
    setEan(looksLikeBarcode ? initialCode.trim() : "");
    setName(looksLikeBarcode ? "" : initialCode.trim());
    setCategoryId("");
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
          placeholder="Ex: 7894900530001"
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
