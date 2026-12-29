import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  inventoryItemUpsertSchema,
  quickCreateAndCountSchema,
} from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";
import { generateNextInternalCode } from "@/lib/internal-code";
import { runWithIdempotency } from "@/lib/idempotency";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Adiciona/soma/substitui a quantidade de um produto no inventário aberto,
 * aplicando a Regra de Snapshot e proteção por `X-Idempotency-Key` contra duplicação
 * em reconexões ou replay de fila offline.
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const { id: inventoryId } = await context.params;
    const idempotencyKey = request.headers.get("x-idempotency-key");
    const body = await request.json();

    const scopedKey = idempotencyKey
      ? `inv:${inventoryId}:${idempotencyKey}`
      : null;

    const outcome = await runWithIdempotency(scopedKey, async () => {
      const inventory = await prisma.inventory.findUnique({
        where: { id: inventoryId },
      });

      if (!inventory) {
        return {
          status: 404,
          body: { error: "Inventário não encontrado." },
        };
      }

      if (inventory.status === "CLOSED") {
        return {
          status: 409,
          body: {
            error: "Este inventário já foi finalizado e está somente leitura.",
          },
        };
      }

      // Fluxo "Não Achou -> Cria na Hora"
      if (body?.quickCreate === true) {
        const parsed = quickCreateAndCountSchema.parse(body);

        const createdItem = await prisma.$transaction(async (tx) => {
          const internalCode = parsed.ean
            ? null
            : await generateNextInternalCode(tx);

          const product = await tx.product.create({
            data: {
              name: parsed.name,
              ean: parsed.ean ?? null,
              internalCode,
              costPrice: parsed.costPrice,
              salePrice: parsed.salePrice,
              categoryId: parsed.categoryId ?? null,
            },
          });

          return tx.inventoryItem.create({
            data: {
              inventoryId,
              productId: product.id,
              quantity: parsed.quantity,
              unitCost: product.costPrice,
              unitSale: product.salePrice,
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

        return { status: 201, body: createdItem };
      }

      // Fluxo padrão: Somar (add) ou Substituir (set) com Snapshot de preços atuais
      const parsed = inventoryItemUpsertSchema.parse(body);

      const product = await prisma.product.findUnique({
        where: { id: parsed.productId },
      });

      if (!product) {
        return {
          status: 404,
          body: { error: "Produto não encontrado no catálogo." },
        };
      }

      const itemInclude = {
        product: {
          include: {
            category: {
              select: { id: true, name: true, color: true },
            },
          },
        },
      };

      // Somas positivas usam incremento atômico diretamente no banco
      if (parsed.mode === "add" && parsed.quantity > 0) {
        const item = await prisma.inventoryItem.upsert({
          where: {
            inventoryId_productId: {
              inventoryId,
              productId: parsed.productId,
            },
          },
          update: {
            quantity: { increment: parsed.quantity },
            unitCost: product.costPrice,
            unitSale: product.salePrice,
          },
          create: {
            inventoryId,
            productId: parsed.productId,
            quantity: parsed.quantity,
            unitCost: product.costPrice,
            unitSale: product.salePrice,
          },
          include: itemInclude,
        });

        return { status: 200, body: item };
      }

      // Substituição (`set`) ou decremento (`add` com valor <= 0) validados em transação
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
          update: {
            quantity: nextQty,
            unitCost: product.costPrice,
            unitSale: product.salePrice,
          },
          create: {
            inventoryId,
            productId: parsed.productId,
            quantity: nextQty,
            unitCost: product.costPrice,
            unitSale: product.salePrice,
          },
          include: itemInclude,
        });

        return { item };
      });

      if ("error" in result) {
        return {
          status: 400,
          body: { error: "A quantidade não pode ficar negativa." },
        };
      }

      return { status: 200, body: result.item };
    });

    return NextResponse.json(outcome.body, {
      status: outcome.status,
      headers: outcome.replayed ? { "X-Idempotency-Replayed": "true" } : undefined,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
