import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { inventoryUpdateSchema } from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const inventory = await prisma.inventory.findUnique({
      where: { id },
      include: {
        items: {
          orderBy: { updatedAt: "desc" },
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

    if (!inventory) {
      return NextResponse.json(
        { error: "Inventário não encontrado." },
        { status: 404 }
      );
    }

    const totalItems = inventory.items.length;
    const totalUnits = inventory.items.reduce(
      (sum, item) => sum + item.quantity,
      0
    );
    const totalCost =
      Math.round(
        inventory.items.reduce(
          (sum, item) => sum + item.quantity * item.unitCost,
          0
        ) * 100
      ) / 100;
    const totalSale =
      Math.round(
        inventory.items.reduce(
          (sum, item) => sum + item.quantity * item.unitSale,
          0
        ) * 100
      ) / 100;

    return NextResponse.json({
      ...inventory,
      totalItems,
      totalUnits,
      totalCost,
      totalSale,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = inventoryUpdateSchema.parse(body);

    const existing = await prisma.inventory.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Inventário não encontrado." },
        { status: 404 }
      );
    }

    if (existing.status === "CLOSED") {
      return NextResponse.json(
        { error: "Inventário finalizado está em modo somente leitura." },
        { status: 409 }
      );
    }

    const updated = await prisma.inventory.update({
      where: { id },
      data: { name: parsed.name },
    });

    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    const existing = await prisma.inventory.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Inventário não encontrado." },
        { status: 404 }
      );
    }

    if (existing.status === "CLOSED") {
      return NextResponse.json(
        { error: "Inventários finalizados não podem ser excluídos." },
        { status: 409 }
      );
    }

    await prisma.inventory.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
