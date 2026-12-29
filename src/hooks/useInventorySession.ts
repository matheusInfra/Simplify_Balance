"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import { triggerScanFeedback } from "@/lib/feedback";
import type {
  CategoryDTO,
  InventoryDetailDTO,
  InventoryItemDTO,
  ProductDTO,
  ScannerMode,
} from "@/types/inventory";

function recomputeTotals(items: InventoryItemDTO[]) {
  const totalItems = items.length;
  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);
  const totalCost =
    Math.round(
      items.reduce((sum, it) => sum + it.quantity * it.unitCost, 0) * 100
    ) / 100;
  const totalSale =
    Math.round(
      items.reduce((sum, it) => sum + it.quantity * it.unitSale, 0) * 100
    ) / 100;

  return { totalItems, totalUnits, totalCost, totalSale };
}

export function useInventorySession(inventoryId: string) {
  const router = useRouter();
  const { showToast } = useToast();

  const [inventory, setInventory] = useState<InventoryDetailDTO | null>(null);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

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
      return {
        ...prev,
        items: nextItems,
        ...recomputeTotals(nextItems),
      };
    });
  }, []);

  const removeItemFromState = useCallback((productId: string) => {
    setInventory((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.filter((it) => it.productId !== productId);
      return {
        ...prev,
        items: nextItems,
        ...recomputeTotals(nextItems),
      };
    });
  }, []);

  const handleContinuousAddOne = useCallback(
    async (product: ProductDTO) => {
      if (!inventory || inventory.status === "CLOSED") return;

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

        // Toast com botão "Desfazer" por 5 segundos
        showToast(`+1 ${product.name} (total: ${updated.quantity})`, "success", {
          duration: 5000,
          action: {
            label: "Desfazer",
            onClick: async () => {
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
    [inventory, scannerMode, handleContinuousAddOne, showToast]
  );

  const handleBottomSheetConfirm = useCallback(
    async (payload: {
      productId: string;
      mode: "add" | "set";
      quantity: number;
    }) => {
      if (!inventory) return;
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
    [inventory, applyItemUpdate, flashSuccess, showToast]
  );

  const handleBottomSheetRemove = useCallback(
    async (productId: string) => {
      if (!inventory) return;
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
    [inventory, removeItemFromState, showToast]
  );

  const handleCloseInventory = useCallback(async () => {
    if (!inventory) return;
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
  }, [inventory, showToast]);

  const handleReopenInventory = useCallback(async () => {
    if (!inventory) return;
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
  }, [inventory, showToast]);

  const handleDuplicateInventory = useCallback(async () => {
    if (!inventory) return;
    setDuplicateBusy(true);
    try {
      const duplicated = await inventoryApi.duplicateInventory(inventory.id);
      showToast(
        `Sessão duplicada com ${duplicated.totalItems} produtos zerados!`,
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
  }, [inventory, router, showToast]);

  const handleDeleteInventory = useCallback(async () => {
    if (!inventory) return;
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
  }, [inventory, router, showToast]);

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
    isClosed: inventory?.status === "CLOSED",
    countedByProductId,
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
