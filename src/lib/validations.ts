import { z } from "zod";

export const categoryCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome da categoria")
    .max(60, "Nome deve ter no máximo 60 caracteres"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida (use formato hexadecimal #RRGGBB)")
    .optional()
    .default("#2563eb"),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

const optionalEanSchema = z
  .string()
  .trim()
  .max(32, "Código EAN muito longo")
  .regex(/^[0-9A-Za-z\-]*$/, "Código EAN deve conter apenas letras, números ou hífen")
  .optional()
  .nullable()
  .transform((v) => (!v || v.trim() === "" ? null : v.trim()));

export const productCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do produto")
    .max(120, "Nome deve ter no máximo 120 caracteres"),
  ean: optionalEanSchema,
  categoryId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (!v || v.trim() === "" ? null : v.trim())),
});

export const productUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do produto")
    .max(120, "Nome deve ter no máximo 120 caracteres")
    .optional(),
  ean: optionalEanSchema,
  categoryId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v === "" ? null : v)),
});

export const inventoryCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do inventário")
    .max(100, "Nome deve ter no máximo 100 caracteres"),
});

export const inventoryUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do inventário")
    .max(100, "Nome deve ter no máximo 100 caracteres"),
});

export const inventoryItemUpsertSchema = z
  .object({
    productId: z.string().trim().min(1, "Produto inválido"),
    mode: z.enum(["add", "set"]).default("add"),
    quantity: z.coerce
      .number()
      .int("Quantidade deve ser um número inteiro"),
  })
  .refine(
    (data) => !(data.mode === "set" && data.quantity < 0),
    {
      message: "Quantidade não pode ser negativa",
      path: ["quantity"],
    }
  );

export const quickCreateAndCountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do produto")
    .max(120, "Nome deve ter no máximo 120 caracteres"),
  ean: optionalEanSchema,
  categoryId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (!v || v.trim() === "" ? null : v.trim())),
  quantity: z.coerce
    .number()
    .int("Quantidade deve ser um número inteiro")
    .min(1, "Informe pelo menos 1 unidade"),
});
