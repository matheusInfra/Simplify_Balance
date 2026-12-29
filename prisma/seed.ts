import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando seed da arquitetura de Sessões de Inventário...");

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
    { name: "Água Mineral Sem Gás 500ml", ean: "7894900530001", category: "Bebidas" },
    { name: "Café Torrado e Moído 500g", ean: "7896005800027", category: "Bebidas" },
    { name: "Refrigerante Cola Lata 350ml", ean: "7894900011517", category: "Bebidas" },
    { name: "Arroz Branco Tipo 1 5kg", ean: "7896006711117", category: "Alimentos" },
    { name: "Biscoito Cream Cracker 200g", ean: "7896024760012", category: "Alimentos" },
    { name: "Detergente Líquido Neutro 500ml", ean: "7896098900208", category: "Limpeza" },
    { name: "Álcool 70% Líquido 1L", ean: "7896098901151", category: "Limpeza" },
    { name: "Papel Sulfite A4 75g (Resma 500fls)", ean: "7891173018757", category: "Escritório" },
    { name: "Caneta Esferográfica Azul (Caixa 50un)", ean: "7891027119041", category: "Escritório" },
    { name: "Cabo USB-C 1,5m Reforçado", ean: "7898594123456", category: "Eletrônicos" },
    { name: "Pilha Alcalina AA (Cartela c/ 4)", ean: "7891357302816", category: "Eletrônicos" },
  ];

  const productIds = new Map<string, string>();
  for (const prod of productsData) {
    const categoryId = categoryIds.get(prod.category) ?? null;
    const record = await prisma.product.upsert({
      where: { ean: prod.ean },
      update: { name: prod.name, categoryId },
      create: {
        name: prod.name,
        ean: prod.ean,
        categoryId,
      },
    });
    productIds.set(prod.ean, record.id);
  }

  const existingInventories = await prisma.inventory.count();
  if (existingInventories === 0) {
    // 1. Inventário Aberto (Em Andamento)
    await prisma.inventory.create({
      data: {
        name: "Inventário Dezembro — Depósito Principal",
        status: "OPEN",
        items: {
          create: [
            { productId: productIds.get("7894900530001")!, quantity: 48 },
            { productId: productIds.get("7896005800027")!, quantity: 9 },
            { productId: productIds.get("7896098900208")!, quantity: 18 },
            { productId: productIds.get("7891173018757")!, quantity: 11 },
          ],
        },
      },
    });

    // 2. Inventário Finalizado (Somente Leitura / Histórico)
    const closedDate = new Date();
    closedDate.setDate(closedDate.getDate() - 15);
    const createdDate = new Date(closedDate.getTime() - 2 * 60 * 60 * 1000);

    await prisma.inventory.create({
      data: {
        name: "Balanço Novembro — Prateleira A",
        status: "CLOSED",
        createdAt: createdDate,
        closedAt: closedDate,
        items: {
          create: [
            { productId: productIds.get("7894900530001")!, quantity: 36 },
            { productId: productIds.get("7894900011517")!, quantity: 24 },
            { productId: productIds.get("7896006711117")!, quantity: 15 },
            { productId: productIds.get("7896024760012")!, quantity: 22 },
            { productId: productIds.get("7898594123456")!, quantity: 7 },
          ],
        },
      },
    });
  }

  console.log("Seed concluído com sucesso! (Catálogo + 1 Inventário Aberto + 1 Finalizado)");
}

main()
  .catch((error) => {
    console.error("Erro ao executar seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
