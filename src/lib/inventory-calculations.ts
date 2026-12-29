import type {
  BalanceTimelineEntryDTO,
  CategoryDistributionDTO,
  InventoryFilterMode,
  InventoryItemDTO,
  InventorySortMode,
  InventoryStatus,
} from "@/types/inventory";

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface PriceableItem {
  quantity: number;
  previousQty?: number | null;
  unitCost: number;
  unitSale: number;
  product?: {
    name?: string;
    category?: {
      id: string;
      name: string;
      color: string;
    } | null;
  };
}

/**
 * Regra de Soma vs Substituição com proteção contra estoque negativo.
 */
export function computeUpsertQuantity(
  currentQty: number,
  mode: "add" | "set",
  value: number
): { ok: true; nextQty: number } | { ok: false; error: string } {
  const nextQty = mode === "set" ? value : currentQty + value;
  if (nextQty < 0) {
    return { ok: false, error: "A quantidade não pode ficar negativa." };
  }
  return { ok: true, nextQty };
}

/**
 * Verifica trava de segurança para inventários finalizados.
 */
export function canModifyInventory(status: InventoryStatus | string): boolean {
  return status === "OPEN";
}

/**
 * Regra de duplicação: zera `quantity`, preserva `previousQty` com a quantidade anterior
 * e captura o snapshot atualizado de preços do catálogo.
 */
export function buildDuplicatedItems(
  sourceItems: Array<{
    productId: string;
    quantity: number;
    product: { costPrice: number; salePrice: number };
  }>
) {
  return sourceItems.map((item) => ({
    productId: item.productId,
    quantity: 0,
    previousQty: item.quantity,
    unitCost: item.product.costPrice,
    unitSale: item.product.salePrice,
  }));
}

export type DivergenceStatus = "pending" | "matched" | "divergent" | "new";

export function getItemDivergenceInfo(item: {
  quantity: number;
  previousQty: number | null;
}): {
  status: DivergenceStatus;
  delta: number | null;
} {
  if (item.previousQty === null || item.previousQty === undefined) {
    return {
      status: item.quantity === 0 ? "pending" : "new",
      delta: null,
    };
  }

  const delta = item.quantity - item.previousQty;
  if (item.quantity === 0) {
    return { status: "pending", delta };
  }
  if (delta === 0) {
    return { status: "matched", delta: 0 };
  }
  return { status: "divergent", delta };
}

export function computeInventoryTotals(items: PriceableItem[]) {
  const totalItems = items.length;
  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);
  const totalCost = round2(
    items.reduce((sum, it) => sum + it.quantity * it.unitCost, 0)
  );
  const totalSale = round2(
    items.reduce((sum, it) => sum + it.quantity * it.unitSale, 0)
  );
  const estimatedProfit = round2(totalSale - totalCost);
  const marginPct =
    totalSale > 0 ? round2((estimatedProfit / totalSale) * 100) : null;

  return {
    totalItems,
    totalUnits,
    totalCost,
    totalSale,
    estimatedProfit,
    marginPct,
  };
}

export function computeCategoryBreakdown(
  items: PriceableItem[]
): CategoryDistributionDTO[] {
  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);
  const map = new Map<string, CategoryDistributionDTO>();

  for (const item of items) {
    const catId = item.product?.category?.id ?? "uncategorized";
    const catName = item.product?.category?.name ?? "Sem categoria";
    const catColor = item.product?.category?.color ?? "#64748b";

    const curr = map.get(catId) ?? {
      id: catId,
      name: catName,
      color: catColor,
      skus: 0,
      units: 0,
      percentage: 0,
      totalCost: 0,
      totalSale: 0,
    };

    curr.skus += 1;
    curr.units += item.quantity;
    curr.totalCost = round2(curr.totalCost + item.quantity * item.unitCost);
    curr.totalSale = round2(curr.totalSale + item.quantity * item.unitSale);
    map.set(catId, curr);
  }

  return Array.from(map.values())
    .map((cat) => ({
      ...cat,
      percentage: totalUnits > 0 ? round2((cat.units / totalUnits) * 100) : 0,
    }))
    .sort((a, b) => b.totalCost - a.totalCost || b.units - a.units);
}

export interface ReviewItemRow {
  item: InventoryItemDTO;
  status: DivergenceStatus;
  delta: number | null;
  lineCost: number;
  prevLineCost: number | null;
  costImpact: number;
}

