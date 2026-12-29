import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { productUpdateSchema } from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";
import { generateNextInternalCode } from "@/lib/internal-code";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: "Produto não encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json(product);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = productUpdateSchema.parse(body);

    const product = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id } });
      if (!existing) return null;

      const nextEan = parsed.ean !== undefined ? parsed.ean : existing.ean;
      let nextInternalCode = existing.internalCode;

      if (!nextEan && !nextInternalCode) {
        nextInternalCode = await generateNextInternalCode(tx);
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          ...(parsed.ean !== undefined ? { ean: parsed.ean } : {}),
          internalCode: nextInternalCode,
          ...(parsed.costPrice !== undefined
            ? { costPrice: parsed.costPrice }
            : {}),
          ...(parsed.salePrice !== undefined
            ? { salePrice: parsed.salePrice }
            : {}),
          ...(parsed.categoryId !== undefined
            ? { categoryId: parsed.categoryId }
            : {}),
        },
        include: {
          category: {
            select: { id: true, name: true, color: true },
          },
        },
      });
    });

    if (!product) {
      return NextResponse.json(
        { error: "Produto não encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json(product);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    // Protege o histórico: impede excluir produto presente em balanços finalizados
    const closedUsageCount = await prisma.inventoryItem.count({
      where: {
        productId: id,
        inventory: {
          status: "CLOSED",
        },
      },
    });

    if (closedUsageCount > 0) {
      return NextResponse.json(
        {
          error:
            "Este produto faz parte de um ou mais balanços finalizados e não pode ser excluído para preservar o histórico financeiro.",
        },
        { status: 409 }
      );
    }

    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
