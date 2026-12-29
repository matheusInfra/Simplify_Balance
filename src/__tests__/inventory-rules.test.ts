import { describe, expect, it } from "vitest";
import {
  buildDuplicatedItems,
  canModifyInventory,
  computeCloseReview,
  computeUpsertQuantity,
  filterAndSortInventoryItems,
  getItemDivergenceInfo,
} from "@/lib/inventory-calculations";
import type { InventoryItemDTO } from "@/types/inventory";

function makeItem(overrides: Partial<InventoryItemDTO> = {}): InventoryItemDTO {
  return {
    id: overrides.id ?? "item-1",
    inventoryId: overrides.inventoryId ?? "inv-1",
    productId: overrides.productId ?? "prod-1",
    quantity: overrides.quantity ?? 10,
    previousQty: overrides.previousQty !== undefined ? overrides.previousQty : null,
    unitCost: overrides.unitCost ?? 5,
    unitSale: overrides.unitSale ?? 10,
    updatedAt: overrides.updatedAt ?? "2026-12-28T10:00:00.000Z",
    product: overrides.product ?? {
      id: overrides.productId ?? "prod-1",
      name: "Produto A",
      ean: "7890000000001",
      internalCode: null,
      costPrice: 5,
      salePrice: 10,
      categoryId: "cat-1",
      category: { id: "cat-1", name: "Bebidas", color: "#0284c7" },
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
  };
}

describe("Regras de Inventário, Divergência e Conferência Pré-Encerramento", () => {
  it("soma (add) e substitui (set) quantidades corretamente e bloqueia negativo", () => {
    expect(computeUpsertQuantity(12, "add", 3)).toEqual({
      ok: true,
      nextQty: 15,
    });
    expect(computeUpsertQuantity(12, "set", 4)).toEqual({
      ok: true,
      nextQty: 4,
    });
    expect(computeUpsertQuantity(12, "add", -12)).toEqual({
      ok: true,
      nextQty: 0,
    });
    expect(computeUpsertQuantity(5, "add", -6).ok).toBe(false);
    expect(computeUpsertQuantity(5, "set", -1).ok).toBe(false);
  });

  it("bloqueia modificações quando o inventário está CLOSED", () => {
    expect(canModifyInventory("OPEN")).toBe(true);
    expect(canModifyInventory("CLOSED")).toBe(false);
  });

  it("preserva previousQty na duplicação, zera quantity e atualiza snapshot de preço", () => {
    const duplicated = buildDuplicatedItems([
      {
        productId: "p1",
        quantity: 14,
        product: { costPrice: 12.5, salePrice: 24.9 },
      },
      {
        productId: "p2",
        quantity: 0,
        product: { costPrice: 3.0, salePrice: 6.5 },
      },
    ]);

    expect(duplicated).toEqual([
      {
        productId: "p1",
        quantity: 0,
        previousQty: 14,
        unitCost: 12.5,
        unitSale: 24.9,
      },
      {
        productId: "p2",
        quantity: 0,
        previousQty: 0,
        unitCost: 3.0,
        unitSale: 6.5,
      },
    ]);
  });

  it("classifica status de divergência corretamente (pending, matched, divergent, new)", () => {
    expect(getItemDivergenceInfo({ quantity: 0, previousQty: 12 })).toEqual({
      status: "pending",
      delta: -12,
    });
    expect(getItemDivergenceInfo({ quantity: 12, previousQty: 12 })).toEqual({
      status: "matched",
      delta: 0,
    });
    expect(getItemDivergenceInfo({ quantity: 15, previousQty: 12 })).toEqual({
      status: "divergent",
      delta: 3,
    });
    expect(getItemDivergenceInfo({ quantity: 9, previousQty: 12 })).toEqual({
      status: "divergent",
      delta: -3,
    });
    expect(getItemDivergenceInfo({ quantity: 5, previousQty: null })).toEqual({
      status: "new",
      delta: null,
    });
  });

  it("calcula resumo pré-encerramento no Cenário A (com previousQty)", () => {
    const items = [
      makeItem({ id: "1", productId: "p1", quantity: 10, previousQty: 10, unitCost: 5, unitSale: 10 }), // igual
      makeItem({ id: "2", productId: "p2", quantity: 15, previousQty: 10, unitCost: 4, unitSale: 8 }), // +5 (+R$20 custo)
      makeItem({ id: "3", productId: "p3", quantity: 0, previousQty: 5, unitCost: 10, unitSale: 20 }), // pendente (-R$50 custo)
      makeItem({ id: "4", productId: "p4", quantity: 2, previousQty: null, unitCost: 10, unitSale: 25 }), // novo (+R$20 custo)
    ];

    const review = computeCloseReview(items);

    expect(review.hasHistory).toBe(true);
    expect(review.prevUnits).toBe(25);
    expect(review.totalUnits).toBe(27);
    expect(review.unitsDelta).toBe(2);
    expect(review.prevCost).toBe(140); // 10*5 + 10*4 + 5*10
    expect(review.totalCost).toBe(130); // 10*5 + 15*4 + 0 + 2*10
    expect(review.costDelta).toBe(-10);
    expect(review.pendingCount).toBe(1);
    expect(review.divergentCount).toBe(1);
  });

  it("calcula resumo pré-encerramento no Cenário B (balanço único sem previousQty)", () => {
    const items = [
      makeItem({ id: "1", productId: "p1", quantity: 10, previousQty: null, unitCost: 5, unitSale: 12 }),
      makeItem({ id: "2", productId: "p2", quantity: 0, previousQty: null, unitCost: 0, unitSale: 0 }),
    ];

    const review = computeCloseReview(items);

    expect(review.hasHistory).toBe(false);
    expect(review.totalItems).toBe(2);
    expect(review.totalUnits).toBe(10);
    expect(review.totalCost).toBe(50);
    expect(review.totalSale).toBe(120);
    expect(review.estimatedProfit).toBe(70);
    expect(review.pendingCount).toBe(1);
    expect(review.unpricedCount).toBe(1);
    expect(review.categoryBreakdown).toHaveLength(1);
  });

  it("filtra e ordena itens corretamente na toolbar", () => {
    const items = [
      makeItem({
        id: "1",
        productId: "p1",
        quantity: 0,
        previousQty: 10,
        unitCost: 5,
        updatedAt: "2026-12-28T10:00:00.000Z",
        product: { ...makeItem().product, id: "p1", name: "Zebra" },
      }),
      makeItem({
        id: "2",
        productId: "p2",
        quantity: 12,
        previousQty: 10,
        unitCost: 20,
        updatedAt: "2026-12-28T12:00:00.000Z",
        product: { ...makeItem().product, id: "p2", name: "Alfa" },
      }),
      makeItem({
        id: "3",
        productId: "p3",
        quantity: 10,
        previousQty: 10,
        unitCost: 10,
        updatedAt: "2026-12-28T11:00:00.000Z",
        product: { ...makeItem().product, id: "p3", name: "Beta" },
      }),
    ];

    expect(
      filterAndSortInventoryItems(items, {
        filter: "pending",
        categoryId: "",
        sort: "recent",
      }).map((i) => i.id)
    ).toEqual(["1"]);

    expect(
      filterAndSortInventoryItems(items, {
        filter: "divergent",
        categoryId: "",
        sort: "alpha",
      }).map((i) => i.id)
    ).toEqual(["2", "1"]);

    expect(
      filterAndSortInventoryItems(items, {
        filter: "all",
        categoryId: "",
        sort: "value_desc",
      }).map((i) => i.id)
    ).toEqual(["2", "3", "1"]);
  });
});
