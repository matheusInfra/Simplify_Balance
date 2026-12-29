import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import {
  computeBalanceTimeline,
  computeCategoryBreakdown,
  computeInventoryTotals,
} from "@/lib/inventory-calculations";
import type {
  DashboardDataDTO,
  InventoryStatus,
  InventorySummaryDTO,
} from "@/types/inventory";

/**
 * Dashboard analítico: considera EXCLUSIVAMENTE balanços finalizados (`CLOSED`)
 * para KPIs, distribuição por categoria e comparativos Antes vs. Depois.
 */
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

    const openInventories = allInventories.filter((i) => i.status === "OPEN");
    const closedInventories = allInventories
      .filter((i) => i.status === "CLOSED")
      .sort((a, b) => {
        const aTime = (a.closedAt ?? a.createdAt).getTime();
        const bTime = (b.closedAt ?? b.createdAt).getTime();
        return bTime - aTime;
      });

    const closedSummaries: InventorySummaryDTO[] = closedInventories.map(
      (inv) => {
        const totals = computeInventoryTotals(inv.items);
        return {
          id: inv.id,
          name: inv.name,
          status: inv.status as InventoryStatus,
          createdAt: inv.createdAt.toISOString(),
          closedAt: inv.closedAt ? inv.closedAt.toISOString() : null,
          totalItems: totals.totalItems,
          totalUnits: totals.totalUnits,
          totalCost: totals.totalCost,
          totalSale: totals.totalSale,
        };
      }
    );

    // Seleciona apenas dentre balanços CLOSED (padrão: mais recente fechado)
    const targetInv =
      (requestedId
        ? closedInventories.find((i) => i.id === requestedId)
        : null) ??
      closedInventories[0] ??
      null;

    let selectedInventory: DashboardDataDTO["selectedInventory"] = null;

    if (targetInv) {
      const totals = computeInventoryTotals(targetInv.items);
      const categoryBreakdown = computeCategoryBreakdown(targetInv.items);

      selectedInventory = {
        id: targetInv.id,
        name: targetInv.name,
        status: targetInv.status as InventoryStatus,
        createdAt: targetInv.createdAt.toISOString(),
        closedAt: targetInv.closedAt ? targetInv.closedAt.toISOString() : null,
        ...totals,
        categoryBreakdown,
      };
    }

    const closedTimeline = computeBalanceTimeline(closedInventories);

    const payload: DashboardDataDTO = {
      inventories: closedSummaries,
      openInventoriesCount: openInventories.length,
      latestOpenInventory: openInventories[0]
        ? { id: openInventories[0].id, name: openInventories[0].name }
        : null,
      selectedInventory,
      closedTimeline,
    };

    return NextResponse.json(payload);
  } catch (error) {
    return handleApiError(error);
  }
}
