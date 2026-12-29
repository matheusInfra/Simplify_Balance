import { describe, expect, it } from "vitest";
import { parseProductsCsv } from "@/lib/csv-parser";
import {
  calculateMargin,
  formatCentsMask,
  parseCurrencyInput,
} from "@/lib/currency";
import { generateNextInternalCode } from "@/lib/internal-code";
import {
  inventoryItemUpsertSchema,
  productCreateSchema,
  quickCreateAndCountSchema,
} from "@/lib/validations";

describe("Validações, Moeda, Código Interno e Parser CSV", () => {
  it("faz parse de CSV com vírgula, ponto e vírgula, BOM e valida linhas inválidas", () => {
    const csvSemicolon = [
      "\uFEFFnome;ean;categoria;custo;venda",
      "Água 500ml;7894900530001;Bebidas;1,50;3,50",
      ";7890000000002;Bebidas;2,00;4,00", // nome vazio -> ignorado
      "Produto Inválido;EAN COM ESPACO!;Limpeza;3,00;6,00", // EAN inválido -> ignorado
      "Pano Microfibra;;Limpeza;4,25;9,90", // sem EAN -> válido
    ].join("\r\n");

    const parsed = parseProductsCsv(csvSemicolon);

    expect(parsed.emptyReason).toBeUndefined();
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.skipped).toBe(2);
    expect(parsed.errors).toHaveLength(2);

    expect(parsed.rows[0]).toMatchObject({
      name: "Água 500ml",
      ean: "7894900530001",
      categoryName: "Bebidas",
      costPrice: 1.5,
      salePrice: 3.5,
    });

    expect(parsed.rows[1]).toMatchObject({
      name: "Pano Microfibra",
      ean: null,
      categoryName: "Limpeza",
      costPrice: 4.25,
      salePrice: 9.9,
    });
  });

  it("retorna motivo quando o CSV está vazio ou só contém cabeçalho", () => {
    expect(parseProductsCsv("   ").emptyReason).toBeDefined();
    expect(parseProductsCsv("nome,ean,categoria,custo,venda").emptyReason).toBeDefined();
  });

  it("trata entradas monetárias BRL e calcula margem corretamente", () => {
    expect(parseCurrencyInput("R$ 1.250,90")).toBe(1250.9);
    expect(parseCurrencyInput("12,50")).toBe(12.5);
    expect(parseCurrencyInput("12.50")).toBe(12.5);
    expect(parseCurrencyInput("")).toBe(0);
    expect(parseCurrencyInput("-10")).toBe(0);

    expect(formatCentsMask("1250")).toBe("12,50");
    expect(formatCentsMask("0")).toBe("0,00");

    const margin = calculateMargin(10, 25);
    expect(margin).not.toBeNull();
    expect(margin?.profit).toBe(15);
    expect(margin?.marginPct).toBe(60);
    expect(calculateMargin(0, 25)).toBeNull();
  });

  it("gera o próximo código interno sequencial (INT-XXXX)", async () => {
    const fakeDbEmpty = {
      product: {
        findMany: async () => [],
      },
    };
    expect(
      await generateNextInternalCode(fakeDbEmpty as unknown as Parameters<typeof generateNextInternalCode>[0])
    ).toBe("INT-0001");

    const fakeDbWithCodes = {
      product: {
        findMany: async () => [
          { internalCode: "INT-0001" },
          { internalCode: "INT-0009" },
          { internalCode: "INT-0003" },
          { internalCode: "OUTRO-99" },
        ],
      },
    };
    expect(
      await generateNextInternalCode(fakeDbWithCodes as unknown as Parameters<typeof generateNextInternalCode>[0])
    ).toBe("INT-0010");
  });

  it("valida schemas Zod para produtos, ajuste e criação rápida", () => {
    const prod = productCreateSchema.parse({
      name: "  Café 500g  ",
      ean: "",
      costPrice: 12.456,
      salePrice: 20,
    });
    expect(prod.name).toBe("Café 500g");
    expect(prod.ean).toBeNull();
    expect(prod.costPrice).toBe(12.46);

    expect(() =>
      inventoryItemUpsertSchema.parse({
        productId: "p1",
        mode: "set",
        quantity: -5,
      })
    ).toThrow();

    expect(() =>
      quickCreateAndCountSchema.parse({
        name: "Item Rápido",
        quantity: 0,
      })
    ).toThrow();
  });
});
