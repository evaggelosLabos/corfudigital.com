export type TenantIdentity = {
  /** Resolved from a verified server-side identity provider session. */
  userId: string;
  organizationId: string;
  /** Null is limited to owner/admin memberships; branch roles must name their authorized branch. */
  branchId: string | null;
};

export type OrganizationRole = "owner" | "admin" | "manager" | "finance" | "dispatcher" | "waiter" | "cashier" | "cook" | "bar_staff" | "staff";

export type SqlResult<Row> = {
  rows: Row[];
  rowCount: number | null;
};

/** Structural interface keeps the scope layer usable with node-postgres or another PostgreSQL pool. */
export interface TenantSqlClient {
  query<Row = Record<string, unknown>>(sql: string, values?: unknown[]): Promise<SqlResult<Row>>;
  release(): void;
}

export interface TenantSqlPool {
  connect(): Promise<TenantSqlClient>;
}

export type AuthorizedTenant = {
  identity: TenantIdentity;
  role: OrganizationRole;
};

export class TenantAuthorizationError extends Error {
  constructor(message = "Active organization membership is required.") {
    super(message);
    this.name = "TenantAuthorizationError";
  }
}

/**
 * Run all tenant work in one transaction. The caller must pass identity data
 * resolved from server-side authentication, never values trusted from a form.
 * Membership is checked before invoking the callback; PostgreSQL RLS receives
 * the same verified organization, branch, and user as transaction-local values.
 */
export async function withTenantTransaction<T>(
  pool: TenantSqlPool,
  identity: TenantIdentity,
  work: (client: TenantSqlClient, tenant: AuthorizedTenant) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    await client.query(
      `SELECT
         set_config('app.organization_id', $1, true),
         set_config('app.branch_id', COALESCE($2, ''), true),
         set_config('app.user_id', $3, true),
         set_config('app.role', '', true)`,
      [identity.organizationId, identity.branchId, identity.userId],
    );

    const membership = await client.query<{ role: OrganizationRole }>(
      `SELECT role
         FROM erp.organization_memberships
        WHERE organization_id = $1
          AND user_id = $2
          AND status = 'active'
          AND (
            (branch_id IS NULL AND role IN ('owner','admin'))
            OR ($3::uuid IS NOT NULL AND branch_id = $3::uuid)
          )
        ORDER BY (branch_id IS NULL) DESC
        LIMIT 1`,
      [identity.organizationId, identity.userId, identity.branchId],
    );
    const role = membership.rows[0]?.role;
    if (!role) throw new TenantAuthorizationError();

    if (identity.branchId) {
      const branch = await client.query(
        "SELECT 1 FROM erp.branches WHERE organization_id = $1 AND id = $2",
        [identity.organizationId, identity.branchId],
      );
      if (!branch.rowCount) throw new TenantAuthorizationError("The requested branch is not available to this organization.");
    }

    await client.query("SELECT set_config('app.role', $1, true)", [role]);
    const result = await work(client, { identity, role });
    await client.query("COMMIT");
    transactionOpen = false;
    return result;
  } catch (error) {
    if (transactionOpen) {
      try { await client.query("ROLLBACK"); } catch { /* preserve the original failure */ }
    }
    throw error;
  } finally {
    client.release();
  }
}

export { getErpPool, getTenantSqlPool, isErpDatabaseConfigured } from "./pool";
