import type {
  CategoryDTO,
  CsvImportSummaryDTO,
  DashboardDataDTO,
  ErpInventoryImportResultDTO,
  InventoryDetailDTO,
  InventoryItemDTO,
  InventorySummaryDTO,
  ProductDTO,
} from "@/types/inventory";

export class ApiError extends Error {
  status: number;
  isTimeout: boolean;
  isNetworkError: boolean;

  constructor(
    message: string,
    status: number,
    opts?: { isTimeout?: boolean; isNetworkError?: boolean }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isTimeout = opts?.isTimeout ?? false;
    this.isNetworkError = opts?.isNetworkError ?? false;
  }
}

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 12_000;

async function fetchWithTimeout(
  url: string,
  options: RequestOptions
): Promise<Response> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, signal, ...rest } = options;
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new ApiError("Requisição cancelada.", 0, { isNetworkError: true });
    }
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    return await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(rest.headers ?? {}),
      },
    });
  } catch (err) {
    if (timedOut) {
      throw new ApiError(
        "A requisição demorou demais (conexão instável). Verifique o Wi-Fi e tente novamente.",
        408,
        { isTimeout: true }
      );
    }
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      "Sem resposta do servidor. Verifique sua conexão e tente novamente.",
      0,
      { isNetworkError: true }
    );
  } finally {
    clearTimeout(timer);
    if (signal) {
      signal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export async function requestJson<T>(
  url: string,
  init?: RequestOptions
): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const isSafeGet = method === "GET";
  const maxAttempts = isSafeGet ? 2 : 1;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchWithTimeout(url, init ?? {});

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

        if (
          res.status === 401 &&
          typeof window !== "undefined" &&
          window.location.pathname !== "/login"
        ) {
          const next = encodeURIComponent(
            `${window.location.pathname}${window.location.search}`
          );
          window.location.assign(`/login?next=${next}`);
        }

        // Retry automático apenas para GET em erro transitório 5xx
        if (isSafeGet && res.status >= 500 && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }

        throw new ApiError(message, res.status);
      }

      return data as T;
    } catch (err) {
      lastError = err;
      const retryableNetwork =
        err instanceof ApiError && (err.isNetworkError || err.isTimeout);
      if (isSafeGet && retryableNetwork && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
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

  importErpInventory(payload: {
    name: string;
    csv: string;
  }): Promise<ErpInventoryImportResultDTO> {
    return requestJson<ErpInventoryImportResultDTO>(
      "/api/inventories/import-erp",
      {
        method: "POST",
        body: JSON.stringify(payload),
        timeoutMs: 30_000,
      }
    );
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
    payload: { productId: string; mode: "add" | "set"; quantity: number },
    idempotencyKey?: string
  ): Promise<InventoryItemDTO> {
    return requestJson<InventoryItemDTO>(
      `/api/inventories/${encodeURIComponent(inventoryId)}/items`,
      {
        method: "POST",
        headers: idempotencyKey
          ? { "X-Idempotency-Key": idempotencyKey }
          : undefined,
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
    },
    idempotencyKey?: string
  ): Promise<InventoryItemDTO> {
    return requestJson<InventoryItemDTO>(
      `/api/inventories/${encodeURIComponent(inventoryId)}/items`,
      {
        method: "POST",
        headers: idempotencyKey
          ? { "X-Idempotency-Key": idempotencyKey }
          : undefined,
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
      timeoutMs: 30_000,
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
