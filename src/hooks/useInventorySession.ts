"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import { triggerScanFeedback } from "@/lib/feedback";
import {
  computeInventoryTotals,
  filterAndSortInventoryItems,
} from "@/lib/inventory-calculations";
import type {
  CategoryDTO,
  InventoryDetailDTO,
  InventoryFilterMode,
  InventoryItemDTO,
  InventorySortMode,
  ProductDTO,
  ScannerMode,
} from "@/types/inventory";

export function useInventorySession(inventoryId: string) {
  const router = useRouter();
  const { showToast } = useToast();
  const { isOnline } = useOnlineStatus();

  const [inventory, setInventory] = useState<InventoryDetailDTO | null>(null);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [filter, setFilter] = useState<InventoryFilterMode>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [sort, setSort] = useState<InventorySortMode>("recent");

  const [scannerMode, setScannerMode] = useState<ScannerMode>("continuous");
  const [externalScannerMode, setExternalScannerMode] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(null);
  const [flashTrigger, setFlashTrigger] = useState(0);
  const [pageFlash, setPageFlash] = useState(false);
  const [highlightedProductId, setHighlightedProductId] = useState<
    string | null
  >(null);

  const [sheetProduct, setSheetProduct] = useState<ProductDTO | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [quickCreateCode, setQuickCreateCode] = useState<string | null>(null);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closingBusy, setClosingBusy] = useState(false);
  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopeningBusy, setReopeningBusy] = useState(false);
  const [duplicateBusy, setDuplicateBusy] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const requireOnline = useCallback(() => {
    const onlineNow =
      isOnline && (typeof navigator === "undefined" || navigator.onLine);
    if (!onlineNow) {
      showToast(
        "Sem conexão com a internet. Aguarde a reconexão para salvar bips e alterações.",
        "error",
        { duration: 4000 }
      );
      return false;
    }
    return true;
  }, [isOnline, showToast]);

  const loadData = useCallback(async () => {
    if (!inventoryId) return;
    setLoading(true);
    setNotFound(false);
    try {
      const [invData, catData] = await Promise.all([
        inventoryApi.getInventory(inventoryId),
        inventoryApi.listCategories(),
      ]);
      setInventory(invData);
      setCategories(catData);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        showToast("Erro ao carregar inventário.", "error");
      }
    } finally {
      setLoading(false);
    }
  }, [inventoryId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const countedByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of inventory?.items ?? []) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [inventory]);

  const visibleItems = useMemo(() => {
    return filterAndSortInventoryItems(inventory?.items ?? [], {
      filter,
      categoryId: categoryFilter,
      sort,
    });
  }, [inventory?.items, filter, categoryFilter, sort]);

  const flashSuccess = useCallback((productId: string) => {
    setFlashTrigger((n) => n + 1);
    setPageFlash(true);
    setHighlightedProductId(productId);
    setTimeout(() => setPageFlash(false), 300);
    setTimeout(() => {
      setHighlightedProductId((curr) => (curr === productId ? null : curr));
    }, 1500);
  }, []);

  const applyItemUpdate = useCallback((updatedItem: InventoryItemDTO) => {
    setInventory((prev) => {
      if (!prev) return prev;
      const filtered = prev.items.filter(
        (it) => it.productId !== updatedItem.productId
      );
      const nextItems = [updatedItem, ...filtered];
      const totals = computeInventoryTotals(nextItems);
      return {
        ...prev,
        items: nextItems,
        totalItems: totals.totalItems,
        totalUnits: totals.totalUnits,
        totalCost: totals.totalCost,
        totalSale: totals.totalSale,
      };
    });
  }, []);

  const removeItemFromState = useCallback((productId: string) => {
    setInventory((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.filter((it) => it.productId !== productId);
      const totals = computeInventoryTotals(nextItems);
      return {
        ...prev,
        items: nextItems,
        totalItems: totals.totalItems,
        totalUnits: totals.totalUnits,
        totalCost: totals.totalCost,
        totalSale: totals.totalSale,
      };
    });
  }, []);

  const handleContinuousAddOne = useCallback(
    async (product: ProductDTO) => {
      if (!inventory || inventory.status === "CLOSED") return;
      if (!requireOnline()) return;

      const existedBefore = countedByProductId.has(product.id);
      const prevQty = countedByProductId.get(product.id) ?? 0;

      try {
        const updated = await inventoryApi.upsertInventoryItem(inventory.id, {
          productId: product.id,
          mode: "add",
          quantity: 1,
        });
        applyItemUpdate(updated);
        triggerScanFeedback("success");
        flashSuccess(product.id);
        setLastScanLabel(`${product.name} → ${updated.quantity} un`);

        showToast(`+1 ${product.name} (total: ${updated.quantity})`, "success", {
          duration: 5000,
          action: {
            label: "Desfazer",
            onClick: async () => {
              if (!requireOnline()) return;
              try {
                if (!existedBefore) {
                  await inventoryApi.removeInventoryItem(
                    inventory.id,
                    product.id
                  );
                  removeItemFromState(product.id);
                } else {
                  const reverted = await inventoryApi.upsertInventoryItem(
                    inventory.id,
                    {
                      productId: product.id,
                      mode: "set",
                      quantity: prevQty,
                    }
                  );
                  applyItemUpdate(reverted);
                }
                showToast(`Bip desfeito em "${product.name}".`, "info");
              } catch {
                showToast("Não foi possível desfazer o bip.", "error");
              }
            },
          },
        });
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : "Erro ao somar item.",
          "error"
        );
      }
    },
    [
      inventory,
      requireOnline,
      countedByProductId,
      applyItemUpdate,
      removeItemFromState,
      flashSuccess,
      showToast,
    ]
  );

  const handleCodeDetected = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code || !inventory || inventory.status === "CLOSED") return;
      if (!requireOnline()) return;

      try {
        const exact = await inventoryApi.lookupProductByCode(code);
        if (exact) {
          if (scannerMode === "continuous") {
            await handleContinuousAddOne(exact);
          } else {
            triggerScanFeedback("success");
            setSheetProduct(exact);
          }
          return;
        }

        const matches = await inventoryApi.listProducts({ q: code });
        if (matches.length === 1) {
          if (scannerMode === "continuous") {
            await handleContinuousAddOne(matches[0]);
          } else {
            triggerScanFeedback("success");
            setSheetProduct(matches[0]);
          }
          return;
        }

        triggerScanFeedback("new");
        setScannerOpen(false);
        setQuickCreateCode(code);
      } catch {
        showToast("Erro ao consultar o catálogo.", "error");
      }
    },
    [inventory, requireOnline, scannerMode, handleContinuousAddOne, showToast]
  );

  const handleBottomSheetConfirm = useCallback(
    async (payload: {
      productId: string;
      mode: "add" | "set";
      quantity: number;
    }) => {
      if (!inventory) return;
      if (!requireOnline()) return;
      setSheetBusy(true);
      try {
        const updated = await inventoryApi.upsertInventoryItem(
          inventory.id,
          payload
        );
        applyItemUpdate(updated);
        triggerScanFeedback("success");
        flashSuccess(updated.productId);
        setSheetProduct(null);
        showToast(
          `${updated.product.name}: ${updated.quantity} un registradas`,
          "success"
        );
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : "Erro ao salvar quantidade.",
          "error"
        );
      } finally {
        setSheetBusy(false);
      }
    },
    [inventory, requireOnline, applyItemUpdate, flashSuccess, showToast]
  );

  const handleBottomSheetRemove = useCallback(
    async (productId: string) => {
      if (!inventory) return;
      if (!requireOnline()) return;
      setSheetBusy(true);
      try {
        await inventoryApi.removeInventoryItem(inventory.id, productId);
        removeItemFromState(productId);
        setSheetProduct(null);
        showToast("Item removido desta contagem.", "info");
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : "Erro ao remover item.",
          "error"
        );
      } finally {
        setSheetBusy(false);
      }
    },
    [inventory, requireOnline, removeItemFromState, showToast]
  );

  const handleCloseInventory = useCallback(async () => {
    if (!inventory) return;
    if (!requireOnline()) return;
    setClosingBusy(true);
    try {
      const closed = await inventoryApi.closeInventory(inventory.id);
      setInventory(closed);
      setCloseModalOpen(false);
      showToast("Inventário finalizado! Exportação CSV liberada.", "success");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao finalizar inventário.",
        "error"
      );
    } finally {
      setClosingBusy(false);
    }
  }, [inventory, requireOnline, showToast]);

  const handleReopenInventory = useCallback(async () => {
    if (!inventory) return;
    if (!requireOnline()) return;
    setReopeningBusy(true);
    try {
      const reopened = await inventoryApi.reopenInventory(inventory.id);
      setInventory(reopened);
      setReopenModalOpen(false);
      showToast("Inventário reaberto para edição.", "info");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao reabrir inventário.",
        "error"
      );
    } finally {
      setReopeningBusy(false);
    }
  }, [inventory, requireOnline, showToast]);

  const handleDuplicateInventory = useCallback(async () => {
    if (!inventory) return;
    if (!requireOnline()) return;
    setDuplicateBusy(true);
    try {
      const duplicated = await inventoryApi.duplicateInventory(inventory.id);
      showToast(
        `Sessão duplicada com ${duplicated.totalItems} produtos e referência anterior!`,
        "success"
      );
      router.push(`/inventories/${duplicated.id}`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao duplicar inventário.",
        "error"
      );
    } finally {
      setDuplicateBusy(false);
    }
  }, [inventory, requireOnline, router, showToast]);

  const handleDeleteInventory = useCallback(async () => {
    if (!inventory) return;
    if (!requireOnline()) return;
    setDeletingBusy(true);
    try {
      await inventoryApi.deleteInventory(inventory.id);
      showToast(`Inventário "${inventory.name}" excluído.`, "info");
      router.push("/");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao excluir inventário.",
        "error"
      );
    } finally {
      setDeletingBusy(false);
    }
  }, [inventory, requireOnline, router, showToast]);

  const handleQuickCreated = useCallback(
    (createdItem: InventoryItemDTO) => {
      applyItemUpdate(createdItem);
      triggerScanFeedback("success");
      flashSuccess(createdItem.productId);
      showToast(
        `"${createdItem.product.name}" criado e contado (${createdItem.quantity} un)!`,
        "success"
      );
    },
    [applyItemUpdate, flashSuccess, showToast]
  );

  return {
    inventory,
    categories,
    loading,
    notFound,
    isOnline,
    isClosed: inventory?.status === "CLOSED",
    countedByProductId,
    visibleItems,
    filter,
    setFilter,
    categoryFilter,
    setCategoryFilter,
    sort,
    setSort,
    scannerMode,
    setScannerMode,
    externalScannerMode,
    setExternalScannerMode,
    scannerOpen,
    setScannerOpen,
    lastScanLabel,
    setLastScanLabel,
    flashTrigger,
    pageFlash,
    highlightedProductId,
    sheetProduct,
    setSheetProduct,
    sheetBusy,
    quickCreateCode,
    setQuickCreateCode,
    closeModalOpen,
    setCloseModalOpen,
    closingBusy,
    reopenModalOpen,
    setReopenModalOpen,
    reopeningBusy,
    duplicateBusy,
    deleteModalOpen,
    setDeleteModalOpen,
    deletingBusy,
    handleContinuousAddOne,
    handleCodeDetected,
    handleBottomSheetConfirm,
    handleBottomSheetRemove,
    handleCloseInventory,
    handleReopenInventory,
    handleDuplicateInventory,
    handleDeleteInventory,
    handleQuickCreated,
  };
}
