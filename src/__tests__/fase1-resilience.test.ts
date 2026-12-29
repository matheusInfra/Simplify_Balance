import { afterEach, describe, expect, it, vi } from "vitest";
import { createAsyncQueue } from "@/lib/async-queue";
import { ApiError, requestJson } from "@/services/inventory-api";

describe("Fase 1 — Fila FIFO de Bips e Resiliência de Rede", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("executa rajada de bips estritamente em ordem FIFO sem race condition", async () => {
    const order: string[] = [];
    const pendingHistory: number[] = [];
    const queue = createAsyncQueue((count) => pendingHistory.push(count));

    const p1 = queue.enqueue(async () => {
      await new Promise((r) => setTimeout(r, 40));
      order.push("bip-1");
      return 1;
    });

    const p2 = queue.enqueue(async () => {
      await new Promise((r) => setTimeout(r, 5));
      order.push("bip-2");
      return 2;
    });

    const p3 = queue.enqueue(async () => {
      order.push("bip-3");
      return 3;
    });

    const results = await Promise.all([p1, p2, p3]);
    expect(results).toEqual([1, 2, 3]);
    expect(order).toEqual(["bip-1", "bip-2", "bip-3"]);
    expect(queue.getPendingCount()).toBe(0);
    expect(pendingHistory[pendingHistory.length - 1]).toBe(0);
  });

  it("continua processando próximos bips mesmo se uma tarefa falhar", async () => {
    const queue = createAsyncQueue();

    const failing = queue.enqueue(async () => {
      throw new Error("falha transitória");
    });

    const succeeding = queue.enqueue(async () => "ok");

    await expect(failing).rejects.toThrow("falha transitória");
    await expect(succeeding).resolves.toBe("ok");
    expect(queue.getPendingCount()).toBe(0);
  });

  it("dispara ApiError de timeout (408) quando o servidor não responde dentro do limite", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        })
    );

    await expect(
      requestJson("/api/inventories", { method: "POST", timeoutMs: 30 })
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiError && err.status === 408 && err.isTimeout === true
    );
  });

  it("faz 1 retry seguro em GET com erro 503, mas nunca repete POST", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Indisponível" }), { status: 503 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), { status: 200 })
      );

    const getRes = await requestJson<{ ok: boolean }>("/api/inventories");
    expect(getRes).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockClear();
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "Erro servidor" }), { status: 500 })
    );

    await expect(
      requestJson("/api/inventories/1/items", { method: "POST", body: "{}" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
