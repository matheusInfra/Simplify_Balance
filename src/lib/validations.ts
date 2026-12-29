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
  description: z
    .string()
    .trim()
    .max(160, "Descrição deve ter no máximo 160 caracteres")
    .optional()
    .nullable()
    .transform((v) => (v === "" ? null : v)),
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

export const itemCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do item")
    .max(120, "Nome deve ter no máximo 120 caracteres"),
  ean: optionalEanSchema,
  quantity: z.coerce
    .number()
    .int("Quantidade deve ser um número inteiro")
    .min(0, "Quantidade não pode ser negativa")
    .default(0),
  minQuantity: z.coerce
    .number()
    .int("Estoque mínimo deve ser um número inteiro")
    .min(0, "Estoque mínimo não pode ser negativo")
    .default(0),
  unit: z
    .string()
    .trim()
    .min(1, "Informe a unidade")
    .max(16, "Unidade deve ter no máximo 16 caracteres")
    .default("un"),
  notes: z
    .string()
    .trim()
    .max(300, "Observação deve ter no máximo 300 caracteres")
    .optional()
    .nullable()
    .transform((v) => (!v || v.trim() === "" ? null : v.trim())),
  categoryId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (!v || v.trim() === "" ? null : v.trim())),
  reason: z.string().trim().max(120).optional(),
});

export const itemUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do item")
    .max(120, "Nome deve ter no máximo 120 caracteres")
    .optional(),
  ean: optionalEanSchema,
  quantity: z.coerce
    .number()
    .int("Quantidade deve ser um número inteiro")
    .min(0, "Quantidade não pode ser negativa")
    .optional(),
  minQuantity: z.coerce
    .number()
    .int("Estoque mínimo deve ser um número inteiro")
    .min(0, "Estoque mínimo não pode ser negativo")
    .optional(),
  unit: z
    .string()
    .trim()
    .min(1, "Informe a unidade")
    .max(16, "Unidade deve ter no máximo 16 caracteres")
    .optional(),
  notes: z
    .string()
    .trim()
    .max(300, "Observação deve ter no máximo 300 caracteres")
    .optional()
    .nullable()
    .transform((v) => (v === "" ? null : v)),
  categoryId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v === "" ? null : v)),
  reason: z.string().trim().max(120).optional(),
});

export const itemAdjustSchema = z
  .object({
    mode: z.enum(["delta", "set"]).default("delta"),
    value: z.coerce.number().int("Informe um número inteiro"),
    reason: z
      .string()
      .trim()
      .max(120, "Motivo deve ter no máximo 120 caracteres")
      .optional()
      .transform((v) => (!v || v.trim() === "" ? undefined : v.trim())),
  })
  .refine(
    (data) => !(data.mode === "set" && data.value < 0),
    {
      message: "Quantidade não pode ser negativa",
      path: ["value"],
    }
  );
