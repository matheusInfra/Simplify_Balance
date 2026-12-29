import { NextRequest, NextResponse } from "next/server";
import {
  getAuthConfig,
  isAuthEnabled,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authEnabled = isAuthEnabled();
  if (!authEnabled) {
    return NextResponse.json({
      authEnabled: false,
      authenticated: true,
      username: null,
    });
  }

  const { secret } = getAuthConfig();
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token, secret);

  return NextResponse.json({
    authEnabled: true,
    authenticated: Boolean(session),
    username: session?.u ?? null,
  });
}
