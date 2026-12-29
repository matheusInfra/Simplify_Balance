"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FolderPlus,
  Package,
  PackagePlus,
  Tags,
  Upload,
} from "lucide-react";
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
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Catálogo Base
          </h1>
          <p className="text-sm text-slate-500">
            Produtos, preços de custo/venda e categorias em um só lugar.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {tab === "products" ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setImportOpen(true)}
                className="flex-1 sm:flex-none"
              >
                <Upload className="h-4 w-4" />
                Importar CSV
              </Button>
              <Button
                onClick={() => setProductCreateTrigger((n) => n + 1)}
                className="flex-1 sm:flex-none"
              >
                <PackagePlus className="h-4 w-4" />
                Novo Produto
              </Button>
            </>
          ) : (
            <Button
              onClick={() => setCategoryCreateTrigger((n) => n + 1)}
              className="w-full sm:w-auto"
            >
              <FolderPlus className="h-4 w-4" />
              Nova Categoria
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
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
