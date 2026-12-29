#!/usr/bin/env node
/**
 * Exporta todos os dados do SQLite local (prisma/dev.db) para um arquivo JSON portável
 * sem depender do Prisma Provider estar em SQLite.
 *
 * Uso:
 *   node scripts/export-sqlite.mjs [caminho-sqlite] [caminho-saida-json]
 * Padrão:
 *   node scripts/export-sqlite.mjs prisma/dev.db backups/sqlite-export.json
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const sqlitePath = path.resolve(process.argv[2] || "prisma/dev.db");
const outputPath = path.resolve(process.argv[3] || "backups/sqlite-export.json");

if (!fs.existsSync(sqlitePath)) {
  console.error(`Erro: arquivo SQLite não encontrado em ${sqlitePath}`);
  process.exit(1);
}

function toIsoDate(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    return new Date(value).toISOString();
  }
  const asNum = Number(value);
  if (Number.isFinite(asNum) && String(value).match(/^\d{10,13}$/)) {
    const ms = asNum < 1e12 ? asNum * 1000 : asNum;
    return new Date(ms).toISOString();
  }
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

const db = new DatabaseSync(sqlitePath, { readOnly: true });

try {
  const categories = db
    .prepare(
      `SELECT id, name, color, createdAt FROM "Category" ORDER BY createdAt ASC`
    )
    .all()
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      color: String(row.color ?? "#2563eb"),
      createdAt: toIsoDate(row.createdAt) ?? new Date().toISOString(),
    }));

  const products = db
    .prepare(
      `SELECT id, name, ean, internalCode, costPrice, salePrice, categoryId, createdAt, updatedAt FROM "Product" ORDER BY createdAt ASC`
    )
    .all()
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      ean: row.ean !== null && row.ean !== undefined ? String(row.ean) : null,
      internalCode:
        row.internalCode !== null && row.internalCode !== undefined
          ? String(row.internalCode)
          : null,
      costPrice: Number(row.costPrice ?? 0),
      salePrice: Number(row.salePrice ?? 0),
      categoryId:
        row.categoryId !== null && row.categoryId !== undefined
          ? String(row.categoryId)
          : null,
      createdAt: toIsoDate(row.createdAt) ?? new Date().toISOString(),
      updatedAt: toIsoDate(row.updatedAt) ?? new Date().toISOString(),
    }));

  const inventories = db
    .prepare(
      `SELECT id, name, status, createdAt, closedAt FROM "Inventory" ORDER BY createdAt ASC`
    )
    .all()
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      status: String(row.status ?? "OPEN"),
      createdAt: toIsoDate(row.createdAt) ?? new Date().toISOString(),
      closedAt: toIsoDate(row.closedAt),
    }));

  const inventoryItems = db
    .prepare(
      `SELECT id, inventoryId, productId, quantity, previousQty, unitCost, unitSale, updatedAt FROM "InventoryItem"`
    )
    .all()
    .map((row) => ({
      id: String(row.id),
      inventoryId: String(row.inventoryId),
      productId: String(row.productId),
      quantity: Number(row.quantity ?? 0),
      previousQty:
        row.previousQty !== null && row.previousQty !== undefined
          ? Number(row.previousQty)
          : null,
      unitCost: Number(row.unitCost ?? 0),
      unitSale: Number(row.unitSale ?? 0),
      updatedAt: toIsoDate(row.updatedAt) ?? new Date().toISOString(),
    }));

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    source: path.basename(sqlitePath),
    counts: {
      categories: categories.length,
      products: products.length,
      inventories: inventories.length,
      inventoryItems: inventoryItems.length,
    },
    categories,
    products,
    inventories,
    inventoryItems,
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(payload, null, 2), "utf8");

  console.log(`Exportação concluída em: ${outputPath}`);
  console.log(
    `Resumo: ${categories.length} categorias, ${products.length} produtos, ${inventories.length} inventários, ${inventoryItems.length} itens contados.`
  );
} finally {
  db.close();
}
