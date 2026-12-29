import { normalizeText } from "@/lib/api-utils";
import { parseCurrencyInput } from "@/lib/currency";

export interface ParsedCsvProductRow {
  lineNum: number;
  name: string;
  ean: string | null;
  categoryName: string;
  costPrice: number;
  salePrice: number;
}

export interface ParsedCsvResult {
  rows: ParsedCsvProductRow[];
  skipped: number;
  errors: string[];
  emptyReason?: string;
}

export function detectCsvDelimiter(headerLine: string): string {
  const semicolons = (headerLine.match(/;/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  return semicolons > commas ? ";" : ",";
}

export function parseCsvLine(line: string, delimiter: string): string[] {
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

/**
 * Faz o parse e validação de linhas de CSV para importação em massa no Catálogo.
 * Aceita separador `,` ou `;`, com ou sem cabeçalho (`nome,ean,categoria,custo,venda`) e UTF-8 BOM.
 */
export function parseProductsCsv(rawCsv: string): ParsedCsvResult {
  const cleanText = rawCsv.replace(/^\uFEFF/, "").trim();
  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    return {
      rows: [],
      skipped: 0,
      errors: [],
      emptyReason: "Nenhuma linha encontrada no arquivo CSV.",
    };
  }

  const delimiter = detectCsvDelimiter(rawLines[0]);
  const firstCols = parseCsvLine(rawLines[0], delimiter).map(normalizeText);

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
    return {
      rows: [],
      skipped: 0,
      errors: [],
      emptyReason:
        "O CSV contém apenas o cabeçalho, sem produtos para importar.",
    };
  }

  const rows: ParsedCsvProductRow[] = [];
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

    rows.push({
      lineNum,
      name: name.slice(0, 120),
      ean,
      categoryName: categoryName.slice(0, 60),
      costPrice,
      salePrice,
    });
  }

  return { rows, skipped, errors };
}

export interface ParsedErpBalanceRow {
  lineNum: number;
  code: string;
  expectedQty: number;
  name: string | null;
  costPrice: number | null;
  salePrice: number | null;
}

export interface ParsedErpBalanceResult {
  rows: ParsedErpBalanceRow[];
  skipped: number;
  errors: string[];
  emptyReason?: string;
}

/**
 * Faz o parse de um CSV exportado do ERP contendo o saldo teórico para auditoria.
 * Aceita cabeçalhos flexíveis como: `ean;quantidade` ou `codigo,saldo,nome,custo,venda`.
 * Se o mesmo código aparecer em mais de uma linha, consolida somando as quantidades esperadas.
 */
export function parseErpBalanceCsv(rawCsv: string): ParsedErpBalanceResult {
  const cleanText = rawCsv.replace(/^\uFEFF/, "").trim();
  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    return {
      rows: [],
      skipped: 0,
      errors: [],
      emptyReason: "O arquivo CSV está vazio.",
    };
  }

  const delimiter = detectCsvDelimiter(rawLines[0]);
  const firstCols = parseCsvLine(rawLines[0], delimiter).map(normalizeText);

  const hasHeader =
    firstCols.some((c) =>
      ["ean", "codigo", "sku", "barcode", "quantidade", "saldo", "estoque", "qtd"].some(
        (alias) => c.includes(alias)
      )
    );

  let idxCode = 0;
  let idxQty = 1;
  let idxName = -1;
  let idxCost = -1;
  let idxSale = -1;

  if (hasHeader) {
    const findCol = (aliases: string[], fallback: number) => {
      const found = firstCols.findIndex((c) =>
        aliases.some((alias) => c.includes(alias))
      );
      return found >= 0 ? found : fallback;
    };
    idxCode = findCol(["ean", "codigo", "sku", "barcode"], 0);
    idxQty = findCol(["quantidade", "saldo", "estoque", "qtd", "qty"], 1);
    idxName = findCol(["nome", "produto", "descricao"], -1);
    idxCost = findCol(["custo", "cost"], -1);
    idxSale = findCol(["venda", "preco", "sale"], -1);
  } else if (firstCols.length >= 3) {
    idxName = 2;
    if (firstCols.length >= 4) idxCost = 3;
    if (firstCols.length >= 5) idxSale = 4;
  }

  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;
  if (dataLines.length === 0) {
    return {
      rows: [],
      skipped: 0,
      errors: [],
      emptyReason: "O CSV contém apenas o cabeçalho, sem itens para importar.",
    };
  }

  const mergedByCode = new Map<string, ParsedErpBalanceRow>();
  let skipped = 0;
  const errors: string[] = [];

  for (let i = 0; i < dataLines.length; i++) {
    const lineNum = hasHeader ? i + 2 : i + 1;
    const cols = parseCsvLine(dataLines[i], delimiter);

    const code = (cols[idxCode] ?? "").trim();
    const rawQty = (cols[idxQty] ?? "").trim().replace(",", ".");

    if (!code) {
      skipped++;
      errors.push(`Linha ${lineNum}: código/EAN vazio (ignorada).`);
      continue;
    }

    if (!/^[0-9A-Za-z\-]{1,32}$/.test(code)) {
      skipped++;
      errors.push(`Linha ${lineNum}: código "${code}" inválido (ignorada).`);
      continue;
    }

    const parsedNum = Number(rawQty);
    if (
      rawQty === "" ||
      !Number.isFinite(parsedNum) ||
      parsedNum < 0 ||
      !Number.isInteger(parsedNum)
    ) {
      skipped++;
      errors.push(
        `Linha ${lineNum}: quantidade "${cols[idxQty] ?? ""}" inválida (use inteiro >= 0).`
      );
      continue;
    }

    const name =
      idxName >= 0 && cols[idxName]?.trim()
        ? cols[idxName].trim().slice(0, 120)
        : null;
    const costPrice =
      idxCost >= 0 && cols[idxCost]?.trim()
        ? parseCurrencyInput(cols[idxCost])
        : null;
    const salePrice =
      idxSale >= 0 && cols[idxSale]?.trim()
        ? parseCurrencyInput(cols[idxSale])
        : null;

    const mapKey = code.toUpperCase();
    const existing = mergedByCode.get(mapKey);
    if (existing) {
      existing.expectedQty += parsedNum;
      if (!existing.name && name) existing.name = name;
      if (existing.costPrice === null && costPrice !== null) {
        existing.costPrice = costPrice;
      }
      if (existing.salePrice === null && salePrice !== null) {
        existing.salePrice = salePrice;
      }
    } else {
      mergedByCode.set(mapKey, {
        lineNum,
        code,
        expectedQty: parsedNum,
        name,
        costPrice,
        salePrice,
      });
    }
  }

  return {
    rows: Array.from(mergedByCode.values()),
    skipped,
    errors,
  };
}
