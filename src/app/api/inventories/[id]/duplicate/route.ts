import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { inventoryDuplicateSchema } from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";
import { buildDuplicatedItems } from "@/lib/inventory-calculations";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Duplica um inventário criando uma nova sessão OPEN com os mesmos produtos,
 * quantidades zeradas (`quantity: 0`), `previousQty` preservando a quantidade anterior
 * e snapshot atualizado dos preços atuais do catálogo.
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    let body: unknown = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }
    const parsed = inventoryDuplicateSchema.parse(body);

    const source = await prisma.inventory.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, costPrice: true, salePrice: true },
            },
          },
        },
      },
    });

    if (!source) {
      return NextResponse.json(
        { error: "Inventário de origem não encontrado." },
        { status: 404 }
      );
    }

    const defaultName = `${source.name} (Nova Contagem)`.slice(0, 100);
    const newName = parsed.name ?? defaultName;

    const duplicated = await prisma.inventory.create({
      data: {
        name: newName,
        status: "OPEN",
        items: {
          create: buildDuplicatedItems(source.items),
        },
      },
      include: {
        items: { select: { quantity: true } },
      },
    });

    return NextResponse.json(
      {
        id: duplicated.id,
        name: duplicated.name,
        status: duplicated.status,
        createdAt: duplicated.createdAt,
        closedAt: duplicated.closedAt,
        totalItems: duplicated.items.length,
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