export interface CloseReviewSummary {
  hasHistory: boolean;
  totalItems: number;
  totalUnits: number;
  totalCost: number;
  totalSale: number;
  estimatedProfit: number;
  marginPct: number | null;
  prevUnits: number;
  prevCost: number;
  prevSale: number;
  unitsDelta: number;
  costDelta: number;
  costDeltaPct: number | null;
  saleDelta: number;
  pendingCount: number;
  divergentCount: number;
  unpricedCount: number;
  categoryBreakdown: CategoryDistributionDTO[];
  rows: ReviewItemRow[];
}

/**
 * Calcula todos os indicadores e linhas de conferência pré-encerramento
 * tanto para Cenário A (com previousQty) quanto para Cenário B (balanço único).
 */
export function computeCloseReview(
  items: InventoryItemDTO[]
): CloseReviewSummary {
  const hasHistory = items.some((it) => it.previousQty !== null);
  const totals = computeInventoryTotals(items);
  const categoryBreakdown = computeCategoryBreakdown(items);

  let prevUnits = 0;
  let prevCost = 0;
  let prevSale = 0;
  let pendingCount = 0;
  let divergentCount = 0;
  let unpricedCount = 0;

  const rows: ReviewItemRow[] = items.map((item) => {
    const { status, delta } = getItemDivergenceInfo(item);
    const lineCost = round2(item.quantity * item.unitCost);
    const prevQty = item.previousQty ?? 0;
    const prevLineCost =
      item.previousQty !== null ? round2(prevQty * item.unitCost) : null;

    if (item.previousQty !== null) {
      prevUnits += prevQty;
      prevCost += prevQty * item.unitCost;
      prevSale += prevQty * item.unitSale;
    }

    if (item.quantity === 0) {
      pendingCount += 1;
    } else if (item.previousQty !== null && item.quantity !== item.previousQty) {
      divergentCount += 1;
    }

    if (item.unitCost <= 0 || item.unitSale <= 0) {
      unpricedCount += 1;
    }

    const costImpact =
      prevLineCost !== null ? round2(lineCost - prevLineCost) : lineCost;

    return {
      item,
      status,
      delta,
      lineCost,
      prevLineCost,
      costImpact,
    };
  });

  prevCost = round2(prevCost);
  prevSale = round2(prevSale);

  const unitsDelta = totals.totalUnits - prevUnits;
  const costDelta = round2(totals.totalCost - prevCost);
  const costDeltaPct =
    prevCost > 0 ? round2((costDelta / prevCost) * 100) : null;
  const saleDelta = round2(totals.totalSale - prevSale);

  return {
    hasHistory,
    ...totals,
    prevUnits,
    prevCost,
    prevSale,
    unitsDelta,
    costDelta,
    costDeltaPct,
    saleDelta,
    pendingCount,
    divergentCount,
    unpricedCount,
    categoryBreakdown,
    rows,
  };
}

/**
 * Calcula a linha do tempo cronológica de balanços finalizados (Antes vs. Depois).
 */
export function computeBalanceTimeline(
  closedInventories: Array<{
    id: string;
    name: string;
    createdAt: Date;
    closedAt: Date | null;
    items: PriceableItem[];
  }>
): BalanceTimelineEntryDTO[] {
  const sortedAsc = [...closedInventories].sort((a, b) => {
    const aTime = (a.closedAt ?? a.createdAt).getTime();
    const bTime = (b.closedAt ?? b.createdAt).getTime();
    return aTime - bTime;
  });

  const timelineAsc: BalanceTimelineEntryDTO[] = sortedAsc.map((inv, idx) => {
    const totals = computeInventoryTotals(inv.items);

    let previous: BalanceTimelineEntryDTO["previous"] = null;
    if (idx > 0) {
      const prevInv = sortedAsc[idx - 1];
      const prevTotals = computeInventoryTotals(prevInv.items);
      const unitsDelta = totals.totalUnits - prevTotals.totalUnits;
      const costDelta = round2(totals.totalCost - prevTotals.totalCost);

      previous = {
        id: prevInv.id,
        name: prevInv.name,
        totalUnits: prevTotals.totalUnits,
        totalCost: prevTotals.totalCost,
        totalSale: prevTotals.totalSale,
        unitsDelta,
        unitsDeltaPct:
          prevTotals.totalUnits > 0
            ? round2((unitsDelta / prevTotals.totalUnits) * 100)
            : null,
        costDelta,
        costDeltaPct:
          prevTotals.totalCost > 0
            ? round2((costDelta / prevTotals.totalCost) * 100)
            : null,
      };
    }

    return {
      id: inv.id,
      name: inv.name,
      date: (inv.closedAt ?? inv.createdAt).toISOString(),
      totalItems: totals.totalItems,
      totalUnits: totals.totalUnits,
      totalCost: totals.totalCost,
      totalSale: totals.totalSale,
      estimatedProfit: totals.estimatedProfit,
      previous,
    };
  });

  return timelineAsc.reverse();
}

