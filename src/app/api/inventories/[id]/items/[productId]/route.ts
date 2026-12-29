import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ id: string; productId: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id: inventoryId, productId } = await context.params;

    const inventory = await prisma.inventory.findUnique({
      where: { id: inventoryId },
    });

    if (!inventory) {
      return NextResponse.json(
        { error: "Inventário não encontrado." },
        { status: 404 }
      );
    }

    if (inventory.status === "CLOSED") {
      return NextResponse.json(
        { error: "Inventário finalizado está em modo somente leitura." },
        { status: 409 }
      );
    }

    await prisma.inventoryItem.delete({
      where: {
        inventoryId_productId: {
          inventoryId,
          productId,
        },
      },
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
