import { describe, expect, it } from "vitest";
import { parseErpBalanceCsv } from "@/lib/csv-parser";
import { erpInventoryImportSchema } from "@/lib/validations";

describe("Regras de Negócio — Importação de Saldo Teórico do ERP (CSV)", () => {
  it("faz parse com BOM, ponto e vírgula, cabeçalhos flexíveis e consolida códigos repetidos", () => {
    const csv = [
      "\uFEFFcodigo;saldo;produto;custo;venda",
      "7894900530001;20;Agua Mineral 500ml;1,15;3,00",
      "7894900530001;10;;;", // mesmo EAN em outro depósito -> soma para 30
      "int-0001;5;Embalagem Kraft;18,50;32,00",
      ";10;Sem Codigo;;", // ignorada
      "7899999999999;-4;Negativo;;", // ignorada
      "7898888888888;2.5;Decimal;;", // ignorada
    ].join("\r\n");

    const parsed = parseErpBalanceCsv(csv);

    expect(parsed.emptyReason).toBeUndefined();
    expect(parsed.skipped).toBe(3);
    expect(parsed.errors).toHaveLength(3);
    expect(parsed.rows).toHaveLength(2);

    expect(parsed.rows[0]).toMatchObject({
      code: "7894900530001",
      expectedQty: 30,
      name: "Agua Mineral 500ml",
      costPrice: 1.15,
      salePrice: 3,
    });

    expect(parsed.rows[1]).toMatchObject({
      code: "int-0001",
      expectedQty: 5,
      name: "Embalagem Kraft",
      costPrice: 18.5,
      salePrice: 32,
    });
  });

  it("aceita CSV mínimo de apenas duas colunas (ean,quantidade)", () => {
    const csv = "ean,quantidade\n7894900530001,15\n7896005800027,0";
    const parsed = parseErpBalanceCsv(csv);

    expect(parsed.skipped).toBe(0);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toMatchObject({
      code: "7894900530001",
      expectedQty: 15,
      name: null,
    });
    expect(parsed.rows[1]).toMatchObject({
      code: "7896005800027",
      expectedQty: 0,
      name: null,
    });
  });

  it("retorna erro claro para CSV vazio ou só com cabeçalho e valida schema Zod", () => {
    expect(parseErpBalanceCsv("   ").emptyReason).toBeDefined();
    expect(parseErpBalanceCsv("ean;quantidade").emptyReason).toBeDefined();

    expect(() =>
      erpInventoryImportSchema.parse({ name: "", csv: "ean,quantidade\n1,2" })
    ).toThrow();
    expect(() =>
      erpInventoryImportSchema.parse({ name: "Balanço ERP", csv: "" })
    ).toThrow();
  });
});
