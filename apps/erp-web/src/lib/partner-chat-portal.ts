import { createHash } from "node:crypto";
import { getErpPool, isErpDatabaseConfigured, type TenantSqlClient } from "@repo/erp-db";
import { ApiProblem } from "@/lib/tenant-api";

export const partnerTokenHash = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");

export function partnerPortalUrl(request: Request, token: string) {
  const configured = process.env.NEXT_PUBLIC_ERP_URL;
  const base = configured ? new URL(configured) : new URL(request.url);
  const path = configured
    ? base.pathname.replace(/\/+$/, "")
    : base.pathname.replace(/\/api\/partners(?:\/[^/]+)?\/?$/, "").replace(/\/+$/, "");
  return new URL(`${path}/partners/${token}`, base.origin).toString();
}

export async function withPartnerPortal<T>(token: string, work: (client: TenantSqlClient) => Promise<T>): Promise<T> {
  if (!isErpDatabaseConfigured()) throw new ApiProblem(503, "The shared ERP database is not configured.");
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) throw new ApiProblem(404, "This private chat link is invalid or inactive.");
  const client = await getErpPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.partner_chat_token_hash',$1,true)", [partnerTokenHash(token)]);
    const result = await work(client as unknown as TenantSqlClient);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* retain the original failure */ }
    throw error;
  } finally {
    client.release();
  }
}
