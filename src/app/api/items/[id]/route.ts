import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { itemUpdateSchema } from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const item = await prisma.item.findUnique({
      where: { id },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
        history: {
          orderBy: { createdAt: "desc" },
          take: 30,
        },
      },
    });

    if (!item) {
      return NextResponse.json(
        { error: "Item não encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json(item);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = itemUpdateSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.item.findUnique({ where: { id } });
      if (!existing) {
        return null;
      }

      const quantityChanged =
        parsed.quantity !== undefined && parsed.quantity !== existing.quantity;

      const item = await tx.item.update({
        where: { id },
        data: {
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          ...(parsed.ean !== undefined ? { ean: parsed.ean } : {}),
          ...(parsed.quantity !== undefined
            ? { quantity: parsed.quantity }
            : {}),
          ...(parsed.minQuantity !== undefined
            ? { minQuantity: parsed.minQuantity }
            : {}),
          ...(parsed.unit !== undefined ? { unit: parsed.unit } : {}),
          ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
          ...(parsed.categoryId !== undefined
            ? { categoryId: parsed.categoryId }
            : {}),
          ...(quantityChanged && parsed.quantity !== undefined
            ? {
                history: {
                  create: {
                    previousQuantity: existing.quantity,
                    newQuantity: parsed.quantity,
                    delta: parsed.quantity - existing.quantity,
                    reason: parsed.reason ?? "Edição manual",
                  },
                },
              }
            : {}),
        },
        include: {
          category: {
            select: { id: true, name: true, color: true },
          },
          history: {
            orderBy: { createdAt: "desc" },
            take: 15,
          },
        },
      });

      return item;
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Item não encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    await prisma.item.delete({
      where: { id },
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
