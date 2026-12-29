import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import type {
  BalanceTimelineEntryDTO,
  CategoryDistributionDTO,
  DashboardDataDTO,
  InventoryStatus,
  InventorySummaryDTO,
} from "@/types/inventory";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedId = searchParams.get("inventoryId")?.trim() || null;

    const allInventories = await prisma.inventory.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: {
                  select: { id: true, name: true, color: true },
                },
              },
            },
          },
        },
      },
    });

    const summaries: InventorySummaryDTO[] = allInventories.map((inv) => {
      const totalItems = inv.items.length;
      const totalUnits = inv.items.reduce((sum, it) => sum + it.quantity, 0);
      const totalCost = round2(
        inv.items.reduce((sum, it) => sum + it.quantity * it.unitCost, 0)
      );
      const totalSale = round2(
        inv.items.reduce((sum, it) => sum + it.quantity * it.unitSale, 0)
      );

      return {
        id: inv.id,
        name: inv.name,
        status: inv.status as InventoryStatus,
        createdAt: inv.createdAt.toISOString(),
        closedAt: inv.closedAt ? inv.closedAt.toISOString() : null,
        totalItems,
        totalUnits,
        totalCost,
        totalSale,
      };
    });

    // Seleção padrão: inventário solicitado > último finalizado > último criado
    const targetInv =
      (requestedId
        ? allInventories.find((i) => i.id === requestedId)
        : null) ??
      allInventories.find((i) => i.status === "CLOSED") ??
      allInventories[0] ??
      null;

    let selectedInventory: DashboardDataDTO["selectedInventory"] = null;

    if (targetInv) {
      const totalItems = targetInv.items.length;
      const totalUnits = targetInv.items.reduce(
        (sum, it) => sum + it.quantity,
        0
      );
      const totalCost = round2(
        targetInv.items.reduce((sum, it) => sum + it.quantity * it.unitCost, 0)
      );
      const totalSale = round2(
        targetInv.items.reduce((sum, it) => sum + it.quantity * it.unitSale, 0)
      );
      const estimatedProfit = round2(totalSale - totalCost);
      const marginPct =
        totalSale > 0 ? round2((estimatedProfit / totalSale) * 100) : null;

      // Agrupamento por categoria
      const catMap = new Map<string, CategoryDistributionDTO>();

      for (const item of targetInv.items) {
        const catId = item.product.category?.id ?? "uncategorized";
        const catName = item.product.category?.name ?? "Sem categoria";
        const catColor = item.product.category?.color ?? "#64748b";

        const existing = catMap.get(catId) ?? {
          id: catId,
          name: catName,
          color: catColor,
          skus: 0,
          units: 0,
          percentage: 0,
          totalCost: 0,
          totalSale: 0,
        };

        existing.skus += 1;
        existing.units += item.quantity;
        existing.totalCost = round2(
          existing.totalCost + item.quantity * item.unitCost
        );
        existing.totalSale = round2(
          existing.totalSale + item.quantity * item.unitSale
        );
        catMap.set(catId, existing);
      }

      const categoryBreakdown = Array.from(catMap.values())
        .map((cat) => ({
          ...cat,
          percentage:
            totalUnits > 0 ? round2((cat.units / totalUnits) * 100) : 0,
        }))
        .sort((a, b) => b.totalCost - a.totalCost || b.units - a.units);

      selectedInventory = {
        id: targetInv.id,
        name: targetInv.name,
        status: targetInv.status as InventoryStatus,
        createdAt: targetInv.createdAt.toISOString(),
        closedAt: targetInv.closedAt ? targetInv.closedAt.toISOString() : null,
        totalItems,
        totalUnits,
        totalCost,
        totalSale,
        estimatedProfit,
        marginPct,
        categoryBreakdown,
      };
    }

    // Histórico cronológico de balanços finalizados (com comparativo automático Antes vs Depois)
    const closedChronological = allInventories
      .filter((inv) => inv.status === "CLOSED")
      .sort((a, b) => {
        const aTime = (a.closedAt ?? a.createdAt).getTime();
        const bTime = (b.closedAt ?? b.createdAt).getTime();
        return aTime - bTime;
      });

    const timelineAsc: BalanceTimelineEntryDTO[] = closedChronological.map(
      (inv, idx) => {
        const totalItems = inv.items.length;
        const totalUnits = inv.items.reduce((sum, it) => sum + it.quantity, 0);
        const totalCost = round2(
          inv.items.reduce((sum, it) => sum + it.quantity * it.unitCost, 0)
        );
        const totalSale = round2(
          inv.items.reduce((sum, it) => sum + it.quantity * it.unitSale, 0)
        );
        const estimatedProfit = round2(totalSale - totalCost);

        let previous: BalanceTimelineEntryDTO["previous"] = null;
        if (idx > 0) {
          const prevInv = closedChronological[idx - 1];
          const prevUnits = prevInv.items.reduce(
            (sum, it) => sum + it.quantity,
            0
          );
          const prevCost = round2(
            prevInv.items.reduce(
              (sum, it) => sum + it.quantity * it.unitCost,
              0
            )
          );
          const prevSale = round2(
            prevInv.items.reduce(
              (sum, it) => sum + it.quantity * it.unitSale,
              0
            )
          );

          const unitsDelta = totalUnits - prevUnits;
          const costDelta = round2(totalCost - prevCost);

          previous = {
            id: prevInv.id,
            name: prevInv.name,
            totalUnits: prevUnits,
            totalCost: prevCost,
            totalSale: prevSale,
            unitsDelta,
            unitsDeltaPct:
              prevUnits > 0 ? round2((unitsDelta / prevUnits) * 100) : null,
            costDelta,
            costDeltaPct:
              prevCost > 0 ? round2((costDelta / prevCost) * 100) : null,
          };
        }

        return {
          id: inv.id,
          name: inv.name,
          date: (inv.closedAt ?? inv.createdAt).toISOString(),
          totalItems,
          totalUnits,
          totalCost,
          totalSale,
          estimatedProfit,
          previous,
        };
      }
    );

    // Mais recentes primeiro na listagem do Dashboard
    const closedTimeline = timelineAsc.reverse();

    const payload: DashboardDataDTO = {
      inventories: summaries,
      selectedInventory,
      closedTimeline,
    };

    return NextResponse.json(payload);
  } catch (error) {
    return handleApiError(error);
  }
}
