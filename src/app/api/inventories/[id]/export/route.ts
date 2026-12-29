import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function slugifyFilename(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "inventario";
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    const inventory = await prisma.inventory.findUnique({
      where: { id },
      include: {
        items: {
          orderBy: [{ product: { name: "asc" } }],
          include: {
            product: {
              include: {
                category: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    if (!inventory) {
      return NextResponse.json(
        { error: "Inventário não encontrado." },
        { status: 404 }
      );
    }

    const header = [
      "Produto",
      "EAN",
      "Categoria",
      "Quantidade",
      "Atualizado em",
    ];

    const rows = inventory.items.map((item) => [
      escapeCsvCell(item.product.name),
      escapeCsvCell(item.product.ean ?? ""),
      escapeCsvCell(item.product.category?.name ?? "Sem categoria"),
      escapeCsvCell(item.quantity),
      escapeCsvCell(
        new Intl.DateTimeFormat("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(item.updatedAt)
      ),
    ]);

    const totalUnits = inventory.items.reduce(
      (sum, item) => sum + item.quantity,
      0
    );

    const csvLines = [
      header.join(","),
      ...rows.map((r) => r.join(",")),
      "",
      `Total de itens distintos,,,${inventory.items.length},`,
      `Total de unidades contadas,,,${totalUnits},`,
    ];

    // UTF-8 BOM para abrir corretamente com acentos no Excel
    const csvContent = "\uFEFF" + csvLines.join("\r\n");
    const filename = `${slugifyFilename(inventory.name)}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