export interface SideBySideComparison {
  a: {
    id: string;
    name: string;
    totalUnits: number;
    totalCost: number;
    totalSale: number;
    createdAt: string;
    closedAt: string | null;
  };
  b: {
    id: string;
    name: string;
    totalUnits: number;
    totalCost: number;
    totalSale: number;
    createdAt: string;
    closedAt: string | null;
  };
  unitsDelta: number;
  unitsPct: number | null;
  costDelta: number;
  costPct: number | null;
  saleDelta: number;
  salePct: number | null;
  isChronologicallyInverted: boolean;
}

/**
 * Calcula comparativo lado a lado entre dois balanços distintos (Antes -> Depois).
 * Retorna `null` se ambos apontarem para o mesmo balanço (`a.id === b.id`).
 */
export function computeSideBySideComparison<
  T extends {
    id: string;
    name: string;
    totalUnits: number;
    totalCost: number;
    totalSale: number;
    createdAt: string;
    closedAt: string | null;
  },
>(a: T | undefined, b: T | undefined): SideBySideComparison | null {
  if (!a || !b || a.id === b.id) {
    return null;
  }

  const unitsDelta = b.totalUnits - a.totalUnits;
  const unitsPct =
    a.totalUnits > 0 ? round2((unitsDelta / a.totalUnits) * 100) : null;
  const costDelta = round2(b.totalCost - a.totalCost);
  const costPct =
    a.totalCost > 0 ? round2((costDelta / a.totalCost) * 100) : null;
  const saleDelta = round2(b.totalSale - a.totalSale);
  const salePct =
    a.totalSale > 0 ? round2((saleDelta / a.totalSale) * 100) : null;

  const aTime = new Date(a.closedAt ?? a.createdAt).getTime();
  const bTime = new Date(b.closedAt ?? b.createdAt).getTime();
  const isChronologicallyInverted = aTime > bTime;

  return {
    a,
    b,
    unitsDelta,
    unitsPct,
    costDelta,
    costPct,
    saleDelta,
    salePct,
    isChronologicallyInverted,
  };
}

/**
 * Filtra e ordena os itens contados na tela de contagem.
 */
export function filterAndSortInventoryItems(
  items: InventoryItemDTO[],
  options: {
    filter: InventoryFilterMode;
    categoryId: string;
    sort: InventorySortMode;
  }
): InventoryItemDTO[] {
  let result = items;

  if (options.filter === "pending") {
    result = result.filter((it) => it.quantity === 0);
  } else if (options.filter === "divergent") {
    result = result.filter(
      (it) => it.previousQty !== null && it.quantity !== it.previousQty
    );
  }

  if (options.categoryId === "uncategorized") {
    result = result.filter((it) => !it.product.categoryId);
  } else if (options.categoryId) {
    result = result.filter((it) => it.product.categoryId === options.categoryId);
  }

  const sorted = [...result];
  switch (options.sort) {
    case "value_desc":
      sorted.sort(
        (a, b) =>
          b.quantity * b.unitCost - a.quantity * a.unitCost ||
          a.product.name.localeCompare(b.product.name, "pt-BR")
      );
      break;
    case "category":
      sorted.sort((a, b) => {
        const catA = a.product.category?.name ?? "zzz";
        const catB = b.product.category?.name ?? "zzz";
        const catCmp = catA.localeCompare(catB, "pt-BR");
        if (catCmp !== 0) return catCmp;
        return a.product.name.localeCompare(b.product.name, "pt-BR");
      });
      break;
    case "alpha":
      sorted.sort((a, b) =>
        a.product.name.localeCompare(b.product.name, "pt-BR")
      );
      break;
    case "recent":
    default:
      sorted.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      break;
  }

  return sorted;
}
