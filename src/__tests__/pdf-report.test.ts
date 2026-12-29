import { describe, expect, it } from "vitest";
import { buildPdfReportData, formatDuration } from "@/lib/pdf-report-data";
import type { InventoryDetailDTO } from "@/types/inventory";

function makeInventory(
  items: InventoryDetailDTO["items"],
  overrides: Partial<InventoryDetailDTO> = {}
): InventoryDetailDTO {
  return {
    id: overrides.id ?? "cmy8abcdef12345678",
    name: overrides.name ?? "Balanço Dezembro — Loja Centro",
    status: overrides.status ?? "CLOSED",
    createdAt: overrides.createdAt ?? "2026-12-28T10:00:00.000Z",
    closedAt:
      overrides.closedAt !== undefined
        ? overrides.closedAt
        : "2026-12-28T12:15:00.000Z",
    totalItems: items.length,
    totalUnits: items.reduce((s, i) => s + i.quantity, 0),
    totalCost: items.reduce((s, i) => s + i.quantity * i.unitCost, 0),
    totalSale: items.reduce((s, i) => s + i.quantity * i.unitSale, 0),
    items,
  };
}

describe("Relatório PDF de Fechamento de Inventário", () => {
  it("formata duração do procedimento corretamente", () => {
    expect(
      formatDuration("2026-12-28T10:00:00.000Z", "2026-12-28T10:00:25.000Z")
    ).toBe("< 1 min");
    expect(
      formatDuration("2026-12-28T10:00:00.000Z", "2026-12-28T10:25:00.000Z")
    ).toBe("25 min");
    expect(
      formatDuration("2026-12-28T10:00:00.000Z", "2026-12-28T12:15:00.000Z")
    ).toBe("2h 15min");
    expect(
      formatDuration("2026-12-28T10:00:00.000Z", null)
    ).toBe("Em andamento");
  });

  it("gera ViewModel comparativo em paisagem com IRA, Top Divergências e filtro somente divergentes", () => {
    const baseProd = {
      ean: "7890000000001",
      internalCode: null,
      costPrice: 10,
      salePrice: 20,
      categoryId: "c1",
      category: { id: "c1", name: "Bebidas", color: "#0284c7" },
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const inv = makeInventory([
      {
        id: "i1",
        inventoryId: "inv1",
        productId: "p1",
        quantity: 10,
        previousQty: 10, // igual
        unitCost: 10,
        unitSale: 20,
        updatedAt: "2026-12-28T11:00:00.000Z",
        product: { ...baseProd, id: "p1", name: "Água 500ml" },
      },
      {
        id: "i2",
        inventoryId: "inv1",
        productId: "p2",
        quantity: 5,
        previousQty: 10, // -5 (-R$50)
        unitCost: 10,
        unitSale: 20,
        updatedAt: "2026-12-28T11:05:00.000Z",
        product: { ...baseProd, id: "p2", name: "Café 500g" },
      },
      {
        id: "i3",
        inventoryId: "inv1",
        productId: "p3",
        quantity: 0,
        previousQty: 4, // pendente (-R$80)
        unitCost: 20,
        unitSale: 40,
        updatedAt: "2026-12-28T11:10:00.000Z",
        product: { ...baseProd, id: "p3", name: "Azeite 500ml" },
      },
    ]);

    const full = buildPdfReportData(inv, "all");
    expect(full.isComparative).toBe(true);
    expect(full.orientation).toBe("landscape");
    expect(full.durationLabel).toBe("2h 15min");
    expect(full.iraPct).toBe(33.33); // 1 igual em 3 com histórico
    expect(full.topDivergences).toHaveLength(2);
    expect(full.topDivergences[0].item.product.name).toBe("Azeite 500ml"); // maior impacto (-R$80)
    expect(full.tableRows).toHaveLength(3);
    expect(full.filename).toBe("relatorio-balanco-dezembro-loja-centro.pdf");

    const onlyDiv = buildPdfReportData(inv, "divergences");
    expect(onlyDiv.tableRows).toHaveLength(2);
    expect(onlyDiv.filename).toBe(
      "divergencias-balanco-dezembro-loja-centro.pdf"
    );
  });

  it("gera ViewModel consolidado em retrato quando não há previousQty", () => {
    const inv = makeInventory([
      {
        id: "i1",
        inventoryId: "inv1",
        productId: "p1",
        quantity: 12,
        previousQty: null,
        unitCost: 5,
        unitSale: 12,
        updatedAt: "2026-12-28T11:00:00.000Z",
        product: {
          id: "p1",
          name: "Detergente",
          ean: "789111",
          internalCode: null,
          costPrice: 5,
          salePrice: 12,
          categoryId: null,
          category: null,
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
        },
      },
    ]);

    const report = buildPdfReportData(inv, "all");
    expect(report.isComparative).toBe(false);
    expect(report.orientation).toBe("portrait");
    expect(report.iraPct).toBeNull();
    expect(report.topDivergences).toHaveLength(0);
    expect(report.tableRows).toHaveLength(1);
  });
});
