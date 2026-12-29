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

function formatMoneyCsv(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2).replace(".", ",");
}

function slugifyFilename(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "inventario"
  );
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

    const hasPreviousQty = inventory.items.some(
      (item) => item.previousQty !== null
    );

    const header = hasPreviousQty
      ? [
          "Codigo Interno",
          "EAN",
          "Produto",
          "Categoria",
          "Qtd Anterior",
          "Quantidade",
          "Divergencia",
          "Valor Custo Unit.",
          "Valor Venda Unit.",
          "Total Custo",
          "Total Venda",
        ]
      : [
          "Codigo Interno",
          "EAN",
          "Produto",
          "Categoria",
          "Quantidade",
          "Valor Custo Unit.",
          "Valor Venda Unit.",
          "Total Custo",
          "Total Venda",
        ];

    let totalUnits = 0;
    let totalPrevUnits = 0;
    let grandTotalCost = 0;
    let grandTotalSale = 0;

    const rows = inventory.items.map((item) => {
      const lineCost = item.quantity * item.unitCost;
      const lineSale = item.quantity * item.unitSale;
      totalUnits += item.quantity;
      if (item.previousQty !== null) {
        totalPrevUnits += item.previousQty;
      }
      grandTotalCost += lineCost;
      grandTotalSale += lineSale;

      if (hasPreviousQty) {
        const diff =
          item.previousQty !== null ? item.quantity - item.previousQty : "";
        return [
          escapeCsvCell(item.product.internalCode ?? ""),
          escapeCsvCell(item.product.ean ?? ""),
          escapeCsvCell(item.product.name),
          escapeCsvCell(item.product.category?.name ?? "Sem categoria"),
          escapeCsvCell(item.previousQty ?? ""),
          escapeCsvCell(item.quantity),
          escapeCsvCell(
            typeof diff === "number" && diff > 0 ? `+${diff}` : diff
          ),
          escapeCsvCell(formatMoneyCsv(item.unitCost)),
          escapeCsvCell(formatMoneyCsv(item.unitSale)),
          escapeCsvCell(formatMoneyCsv(lineCost)),
          escapeCsvCell(formatMoneyCsv(lineSale)),
        ];
      }

      return [
        escapeCsvCell(item.product.internalCode ?? ""),
        escapeCsvCell(item.product.ean ?? ""),
        escapeCsvCell(item.product.name),
        escapeCsvCell(item.product.category?.name ?? "Sem categoria"),
        escapeCsvCell(item.quantity),
        escapeCsvCell(formatMoneyCsv(item.unitCost)),
        escapeCsvCell(formatMoneyCsv(item.unitSale)),
        escapeCsvCell(formatMoneyCsv(lineCost)),
        escapeCsvCell(formatMoneyCsv(lineSale)),
      ];
    });

    const totalDiff = totalUnits - totalPrevUnits;
    const summaryRow = hasPreviousQty
      ? [
          "",
          "",
          escapeCsvCell(`TOTAIS (${inventory.items.length} SKUs)`),
          "",
          escapeCsvCell(totalPrevUnits),
          escapeCsvCell(totalUnits),
          escapeCsvCell(totalDiff > 0 ? `+${totalDiff}` : totalDiff),
          "",
          "",
          escapeCsvCell(formatMoneyCsv(grandTotalCost)),
          escapeCsvCell(formatMoneyCsv(grandTotalSale)),
        ]
      : [
          "",
          "",
          escapeCsvCell(`TOTAIS (${inventory.items.length} SKUs)`),
          "",
          escapeCsvCell(totalUnits),
          "",
          "",
          escapeCsvCell(formatMoneyCsv(grandTotalCost)),
          escapeCsvCell(formatMoneyCsv(grandTotalSale)),
        ];

    const csvLines = [
      header.join(";"),
      ...rows.map((r) => r.join(";")),
      "",
      summaryRow.join(";"),
    ];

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
