"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import { triggerScanFeedback } from "@/lib/feedback";
import { createAsyncQueue } from "@/lib/async-queue";
import {
  computeInventoryTotals,
  filterAndSortInventoryItems,
} from "@/lib/inventory-calculations";
import { downloadInventoryPdfReport } from "@/lib/pdf-report-generator";
import type { PdfReportFilter } from "@/lib/pdf-report-data";
import {
  clearOutboxForInventory,
  createIdempotencyKey,
  enqueueOutboxOp,
  getCatalogCache,
  listOutboxOps,
  matchProductByCode,
  removeOutboxOp,
  saveCatalogCache,
  searchProductsInCatalog,
  upsertCachedProduct,
} from "@/lib/offline-store";
import { flushOutboxForInventory } from "@/lib/offline-sync";
import type {
  CategoryDTO,
  InventoryDetailDTO,
  InventoryFilterMode,
  InventoryItemDTO,
  InventorySortMode,
  ProductDTO,
  ScannerMode,
} from "@/types/inventory";

function isNetworkOrTimeoutError(err: unknown): boolean {
  return err instanceof ApiError && (err.isNetworkError || err.isTimeout);
}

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
  const [blindCount, setBlindCount] = useState(false);
  const [pageFlash, setPageFlash] = useState(false);
  const [highlightedProductId, setHighlightedProductId] = useState<
    string | null
  >(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // Estado da fila offline persistente (IndexedDB Outbox)
  const [outboxCount, setOutboxCount] = useState(0);
  const [syncingOutbox, setSyncingOutbox] = useState(false);
  const [syncConflictError, setSyncConflictError] = useState<string | null>(
    null
  );

  const [sheetProduct, setSheetProduct] = useState<ProductDTO | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [quickCreateCode, setQuickCreateCode] = useState<string | null>(null);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closingBusy, setClosingBusy] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopeningBusy, setReopeningBusy] = useState(false);
  const [duplicateBusy, setDuplicateBusy] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const mutationQueueRef = useRef<ReturnType<typeof createAsyncQueue> | null>(
    null
  );
  if (!mutationQueueRef.current) {
    mutationQueueRef.current = createAsyncQueue((count) =>
      setPendingSyncCount(count)
    );
  }

  const syncingRef = useRef(false);

  const isCurrentlyOnline = useCallback(() => {
    return isOnline && (typeof navigator === "undefined" || navigator.onLine);
  }, [isOnline]);

  const requireOnline = useCallback(
    (actionLabel = "esta ação") => {
      if (!isCurrentlyOnline()) {
        showToast(
          `Sem conexão com a internet. Reconecte-se para concluir ${actionLabel}.`,
          "error",
          { duration: 4000 }
        );
        return false;
      }
      return true;
    },
    [isCurrentlyOnline, showToast]
  );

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

  const applyOptimisticUpsert = useCallback(
    (
      invId: string,
      product: ProductDTO,
      mode: "add" | "set",
      quantity: number
    ) => {
      let computedQty = 0;
      setInventory((prev) => {
        if (!prev) return prev;
        const existing = prev.items.find((it) => it.productId === product.id);
        const currentQty = existing?.quantity ?? 0;
        const nextQty = Math.max(
          0,
          mode === "set" ? quantity : currentQty + quantity
        );
        computedQty = nextQty;

        const optimisticItem: InventoryItemDTO = existing
          ? {
              ...existing,
              quantity: nextQty,
              updatedAt: new Date().toISOString(),
            }
          : {
              id: `offline-${product.id}`,
              inventoryId: invId,
              productId: product.id,
              quantity: nextQty,
              previousQty: null,
              unitCost: product.costPrice,
              unitSale: product.salePrice,
              updatedAt: new Date().toISOString(),
              product,
            };

        const filtered = prev.items.filter((it) => it.productId !== product.id);
        const nextItems = [optimisticItem, ...filtered];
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
      return computedQty;
    },
    []
  );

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

  const refreshOutboxCount = useCallback(async () => {
    if (!inventoryId) return 0;
    const ops = await listOutboxOps(inventoryId);
    setOutboxCount(ops.length);
    return ops.length;
  }, [inventoryId]);

  const syncOutbox = useCallback(
    async (silentIfEmpty = true) => {
      if (!inventoryId || syncingRef.current || !isCurrentlyOnline()) return;

      const ops = await listOutboxOps(inventoryId);
      setOutboxCount(ops.length);
      if (ops.length === 0) {
        setSyncConflictError(null);
        if (!silentIfEmpty) {
          showToast("Tudo já está sincronizado.", "info");
        }
        return;
      }

      syncingRef.current = true;
      setSyncingOutbox(true);
      setSyncConflictError(null);

      try {
        const result = await flushOutboxForInventory(inventoryId, {
          onItemSynced: (item) => applyItemUpdate(item),
          onItemRemoved: (prodId) => removeItemFromState(prodId),
        });

        setOutboxCount(result.remainingCount);

        if (result.conflictError) {
          setSyncConflictError(result.conflictError);
          showToast(`Conflito na sincronização: ${result.conflictError}`, "error", {
            duration: 5000,
          });
        } else if (result.syncedCount > 0) {
          // Recarrega o inventário do servidor para consistência absoluta
          try {
            const fresh = await inventoryApi.getInventory(inventoryId);
            setInventory(fresh);
          } catch {
            // já atualizamos item a item via onItemSynced
          }

          showToast(
            `${result.syncedCount} ${
              result.syncedCount === 1
                ? "alteração sincronizada"
                : "alterações sincronizadas"
            } com sucesso!`,
            "success"
          );
        }
      } finally {
        syncingRef.current = false;
        setSyncingOutbox(false);
      }
    },
    [
      inventoryId,
      isCurrentlyOnline,
      applyItemUpdate,
      removeItemFromState,
      showToast,
    ]
  );

  const handleDiscardOutboxConflict = useCallback(async () => {
    if (!inventoryId) return;
    await clearOutboxForInventory(inventoryId);
    setOutboxCount(0);
    setSyncConflictError(null);
    if (isCurrentlyOnline()) {
      try {
        const fresh = await inventoryApi.getInventory(inventoryId);
        setInventory(fresh);
      } catch {
        // ignore
      }
    }
    showToast("Fila local limpa e estado recarregado do servidor.", "info");
  }, [inventoryId, isCurrentlyOnline, showToast]);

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

      // Atualiza cache offline do catálogo em segundo plano (sem bloquear a tela)
      inventoryApi
        .listProducts()
        .then((allProducts) => saveCatalogCache(allProducts))
        .catch(() => {});

      const pendingOps = await refreshOutboxCount();
      if (pendingOps > 0 && isCurrentlyOnline()) {
        syncOutbox(true);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Erro ao carregar inventário.",
          "error"
        );
      }
    } finally {
      setLoading(false);
    }
  }, [inventoryId, refreshOutboxCount, isCurrentlyOnline, syncOutbox, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Restaura preferência local de Contagem Cega por sessão (sem alterar banco)
  useEffect(() => {
    if (!inventoryId || typeof window === "undefined") return;
    try {
      const stored = window.localStorage.getItem(
        `simplify-balance:blind:${inventoryId}`
      );
      setBlindCount(stored === "1");
    } catch {
      // ignore storage errors
    }
  }, [inventoryId]);

  const toggleBlindCount = useCallback(() => {
    setBlindCount((prev) => {
      const next = !prev;
      if (next && filter === "divergent") {
        setFilter("all");
      }
      if (inventoryId && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            `simplify-balance:blind:${inventoryId}`,
            next ? "1" : "0"
          );
        } catch {
          // ignore
        }
      }
      showToast(
        next
          ? "Contagem cega ativada — saldos anteriores ocultos até a conferência."
          : "Contagem cega desativada — divergências visíveis na lista.",
        "info"
      );
      return next;
    });
  }, [filter, inventoryId, showToast]);

  // Auto-sincroniza assim que a conexão voltar
  useEffect(() => {
    if (isOnline && outboxCount > 0 && !syncConflictError) {
      syncOutbox(true);
    }
  }, [isOnline, outboxCount, syncConflictError, syncOutbox]);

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
    setPageFlash(true);
    setHighlightedProductId(productId);
    setTimeout(() => setPageFlash(false), 300);
    setTimeout(() => {
      setHighlightedProductId((curr) => (curr === productId ? null : curr));
    }, 1500);
  }, []);

  const queueOfflineUpsert = useCallback(
    async (
      invId: string,
      product: ProductDTO,
      mode: "add" | "set",
      quantity: number,
      opId: string
    ) => {
      await enqueueOutboxOp({
        id: opId,
        inventoryId: invId,
        type: "upsert_item",
        productId: product.id,
        mode,
        quantity,
        createdAt: new Date().toISOString(),
        retryCount: 0,
      });
      await refreshOutboxCount();
      const nextQty = applyOptimisticUpsert(invId, product, mode, quantity);
      triggerScanFeedback("success");
      flashSuccess(product.id);
      return nextQty;
    },
    [refreshOutboxCount, applyOptimisticUpsert, flashSuccess]
  );

  const handleContinuousAddOne = useCallback(
    async (product: ProductDTO) => {
      if (!inventory || inventory.status === "CLOSED") return;

      const currentInvId = inventory.id;
      const queue = mutationQueueRef.current!;

      await queue.enqueue(async () => {
        const opId = createIdempotencyKey();

        // Se já está offline (ou já há fila pendente para manter ordem FIFO estrita), grava no IndexedDB
        const pendingBefore = (await listOutboxOps(currentInvId)).length;
        if (!isCurrentlyOnline() || pendingBefore > 0) {
          const nextQty = await queueOfflineUpsert(
            currentInvId,
            product,
            "add",
            1,
            opId
          );
          showToast(
            `Salvo offline: +1 ${product.name} (${nextQty} un)`,
            "info",
            {
              duration: 5000,
              action: {
                label: "Desfazer",
                onClick: async () => {
                  // Se o bip ainda está na fila sem enviar, remove direto; senão enfileira -1
                  const currentOps = await listOutboxOps(currentInvId);
                  if (currentOps.some((o) => o.id === opId)) {
                    await removeOutboxOp(opId);
                    await refreshOutboxCount();
                    applyOptimisticUpsert(currentInvId, product, "add", -1);
                  } else {
                    await queueOfflineUpsert(
                      currentInvId,
                      product,
                      "add",
                      -1,
                      createIdempotencyKey()
                    );
                  }
                  showToast(`-1 desfeito em "${product.name}".`, "info");
                },
              },
            }
          );
          return;
        }

        try {
          const updated = await inventoryApi.upsertInventoryItem(
            currentInvId,
            { productId: product.id, mode: "add", quantity: 1 },
            opId
          );
          applyItemUpdate(updated);
          triggerScanFeedback("success");
          flashSuccess(product.id);

          showToast(
            `+1 ${product.name} (total: ${updated.quantity})`,
            "success",
            {
              duration: 5000,
              action: {
                label: "Desfazer",
                onClick: () => {
                  queue.enqueue(async () => {
                    const undoKey = createIdempotencyKey();
                    if (!isCurrentlyOnline()) {
                      await queueOfflineUpsert(
                        currentInvId,
                        product,
                        "add",
                        -1,
                        undoKey
                      );
                      showToast(
                        `-1 salvo offline para "${product.name}".`,
                        "info"
                      );
                      return;
                    }

                    try {
                      const decremented =
                        await inventoryApi.upsertInventoryItem(
                          currentInvId,
                          { productId: product.id, mode: "add", quantity: -1 },
                          undoKey
                        );

                      if (
                        decremented.quantity === 0 &&
                        decremented.previousQty === null
                      ) {
                        await inventoryApi.removeInventoryItem(
                          currentInvId,
                          product.id
                        );
                        removeItemFromState(product.id);
                      } else {
                        applyItemUpdate(decremented);
                      }
                      showToast(`-1 desfeito em "${product.name}".`, "info");
                    } catch (undoErr) {
                      if (isNetworkOrTimeoutError(undoErr)) {
                        await queueOfflineUpsert(
                          currentInvId,
                          product,
                          "add",
                          -1,
                          undoKey
                        );
                        showToast(
                          `-1 salvo offline para "${product.name}".`,
                          "info"
                        );
                        return;
                      }
                      showToast(
                        undoErr instanceof ApiError
                          ? undoErr.message
                          : "Não foi possível desfazer o bip.",
                        "error"
                      );
                    }
                  });
                },
              },
            }
          );
        } catch (err) {
          // Falha de rede ou timeout (Lie-Fi): preserva o bip no IndexedDB com o MESMO opId (idempotente!)
          if (isNetworkOrTimeoutError(err)) {
            const nextQty = await queueOfflineUpsert(
              currentInvId,
              product,
              "add",
              1,
              opId
            );
            showToast(
              `Conexão instável — salvo offline: +1 ${product.name} (${nextQty} un)`,
              "info",
              { duration: 4500 }
            );
            return;
          }

          showToast(
            err instanceof ApiError ? err.message : "Erro ao somar item.",
            "error"
          );
        }
      });
    },
    [
      inventory,
      isCurrentlyOnline,
      queueOfflineUpsert,
      refreshOutboxCount,
      applyOptimisticUpsert,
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

      const lookupFromCache = async (): Promise<ProductDTO | null> => {
        const cached = await getCatalogCache();
        const exact = matchProductByCode(cached, code);
        if (exact) return exact;
        const textMatches = searchProductsInCatalog(cached, code);
        return textMatches.length === 1 ? textMatches[0] : null;
      };

      const dispatchProduct = async (prod: ProductDTO) => {
        if (scannerMode === "continuous") {
          await handleContinuousAddOne(prod);
        } else {
          triggerScanFeedback("success");
          setSheetProduct(prod);
        }
      };

      // Se offline, busca direto no cache local (IndexedDB)
      if (!isCurrentlyOnline()) {
        const cachedProd = await lookupFromCache();
        if (cachedProd) {
          await dispatchProduct(cachedProd);
          return;
        }
        triggerScanFeedback("new");
        showToast(
          `Código "${code}" não encontrado no cache offline. Conecte-se para cadastrar um novo produto.`,
          "error",
          { duration: 4500 }
        );
        return;
      }

      try {
        const exact = await inventoryApi.lookupProductByCode(code);
        if (exact) {
          await upsertCachedProduct(exact);
          await dispatchProduct(exact);
          return;
        }

        const matches = await inventoryApi.listProducts({ q: code });
        if (matches.length === 1) {
          await upsertCachedProduct(matches[0]);
          await dispatchProduct(matches[0]);
          return;
        }

        triggerScanFeedback("new");
        setQuickCreateCode(code);
      } catch (err) {
        // Fallback para cache local em caso de rede instável (Lie-Fi)
        if (isNetworkOrTimeoutError(err)) {
          const cachedProd = await lookupFromCache();
          if (cachedProd) {
            await dispatchProduct(cachedProd);
            return;
          }
        }
        showToast(
          err instanceof ApiError
            ? err.message
            : "Erro ao consultar o catálogo.",
          "error"
        );
      }
    },
    [
      inventory,
      isCurrentlyOnline,
      scannerMode,
      handleContinuousAddOne,
      showToast,
    ]
  );

  const handleBottomSheetConfirm = useCallback(
    async (payload: {
      productId: string;
      mode: "add" | "set";
      quantity: number;
    }) => {
      if (!inventory) return;
      const targetProduct =
        sheetProduct ??
        inventory.items.find((it) => it.productId === payload.productId)
          ?.product ??
        null;

      setSheetBusy(true);
      const opId = createIdempotencyKey();

      try {
        const pendingBefore = (await listOutboxOps(inventory.id)).length;
        if ((!isCurrentlyOnline() || pendingBefore > 0) && targetProduct) {
          const nextQty = await queueOfflineUpsert(
            inventory.id,
            targetProduct,
            payload.mode,
            payload.quantity,
            opId
          );
          setSheetProduct(null);
          showToast(
            `Salvo offline: ${targetProduct.name} (${nextQty} un)`,
            "info"
          );
          return;
        }

        const updated = await mutationQueueRef.current!.enqueue(() =>
          inventoryApi.upsertInventoryItem(inventory.id, payload, opId)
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
        if (isNetworkOrTimeoutError(err) && targetProduct) {
          const nextQty = await queueOfflineUpsert(
            inventory.id,
            targetProduct,
            payload.mode,
            payload.quantity,
            opId
          );
          setSheetProduct(null);
          showToast(
            `Conexão instável — salvo offline: ${targetProduct.name} (${nextQty} un)`,
            "info"
          );
          return;
        }

        showToast(
          err instanceof ApiError ? err.message : "Erro ao salvar quantidade.",
          "error"
        );
      } finally {
        setSheetBusy(false);
      }
    },
    [
      inventory,
      sheetProduct,
      isCurrentlyOnline,
      queueOfflineUpsert,
      applyItemUpdate,
      flashSuccess,
      showToast,
    ]
  );

  const handleBottomSheetRemove = useCallback(
    async (productId: string) => {
      if (!inventory) return;
      setSheetBusy(true);
      const opId = createIdempotencyKey();

      try {
        const pendingBefore = (await listOutboxOps(inventory.id)).length;
        if (!isCurrentlyOnline() || pendingBefore > 0) {
          await enqueueOutboxOp({
            id: opId,
            inventoryId: inventory.id,
            type: "remove_item",
            productId,
            createdAt: new Date().toISOString(),
            retryCount: 0,
          });
          await refreshOutboxCount();
          removeItemFromState(productId);
          setSheetProduct(null);
          showToast("Remoção salva offline — sincronizará ao reconectar.", "info");
          return;
        }

        await mutationQueueRef.current!.enqueue(() =>
          inventoryApi.removeInventoryItem(inventory.id, productId)
        );
        removeItemFromState(productId);
        setSheetProduct(null);
        showToast("Item removido desta contagem.", "info");
      } catch (err) {
        if (isNetworkOrTimeoutError(err)) {
          await enqueueOutboxOp({
            id: opId,
            inventoryId: inventory.id,
            type: "remove_item",
            productId,
            createdAt: new Date().toISOString(),
            retryCount: 0,
          });
          await refreshOutboxCount();
          removeItemFromState(productId);
          setSheetProduct(null);
          showToast("Conexão instável — remoção salva offline.", "info");
          return;
        }
        showToast(
          err instanceof ApiError ? err.message : "Erro ao remover item.",
          "error"
        );
      } finally {
        setSheetBusy(false);
      }
    },
    [inventory, isCurrentlyOnline, refreshOutboxCount, removeItemFromState, showToast]
  );

  const handleCloseInventory = useCallback(async (): Promise<InventoryDetailDTO | null> => {
    if (!inventory) return null;
    if (!requireOnline("o encerramento do inventário")) return null;

    const pendingOps = await refreshOutboxCount();
    if (pendingOps > 0) {
      showToast(
        "Sincronize as alterações offline pendentes antes de finalizar o inventário.",
        "error",
        { duration: 4500 }
      );
      return null;
    }

    setClosingBusy(true);
    try {
      const closed = await mutationQueueRef.current!.enqueue(() =>
        inventoryApi.closeInventory(inventory.id)
      );
      setInventory(closed);
      showToast(
        "Inventário finalizado! Relatório PDF e CSV liberados.",
        "success"
      );
      return closed;
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao finalizar inventário.",
        "error"
      );
      return null;
    } finally {
      setClosingBusy(false);
    }
  }, [inventory, requireOnline, refreshOutboxCount, showToast]);

  const handleDownloadPdf = useCallback(
    async (
      reportFilter: PdfReportFilter = "all",
      targetInventory?: InventoryDetailDTO
    ) => {
      const target = targetInventory ?? inventory;
      if (!target) return;
      setPdfGenerating(true);
      try {
        const filename = await downloadInventoryPdfReport(target, reportFilter);
        showToast(`Relatório PDF gerado: ${filename}`, "success");
      } catch (err) {
        showToast(
          err instanceof Error
            ? `Erro ao gerar PDF: ${err.message}`
            : "Erro ao gerar relatório PDF.",
          "error"
        );
      } finally {
        setPdfGenerating(false);
      }
    },
    [inventory, showToast]
  );

  const handleReopenInventory = useCallback(async () => {
    if (!inventory) return;
    if (!requireOnline("a reabertura")) return;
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
    if (!requireOnline("a duplicação")) return;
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
    if (!requireOnline("a exclusão")) return;
    setDeletingBusy(true);
    try {
      await clearOutboxForInventory(inventory.id);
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
      upsertCachedProduct(createdItem.product).catch(() => {});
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
    pendingSyncCount,
    outboxCount,
    syncingOutbox,
    syncConflictError,
    syncOutbox,
    handleDiscardOutboxConflict,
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
    blindCount,
    toggleBlindCount,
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
    pdfGenerating,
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
    handleDownloadPdf,
    handleReopenInventory,
    handleDuplicateInventory,
    handleDeleteInventory,
    handleQuickCreated,
  };
}
