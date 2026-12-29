import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando seed do Simplify Balance (Divergências, Snapshots e Sessões)...");

  const categoriesData = [
    { name: "Bebidas", color: "#0284c7" },
    { name: "Alimentos", color: "#16a34a" },
    { name: "Limpeza", color: "#9333ea" },
    { name: "Escritório", color: "#d97706" },
    { name: "Eletrônicos", color: "#e11d48" },
  ];

  const categoryIds = new Map<string, string>();
  for (const cat of categoriesData) {
    const record = await prisma.category.upsert({
      where: { name: cat.name },
      update: { color: cat.color },
      create: cat,
    });
    categoryIds.set(record.name, record.id);
  }

  const productsData = [
    {
      key: "agua",
      name: "Água Mineral Sem Gás 500ml",
      ean: "7894900530001",
      internalCode: null,
      costPrice: 1.15,
      salePrice: 3.0,
      category: "Bebidas",
    },
    {
      key: "cafe",
      name: "Café Torrado e Moído 500g",
      ean: "7896005800027",
      internalCode: null,
      costPrice: 14.5,
      salePrice: 22.9,
      category: "Bebidas",
    },
    {
      key: "refri",
      name: "Refrigerante Cola Lata 350ml",
      ean: "7894900011517",
      internalCode: null,
      costPrice: 2.35,
      salePrice: 5.5,
      category: "Bebidas",
    },
    {
      key: "arroz",
      name: "Arroz Branco Tipo 1 5kg",
      ean: "7896006711117",
      internalCode: null,
      costPrice: 21.8,
      salePrice: 31.9,
      category: "Alimentos",
    },
    {
      key: "biscoito",
      name: "Biscoito Cream Cracker 200g",
      ean: "7896024760012",
      internalCode: null,
      costPrice: 3.2,
      salePrice: 5.9,
      category: "Alimentos",
    },
    {
      key: "detergente",
      name: "Detergente Líquido Neutro 500ml",
      ean: "7896098900208",
      internalCode: null,
      costPrice: 1.9,
      salePrice: 3.75,
      category: "Limpeza",
    },
    {
      key: "alcool",
      name: "Álcool 70% Líquido 1L",
      ean: "7896098901151",
      internalCode: null,
      costPrice: 6.4,
      salePrice: 11.5,
      category: "Limpeza",
    },
    {
      key: "sulfite",
      name: "Papel Sulfite A4 75g (Resma 500fls)",
      ean: "7891173018757",
      internalCode: null,
      costPrice: 22.5,
      salePrice: 34.9,
      category: "Escritório",
    },
    {
      key: "caneta",
      name: "Caneta Esferográfica Azul (Caixa 50un)",
      ean: "7891027119041",
      internalCode: null,
      costPrice: 28.0,
      salePrice: 45.0,
      category: "Escritório",
    },
    {
      key: "cabo",
      name: "Cabo USB-C 1,5m Reforçado",
      ean: "7898594123456",
      internalCode: null,
      costPrice: 12.0,
      salePrice: 29.9,
      category: "Eletrônicos",
    },
    {
      key: "pilha",
      name: "Pilha Alcalina AA (Cartela c/ 4)",
      ean: "7891357302816",
      internalCode: null,
      costPrice: 7.8,
      salePrice: 15.9,
      category: "Eletrônicos",
    },
    {
      key: "saco_craft",
      name: "Embalagem Kraft Delivery (Pacote 100un)",
      ean: null,
      internalCode: "INT-0001",
      costPrice: 18.5,
      salePrice: 32.0,
      category: "Escritório",
    },
    {
      key: "pano_micro",
      name: "Pano de Microfibra Avulso",
      ean: null,
      internalCode: "INT-0002",
      costPrice: 4.5,
      salePrice: 9.9,
      category: "Limpeza",
    },
  ];

  const productMap = new Map<
    string,
    { id: string; costPrice: number; salePrice: number }
  >();

  for (const prod of productsData) {
    const categoryId = categoryIds.get(prod.category) ?? null;

    let record;
    if (prod.ean) {
      record = await prisma.product.upsert({
        where: { ean: prod.ean },
        update: {
          name: prod.name,
          costPrice: prod.costPrice,
          salePrice: prod.salePrice,
          categoryId,
        },
        create: {
          name: prod.name,
          ean: prod.ean,
          internalCode: prod.internalCode,
          costPrice: prod.costPrice,
          salePrice: prod.salePrice,
          categoryId,
        },
      });
    } else {
      record = await prisma.product.upsert({
        where: { internalCode: prod.internalCode! },
        update: {
          name: prod.name,
          costPrice: prod.costPrice,
          salePrice: prod.salePrice,
          categoryId,
        },
        create: {
          name: prod.name,
          ean: null,
          internalCode: prod.internalCode,
          costPrice: prod.costPrice,
          salePrice: prod.salePrice,
          categoryId,
        },
      });
    }

    productMap.set(prod.key, {
      id: record.id,
      costPrice: record.costPrice,
      salePrice: record.salePrice,
    });
  }

  // Garante que haja ao menos um inventário com previousQty preenchido (para testar divergências)
  const hasPreviousQtyData = await prisma.inventoryItem.count({
    where: { previousQty: { not: null } },
  });

  if (hasPreviousQtyData === 0) {
    const daysAgo = (days: number, hoursOffset = 0) =>
      new Date(Date.now() - days * 86400000 - hoursOffset * 3600000);

    const makeItem = (
      key: string,
      quantity: number,
      opts?: { previousQty?: number | null; costFactor?: number; saleFactor?: number }
    ) => {
      const p = productMap.get(key)!;
      const costFactor = opts?.costFactor ?? 1;
      const saleFactor = opts?.saleFactor ?? 1;
      return {
        productId: p.id,
        quantity,
        previousQty: opts?.previousQty ?? null,
        unitCost: Math.round(p.costPrice * costFactor * 100) / 100,
        unitSale: Math.round(p.salePrice * saleFactor * 100) / 100,
      };
    };

    const existingCount = await prisma.inventory.count();
    if (existingCount === 0) {
      // 1. Balanço Outubro (Finalizado - 60 dias atrás)
      await prisma.inventory.create({
        data: {
          name: "Balanço Outubro — Estoque Geral",
          status: "CLOSED",
          createdAt: daysAgo(60, 3),
          closedAt: daysAgo(60, 0),
          items: {
            create: [
              makeItem("agua", 40, { costFactor: 0.95, saleFactor: 0.95 }),
              makeItem("cafe", 12, { costFactor: 0.92, saleFactor: 0.95 }),
              makeItem("refri", 30, { costFactor: 0.95, saleFactor: 0.95 }),
              makeItem("arroz", 10, { costFactor: 0.94, saleFactor: 0.95 }),
              makeItem("biscoito", 18, { costFactor: 0.95, saleFactor: 0.95 }),
              makeItem("detergente", 24, { costFactor: 0.95, saleFactor: 0.95 }),
              makeItem("sulfite", 8, { costFactor: 0.95, saleFactor: 0.95 }),
              makeItem("cabo", 10, { costFactor: 0.95, saleFactor: 0.95 }),
            ],
          },
        },
      });

      // 2. Balanço Novembro (Finalizado - 30 dias atrás)
      await prisma.inventory.create({
        data: {
          name: "Balanço Novembro — Estoque Geral",
          status: "CLOSED",
          createdAt: daysAgo(30, 2),
          closedAt: daysAgo(30, 0),
          items: {
            create: [
              makeItem("agua", 52),
              makeItem("cafe", 16),
              makeItem("refri", 36),
              makeItem("arroz", 15),
              makeItem("biscoito", 22),
              makeItem("detergente", 20),
              makeItem("alcool", 14),
              makeItem("sulfite", 11),
              makeItem("caneta", 5),
              makeItem("cabo", 12),
              makeItem("saco_craft", 8),
            ],
          },
        },
      });

      // 3. Balanço Dezembro (Finalizado - 7 dias atrás)
      await prisma.inventory.create({
        data: {
          name: "Balanço Dezembro — Fechamento Mensal",
          status: "CLOSED",
          createdAt: daysAgo(7, 2),
          closedAt: daysAgo(7, 0),
          items: {
            create: [
              makeItem("agua", 64),
              makeItem("cafe", 20),
              makeItem("refri", 48),
              makeItem("arroz", 18),
              makeItem("biscoito", 26),
              makeItem("detergente", 28),
              makeItem("alcool", 16),
              makeItem("sulfite", 14),
              makeItem("caneta", 7),
              makeItem("cabo", 15),
              makeItem("pilha", 18),
              makeItem("saco_craft", 10),
              makeItem("pano_micro", 15),
            ],
          },
        },
      });
    }

    // 4. Inventário Duplicado em Andamento (com previousQty preenchido: conferidos, divergentes, pendentes e 1 item novo)
    await prisma.inventory.create({
      data: {
        name: "Recontagem Janeiro — Base Dezembro",
        status: "OPEN",
        createdAt: daysAgo(0, 1),
        items: {
          create: [
            makeItem("agua", 64, { previousQty: 64 }), // Conferido / Igual
            makeItem("cafe", 23, { previousQty: 20 }), // Divergência positiva (+3)
            makeItem("refri", 42, { previousQty: 48 }), // Divergência negativa (-6)
            makeItem("arroz", 0, { previousQty: 18 }), // Pendente (Qtd = 0)
            makeItem("detergente", 28, { previousQty: 28 }), // Conferido / Igual
            makeItem("sulfite", 11, { previousQty: 14 }), // Divergência negativa (-3)
            makeItem("cabo", 0, { previousQty: 15 }), // Pendente (Qtd = 0)
            makeItem("saco_craft", 12, { previousQty: 10 }), // Divergência positiva (+2)
            makeItem("pano_micro", 8, { previousQty: null }), // Novo item adicionado nesta sessão
          ],
        },
      },
    });
  }

  console.log("Seed concluído! (Com sessão duplicada contendo previousQty para testes de divergência)");
}

main()
  .catch((error) => {
    console.error("Erro ao executar seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
