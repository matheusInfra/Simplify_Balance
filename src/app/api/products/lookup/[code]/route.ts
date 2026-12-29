import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ code: string }>;
}

/**
 * Busca exata por EAN, Código Interno (INT-XXXX) ou ID do produto no Catálogo Base.
 */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const { code } = await context.params;
    const cleanCode = decodeURIComponent(code).trim();

    if (!cleanCode) {
      return NextResponse.json(
        { error: "Código não informado." },
        { status: 400 }
      );
    }

    const upperCode = cleanCode.toUpperCase();

    const product = await prisma.product.findFirst({
      where: {
        OR: [
          { ean: cleanCode },
          { internalCode: upperCode },
          { internalCode: cleanCode },
          { id: cleanCode },
        ],
      },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: "Produto não encontrado no catálogo.", code: cleanCode },
        { status: 404 }
      );
    }

    return NextResponse.json(product);
  } catch (error) {
    return handleApiError(error);
  }
}
