"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import type { CategoryDTO, ItemDTO } from "@/types/inventory";

interface ItemFormModalProps {
  open: boolean;
  onClose: () => void;
  categories: CategoryDTO[];
  item?: ItemDTO | null;
  initialEan?: string;
  onSaved: (saved: ItemDTO) => void;
}

const COMMON_UNITS = ["un", "cx", "pct", "kg", "g", "L", "ml", "fardo"];

export function ItemFormModal({
  open,
  onClose,
  categories,
  item,
  initialEan = "",
  onSaved,
}: ItemFormModalProps) {
  const isEditing = Boolean(item);

  const [name, setName] = useState("");
  const [ean, setEan] = useState("");
  const [quantity, setQuantity] = useState("0");
  const [minQuantity, setMinQuantity] = useState("0");
  const [unit, setUnit] = useState("un");
  const [categoryId, setCategoryId] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (item) {
      setName(item.name);
      setEan(item.ean ?? "");
      setQuantity(String(item.quantity));
      setMinQuantity(String(item.minQuantity));
      setUnit(item.unit);
      setCategoryId(item.categoryId ?? "");
      setNotes(item.notes ?? "");
    } else {
      setName("");
      setEan(initialEan);
      setQuantity("1");
      setMinQuantity("0");
      setUnit("un");
      setCategoryId("");
      setNotes("");
    }
  }, [open, item, initialEan]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload = {
        name,
        ean: ean.trim() || null,
        quantity: Number(quantity || 0),
        minQuantity: Number(minQuantity || 0),
        unit: unit.trim() || "un",
        categoryId: categoryId || null,
        notes: notes.trim() || null,
      };

      const url = isEditing && item ? `/api/items/${item.id}` : "/api/items";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Não foi possível salvar o item.");
        return;
      }

      onSaved(data);
      onClose();
    } catch {
      setError("Erro de conexão ao salvar o item.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Editar Item" : "Novo Item"}
      description={
        isEditing
          ? "Atualize os dados básicos ou a quantidade em estoque."
          : "Cadastro rápido — informe apenas o essencial."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <Input
          label="Nome do item *"
          placeholder="Ex: Água Mineral 500ml"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Código de barras (EAN)"
            placeholder="Ex: 7894900530001"
            value={ean}
            onChange={(e) => setEan(e.target.value)}
            className="font-mono"
            inputMode="numeric"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="item-category"
              className="block text-sm font-medium text-slate-700"
            >
              Categoria
            </label>
            <select
              id="item-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 transition-colors hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">Sem categoria</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Input
            label="Quantidade *"
            type="number"
            min={0}
            step={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="tabular-nums font-semibold"
            required
          />

          <Input
            label="Mínimo"
            type="number"
            min={0}
            step={1}
            value={minQuantity}
            onChange={(e) => setMinQuantity(e.target.value)}
            className="tabular-nums"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="item-unit"
              className="block text-sm font-medium text-slate-700"
            >
              Unidade
            </label>
            <input
              id="item-unit"
              list="common-units"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="un"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <datalist id="common-units">
              {COMMON_UNITS.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="item-notes"
            className="block text-sm font-medium text-slate-700"
          >
            Observação (opcional)
          </label>
          <textarea
            id="item-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Prateleira A2, caixa fechada..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            {isEditing ? "Salvar alterações" : "Cadastrar item"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
