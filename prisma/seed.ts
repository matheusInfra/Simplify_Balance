import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando seed do Inventário Simples...");

  const categoriesData = [
    {
      name: "Bebidas",
      color: "#0284c7",
      description: "Águas, refrigerantes, sucos e cafés",
    },
    {
      name: "Alimentos",
      color: "#16a34a",
      description: "Mercearia, grãos e itens secos",
    },
    {
      name: "Limpeza",
      color: "#9333ea",
      description: "Produtos de higienização e limpeza geral",
    },
    {
      name: "Escritório",
      color: "#d97706",
      description: "Papelaria, suprimentos e acessórios",
    },
    {
      name: "Eletrônicos",
      color: "#e11d48",
      description: "Cabos, periféricos e baterias",
    },
  ];

  const categories = new Map<string, string>();

  for (const cat of categoriesData) {
    const record = await prisma.category.upsert({
      where: { name: cat.name },
      update: { color: cat.color, description: cat.description },
      create: cat,
    });
    categories.set(record.name, record.id);
  }

  const itemsData = [
    {
      name: "Água Mineral Sem Gás 500ml",
      ean: "7894900530001",
      quantity: 48,
      minQuantity: 12,
      unit: "un",
      category: "Bebidas",
      notes: "Fardo com 12 unidades",
    },
    {
      name: "Café Torrado e Moído 500g",
      ean: "7896005800027",
      quantity: 9,
      minQuantity: 5,
      unit: "pct",
      category: "Bebidas",
      notes: "Prateleira superior",
    },
    {
      name: "Refrigerante Cola Lata 350ml",
      ean: "7894900011517",
      quantity: 6,
      minQuantity: 12,
      unit: "un",
      category: "Bebidas",
      notes: "Estoque baixo - repor",
    },
    {
      name: "Arroz Branco Tipo 1 5kg",
      ean: "7896006711117",
      quantity: 15,
      minQuantity: 4,
      unit: "pct",
      category: "Alimentos",
    },
    {
      name: "Biscoito Cream Cracker 200g",
      ean: "7896024760012",
      quantity: 22,
      minQuantity: 6,
      unit: "pct",
      category: "Alimentos",
    },
    {
      name: "Detergente Líquido Neutro 500ml",
      ean: "7896098900208",
      quantity: 18,
      minQuantity: 6,
      unit: "un",
      category: "Limpeza",
    },
    {
      name: "Álcool 70% Líquido 1L",
      ean: "7896098901151",
      quantity: 3,
      minQuantity: 5,
      unit: "un",
      category: "Limpeza",
    },
    {
      name: "Papel Sulfite A4 75g (Resma 500fls)",
      ean: "7891173018757",
      quantity: 11,
      minQuantity: 4,
      unit: "cx",
      category: "Escritório",
    },
    {
      name: "Caneta Esferográfica Azul (Caixa 50un)",
      ean: "7891027119041",
      quantity: 4,
      minQuantity: 2,
      unit: "cx",
      category: "Escritório",
    },
    {
      name: "Cabo USB-C 1,5m Reforçado",
      ean: "7898594123456",
      quantity: 7,
      minQuantity: 3,
      unit: "un",
      category: "Eletrônicos",
    },
    {
      name: "Pilha Alcalina AA (Cartela c/ 4)",
      ean: "7891357302816",
      quantity: 0,
      minQuantity: 4,
      unit: "pct",
      category: "Eletrônicos",
      notes: "Sem estoque no momento",
    },
  ];

  for (const item of itemsData) {
    const categoryId = categories.get(item.category) ?? null;
    const existing = item.ean
      ? await prisma.item.findUnique({ where: { ean: item.ean } })
      : null;

    if (!existing) {
      await prisma.item.create({
        data: {
          name: item.name,
          ean: item.ean,
          quantity: item.quantity,
          minQuantity: item.minQuantity,
          unit: item.unit,
          notes: item.notes,
          categoryId,
          history: {
            create: {
              previousQuantity: 0,
              newQuantity: item.quantity,
              delta: item.quantity,
              reason: "Carga inicial (seed)",
            },
          },
        },
      });
    }
  }

  console.log("Seed concluído com sucesso!");
}

main()
  .catch((error) => {
    console.error("Erro ao executar seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
