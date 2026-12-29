import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { categoryCreateSchema } from "@/lib/validations";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { items: true },
        },
      },
    });

    return NextResponse.json(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = categoryCreateSchema.parse(body);

    const category = await prisma.category.create({
      data: {
        name: parsed.name,
        color: parsed.color,
        description: parsed.description ?? null,
      },
      include: {
        _count: {
          select: { items: true },
        },
      },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
