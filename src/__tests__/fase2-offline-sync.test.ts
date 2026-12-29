import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearIdempotencyStore, runWithIdempotency } from "@/lib/idempotency";
import {
  matchProductByCode,
  searchProductsInCatalog,
  type OutboxOperation,
} from "@/lib/offline-store";
import { flushOutboxForInventory } from "@/lib/offline-sync";
import { ApiError } from "@/services/inventory-api";
import type { InventoryItemDTO, ProductDTO } from "@/types/inventory";

const SAMPLE_PRODUCTS: ProductDTO[] = [
  {
    id: "p1",
    name: "Água Mineral 500ml",
    ean: "7894900530001",
    internalCode: null,
    costPrice: 1.5,
    salePrice: 3.5,
    categoryId: "c1",
    category: { id: "c1", name: "Bebidas", color: "#0284c7" },
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: "p2",
    name: "Embalagem Kraft",
    ean: null,
    internalCode: "INT-0001",
    costPrice: 10,
    salePrice: 20,
    categoryId: "c2",
    category: { id: "c2", name: "Escritório", color: "#d97706" },
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
];

describe("Fase 2 — Idempotência, Cache Offline e Sincronização Outbox", () => {
  beforeEach(() => {
    clearIdempotencyStore();
  });

  it("executa operação apenas uma vez para a mesma Idempotency-Key (replay seguro)", async () => {
    let executions = 0;
    const executor = async () => {
      executions += 1;
      return { status: 200, body: { quantity: executions } };
    };

    const first = await runWithIdempotency("key-abc-123", executor);
    const second = await runWithIdempotency("key-abc-123", executor);

    expect(executions).toBe(1);
    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.body).toEqual({ quantity: 1 });
  });

  it("deduplica requisições concorrentes in-flight com a mesma Idempotency-Key", async () => {
    let executions = 0;
    const executor = async () => {
      executions += 1;
      await new Promise((r) => setTimeout(r, 25));
      return { status: 200, body: { quantity: 42 } };
    };

    const [a, b] = await Promise.all([
      runWithIdempotency("key-concurrent", executor),
      runWithIdempotency("key-concurrent", executor),
    ]);

    expect(executions).toBe(1);
    expect(a.body).toEqual({ quantity: 42 });
    expect(b.body).toEqual({ quantity: 42 });
    expect(a.replayed || b.replayed).toBe(true);
  });

  it("não memoriza respostas de erro 4xx/5xx no cache de idempotência", async () => {
    let attempt = 0;
    const res1 = await runWithIdempotency("key-retry-after-err", async () => {
      attempt += 1;
      return { status: 409, body: { error: "Fechado" } };
    });
    const res2 = await runWithIdempotency("key-retry-after-err", async () => {
      attempt += 1;
      return { status: 200, body: { ok: true } };
    });

    expect(attempt).toBe(2);
    expect(res1.status).toBe(409);
    expect(res2.status).toBe(200);
    expect(res2.replayed).toBe(false);
  });

  it("localiza e pesquisa produtos no cache local offline por EAN, INT-XXXX e nome sem acento", () => {
    expect(matchProductByCode(SAMPLE_PRODUCTS, "7894900530001")?.id).toBe("p1");
    expect(matchProductByCode(SAMPLE_PRODUCTS, "int-0001")?.id).toBe("p2");
    expect(matchProductByCode(SAMPLE_PRODUCTS, "999999")).toBeNull();

    const matches = searchProductsInCatalog(SAMPLE_PRODUCTS, "agua");
    expect(matches.map((m) => m.id)).toEqual(["p1"]);
  });

  it("sincroniza fila Outbox em ordem FIFO e preserva operações restantes se a rede cair no meio", async () => {
    const queue: OutboxOperation[] = [
      {
        id: "op-1",
        inventoryId: "inv-1",
        type: "upsert_item",
        productId: "p1",
        mode: "add",
        quantity: 1,
        createdAt: "2026-12-29T10:00:01.000Z",
        retryCount: 0,
      },
      {
        id: "op-2",
        inventoryId: "inv-1",
        type: "upsert_item",
        productId: "p2",
        mode: "add",
        quantity: 3,
        createdAt: "2026-12-29T10:00:02.000Z",
        retryCount: 0,
      },
    ];

    const sentKeys: string[] = [];
    let callCount = 0;

    const fakeUpsert = vi.fn(
      async (
        invId: string,
        payload: { productId: string; mode: "add" | "set"; quantity: number },
        idempotencyKey: string
      ): Promise<InventoryItemDTO> => {
        callCount += 1;
        sentKeys.push(idempotencyKey);
        if (callCount === 2) {
          throw new ApiError("Sem resposta", 0, { isNetworkError: true });
        }
        return {
          id: `item-${payload.productId}`,
          inventoryId: invId,
          productId: payload.productId,
          quantity: payload.quantity,
          previousQty: null,
          unitCost: 1,
          unitSale: 2,
          updatedAt: "2026-12-29T10:01:00.000Z",
          product: SAMPLE_PRODUCTS[0],
        };
      }
    );

    const listOps = async () => [...queue];
    const removeOp = async (id: string) => {
      const idx = queue.findIndex((o) => o.id === id);
      if (idx >= 0) queue.splice(idx, 1);
    };
    const updateOp = async (op: OutboxOperation) => {
      const idx = queue.findIndex((o) => o.id === op.id);
      if (idx >= 0) queue[idx] = op;
    };

    // 1ª tentativa: op-1 sincroniza, op-2 cai por rede e permanece preservada na fila
    const firstPass = await flushOutboxForInventory("inv-1", {
      listOps,
      removeOp,
      updateOp,
      upsertItem: fakeUpsert,
    });

    expect(firstPass).toEqual({
      syncedCount: 1,
      remainingCount: 1,
      stoppedByNetwork: true,
      conflictError: null,
    });
    expect(queue).toHaveLength(1);
    expect(queue[0].id).toBe("op-2");
    expect(queue[0].retryCount).toBe(1);

    // 2ª tentativa (rede voltou): op-2 sincroniza usando a MESMA key idempotente
    const secondPass = await flushOutboxForInventory("inv-1", {
      listOps,
      removeOp,
      updateOp,
      upsertItem: fakeUpsert,
    });

    expect(secondPass).toEqual({
      syncedCount: 1,
      remainingCount: 0,
      stoppedByNetwork: false,
      conflictError: null,
    });
    expect(queue).toHaveLength(0);
    expect(sentKeys).toEqual(["op-1", "op-2", "op-2"]);
  });

  it("interrompe e expõe erro de conflito (409) sem apagar a operação silenciosamente", async () => {
    const queue: OutboxOperation[] = [
      {
        id: "op-closed",
        inventoryId: "inv-1",
        type: "upsert_item",
        productId: "p1",
        mode: "add",
        quantity: 1,
        createdAt: "2026-12-29T10:00:01.000Z",
        retryCount: 0,
      },
    ];

    const result = await flushOutboxForInventory("inv-1", {
      listOps: async () => [...queue],
      removeOp: async () => {},
      updateOp: async (op) => {
        queue[0] = op;
      },
      upsertItem: async () => {
        throw new ApiError("Este inventário já foi finalizado.", 409);
      },
    });

    expect(result.syncedCount).toBe(0);
    expect(result.remainingCount).toBe(1);
    expect(result.stoppedByNetwork).toBe(false);
    expect(result.conflictError).toContain("finalizado");
    expect(queue).toHaveLength(1);
  });
});
