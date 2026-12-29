import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { itemAdjustSchema } from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = itemAdjustSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.item.findUnique({ where: { id } });
      if (!existing) {
        return { error: "not_found" as const };
      }

      const previousQuantity = existing.quantity;
      const newQuantity =
        parsed.mode === "set" ? parsed.value : previousQuantity + parsed.value;

      if (newQuantity < 0) {
        return { error: "negative" as const };
      }

      const delta = newQuantity - previousQuantity;

      const defaultReason =
        parsed.reason ??
        (parsed.mode === "set"
          ? "Contagem definida"
          : delta > 0
            ? "Entrada rápida"
            : "Saída rápida");

      const item = await tx.item.update({
        where: { id },
        data: {
          quantity: newQuantity,
          ...(delta !== 0
            ? {
                history: {
                  create: {
                    previousQuantity,
                    newQuantity,
                    delta,
                    reason: defaultReason,
                  },
                },
              }
            : {}),
        },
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

      return { item };
    });

    if ("error" in result) {
      if (result.error === "not_found") {
        return NextResponse.json(
          { error: "Item não encontrado." },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { error: "A quantidade em estoque não pode ficar negativa." },
        { status: 400 }
      );
    }

    return NextResponse.json(result.item);
  } catch (error) {
    return handleApiError(error);
  }
}
