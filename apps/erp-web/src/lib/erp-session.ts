import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { TenantIdentity } from "@repo/erp-db";

const cookieName = "corfu-erp-session";
const sessionLifetimeSeconds = 8 * 60 * 60;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type SessionPayload = TenantIdentity & { expiresAt: number };

function sessionSecret(): string {
  const secret = process.env.ERP_SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("ERP_SESSION_SECRET must contain at least 32 bytes.");
  return secret;
}

function signature(payload: string): Buffer {
  return createHmac("sha256", sessionSecret()).update(`v1.${payload}`).digest();
}

export function createSessionToken(identity: TenantIdentity): string {
  const payload = Buffer.from(JSON.stringify({ ...identity, expiresAt: Math.floor(Date.now() / 1000) + sessionLifetimeSeconds } satisfies SessionPayload)).toString("base64url");
  return `${payload}.${signature(payload).toString("base64url")}`;
}

export function erpSessionCookie(identity: TenantIdentity) {
  return {
    name: cookieName,
    value: createSessionToken(identity),
    options: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/", maxAge: sessionLifetimeSeconds },
  };
}

export function isDemoLoginEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ERP_ENABLE_DEMO_LOGIN === "true";
}

/** Local development only. Production sessions must be issued by the configured identity provider. */
export function createDemoSessionToken(): string {
  if (!isDemoLoginEnabled()) throw new Error("Local demo login is disabled.");
  const identity: TenantIdentity = {
    userId: "30000000-0000-4000-8000-000000000001",
    organizationId: "10000000-0000-4000-8000-000000000001",
    branchId: "20000000-0000-4000-8000-000000000001",
  };
  return createSessionToken(identity);
}

function verifySessionToken(token: string): TenantIdentity | null {
  const [payload, encodedSignature, ...extra] = token.split(".");
  if (!payload || !encodedSignature || extra.length) return null;
  try {
    const expected = signature(payload);
    const actual = Buffer.from(encodedSignature, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<SessionPayload>;
    if (typeof parsed.expiresAt !== "number" || parsed.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    if (typeof parsed.userId !== "string" || !uuidPattern.test(parsed.userId)) return null;
    if (typeof parsed.organizationId !== "string" || !uuidPattern.test(parsed.organizationId)) return null;
    if (parsed.branchId !== null && (typeof parsed.branchId !== "string" || !uuidPattern.test(parsed.branchId))) return null;
    return { userId: parsed.userId, organizationId: parsed.organizationId, branchId: parsed.branchId };
  } catch {
    return null;
  }
}

export async function readErpIdentity(): Promise<TenantIdentity | null> {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  return token ? verifySessionToken(token) : null;
}

export function demoSessionCookie() {
  return erpSessionCookie({
    userId: "30000000-0000-4000-8000-000000000001",
    organizationId: "10000000-0000-4000-8000-000000000001",
    branchId: "20000000-0000-4000-8000-000000000001",
  });
}
