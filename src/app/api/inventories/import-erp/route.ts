import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { erpInventoryImportSchema } from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";
import { parseErpBalanceCsv } from "@/lib/csv-parser";

/**
 * Cria uma nova sessão OPEN a partir de um CSV de saldo teórico do ERP:
 * - Cada produto encontrado (por EAN ou código interno) entra com `quantity: 0`
 *   e `previousQty` igual ao saldo teórico do ERP.
 * - Se o código não existir no Catálogo e o CSV trouxer a coluna `nome`,
 *   cria o produto automaticamente no Catálogo Base.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, csv } = erpInventoryImportSchema.parse(body);

    const parsed = parseErpBalanceCsv(csv);
    if (parsed.emptyReason) {
      return NextResponse.json({ error: parsed.emptyReason }, { status: 400 });
    }

    if (parsed.rows.length === 0) {
      return NextResponse.json(
        {
          error:
            parsed.errors[0] ?? "Nenhuma linha válida encontrada no arquivo CSV.",
        },
        { status: 400 }
      );
    }

    const allProducts = await prisma.product.findMany();
    const byEan = new Map<string, (typeof allProducts)[number]>();
    const byInternal = new Map<string, (typeof allProducts)[number]>();

    for (const p of allProducts) {
      if (p.ean) byEan.set(p.ean.trim().toUpperCase(), p);
      if (p.internalCode) {
        byInternal.set(p.internalCode.trim().toUpperCase(), p);
      }
    }

    let createdProducts = 0;
    const unmatchedCodes: string[] = [];
    const itemsToCreate: Array<{
      productId: string;
      quantity: number;
      previousQty: number;
      unitCost: number;
      unitSale: number;
    }> = [];

    for (const row of parsed.rows) {
      const upper = row.code.toUpperCase();
      let product = byEan.get(upper) ?? byInternal.get(upper) ?? null;

      if (!product) {
        if (row.name) {
          const isInternalPattern = /^INT-/i.test(row.code);
          const created = await prisma.product.create({
            data: {
              name: row.name,
              ean: isInternalPattern ? null : row.code,
              internalCode: isInternalPattern ? upper : null,
              costPrice: row.costPrice ?? 0,
              salePrice: row.salePrice ?? 0,
            },
          });
          product = created;
          if (created.ean) byEan.set(created.ean.toUpperCase(), created);
          if (created.internalCode) {
            byInternal.set(created.internalCode.toUpperCase(), created);
          }
          createdProducts += 1;
        } else {
          unmatchedCodes.push(row.code);
          continue;
        }
      }

      itemsToCreate.push({
        productId: product.id,
        quantity: 0,
        previousQty: row.expectedQty,
        unitCost: product.costPrice,
        unitSale: product.salePrice,
      });
    }

    if (itemsToCreate.length === 0) {
      return NextResponse.json(
        {
          error:
            "Nenhum código do CSV correspondeu a produtos do Catálogo Base (adicione a coluna 'nome' no CSV ou cadastre os produtos antes).",
        },
        { status: 400 }
      );
    }

    const inventory = await prisma.inventory.create({
      data: {
        name,
        status: "OPEN",
        items: {
          create: itemsToCreate,
        },
      },
      include: {
        items: { select: { quantity: true } },
      },
    });

    return NextResponse.json(
      {
        inventory: {
          id: inventory.id,
          name: inventory.name,
          status: inventory.status,
          createdAt: inventory.createdAt,
          closedAt: inventory.closedAt,
          totalItems: inventory.items.length,
          totalUnits: 0,
          totalCost: 0,
          totalSale: 0,
        },
        matchedItems: itemsToCreate.length,
        createdProducts,
        unmatchedCodes: unmatchedCodes.slice(0, 30),
        skipped: parsed.skipped,
        errors: parsed.errors.slice(0, 20),
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
