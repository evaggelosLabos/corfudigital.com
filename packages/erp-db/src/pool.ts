import { Pool } from "pg";
import type { TenantSqlClient, TenantSqlPool, SqlResult } from "./index";

type ErpPoolHolder = typeof globalThis & { __corfuDigitalErpPool?: Pool };
const poolHolder = globalThis as ErpPoolHolder;

export function isErpDatabaseConfigured(): boolean {
  return Boolean(process.env.ERP_DATABASE_URL);
}

export function getErpPool(): Pool {
  if (poolHolder.__corfuDigitalErpPool) return poolHolder.__corfuDigitalErpPool;
  const connectionString = process.env.ERP_DATABASE_URL;
  if (!connectionString) throw new Error("ERP_DATABASE_URL is not configured.");

  const sslMode = process.env.ERP_DATABASE_SSL;
  const ssl = sslMode === "false" && process.env.NODE_ENV !== "production"
    ? false
    : sslMode === "true" || process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: true }
      : false;

  const pool = new Pool({
    connectionString,
    max: Number(process.env.ERP_DATABASE_POOL_SIZE ?? 8),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl,
    application_name: "corfu-digital-erp-web",
  });
  pool.on("error", () => {
    console.error("An idle ERP database connection failed.");
  });
  poolHolder.__corfuDigitalErpPool = pool;
  return pool;
}

class PgTenantPool implements TenantSqlPool {
  constructor(private readonly pool: Pool) {}

  async connect(): Promise<TenantSqlClient> {
    const client = await this.pool.connect();
    return {
      query: async <Row = Record<string, unknown>>(sql: string, values?: unknown[]): Promise<SqlResult<Row>> => {
        const result = await client.query(sql, values as unknown[] | undefined);
        return { rows: result.rows as Row[], rowCount: result.rowCount };
      },
      release: () => client.release(),
    };
  }
}

let tenantPool: TenantSqlPool | undefined;
export function getTenantSqlPool(): TenantSqlPool {
  if (!tenantPool) tenantPool = new PgTenantPool(getErpPool());
  return tenantPool;
}
