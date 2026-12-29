/**
 * Importa um arquivo JSON gerado por `scripts/export-sqlite.mjs` para o PostgreSQL
 * de forma idempotente (preservando IDs, datas, histórico e snapshots de preço).
 *
 * Uso:
 *   npx tsx scripts/import-postgres.ts [caminho-json]
 * Padrão:
 *   npx tsx scripts/import-postgres.ts backups/sqlite-export.json
 */
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

interface ExportPayload {
  version: number;
  exportedAt: string;
  categories: Array<{
    id: string;
    name: string;
    color: string;
    createdAt: string;
  }>;
  products: Array<{
    id: string;
    name: string;
    ean: string | null;
    internalCode: string | null;
    costPrice: number;
    salePrice: number;
    categoryId: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  inventories: Array<{
    id: string;
    name: string;
    status: string;
    createdAt: string;
    closedAt: string | null;
  }>;
  inventoryItems: Array<{
    id: string;
    inventoryId: string;
    productId: string;
    quantity: number;
    previousQty: number | null;
    unitCost: number;
    unitSale: number;
    updatedAt: string;
  }>;
}

async function main() {
  const inputPath = path.resolve(
    process.argv[2] || "backups/sqlite-export.json"
  );

  if (!fs.existsSync(inputPath)) {
    console.error(`Erro: arquivo JSON não encontrado em ${inputPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(inputPath, "utf8");
  const data = JSON.parse(raw) as ExportPayload;

  const prisma = new PrismaClient();

  try {
    // 1. Categorias (mapeia ID antigo -> ID real caso já exista categoria com o mesmo nome)
    const categoryIdMap = new Map<string, string>();
    for (const cat of data.categories ?? []) {
      const existingByName = await prisma.category.findUnique({
        where: { name: cat.name },
      });

      if (existingByName) {
        categoryIdMap.set(cat.id, existingByName.id);
        continue;
      }

      const saved = await prisma.category.upsert({
        where: { id: cat.id },
        update: {
          name: cat.name,
          color: cat.color,
        },
        create: {
          id: cat.id,
          name: cat.name,
          color: cat.color,
          createdAt: new Date(cat.createdAt),
        },
      });
      categoryIdMap.set(cat.id, saved.id);
    }

    // 2. Produtos
    let importedProducts = 0;
    for (const prod of data.products ?? []) {
      const resolvedCategoryId = prod.categoryId
        ? (categoryIdMap.get(prod.categoryId) ?? null)
        : null;

      await prisma.product.upsert({
        where: { id: prod.id },
        update: {
          name: prod.name,
          ean: prod.ean,
          internalCode: prod.internalCode,
          costPrice: prod.costPrice,
          salePrice: prod.salePrice,
          categoryId: resolvedCategoryId,
        },
        create: {
          id: prod.id,
          name: prod.name,
          ean: prod.ean,
          internalCode: prod.internalCode,
          costPrice: prod.costPrice,
          salePrice: prod.salePrice,
          categoryId: resolvedCategoryId,
          createdAt: new Date(prod.createdAt),
          updatedAt: new Date(prod.updatedAt),
        },
      });
      importedProducts += 1;
    }

    // 3. Inventários
    let importedInventories = 0;
    for (const inv of data.inventories ?? []) {
      await prisma.inventory.upsert({
        where: { id: inv.id },
        update: {
          name: inv.name,
          status: inv.status,
          closedAt: inv.closedAt ? new Date(inv.closedAt) : null,
        },
        create: {
          id: inv.id,
          name: inv.name,
          status: inv.status,
          createdAt: new Date(inv.createdAt),
          closedAt: inv.closedAt ? new Date(inv.closedAt) : null,
        },
      });
      importedInventories += 1;
    }

    // 4. Itens de Inventário
    let importedItems = 0;
    for (const item of data.inventoryItems ?? []) {
      await prisma.inventoryItem.upsert({
        where: {
          inventoryId_productId: {
            inventoryId: item.inventoryId,
            productId: item.productId,
          },
        },
        update: {
          quantity: item.quantity,
          previousQty: item.previousQty,
          unitCost: item.unitCost,
          unitSale: item.unitSale,
        },
        create: {
          id: item.id,
          inventoryId: item.inventoryId,
          productId: item.productId,
          quantity: item.quantity,
          previousQty: item.previousQty,
          unitCost: item.unitCost,
          unitSale: item.unitSale,
          updatedAt: new Date(item.updatedAt),
        },
      });
      importedItems += 1;
    }

    console.log("Importação para PostgreSQL concluída com sucesso!");
    console.log(
      `Resumo: ${categoryIdMap.size} categorias, ${importedProducts} produtos, ${importedInventories} inventários, ${importedItems} itens contados.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Falha ao importar dados para PostgreSQL:", err);
  process.exit(1);
});
