import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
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
        { error: "Este inventário já foi finalizado." },
        { status: 409 }
      );
    }

    const updated = await prisma.inventory.update({
      where: { id },
      data: {
        status: "CLOSED",
        closedAt: new Date(),
      },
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

    const totalCost =
      Math.round(
        updated.items.reduce(
          (sum, item) => sum + item.quantity * item.unitCost,
          0
        ) * 100
      ) / 100;
    const totalSale =
      Math.round(
        updated.items.reduce(
          (sum, item) => sum + item.quantity * item.unitSale,
          0
        ) * 100
      ) / 100;

    return NextResponse.json({
      ...updated,
      totalItems: updated.items.length,
      totalUnits: updated.items.reduce((sum, item) => sum + item.quantity, 0),
      totalCost,
      totalSale,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
