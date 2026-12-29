import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { itemCreateSchema } from "@/lib/validations";
import { handleApiError, normalizeText } from "@/lib/api-utils";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const categoryId = searchParams.get("categoryId")?.trim() ?? "";
    const lowStock = searchParams.get("lowStock") === "true";

    const where: {
      categoryId?: string | null;
    } = {};

    if (categoryId === "uncategorized") {
      where.categoryId = null;
    } else if (categoryId) {
      where.categoryId = categoryId;
    }

    const items = await prisma.item.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    let filtered = items;

    if (q) {
      const normalizedQ = normalizeText(q);
      filtered = filtered.filter((item) => {
        const nameMatch = normalizeText(item.name).includes(normalizedQ);
        const eanMatch = item.ean
          ? normalizeText(item.ean).includes(normalizedQ)
          : false;
        const catMatch = item.category
          ? normalizeText(item.category.name).includes(normalizedQ)
          : false;
        return nameMatch || eanMatch || catMatch;
      });
    }

    if (lowStock) {
      filtered = filtered.filter(
        (item) =>
          item.quantity === 0 ||
          (item.minQuantity > 0 && item.quantity <= item.minQuantity)
      );
    }

    return NextResponse.json(filtered);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = itemCreateSchema.parse(body);

    const item = await prisma.item.create({
      data: {
        name: parsed.name,
        ean: parsed.ean ?? null,
        quantity: parsed.quantity,
        minQuantity: parsed.minQuantity,
        unit: parsed.unit,
        notes: parsed.notes ?? null,
        categoryId: parsed.categoryId ?? null,
        history: {
          create: {
            previousQuantity: 0,
            newQuantity: parsed.quantity,
            delta: parsed.quantity,
            reason: parsed.reason ?? "Cadastro inicial",
          },
        },
      },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
        history: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
