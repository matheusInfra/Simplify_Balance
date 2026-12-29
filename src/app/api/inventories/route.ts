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
          select: { quantity: true },
        },
      },
    });

    const formatted = inventories.map((inv) => {
      const totalItems = inv.items.length;
      const totalUnits = inv.items.reduce((sum, item) => sum + item.quantity, 0);
      return {
        id: inv.id,
        name: inv.name,
        status: inv.status,
        createdAt: inv.createdAt,
        closedAt: inv.closedAt,
        totalItems,
        totalUnits,
      };
    });

    // Guarantee OPEN always comes before CLOSED, newest first within each group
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
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
