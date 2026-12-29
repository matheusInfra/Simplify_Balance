import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "Dados inválidos",
        issues: error.issues,
      },
      { status: 400 }
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const targets = Array.isArray(error.meta?.target)
        ? error.meta.target.join(", ")
        : String(error.meta?.target ?? "");
      if (targets.includes("ean")) {
        return NextResponse.json(
          { error: "Já existe um item cadastrado com este código EAN." },
          { status: 409 }
        );
      }
      if (targets.includes("name")) {
        return NextResponse.json(
          { error: "Já existe um registro com este nome." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Registro duplicado." },
        { status: 409 }
      );
    }

    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "Registro não encontrado." },
        { status: 404 }
      );
    }

    if (error.code === "P2003") {
      return NextResponse.json(
        { error: "Categoria informada não existe." },
        { status: 400 }
      );
    }
  }

  console.error("API Error:", error);
  return NextResponse.json(
    { error: "Erro interno ao processar requisição." },
    { status: 500 }
  );
}

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
