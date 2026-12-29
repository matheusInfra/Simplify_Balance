"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Edit3,
  History,
  Loader2,
  Minus,
  Package,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ItemFormModal } from "@/components/ItemFormModal";
import { HistoryModal } from "@/components/HistoryModal";
import type { CategoryDTO, ItemDTO } from "@/types/inventory";

function ItemsPageContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [items, setItems] = useState<ItemDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get("categoryId") ?? ""
  );
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemDTO | null>(null);
  const [historyItem, setHistoryItem] = useState<ItemDTO | null>(null);
  const [deletingItem, setDeletingItem] = useState<ItemDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories");
      if (res.ok) setCategories(await res.json());
    } catch {
      // silent
    }
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (selectedCategory) params.set("categoryId", selectedCategory);
      if (lowStockOnly) params.set("lowStock", "true");

      const qs = params.toString();
      const res = await fetch(`/api/items${qs ? `?${qs}` : ""}`);
      if (res.ok) {
        setItems(await res.json());
      }
    } catch {
      showToast("Erro ao carregar itens.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, lowStockOnly, showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadItems();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadItems]);

  const stats = useMemo(() => {
    const totalItems = items.length;
    const totalUnits = items.reduce((acc, it) => acc + it.quantity, 0);
    const lowStockCount = items.filter(
      (it) => it.quantity === 0 || (it.minQuantity > 0 && it.quantity <= it.minQuantity)
    ).length;
    return { totalItems, totalUnits, lowStockCount };
  }, [items]);

  async function quickAdjust(item: ItemDTO, delta: number) {
    if (delta < 0 && item.quantity + delta < 0) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/items/${item.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "delta", value: delta }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Erro ao ajustar quantidade.", "error");
        return;
      }

      setItems((prev) => prev.map((it) => (it.id === data.id ? data : it)));
      showToast(
        `${data.name}: ${delta > 0 ? `+${delta}` : delta} → ${data.quantity} ${data.unit}`,
        "success"
      );
    } catch {
      showToast("Erro de conexão.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deletingItem) return;
    setBusyId(deletingItem.id);
    try {
      const res = await fetch(`/api/items/${deletingItem.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        showToast(data.error ?? "Erro ao excluir item.", "error");
        return;
      }

      setItems((prev) => prev.filter((it) => it.id !== deletingItem.id));
      showToast(`Item "${deletingItem.name}" excluído.`, "info");
      setDeletingItem(null);
    } catch {
      showToast("Erro de conexão ao excluir item.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Itens & Estoque
          </h1>
          <p className="text-sm text-slate-500">
            Consulte, filtre e ajuste quantidades diretamente na lista.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingItem(null);
            setFormOpen(true);
          }}
        >
          <PackagePlus className="h-4 w-4" />
          Novo item
        </Button>
      </div>

      {/* Compact Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Itens
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.totalItems}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Unidades
          </p>
          <p className="mt-1 text-2xl font-bold text-blue-600 tabular-nums">
            {stats.totalUnits}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Baixo / Zero
          </p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              stats.lowStockCount > 0 ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            {stats.lowStockCount}
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, EAN ou categoria..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
              lowStockOnly
                ? "border-rose-300 bg-rose-50 text-rose-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Estoque baixo
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              selectedCategory === ""
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Todas
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor:
                    selectedCategory === cat.id ? "#ffffff" : cat.color,
                }}
              />
              {cat.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelectedCategory("uncategorized")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              selectedCategory === "uncategorized"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Sem categoria
          </button>
        </div>
      </div>

      {/* Items List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="text-sm">Carregando itens...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Nenhum item encontrado
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Ajuste os filtros ou cadastre um novo item para começar.
          </p>
          <Button
            size="sm"
            className="mt-4"
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
          >
            <PackagePlus className="h-4 w-4" />
            Cadastrar item
          </Button>
        </div>
      ) : (
        <div className="grid gap-3">
          {items.map((item) => {
            const isZero = item.quantity === 0;
            const isLow =
              isZero ||
              (item.minQuantity > 0 && item.quantity <= item.minQuantity);

            return (
              <article
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-colors hover:border-slate-300 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.category ? (
                      <Badge color={item.category.color}>
                        {item.category.name}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">Sem categoria</Badge>
                    )}

                    {isLow && (
                      <Badge variant="danger">
                        {isZero ? "Zerado" : `Mín. ${item.minQuantity}`}
                      </Badge>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 leading-snug">
                    {item.name}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {item.ean && (
                      <span className="font-mono text-[11px] text-slate-600">
                        EAN {item.ean}
                      </span>
                    )}
                    {item.notes && (
                      <span className="truncate max-w-xs">{item.notes}</span>
                    )}
                  </div>
                </div>

                {/* Stepper + Actions */}
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === item.id || item.quantity <= 0}
                      onClick={() => quickAdjust(item, -1)}
                      aria-label={`Diminuir quantidade de ${item.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>

                    <div className="min-w-[4.5rem] text-center">
                      <span
                        className={`block text-xl font-bold leading-none tabular-nums ${
                          isLow ? "text-rose-600" : "text-slate-900"
                        }`}
                      >
                        {item.quantity}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {item.unit}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => quickAdjust(item, 1)}
                      aria-label={`Aumentar quantidade de ${item.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white transition-colors hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setHistoryItem(item)}
                      title="Ver histórico"
                      aria-label={`Histórico de ${item.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <History className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setFormOpen(true);
                      }}
                      title="Editar item"
                      aria-label={`Editar ${item.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingItem(item)}
                      title="Excluir item"
                      aria-label={`Excluir ${item.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ItemFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        categories={categories}
        item={editingItem}
        onSaved={(saved) => {
          loadItems();
          showToast(
            editingItem
              ? `Item "${saved.name}" atualizado.`
              : `Item "${saved.name}" cadastrado!`,
            "success"
          );
        }}
      />

      <HistoryModal item={historyItem} onClose={() => setHistoryItem(null)} />

      <Modal
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Excluir item"
        description="Esta ação também removerá o histórico de contagem deste item."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Tem certeza que deseja excluir{" "}
            <strong className="text-slate-900">{deletingItem?.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setDeletingItem(null)}
              disabled={busyId !== null}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={confirmDelete}
              loading={busyId !== null}
            >
              Excluir
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function ItemsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      }
    >
      <ItemsPageContent />
    </Suspense>
  );
}
