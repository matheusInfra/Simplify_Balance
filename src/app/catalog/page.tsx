"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Edit3,
  FolderPlus,
  Loader2,
  Package,
  PackagePlus,
  Search,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import type { CategoryDTO, ProductDTO } from "@/types/inventory";

type CatalogTab = "products" | "categories";

const COLOR_PALETTE = [
  "#2563eb",
  "#0284c7",
  "#0d9488",
  "#16a34a",
  "#ca8a04",
  "#d97706",
  "#ea580c",
  "#e11d48",
  "#9333ea",
  "#475569",
];

export default function CatalogPage() {
  const { showToast } = useToast();

  const [tab, setTab] = useState<CatalogTab>("products");
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [prodName, setProdName] = useState("");
  const [prodEan, setProdEan] = useState("");
  const [prodCategoryId, setProdCategoryId] = useState("");
  const [prodError, setProdError] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<ProductDTO | null>(
    null
  );

  // Category modal state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDTO | null>(
    null
  );
  const [catName, setCatName] = useState("");
  const [catColor, setCatColor] = useState(COLOR_PALETTE[0]);
  const [catError, setCatError] = useState<string | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<CategoryDTO | null>(
    null
  );

  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      setCategories(await inventoryApi.listCategories());
    } catch {
      showToast("Erro ao carregar categorias.", "error");
    }
  }, [showToast]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await inventoryApi.listProducts({
        q: search.trim() || undefined,
        categoryId: categoryFilter || undefined,
      });
      setProducts(data);
    } catch {
      showToast("Erro ao carregar produtos.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  // === Product handlers ===
  function openCreateProduct() {
    setEditingProduct(null);
    setProdName("");
    setProdEan("");
    setProdCategoryId("");
    setProdError(null);
    setProductModalOpen(true);
  }

  function openEditProduct(prod: ProductDTO) {
    setEditingProduct(prod);
    setProdName(prod.name);
    setProdEan(prod.ean ?? "");
    setProdCategoryId(prod.categoryId ?? "");
    setProdError(null);
    setProductModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSavingProduct(true);
    setProdError(null);
    try {
      const payload = {
        name: prodName.trim(),
        ean: prodEan.trim() || null,
        categoryId: prodCategoryId || null,
      };
      if (editingProduct) {
        const updated = await inventoryApi.updateProduct(
          editingProduct.id,
          payload
        );
        showToast(`Produto "${updated.name}" atualizado.`, "success");
      } else {
        const created = await inventoryApi.createProduct(payload);
        showToast(`Produto "${created.name}" adicionado ao catálogo.`, "success");
      }
      setProductModalOpen(false);
      await Promise.all([loadProducts(), loadCategories()]);
    } catch (err) {
      setProdError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível salvar o produto."
      );
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleDeleteProduct() {
    if (!deletingProduct) return;
    setDeleteBusy(true);
    try {
      await inventoryApi.deleteProduct(deletingProduct.id);
      setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
      await loadCategories();
      showToast(`Produto "${deletingProduct.name}" removido.`, "info");
      setDeletingProduct(null);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao excluir produto.",
        "error"
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  // === Category handlers ===
  function openCreateCategory() {
    setEditingCategory(null);
    setCatName("");
    setCatColor(COLOR_PALETTE[0]);
    setCatError(null);
    setCategoryModalOpen(true);
  }

  function openEditCategory(cat: CategoryDTO) {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatColor(cat.color);
    setCatError(null);
    setCategoryModalOpen(true);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSavingCategory(true);
    setCatError(null);
    try {
      const payload = { name: catName.trim(), color: catColor };
      if (editingCategory) {
        const updated = await inventoryApi.updateCategory(
          editingCategory.id,
          payload
        );
        showToast(`Categoria "${updated.name}" atualizada.`, "success");
      } else {
        const created = await inventoryApi.createCategory(payload);
        showToast(`Categoria "${created.name}" criada.`, "success");
      }
      setCategoryModalOpen(false);
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err) {
      setCatError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível salvar a categoria."
      );
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleDeleteCategory() {
    if (!deletingCategory) return;
    setDeleteBusy(true);
    try {
      await inventoryApi.deleteCategory(deletingCategory.id);
      setCategories((prev) =>
        prev.filter((c) => c.id !== deletingCategory.id)
      );
      await loadProducts();
      showToast(`Categoria "${deletingCategory.name}" excluída.`, "info");
      setDeletingCategory(null);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao excluir categoria.",
        "error"
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Catálogo Base
          </h1>
          <p className="text-sm text-slate-500">
            Cadastre seus produtos uma única vez e organize por categorias.
          </p>
        </div>

        {tab === "products" ? (
          <Button onClick={openCreateProduct} className="w-full sm:w-auto">
            <PackagePlus className="h-4 w-4" />
            Novo Produto
          </Button>
        ) : (
          <Button onClick={openCreateCategory} className="w-full sm:w-auto">
            <FolderPlus className="h-4 w-4" />
            Nova Categoria
          </Button>
        )}
      </div>

      {/* Clean Tabs: Produtos | Categorias */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs sm:max-w-sm">
        <button
          type="button"
          onClick={() => setTab("products")}
          className={`flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            tab === "products"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Package className="h-4 w-4" />
          Produtos ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            tab === "categories"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Tags className="h-4 w-4" />
          Categorias ({categories.length})
        </button>
      </div>

      {/* TAB 1: PRODUTOS */}
      {tab === "products" && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar produto por nome ou código EAN..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Category filter pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setCategoryFilter("")}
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
                  onClick={() => setCategoryFilter(cat.id)}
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
              <Button size="sm" className="mt-4" onClick={openCreateProduct}>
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
                  <div className="min-w-0 flex-1 space-y-1">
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
                          {prod.ean}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditProduct(prod)}
                      aria-label={`Editar ${prod.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProduct(prod)}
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
        </div>
      )}

      {/* TAB 2: CATEGORIAS */}
      {tab === "categories" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <Tags className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-900">
                Nenhuma categoria cadastrada
              </p>
              <Button size="sm" className="mt-4" onClick={openCreateCategory}>
                <FolderPlus className="h-4 w-4" />
                Criar categoria
              </Button>
            </div>
          ) : (
            categories.map((cat) => {
              const count = cat._count?.products ?? 0;
              return (
                <article
                  key={cat.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full ring-4 ring-slate-100"
                      style={{ backgroundColor: cat.color }}
                    />
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-bold text-slate-900">
                        {cat.name}
                      </h2>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {count} {count === 1 ? "produto" : "produtos"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      aria-label={`Editar ${cat.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingCategory(cat)}
                      aria-label={`Excluir ${cat.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Modal Criar / Editar Produto */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProduct ? "Editar Produto" : "Novo Produto"}
        description="Apenas o essencial: nome, código EAN e categoria."
        maxWidthClass="sm:max-w-md"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          {prodError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {prodError}
            </div>
          )}

          <Input
            label="Nome do produto *"
            placeholder="Ex: Água Mineral 500ml"
            value={prodName}
            onChange={(e) => setProdName(e.target.value)}
            required
            autoFocus
          />

          <Input
            label="Código de barras (EAN)"
            placeholder="Opcional — ex: 7894900530001"
            value={prodEan}
            onChange={(e) => setProdEan(e.target.value)}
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
              value={prodCategoryId}
              onChange={(e) => setProdCategoryId(e.target.value)}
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

          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => setProductModalOpen(false)}
              disabled={savingProduct}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={savingProduct}>
              {editingProduct ? "Salvar alterações" : "Cadastrar"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Criar / Editar Categoria */}
      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title={editingCategory ? "Editar Categoria" : "Nova Categoria"}
        description="Escolha um nome curto e uma cor de identificação."
        maxWidthClass="sm:max-w-md"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          {catError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {catError}
            </div>
          )}

          <Input
            label="Nome da categoria *"
            placeholder="Ex: Bebidas, Limpeza, Escritório..."
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
            autoFocus
          />

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Cor
            </label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PALETTE.map((swatch) => {
                const selected = catColor.toLowerCase() === swatch.toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setCatColor(swatch)}
                    aria-label={`Selecionar cor ${swatch}`}
                    className={`h-8 w-8 rounded-full transition-transform cursor-pointer ${
                      selected
                        ? "scale-110 ring-2 ring-slate-900 ring-offset-2"
                        : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => setCategoryModalOpen(false)}
              disabled={savingCategory}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={savingCategory}>
              {editingCategory ? "Salvar alterações" : "Criar categoria"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmar Exclusão de Produto */}
      <Modal
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        title="Excluir produto?"
        description="O produto será removido do Catálogo Base e de sessões vinculadas."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Deseja excluir{" "}
            <strong className="text-slate-900">{deletingProduct?.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setDeletingProduct(null)}
              disabled={deleteBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteProduct}
              loading={deleteBusy}
            >
              Excluir
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirmar Exclusão de Categoria */}
      <Modal
        open={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        title="Excluir categoria?"
        description="Os produtos desta categoria continuarão no catálogo como Sem categoria."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Deseja excluir a categoria{" "}
            <strong className="text-slate-900">{deletingCategory?.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setDeletingCategory(null)}
              disabled={deleteBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteCategory}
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
