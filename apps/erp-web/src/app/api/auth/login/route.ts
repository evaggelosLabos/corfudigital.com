import { scryptSync, timingSafeEqual } from "node:crypto";
import { ApiProblem, apiError, readJsonObject, requiredText } from "@/lib/tenant-api";
import { erpSessionCookie } from "@/lib/erp-session";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const attempts = new Map<string, number[]>();

function verifyPassword(password: string, stored: string) {
  const [saltHex, digestHex, extra] = stored.split(":");
  if (!saltHex || !digestHex || extra || !/^[0-9a-f]{32}$/i.test(saltHex) || !/^[0-9a-f]{128}$/i.test(digestHex)) return false;
  const expected = Buffer.from(digestHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const email = requiredText(body.email, 254).toLowerCase();
    if (typeof body.password !== "string" || body.password.length < 1 || body.password.length > 200) throw new ApiProblem(400, "Enter your email and password.");
    const now = Date.now();
    const clientIp = request.headers.get("x-real-ip") ?? "unknown";
    const recent = (attempts.get(clientIp) ?? []).filter(time => now - time < 15 * 60_000);
    if (recent.length >= 8) throw new ApiProblem(429, "Too many sign-in attempts. Try again in 15 minutes.");
    const ownerEmail = process.env.ERP_OWNER_EMAIL?.trim().toLowerCase();
    const passwordHash = process.env.ERP_OWNER_PASSWORD_HASH;
    const identity = {
      userId: process.env.ERP_OWNER_USER_ID ?? "",
      organizationId: process.env.ERP_OWNER_ORGANIZATION_ID ?? "",
      branchId: process.env.ERP_OWNER_BRANCH_ID ?? "",
    };
    if (!ownerEmail || !passwordHash || !uuid.test(identity.userId) || !uuid.test(identity.organizationId) || !uuid.test(identity.branchId)) {
      throw new ApiProblem(503, "Owner sign-in is not configured on this ERP instance.");
    }
    const passwordMatches = verifyPassword(body.password, passwordHash);
    const valid = email === ownerEmail && passwordMatches;
    if (!valid) {
      recent.push(now); attempts.set(clientIp, recent);
      // Avoid revealing whether the configured owner email exists.
      throw new ApiProblem(401, "The email or password is incorrect.");
    }
    attempts.delete(email);
    const cookie = erpSessionCookie(identity);
    return Response.json({ authenticated: true }, { headers: { "set-cookie": `${cookie.name}=${cookie.value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${cookie.options.maxAge}${cookie.options.secure ? "; Secure" : ""}`, "cache-control": "no-store" } });
  } catch (error) { return apiError(error, "Sign-in could not be completed."); }
}
