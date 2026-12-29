"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FolderPlus, PackagePlus, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ProductsTab } from "@/components/catalog/ProductsTab";
import { CategoriesTab } from "@/components/catalog/CategoriesTab";
import { ImportCsvModal } from "@/components/catalog/ImportCsvModal";
import { inventoryApi } from "@/services/inventory-api";
import type { CategoryDTO, ProductDTO } from "@/types/inventory";

type CatalogTab = "products" | "categories";

export default function CatalogPage() {
  const { showToast } = useToast();

  const [tab, setTab] = useState<CatalogTab>("products");
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [productCreateTrigger, setProductCreateTrigger] = useState(0);
  const [categoryCreateTrigger, setCategoryCreateTrigger] = useState(0);
  const [importOpen, setImportOpen] = useState(false);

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

  const refreshAll = useCallback(async () => {
    await Promise.all([loadCategories(), loadProducts()]);
  }, [loadCategories, loadProducts]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  return (
    <div className="space-y-5">
      {/* Cabeçalho direto */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Catálogo
        </h1>

        <div className="flex items-center gap-2">
          {tab === "products" ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setImportOpen(true)}
              >
                <Upload className="h-3.5 w-3.5" />
                Importar CSV
              </Button>
              <Button
                size="sm"
                onClick={() => setProductCreateTrigger((n) => n + 1)}
              >
                <PackagePlus className="h-3.5 w-3.5" />
                Novo Produto
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              onClick={() => setCategoryCreateTrigger((n) => n + 1)}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Nova Categoria
            </Button>
          )}
        </div>
      </div>

      {/* Abas minimalistas com sublinhado (sem caixa extra) */}
      <div className="flex items-center gap-6 border-b border-slate-200/80">
        <button
          type="button"
          onClick={() => setTab("products")}
          className={`relative pb-2.5 text-sm font-medium transition-colors cursor-pointer ${
            tab === "products"
              ? "text-slate-900 font-semibold"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <span>Produtos</span>
          <span className="ml-1.5 text-xs text-slate-400 tabular-nums">
            {products.length}
          </span>
          {tab === "products" && (
            <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`relative pb-2.5 text-sm font-medium transition-colors cursor-pointer ${
            tab === "categories"
              ? "text-slate-900 font-semibold"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <span>Categorias</span>
          <span className="ml-1.5 text-xs text-slate-400 tabular-nums">
            {categories.length}
          </span>
          {tab === "categories" && (
            <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600" />
          )}
        </button>
      </div>

      {tab === "products" ? (
        <ProductsTab
          products={products}
          categories={categories}
          loading={loading}
          search={search}
          onSearchChange={setSearch}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          onChanged={refreshAll}
          createTrigger={productCreateTrigger}
        />
      ) : (
        <CategoriesTab
          categories={categories}
          onChanged={refreshAll}
          createTrigger={categoryCreateTrigger}
        />
      )}

      <ImportCsvModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={refreshAll}
      />
    </div>
  );
}
