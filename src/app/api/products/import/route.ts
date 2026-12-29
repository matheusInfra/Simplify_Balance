import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { csvImportSchema } from "@/lib/validations";
import { handleApiError, normalizeText } from "@/lib/api-utils";
import { parseCurrencyInput } from "@/lib/currency";
import { generateNextInternalCode } from "@/lib/internal-code";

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

function detectDelimiter(headerLine: string): string {
  const semicolons = (headerLine.match(/;/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  return semicolons > commas ? ";" : ",";
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { csv } = csvImportSchema.parse(body);

    // Remove UTF-8 BOM se presente e divide linhas
    const cleanText = csv.replace(/^\uFEFF/, "").trim();
    const rawLines = cleanText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (rawLines.length === 0) {
      return NextResponse.json(
        { error: "Nenhuma linha encontrada no arquivo CSV." },
        { status: 400 }
      );
    }

    const delimiter = detectDelimiter(rawLines[0]);
    const firstCols = parseCsvLine(rawLines[0], delimiter).map(normalizeText);

    // Detecta cabeçalho (ex: nome,ean,categoria,custo,venda)
    const hasHeader =
      firstCols.includes("nome") ||
      firstCols.includes("produto") ||
      firstCols.includes("ean");

    let idxName = 0;
    let idxEan = 1;
    let idxCategory = 2;
    let idxCost = 3;
    let idxSale = 4;

    if (hasHeader) {
      const findCol = (aliases: string[], fallback: number) => {
        const found = firstCols.findIndex((c) =>
          aliases.some((alias) => c.includes(alias))
        );
        return found >= 0 ? found : fallback;
      };
      idxName = findCol(["nome", "produto"], 0);
      idxEan = findCol(["ean", "codigo", "barcode"], 1);
      idxCategory = findCol(["categoria", "grupo"], 2);
      idxCost = findCol(["custo", "cost"], 3);
      idxSale = findCol(["venda", "preco", "sale"], 4);
    }

    const dataLines = hasHeader ? rawLines.slice(1) : rawLines;

    if (dataLines.length === 0) {
      return NextResponse.json(
        { error: "O CSV contém apenas o cabeçalho, sem produtos para importar." },
        { status: 400 }
      );
    }

    const existingCategories = await prisma.category.findMany();
    const categoryByNorm = new Map<string, string>();
    for (const cat of existingCategories) {
      categoryByNorm.set(normalizeText(cat.name), cat.id);
    }

    let created = 0;
    let updated = 0;
    let categoriesCreated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < dataLines.length; i++) {
      const lineNum = hasHeader ? i + 2 : i + 1;
      const cols = parseCsvLine(dataLines[i], delimiter);

      const name = (cols[idxName] ?? "").trim();
      const rawEan = (cols[idxEan] ?? "").trim();
      const ean = rawEan === "" ? null : rawEan;
      const categoryName = (cols[idxCategory] ?? "").trim();
      const costPrice = parseCurrencyInput(cols[idxCost] ?? "0");
      const salePrice = parseCurrencyInput(cols[idxSale] ?? "0");

      if (!name) {
        skipped++;
        errors.push(`Linha ${lineNum}: nome do produto vazio (ignorada).`);
        continue;
      }

      if (ean && !/^[0-9A-Za-z\-]{1,32}$/.test(ean)) {
        skipped++;
        errors.push(`Linha ${lineNum}: EAN "${ean}" inválido (ignorada).`);
        continue;
      }

      let categoryId: string | null = null;
      if (categoryName) {
        const normCat = normalizeText(categoryName);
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
            data: { name: categoryName.slice(0, 60), color },
          });
          categoryByNorm.set(normCat, newCat.id);
          categoryId = newCat.id;
          categoriesCreated++;
        }
      }

      if (ean) {
        const existingProd = await prisma.product.findUnique({
          where: { ean },
        });
        if (existingProd) {
          await prisma.product.update({
            where: { id: existingProd.id },
            data: {
              name: name.slice(0, 120),
              categoryId: categoryId ?? existingProd.categoryId,
              costPrice,
              salePrice,
            },
          });
          updated++;
          continue;
        }
      }

      const internalCode = ean
        ? null
        : await generateNextInternalCode(prisma);

      await prisma.product.create({
        data: {
          name: name.slice(0, 120),
          ean,
          internalCode,
          categoryId,
          costPrice,
          salePrice,
        },
      });
      created++;
    }

    return NextResponse.json({
      created,
      updated,
      categoriesCreated,
      skipped,
      errors: errors.slice(0, 20),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
