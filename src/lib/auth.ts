export const SESSION_COOKIE_NAME = "sb_session";
const DEFAULT_SESSION_DAYS = 7;

export interface SessionPayload {
  u: string;
  exp: number;
}

export function isAuthEnabled(): boolean {
  const password = process.env.AUTH_PASSWORD?.trim();
  return Boolean(password && password.length > 0);
}

export function getAuthConfig() {
  const username = process.env.AUTH_USERNAME?.trim() || "admin";
  const password = process.env.AUTH_PASSWORD?.trim() || "";
  const secret =
    process.env.AUTH_SECRET?.trim() ||
    (password ? `sb-fallback-secret:${password}` : "");
  const rawDays = Number.parseInt(process.env.AUTH_SESSION_DAYS ?? "", 10);
  const sessionDays =
    Number.isFinite(rawDays) && rawDays > 0 && rawDays <= 90
      ? rawDays
      : DEFAULT_SESSION_DAYS;

  return { username, password, secret, sessionDays };
}

export function shouldUseSecureCookie(requestUrl?: string): boolean {
  const explicit = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (explicit === "true" || explicit === "1") return true;
  if (explicit === "false" || explicit === "0") return false;
  if (requestUrl?.startsWith("https://")) return true;
  return process.env.NODE_ENV === "production";
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(input.length / 4) * 4, "=");
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

async function signHmac(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message)
  );
  return bytesToBase64Url(new Uint8Array(signature));
}

export async function createSessionToken(
  username: string,
  secret: string,
  sessionDays = DEFAULT_SESSION_DAYS
): Promise<string> {
  const payload: SessionPayload = {
    u: username,
    exp: Math.floor(Date.now() / 1000) + sessionDays * 86400,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const payloadPart = bytesToBase64Url(payloadBytes);
  const signaturePart = await signHmac(payloadPart, secret);
  return `${payloadPart}.${signaturePart}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  secret: string
): Promise<SessionPayload | null> {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadPart, signaturePart] = parts;
  if (!payloadPart || !signaturePart) return null;

  const expectedSig = await signHmac(payloadPart, secret);
  if (!timingSafeEqualStr(signaturePart, expectedSig)) {
    return null;
  }

  const rawBytes = base64UrlToBytes(payloadPart);
  if (!rawBytes) return null;

  try {
    const parsed = JSON.parse(
      new TextDecoder().decode(rawBytes)
    ) as Partial<SessionPayload>;
    if (typeof parsed.u !== "string" || typeof parsed.exp !== "number") {
      return null;
    }
    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { u: parsed.u, exp: parsed.exp };
  } catch {
    return null;
  }
}

export function sanitizeRedirectPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
  if (trimmed.startsWith("/login") || trimmed.startsWith("/api/")) return "/";
  return trimmed;
}
