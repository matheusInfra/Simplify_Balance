import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getAuthConfig,
  isAuthEnabled,
  SESSION_COOKIE_NAME,
  shouldUseSecureCookie,
  timingSafeEqualStr,
} from "@/lib/auth";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Informe o usuário."),
  password: z.string().min(1, "Informe a senha."),
});

export async function POST(request: NextRequest) {
  if (!isAuthEnabled()) {
    return NextResponse.json({
      ok: true,
      authEnabled: false,
      username: "local",
    });
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Credenciais inválidas." },
        { status: 400 }
      );
    }

    const { username, password, secret, sessionDays } = getAuthConfig();
    const userOk = timingSafeEqualStr(
      parsed.data.username.toLowerCase(),
      username.toLowerCase()
    );
    const passOk = timingSafeEqualStr(parsed.data.password, password);

    if (!userOk || !passOk) {
      return NextResponse.json(
        { error: "Usuário ou senha incorretos." },
        { status: 401 }
      );
    }

    const token = await createSessionToken(username, secret, sessionDays);
    const response = NextResponse.json({
      ok: true,
      authEnabled: true,
      username,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookie(request.url),
      path: "/",
      maxAge: sessionDays * 86400,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Requisição inválida." },
      { status: 400 }
    );
  }
}
