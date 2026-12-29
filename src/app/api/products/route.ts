import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { productCreateSchema } from "@/lib/validations";
import { handleApiError, normalizeText } from "@/lib/api-utils";
import { generateNextInternalCode } from "@/lib/internal-code";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const categoryId = searchParams.get("categoryId")?.trim() ?? "";

    const where: { categoryId?: string | null } = {};
    if (categoryId === "uncategorized") {
      where.categoryId = null;
    } else if (categoryId) {
      where.categoryId = categoryId;
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: [{ name: "asc" }],
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    if (!q) {
      return NextResponse.json(products);
    }

    const normalizedQ = normalizeText(q);
    const filtered = products.filter((prod) => {
      const idMatch = normalizeText(prod.id).includes(normalizedQ);
      const eanMatch = prod.ean
        ? normalizeText(prod.ean).includes(normalizedQ)
        : false;
      const internalMatch = prod.internalCode
        ? normalizeText(prod.internalCode).includes(normalizedQ)
        : false;
      const nameMatch = normalizeText(prod.name).includes(normalizedQ);
      const catMatch = prod.category
        ? normalizeText(prod.category.name).includes(normalizedQ)
        : false;
      return idMatch || eanMatch || internalMatch || nameMatch || catMatch;
    });

    const upperQ = q.toUpperCase();
    filtered.sort((a, b) => {
      const aExact =
        a.ean === q ||
        a.id === q ||
        a.internalCode?.toUpperCase() === upperQ
          ? 0
          : 1;
      const bExact =
        b.ean === q ||
        b.id === q ||
        b.internalCode?.toUpperCase() === upperQ
          ? 0
          : 1;
      return aExact - bExact;
    });

    return NextResponse.json(filtered);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = productCreateSchema.parse(body);

    const product = await prisma.$transaction(async (tx) => {
      const internalCode = parsed.ean
        ? null
        : await generateNextInternalCode(tx);

      return tx.product.create({
        data: {
          name: parsed.name,
          ean: parsed.ean ?? null,
          internalCode,
          costPrice: parsed.costPrice,
          salePrice: parsed.salePrice,
          categoryId: parsed.categoryId ?? null,
        },
        include: {
          category: {
            select: { id: true, name: true, color: true },
          },
        },
      });
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
