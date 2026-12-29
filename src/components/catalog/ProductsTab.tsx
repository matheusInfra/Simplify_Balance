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
    <div className="space-y-3.5">
      {/* Busca e filtro por categoria flat (sem card extra) */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por nome, EAN ou código interno (INT-0001)..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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

        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => onCategoryFilterChange("")}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === ""
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              Todas
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryFilterChange(cat.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  categoryFilter === cat.id
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      categoryFilter === cat.id ? "#ffffff" : cat.color,
                  }}
                />
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lista unificada (divide-y) com alinhamento tabular de Custo e Venda */}
      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200/80 bg-white py-14 text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          <span className="text-sm">Carregando catálogo...</span>
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Package className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Nenhum produto encontrado
          </p>
          <Button size="sm" className="mt-4" onClick={openCreate}>
            <PackagePlus className="h-4 w-4" />
            Cadastrar produto
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100">
          {/* Cabeçalho discreto de colunas no desktop */}
          <div className="hidden items-center justify-between gap-4 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:flex">
            <span>Produto</span>
            <div className="flex items-center gap-6 pr-20">
              <span className="w-20 text-right">Custo</span>
              <span className="w-20 text-right">Venda</span>
            </div>
          </div>

          {products.map((prod) => {
            const code = prod.ean ?? prod.internalCode;
            return (
              <div
                key={prod.id}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70 transition-colors"
              >
                {/* Esquerda: 2 linhas limpas */}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {prod.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-400">
                    {prod.category && (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: prod.category.color }}
                        />
                        {prod.category.name}
                      </span>
                    )}
                    {code && (
                      <>
                        {prod.category && (
                          <span className="text-slate-300">·</span>
                        )}
                        <span className="font-mono text-[11px]">{code}</span>
                      </>
                    )}
                    {(prod.costPrice > 0 || prod.salePrice > 0) && (
                      <span className="sm:hidden tabular-nums text-slate-500">
                        {(prod.category || code) && "· "}
                        {formatBRL(prod.costPrice)} /{" "}
                        <strong className="font-medium text-slate-700">
                          {formatBRL(prod.salePrice)}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                {/* Direita: Colunas de preço alinhadas (desktop) + ações */}
                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden items-center gap-6 text-xs tabular-nums sm:flex">
                    <span className="w-20 text-right text-slate-600">
                      {prod.costPrice > 0 ? formatBRL(prod.costPrice) : "—"}
                    </span>
                    <span className="w-20 text-right font-semibold text-slate-900">
                      {prod.salePrice > 0 ? formatBRL(prod.salePrice) : "—"}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => openEdit(prod)}
                      aria-label={`Editar ${prod.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(prod)}
                      aria-label={`Excluir ${prod.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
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
        description="Produtos presentes em balanços finalizados são protegidos contra exclusão."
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
