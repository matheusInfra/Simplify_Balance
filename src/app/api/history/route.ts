import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get("itemId")?.trim() || undefined;
    const limitParam = Number(searchParams.get("limit") ?? "20");
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(Math.trunc(limitParam), 1), 100)
      : 20;

    const history = await prisma.countHistory.findMany({
      where: itemId ? { itemId } : undefined,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        item: {
          select: {
            id: true,
            name: true,
            ean: true,
            unit: true,
          },
        },
      },
    });

    return NextResponse.json(history);
  } catch (error) {
    return handleApiError(error);
  }
}
