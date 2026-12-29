import type {
  CategoryDTO,
  CsvImportSummaryDTO,
  DashboardDataDTO,
  InventoryDetailDTO,
  InventoryItemDTO,
  InventorySummaryDTO,
  ProductDTO,
} from "@/types/inventory";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : "Erro ao comunicar com o servidor.";
    throw new ApiError(message, res.status);
  }

  return data as T;
}

export const inventoryApi = {
  // === Dashboard ===
  getDashboard(inventoryId?: string): Promise<DashboardDataDTO> {
    const qs = inventoryId
      ? `?inventoryId=${encodeURIComponent(inventoryId)}`
      : "";
    return requestJson<DashboardDataDTO>(`/api/dashboard${qs}`, {
      cache: "no-store",
    });
  },

  // === Inventories ===
  listInventories(): Promise<InventorySummaryDTO[]> {
    return requestJson<InventorySummaryDTO[]>("/api/inventories", {
      cache: "no-store",
    });
  },

  getInventory(id: string): Promise<InventoryDetailDTO> {
    return requestJson<InventoryDetailDTO>(
      `/api/inventories/${encodeURIComponent(id)}`,
      { cache: "no-store" }
    );
  },

  createInventory(name: string): Promise<InventorySummaryDTO> {
    return requestJson<InventorySummaryDTO>("/api/inventories", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
  },

  renameInventory(id: string, name: string): Promise<InventorySummaryDTO> {
    return requestJson<InventorySummaryDTO>(
      `/api/inventories/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ name }),
      }
    );
  },

  deleteInventory(id: string): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `/api/inventories/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
  },

  closeInventory(id: string): Promise<InventoryDetailDTO> {
    return requestJson<InventoryDetailDTO>(
      `/api/inventories/${encodeURIComponent(id)}/close`,
      { method: "POST" }
    );
  },

  reopenInventory(id: string): Promise<InventoryDetailDTO> {
    return requestJson<InventoryDetailDTO>(
      `/api/inventories/${encodeURIComponent(id)}/reopen`,
      { method: "POST" }
    );
  },

  duplicateInventory(
    id: string,
    name?: string
  ): Promise<InventorySummaryDTO> {
    return requestJson<InventorySummaryDTO>(
      `/api/inventories/${encodeURIComponent(id)}/duplicate`,
      {
        method: "POST",
        body: JSON.stringify(name ? { name } : {}),
      }
    );
  },

  getExportCsvUrl(id: string): string {
    return `/api/inventories/${encodeURIComponent(id)}/export`;
  },

  // === Inventory Items ===
  upsertInventoryItem(
    inventoryId: string,
    payload: { productId: string; mode: "add" | "set"; quantity: number }
  ): Promise<InventoryItemDTO> {
    return requestJson<InventoryItemDTO>(
      `/api/inventories/${encodeURIComponent(inventoryId)}/items`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  quickCreateAndCount(
    inventoryId: string,
    payload: {
      name: string;
      ean?: string | null;
      categoryId?: string | null;
      costPrice?: number;
      salePrice?: number;
      quantity: number;
    }
  ): Promise<InventoryItemDTO> {
    return requestJson<InventoryItemDTO>(
      `/api/inventories/${encodeURIComponent(inventoryId)}/items`,
      {
        method: "POST",
        body: JSON.stringify({ quickCreate: true, ...payload }),
      }
    );
  },

  removeInventoryItem(
    inventoryId: string,
    productId: string
  ): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `/api/inventories/${encodeURIComponent(inventoryId)}/items/${encodeURIComponent(productId)}`,
      { method: "DELETE" }
    );
  },

  // === Products (Catálogo Base) ===
  listProducts(params?: {
    q?: string;
    categoryId?: string;
  }): Promise<ProductDTO[]> {
    const search = new URLSearchParams();
    if (params?.q?.trim()) search.set("q", params.q.trim());
    if (params?.categoryId) search.set("categoryId", params.categoryId);
    const qs = search.toString();
    return requestJson<ProductDTO[]>(`/api/products${qs ? `?${qs}` : ""}`, {
      cache: "no-store",
    });
  },

  async lookupProductByCode(code: string): Promise<ProductDTO | null> {
    try {
      return await requestJson<ProductDTO>(
        `/api/products/lookup/${encodeURIComponent(code.trim())}`,
        { cache: "no-store" }
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  },

  createProduct(payload: {
    name: string;
    ean?: string | null;
    categoryId?: string | null;
    costPrice?: number;
    salePrice?: number;
  }): Promise<ProductDTO> {
    return requestJson<ProductDTO>("/api/products", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateProduct(
    id: string,
    payload: {
      name?: string;
      ean?: string | null;
      categoryId?: string | null;
      costPrice?: number;
      salePrice?: number;
    }
  ): Promise<ProductDTO> {
    return requestJson<ProductDTO>(`/api/products/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteProduct(id: string): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `/api/products/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
  },

  importProductsCsv(csv: string): Promise<CsvImportSummaryDTO> {
    return requestJson<CsvImportSummaryDTO>("/api/products/import", {
      method: "POST",
      body: JSON.stringify({ csv }),
    });
  },

  // === Categories ===
  listCategories(): Promise<CategoryDTO[]> {
    return requestJson<CategoryDTO[]>("/api/categories", { cache: "no-store" });
  },

  createCategory(payload: {
    name: string;
    color: string;
  }): Promise<CategoryDTO> {
    return requestJson<CategoryDTO>("/api/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateCategory(
    id: string,
    payload: { name?: string; color?: string }
  ): Promise<CategoryDTO> {
    return requestJson<CategoryDTO>(
      `/api/categories/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
  },

  deleteCategory(id: string): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `/api/categories/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
  },
};
