import { getErpPool, isErpDatabaseConfigured } from "@repo/erp-db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isErpDatabaseConfigured()) {
    return Response.json({ app: "ok", database: "not_configured" }, { status: 503 });
  }
  try {
    const result = await getErpPool().query<{ organizationTable: string | null; orderTable: string | null }>(
      "SELECT to_regclass('erp.organizations')::text AS \"organizationTable\", to_regclass('erp.restaurant_orders')::text AS \"orderTable\"",
    );
    const schemaReady = Boolean(result.rows[0]?.organizationTable && result.rows[0]?.orderTable);
    return Response.json({ app: "ok", database: "connected", schema: schemaReady ? "ready" : "missing" }, { status: schemaReady ? 200 : 503 });
  } catch {
    return Response.json({ app: "ok", database: "unavailable" }, { status: 503 });
  }
}
