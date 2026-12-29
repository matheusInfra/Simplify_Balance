import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  inventoryItemUpsertSchema,
  quickCreateAndCountSchema,
} from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Adiciona/soma/substitui a quantidade de um produto no inventário aberto.
 * Também suporta `quickCreate: true` para criar o produto no Catálogo e
 * adicioná-lo ao inventário atual em uma única transação atômica.
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const { id: inventoryId } = await context.params;
    const body = await request.json();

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
        { error: "Este inventário já foi finalizado e está somente leitura." },
        { status: 409 }
      );
    }

    // Fluxo "Não Achou -> Cria na Hora" (1 clique: cria Product + InventoryItem)
    if (body?.quickCreate === true) {
      const parsed = quickCreateAndCountSchema.parse(body);

      const createdItem = await prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: {
            name: parsed.name,
            ean: parsed.ean ?? null,
            categoryId: parsed.categoryId ?? null,
          },
        });

        return tx.inventoryItem.create({
          data: {
            inventoryId,
            productId: product.id,
            quantity: parsed.quantity,
          },
          include: {
            product: {
              include: {
                category: {
                  select: { id: true, name: true, color: true },
                },
              },
            },
          },
        });
      });

      return NextResponse.json(createdItem, { status: 201 });
    }

    // Fluxo padrão: Somar (add) ou Substituir (set) produto existente no inventário
    const parsed = inventoryItemUpsertSchema.parse(body);

    const product = await prisma.product.findUnique({
      where: { id: parsed.productId },
    });

    if (!product) {
      return NextResponse.json(
        { error: "Produto não encontrado no catálogo." },
        { status: 404 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.inventoryItem.findUnique({
        where: {
          inventoryId_productId: {
            inventoryId,
            productId: parsed.productId,
          },
        },
      });

      const currentQty = existing?.quantity ?? 0;
      const nextQty =
        parsed.mode === "set" ? parsed.quantity : currentQty + parsed.quantity;

      if (nextQty < 0) {
        return { error: "negative" as const };
      }

      const item = await tx.inventoryItem.upsert({
        where: {
          inventoryId_productId: {
            inventoryId,
            productId: parsed.productId,
          },
        },
        update: { quantity: nextQty },
        create: {
          inventoryId,
          productId: parsed.productId,
          quantity: nextQty,
        },
        include: {
          product: {
            include: {
              category: {
                select: { id: true, name: true, color: true },
              },
            },
          },
        },
      });

      return { item };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: "A quantidade não pode ficar negativa." },
        { status: 400 }
      );
    }

    return NextResponse.json(result.item);
  } catch (error) {
    return handleApiError(error);
  }
}
