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
    });

    const targetInv =
      (requestedId
        ? allInventories.find((i) => i.id === requestedId)
        : null) ??
      allInventories.find((i) => i.status === "CLOSED") ??
      allInventories[0] ??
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

    const closedTimeline = computeBalanceTimeline(
      allInventories.filter((inv) => inv.status === "CLOSED")
    );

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
