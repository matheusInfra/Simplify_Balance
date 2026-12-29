"use client";

import React, { useState } from "react";
import {
  Edit3,
  Loader2,
  Package,
  PackagePlus,
  Search,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import { calculateMargin, formatBRL } from "@/lib/currency";
import type { CategoryDTO, ProductDTO } from "@/types/inventory";

interface ProductsTabProps {
  products: ProductDTO[];
  categories: CategoryDTO[];
  loading: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (val: string) => void;
  onChanged: () => Promise<void>;
  createTrigger: number;
}

export function ProductsTab({
  products,
  categories,
  loading,
  search,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  onChanged,
  createTrigger,
}: ProductsTabProps) {
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDTO | null>(null);
  const [name, setName] = useState("");
  const [ean, setEan] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [costPrice, setCostPrice] = useState(0);
  const [salePrice, setSalePrice] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<ProductDTO | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  React.useEffect(() => {
    if (createTrigger > 0) {
      openCreate();
    }
  }, [createTrigger]);

  function openCreate() {
    setEditing(null);
    setName("");
    setEan("");
    setCategoryId("");
    setCostPrice(0);
    setSalePrice(0);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(prod: ProductDTO) {
    setEditing(prod);
    setName(prod.name);
    setEan(prod.ean ?? "");
    setCategoryId(prod.categoryId ?? "");
    setCostPrice(prod.costPrice ?? 0);
    setSalePrice(prod.salePrice ?? 0);
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        ean: ean.trim() || null,
        categoryId: categoryId || null,
        costPrice,
        salePrice,
      };
      if (editing) {
        const updated = await inventoryApi.updateProduct(editing.id, payload);
        showToast(`Produto "${updated.name}" atualizado.`, "success");
      } else {
        const created = await inventoryApi.createProduct(payload);
        const codeHint = created.internalCode
          ? ` (${created.internalCode})`
          : "";
        showToast(
          `Produto "${created.name}"${codeHint} adicionado ao catálogo.`,
          "success"
        );
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível salvar o produto."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await inventoryApi.deleteProduct(deleting.id);
      showToast(`Produto "${deleting.name}" removido.`, "info");
      setDeleting(null);
      await onChanged();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao excluir produto.",
        "error"
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  const margin = calculateMargin(costPrice, salePrice);

  return (
    <div className="space-y-4">
      {/* Search + Category Pills */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por nome, EAN ou código interno (INT-0001)..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onCategoryFilterChange("")}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              categoryFilter === ""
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
              onClick={() => onCategoryFilterChange(cat.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor:
                    categoryFilter === cat.id ? "#ffffff" : cat.color,
                }}
              />
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="text-sm">Carregando catálogo...</span>
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Nenhum produto encontrado
          </p>
          <Button size="sm" className="mt-4" onClick={openCreate}>
            <PackagePlus className="h-4 w-4" />
            Cadastrar produto
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {products.map((prod) => (
            <article
              key={prod.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-2xs"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                  {prod.name}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {prod.category ? (
                    <Badge
                      color={prod.category.color}
                      className="py-0 text-[11px]"
                    >
                      {prod.category.name}
                    </Badge>
                  ) : (
                    <Badge variant="neutral" className="py-0 text-[11px]">
                      Sem categoria
                    </Badge>
                  )}

                  {prod.ean && (
                    <span className="font-mono text-[11px] text-slate-400">
                      EAN {prod.ean}
                    </span>
                  )}

                  {prod.internalCode && (
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      {prod.internalCode}
                    </span>
                  )}
                </div>

                {(prod.costPrice > 0 || prod.salePrice > 0) && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 tabular-nums">
                    <span>
                      Custo:{" "}
                      <strong className="text-slate-700">
                        {formatBRL(prod.costPrice)}
                      </strong>
                    </span>
                    <span>
                      Venda:{" "}
                      <strong className="text-emerald-700">
                        {formatBRL(prod.salePrice)}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(prod)}
                  aria-label={`Editar ${prod.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(prod)}
                  aria-label={`Excluir ${prod.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Criar / Editar Produto */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar Produto" : "Novo Produto"}
        description="Sem EAN? Um código interno (ex: INT-0001) será gerado automaticamente."
        maxWidthClass="sm:max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <Input
            label="Nome do produto *"
            placeholder="Ex: Água Mineral 500ml"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />

          <Input
            label="Código de barras (EAN)"
            placeholder="Opcional — gera INT-XXXX se vazio"
            value={ean}
            onChange={(e) => setEan(e.target.value)}
            className="font-mono"
            inputMode="numeric"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="catalog-category"
              className="block text-sm font-medium text-slate-700"
            >
              Categoria
            </label>
            <select
              id="catalog-category"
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

          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Salvar alterações" : "Cadastrar"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmar Exclusão */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Excluir produto?"
        description="O produto será removido do Catálogo Base e de sessões vinculadas."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Deseja excluir{" "}
            <strong className="text-slate-900">{deleting?.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDelete}
              loading={deleteBusy}
            >
              Excluir
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
