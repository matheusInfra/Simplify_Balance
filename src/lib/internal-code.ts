import type { Prisma, PrismaClient } from "@prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Gera o próximo código interno sequencial (ex: INT-0001, INT-0002)
 * quando um produto é criado sem código EAN.
 */
export async function generateNextInternalCode(db: DbClient): Promise<string> {
  const existing = await db.product.findMany({
    where: {
      internalCode: {
        startsWith: "INT-",
      },
    },
    select: { internalCode: true },
  });

  let maxNum = 0;
  for (const row of existing) {
    if (!row.internalCode) continue;
    const match = /^INT-(\d+)$/i.exec(row.internalCode);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  const next = maxNum + 1;
  return `INT-${String(next).padStart(4, "0")}`;
}
