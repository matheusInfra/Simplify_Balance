import { describe, expect, it } from "vitest";
import {
  computeBalanceTimeline,
  computeCategoryBreakdown,
  computeInventoryTotals,
  computeSideBySideComparison,
} from "@/lib/inventory-calculations";

describe("Cálculos Financeiros e Dashboard", () => {
  it("calcula patrimônio de custo, potencial de venda, lucro bruto e margem", () => {
    const totals = computeInventoryTotals([
      { quantity: 10, unitCost: 12.5, unitSale: 25.0 },
      { quantity: 4, unitCost: 50.0, unitSale: 80.0 },
    ]);

    expect(totals.totalItems).toBe(2);
    expect(totals.totalUnits).toBe(14);
    expect(totals.totalCost).toBe(325);
    expect(totals.totalSale).toBe(570);
    expect(totals.estimatedProfit).toBe(245);
    expect(totals.marginPct).toBe(42.98);
  });

  it("calcula distribuição percentual e financeira por categoria", () => {
    const breakdown = computeCategoryBreakdown([
      {
        quantity: 60,
        unitCost: 2,
        unitSale: 5,
        product: { category: { id: "c1", name: "Bebidas", color: "#0284c7" } },
      },
      {
        quantity: 40,
        unitCost: 10,
        unitSale: 20,
        product: { category: { id: "c2", name: "Limpeza", color: "#9333ea" } },
      },
    ]);

    // Ordenado por maior custo total (Limpeza R$400 > Bebidas R$120)
    expect(breakdown[0].name).toBe("Limpeza");
    expect(breakdown[0].percentage).toBe(40);
    expect(breakdown[0].totalCost).toBe(400);

    expect(breakdown[1].name).toBe("Bebidas");
    expect(breakdown[1].percentage).toBe(60);
    expect(breakdown[1].totalCost).toBe(120);
  });

  it("gera comparativo cronológico Antes vs. Depois entre balanços finalizados", () => {
    const timeline = computeBalanceTimeline([
      {
        id: "inv-nov",
        name: "Balanço Novembro",
        createdAt: new Date("2026-11-30T10:00:00Z"),
        closedAt: new Date("2026-11-30T12:00:00Z"),
        items: [{ quantity: 100, unitCost: 10, unitSale: 20 }],
      },
      {
        id: "inv-dez",
        name: "Balanço Dezembro",
        createdAt: new Date("2026-12-20T10:00:00Z"),
        closedAt: new Date("2026-12-20T12:00:00Z"),
        items: [{ quantity: 125, unitCost: 12, unitSale: 24 }],
      },
    ]);

    // Mais recente primeiro
    expect(timeline).toHaveLength(2);
    expect(timeline[0].id).toBe("inv-dez");
    expect(timeline[0].previous).toEqual({
      id: "inv-nov",
      name: "Balanço Novembro",
      totalUnits: 100,
      totalCost: 1000,
      totalSale: 2000,
      unitsDelta: 25,
      unitsDeltaPct: 25,
      costDelta: 500,
      costDeltaPct: 50,
    });

    // Primeiro balanço histórico não possui anterior
    expect(timeline[1].id).toBe("inv-nov");
    expect(timeline[1].previous).toBeNull();
  });

  it("bloqueia comparação do mesmo balanço consigo mesmo e detecta ordem cronológica invertida", () => {
    const nov = {
      id: "inv-nov",
      name: "Balanço Novembro",
      totalUnits: 100,
      totalCost: 1000,
      totalSale: 2000,
      createdAt: "2026-11-30T10:00:00.000Z",
      closedAt: "2026-11-30T12:00:00.000Z",
    };
    const dez = {
      id: "inv-dez",
      name: "Balanço Dezembro",
      totalUnits: 120,
      totalCost: 1250,
      totalSale: 2500,
      createdAt: "2026-12-20T10:00:00.000Z",
      closedAt: "2026-12-20T12:00:00.000Z",
    };

    // Mesmo balanço -> bloqueado (null)
    expect(computeSideBySideComparison(nov, nov)).toBeNull();

    // Ordem cronológica normal
    const normal = computeSideBySideComparison(nov, dez);
    expect(normal).not.toBeNull();
    expect(normal?.unitsDelta).toBe(20);
    expect(normal?.costDelta).toBe(250);
    expect(normal?.costPct).toBe(25);
    expect(normal?.isChronologicallyInverted).toBe(false);

    // Ordem cronológica invertida (Antes mais recente que Depois)
    const inverted = computeSideBySideComparison(dez, nov);
    expect(inverted?.isChronologicallyInverted).toBe(true);
    expect(inverted?.unitsDelta).toBe(-20);
  });
});
