import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { productCreateSchema } from "@/lib/validations";
import { handleApiError, normalizeText } from "@/lib/api-utils";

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
      const nameMatch = normalizeText(prod.name).includes(normalizedQ);
      const catMatch = prod.category
        ? normalizeText(prod.category.name).includes(normalizedQ)
        : false;
      return idMatch || eanMatch || nameMatch || catMatch;
    });

    // Prioritize exact EAN / ID matches at the top
    filtered.sort((a, b) => {
      const aExact = a.ean === q || a.id === q ? 0 : 1;
      const bExact = b.ean === q || b.id === q ? 0 : 1;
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

    const product = await prisma.product.create({
      data: {
        name: parsed.name,
        ean: parsed.ean ?? null,
        categoryId: parsed.categoryId ?? null,
      },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
