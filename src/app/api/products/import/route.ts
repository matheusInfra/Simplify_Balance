import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { csvImportSchema } from "@/lib/validations";
import { handleApiError, normalizeText } from "@/lib/api-utils";
import { generateNextInternalCode } from "@/lib/internal-code";
import { parseProductsCsv } from "@/lib/csv-parser";

const AUTO_COLORS = [
  "#2563eb",
  "#0284c7",
  "#0d9488",
  "#16a34a",
  "#ca8a04",
  "#d97706",
  "#ea580c",
  "#e11d48",
  "#9333ea",
  "#475569",
];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { csv } = csvImportSchema.parse(body);

    const parsed = parseProductsCsv(csv);
    if (parsed.emptyReason) {
      return NextResponse.json({ error: parsed.emptyReason }, { status: 400 });
    }

    const existingCategories = await prisma.category.findMany();
    const categoryByNorm = new Map<string, string>();
    for (const cat of existingCategories) {
      categoryByNorm.set(normalizeText(cat.name), cat.id);
    }

    let created = 0;
    let updated = 0;
    let categoriesCreated = 0;

    for (const row of parsed.rows) {
      let categoryId: string | null = null;
      if (row.categoryName) {
        const normCat = normalizeText(row.categoryName);
        const foundId = categoryByNorm.get(normCat);
        if (foundId) {
          categoryId = foundId;
        } else {
          const color =
            AUTO_COLORS[
              (existingCategories.length + categoriesCreated) %
                AUTO_COLORS.length
            ];
          const newCat = await prisma.category.create({
            data: { name: row.categoryName, color },
          });
          categoryByNorm.set(normCat, newCat.id);
          categoryId = newCat.id;
          categoriesCreated++;
        }
      }

      if (row.ean) {
        const existingProd = await prisma.product.findUnique({
          where: { ean: row.ean },
        });
        if (existingProd) {
          await prisma.product.update({
            where: { id: existingProd.id },
            data: {
              name: row.name,
              categoryId: categoryId ?? existingProd.categoryId,
              costPrice: row.costPrice,
              salePrice: row.salePrice,
            },
          });
          updated++;
          continue;
        }
      }

      const internalCode = row.ean
        ? null
        : await generateNextInternalCode(prisma);

      await prisma.product.create({
        data: {
          name: row.name,
          ean: row.ean,
          internalCode,
          categoryId,
          costPrice: row.costPrice,
          salePrice: row.salePrice,
        },
      });
      created++;
    }

    return NextResponse.json({
      created,
      updated,
      categoriesCreated,
      skipped: parsed.skipped,
      errors: parsed.errors.slice(0, 20),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
