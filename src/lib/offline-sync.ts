import { ApiError, inventoryApi } from "@/services/inventory-api";
import {
  listOutboxOps,
  removeOutboxOp,
  updateOutboxOp,
  type OutboxOperation,
} from "@/lib/offline-store";
import type { InventoryItemDTO } from "@/types/inventory";

export interface OutboxSyncDeps {
  listOps?: (inventoryId: string) => Promise<OutboxOperation[]>;
  removeOp?: (id: string) => Promise<void>;
  updateOp?: (op: OutboxOperation) => Promise<void>;
  upsertItem?: (
    inventoryId: string,
    payload: { productId: string; mode: "add" | "set"; quantity: number },
    idempotencyKey: string
  ) => Promise<InventoryItemDTO>;
  removeItem?: (
    inventoryId: string,
    productId: string
  ) => Promise<{ deleted: boolean }>;
  onItemSynced?: (item: InventoryItemDTO) => void;
  onItemRemoved?: (productId: string) => void;
}

export interface FlushOutboxResult {
  syncedCount: number;
  remainingCount: number;
  stoppedByNetwork: boolean;
  conflictError: string | null;
}

/**
 * Reenvia em ordem estrita FIFO todas as operações pendentes na fila offline (Outbox)
 * usando o ID de cada operação como `X-Idempotency-Key` para impedir contagem duplicada.
 */
export async function flushOutboxForInventory(
  inventoryId: string,
  deps: OutboxSyncDeps = {}
): Promise<FlushOutboxResult> {
  const listOps = deps.listOps ?? listOutboxOps;
  const removeOp = deps.removeOp ?? removeOutboxOp;
  const updateOp = deps.updateOp ?? updateOutboxOp;
  const upsertItem = deps.upsertItem ?? inventoryApi.upsertInventoryItem;
  const removeItem = deps.removeItem ?? inventoryApi.removeInventoryItem;

  const ops = await listOps(inventoryId);
  let syncedCount = 0;

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    try {
      if (op.type === "upsert_item") {
        const updated = await upsertItem(
          op.inventoryId,
          {
            productId: op.productId,
            mode: op.mode ?? "add",
            quantity: op.quantity ?? 1,
          },
          op.id
        );
        deps.onItemSynced?.(updated);
      } else if (op.type === "remove_item") {
        try {
          await removeItem(op.inventoryId, op.productId);
        } catch (err) {
          // Se já não existe no servidor (404), consideramos sincronizado
          if (!(err instanceof ApiError && err.status === 404)) {
            throw err;
          }
        }
        deps.onItemRemoved?.(op.productId);
      }

      await removeOp(op.id);
      syncedCount += 1;
    } catch (err) {
      const isNetworkFailure =
        err instanceof ApiError && (err.isNetworkError || err.isTimeout);

      const errorMessage =
        err instanceof Error ? err.message : "Erro ao sincronizar operação.";

      await updateOp({
        ...op,
        retryCount: op.retryCount + 1,
        lastError: errorMessage,
      });

      const remainingCount = ops.length - i;

      if (isNetworkFailure) {
        return {
          syncedCount,
          remainingCount,
          stoppedByNetwork: true,
          conflictError: null,
        };
      }

      // Erro definitivo/conflito (ex: 409 inventário fechado, 400 negativo)
      return {
        syncedCount,
        remainingCount,
        stoppedByNetwork: false,
        conflictError: errorMessage,
      };
    }
  }

  return {
    syncedCount,
    remainingCount: 0,
    stoppedByNetwork: false,
    conflictError: null,
  };
}
