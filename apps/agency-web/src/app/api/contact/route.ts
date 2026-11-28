import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const secret = process.env.CONTACT_FORM_SECRET ?? randomBytes(32);
const windowMs = 10 * 60_000;
const attempts = new Map<string, { count: number; expires: number }>();
const maxBodyBytes = 16_384;

function sign(payload: string) {
  return createHmac("sha256", secret).update(payload).digest();
}

function takeAttempt(key: string, limit: number, now: number) {
  const entry = attempts.get(key);
  if (!entry || entry.expires <= now) {
    attempts.set(key, { count: 1, expires: now + windowMs });
    return true;
  }
  return ++entry.count <= limit;
}

export function GET() {
  const a = randomInt(2, 10);
  const b = randomInt(2, 10);
  const payload = [Date.now(), randomUUID(), a, b].join(".");
  const token = payload + "." + sign(payload).toString("base64url");
  return NextResponse.json({ a, b, token }, { headers: { "Cache-Control": "no-store" } });
}

function checkChallenge(token: string, answer: string, now: number) {
  const [issued, id, a, b, signature, extra] = token.split(".");
  if (extra !== undefined || !signature || !/^[\da-f-]{36}$/.test(id ?? "")) return null;

  const actual = Buffer.from(signature, "base64url");
  const expected = sign([issued, id, a, b].join("."));
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  const age = now - Number(issued);
  if (age < 1500 || age > 30 * 60_000 || answer !== String(Number(a) + Number(b))) return null;
  return id;
}

function error(code: string, status: number) {
  return NextResponse.json({ error: code }, { status });
}

export async function POST(request: Request) {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (entry.expires <= now) attempts.delete(key);
  }
  const address = (request.headers.get("x-real-ip") ?? "unknown").slice(0, 80);
  if (!takeAttempt("all", 120, now) || !takeAttempt("ip:" + address, 8, now)) {
    return error("rate", 429);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return error("invalid", 415);
  }

  let fields: Record<string, unknown>;
  try {
    const reader = request.body?.getReader();
    if (!reader) return error("invalid", 400);
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBodyBytes) {
        await reader.cancel();
        return error("invalid", 413);
      }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Array.isArray(body)) return error("invalid", 400);
    fields = body;
  } catch {
    return error("invalid", 400);
  }

  const value = (key: string) => typeof fields[key] === "string" ? fields[key].trim() : "";
  if (fields.website !== "") return error("invalid", 400);
  const name = value("name");
  const email = value("email");
  const message = value("message");
  if (!name || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      message.length < 10 || message.length > 3000) return error("invalid", 400);
  const token = value("token");
  const id = token.length < 200 ? checkChallenge(token, value("answer"), now) : null;
  if (!id) return error("challenge", 400);

  try {
    const directory = process.env.CONTACT_INBOX_DIR ??
      (process.env.NODE_ENV === "production" ? "/var/lib/corfu-digital/contact" : join(tmpdir(), "corfu-digital-contact"));
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(join(directory, id + ".json"), JSON.stringify({
      receivedAt: new Date(now).toISOString(), name, email, message,
    }) + "\n", { flag: "wx", mode: 0o600 });
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "EEXIST") return error("challenge", 409);
    console.error("Unable to save contact enquiry", (cause as NodeJS.ErrnoException).code);
    return error("unavailable", 503);
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
