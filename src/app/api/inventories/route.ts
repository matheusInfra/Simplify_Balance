import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { inventoryCreateSchema } from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const inventories = await prisma.inventory.findMany({
      orderBy: [{ status: "desc" }, { createdAt: "desc" }],
      include: {
        items: {
          select: { quantity: true, unitCost: true, unitSale: true },
        },
      },
    });

    const formatted = inventories.map((inv) => {
      const totalItems = inv.items.length;
      const totalUnits = inv.items.reduce((sum, item) => sum + item.quantity, 0);
      const totalCost =
        Math.round(
          inv.items.reduce(
            (sum, item) => sum + item.quantity * item.unitCost,
            0
          ) * 100
        ) / 100;
      const totalSale =
        Math.round(
          inv.items.reduce(
            (sum, item) => sum + item.quantity * item.unitSale,
            0
          ) * 100
        ) / 100;

      return {
        id: inv.id,
        name: inv.name,
        status: inv.status,
        createdAt: inv.createdAt,
        closedAt: inv.closedAt,
        totalItems,
        totalUnits,
        totalCost,
        totalSale,
      };
    });

    formatted.sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "OPEN" ? -1 : 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return NextResponse.json(formatted);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = inventoryCreateSchema.parse(body);

    const inventory = await prisma.inventory.create({
      data: {
        name: parsed.name,
        status: "OPEN",
      },
    });

    return NextResponse.json(
      {
        ...inventory,
        totalItems: 0,
        totalUnits: 0,
        totalCost: 0,
        totalSale: 0,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
