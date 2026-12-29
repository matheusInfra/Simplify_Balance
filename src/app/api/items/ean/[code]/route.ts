import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { code } = await context.params;
    const cleanCode = decodeURIComponent(code).trim();

    if (!cleanCode) {
      return NextResponse.json(
        { error: "Código EAN não informado." },
        { status: 400 }
      );
    }

    const item = await prisma.item.findUnique({
      where: { ean: cleanCode },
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

    if (!item) {
      return NextResponse.json(
        { error: "Nenhum item encontrado com este EAN.", ean: cleanCode },
        { status: 404 }
      );
    }

    return NextResponse.json(item);
  } catch (error) {
    return handleApiError(error);
  }
}
