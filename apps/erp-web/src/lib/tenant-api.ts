import {
  getTenantSqlPool,
  isErpDatabaseConfigured,
  TenantAuthorizationError,
  withTenantTransaction,
  type AuthorizedTenant,
  type TenantSqlClient,
} from "@repo/erp-db";
import { readErpIdentity } from "./erp-session";

export class ApiProblem extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "ApiProblem";
  }
}

export async function withRequestTenant<T>(
  work: (client: TenantSqlClient, tenant: AuthorizedTenant) => Promise<T>,
): Promise<T> {
  const identity = await readErpIdentity();
  if (!identity) throw new ApiProblem(401, "Sign in to your Corfu Digital workspace.");
  if (!isErpDatabaseConfigured()) throw new ApiProblem(503, "The shared ERP database is not configured.");
  try {
    return await withTenantTransaction(getTenantSqlPool(), identity, work);
  } catch (error) {
    if (error instanceof TenantAuthorizationError) throw new ApiProblem(403, error.message);
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (["ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND", "57P03", "08001", "08006"].includes(code)) {
      throw new ApiProblem(503, "The shared ERP database is unavailable.");
    }
    throw error;
  }
}

export function requireRole(tenant: AuthorizedTenant, allowed: readonly AuthorizedTenant["role"][]) {
  if (!allowed.includes(tenant.role)) throw new ApiProblem(403, "Your workspace role cannot perform this action.");
}

export function requiredInteger(value: unknown, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new ApiProblem(400, `A whole number between ${min} and ${max} is required.`);
  }
  return value;
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const value = await request.json() as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiProblem(400, "A JSON object is required.");
  return value as Record<string, unknown>;
}

export function apiError(error: unknown, fallback = "The request could not be completed."): Response {
  if (error instanceof ApiProblem) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof SyntaxError) return Response.json({ error: "The request body must be valid JSON." }, { status: 400 });
  console.error("ERP API request failed.");
  return Response.json({ error: fallback }, { status: 500 });
}

export function optionalText(value: unknown, maxLength: number): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > maxLength) throw new ApiProblem(400, "A text field is invalid or too long.");
  return value.trim();
}

export function requiredText(value: unknown, maxLength: number): string {
  const result = optionalText(value, maxLength);
  if (!result) throw new ApiProblem(400, "A required text field is missing.");
  return result;
}

export function requiredDate(value: unknown): Date {
  if (typeof value !== "string") throw new ApiProblem(400, "A date and time is required.");
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new ApiProblem(400, "The date and time is invalid.");
  return date;
}
